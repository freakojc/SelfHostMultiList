// Where a last price comes from.
//
// Every market has an ordered list of readers. A reader answers for the symbols it knows, and the
// first reader that answers for a symbol wins, so one closed source never stops the list. The readers
// ask public interfaces of the exchanges and of the big quote sites, with no key and no account; each
// answer is parsed here, and nothing but the request leaves this browser.

import { commodityYahooOf, decimalsOf, exchangeOf, hongKongCode, isPerpetual, mainlandCode, marketOf, splitCoinPair, tickerOf, yahooTicker } from './symbol.js';

const TIMEOUT_MS = 10_000;
const CHUNK = 60;

const number = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

// A price of zero is the answer for a code that is suspended or unknown, so it counts as no answer.
const usable = (last, prev) => (last !== null && last > 0 ? { last, prev: prev !== null && prev > 0 ? prev : null } : null);

async function getJson(url, init = {}) {
  const answer = await fetch(url, { ...init, credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
  return answer.json();
}

// The mainland and Hong Kong sources answer in GBK, and Sina refuses a request without a referer of
// its own site: rules.json adds that header, and this retries with it when a browser drops the rule.
async function getGbk(url, referer) {
  const call = async (extra = {}) => {
    const answer = await fetch(url, { ...extra, credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!answer.ok) {
      const error = new Error(`HTTP ${answer.status}`);
      error.status = answer.status;
      throw error;
    }
    const bytes = await answer.arrayBuffer();
    return new TextDecoder('gbk').decode(bytes);
  };
  try {
    return await call();
  } catch (error) {
    if (!referer || error.status !== 403) throw error;
    return call({ referrer: referer, referrerPolicy: 'unsafe-url' });
  }
}

const chunks = (list, size) => {
  const parts = [];
  for (let at = 0; at < list.length; at += size) parts.push(list.slice(at, at + size));
  return parts;
};

// The code that Yahoo knows a symbol by. A currency pair is written with =X, a future with =F, and an
// index with a caret, which is not the code that a TradingView page uses.
const INDEX_YAHOO = { SPX: '^GSPC', NDX: '^NDX', DJI: '^DJI', VIX: '^VIX', RUT: '^RUT', XAU: '^XAU', SOX: '^SOX' };

// The Yahoo code of a continuous future: CL1! is CL=F, 6E1! is 6E=F, and BRN1! is the Brent contract
// under its Yahoo code BZ=F, which the commodity table above supplies.
const futureYahooKey = (ticker) => {
  const continuous = ticker.match(/^(.+?)\d+!$/);
  if (continuous) return `${continuous[1]}=F`;
  if (ticker.endsWith('!')) return `${ticker.slice(0, -1)}=F`;
  return ticker;
};

const yahooKeyOf = (symbol) => {
  // A commodity CFD, and the NASDAQ:XAG whose PHLX index Yahoo delisted, resolve before the market
  // rules: the silver future is what a row for XAG can actually show.
  const alias = commodityYahooOf(symbol);
  if (alias) return alias;
  const market = marketOf(symbol);
  const ticker = tickerOf(symbol);
  if (market === 'fx') return `${ticker}=X`;
  if (market === 'future') return futureYahooKey(ticker);
  // A NASDAQ index such as NASDAQ:XAU is an index on Yahoo, with a caret before its code.
  if (INDEX_YAHOO[ticker]) return INDEX_YAHOO[ticker];
  if (market === 'index') return ticker.startsWith('^') ? ticker : `^${ticker}`;
  return yahooTicker(symbol);
};

// ── Tencent: v_sh600519="1~贵州茅台~600519~1472.36~1469.00~…", and r_hk00700 for Hong Kong ──
export function readTencent(body) {
  const found = new Map();
  for (const line of String(body).split(';')) {
    const hit = line.match(/v_([a-z_]{2,5}\d{5,6})="([^"]*)"/i);
    if (!hit) continue;
    const fields = hit[2].split('~');
    const price = usable(number(fields[3]), number(fields[4]));
    if (!price) continue;
    found.set(hit[1].toLowerCase(), { ...price, name: fields[1] ?? '' });
  }
  return found;
}

// ── Sina: hq_str_sh600519="贵州茅台,1469.990,1469.000,1472.360,…", s_ for an index, rt_hk for a
// Hong Kong share, whose fields are the English name, the Chinese name, then open, previous close,
// high, low, last, change and percent ──
export function readSina(body) {
  const found = new Map();
  for (const line of String(body).split(';')) {
    const hk = line.match(/hq_str_rt_hk(\d{5})="([^"]*)"/i);
    if (hk) {
      const fields = hk[2].split(',');
      const price = usable(number(fields[6]), number(fields[3]));
      if (price) found.set(`rt_hk${hk[1]}`, { ...price, name: fields[1] || fields[0] || '' });
      continue;
    }
    const hit = line.match(/hq_str_(s_)?([a-z]{2}\d{6})="([^"]*)"/i);
    if (!hit) continue;
    const index = Boolean(hit[1]);
    const fields = hit[3].split(',');
    const price = index ? usable(number(fields[1]), null) : usable(number(fields[3]), number(fields[2]));
    if (price) found.set(`${index ? 's_' : ''}${hit[2].toLowerCase()}`, { ...price, name: fields[0] ?? '' });
  }
  return found;
}

// ── Eastmoney: data.diff[] with f1 decimals, f2 last, f3 percent, f4 change, f12 code, f13 market
// (1 Shanghai, 0 Shenzhen, 116 Hong Kong), f14 name, f18 previous close ──
export function readEastmoney(payload) {
  const found = new Map();
  for (const row of payload?.data?.diff ?? []) {
    const market = { 1: 'sh', 0: 'sz', 116: 'hk' }[row.f13];
    if (!market) continue;
    const code = String(row.f12 ?? '');
    if (market === 'hk' ? !/^\d{5}$/.test(code) : /^(4|8|92)/.test(code)) continue;
    const scale = 10 ** (number(row.f1) ?? 2);
    const last = number(row.f2);
    const prev = number(row.f18);
    const price = usable(last === null ? null : last / scale, prev === null ? null : prev / scale);
    if (!price) continue;
    found.set(market === 'hk' ? code : `${market}${code}`, { ...price, name: row.f14 ?? '' });
  }
  return found;
}

// ── The Taiwan exchange's own service: msgArray[] with c code, n name, z last, y previous close ──
export function readTaiwan(payload) {
  const found = new Map();
  for (const row of payload?.msgArray ?? []) {
    if (!row?.c) continue;
    const price = usable(number(row.z), number(row.y));
    if (!price) continue;
    found.set(`${row.ex === 'otc' ? 'TPEX' : 'TWSE'}:${row.c}`, { ...price, name: row.n ?? '' });
  }
  return found;
}

// ── Yahoo: spark.result[] with response[0].meta.regularMarketPrice and chartPreviousClose ──
const yahooName = (meta) => meta.shortName || meta.longName || '';

export function readYahoo(payload) {
  const found = new Map();
  for (const row of payload?.spark?.result ?? []) {
    const meta = row?.response?.[0]?.meta;
    if (!meta) continue;
    const price = usable(number(meta.regularMarketPrice), number(meta.chartPreviousClose) ?? number(meta.previousClose));
    if (!price) continue;
    found.set(row.symbol, { ...price, name: yahooName(meta) });
  }
  return found;
}

// ── Yahoo chart: the fallback of the spark endpoint ──
// The spark endpoint is refused on some networks while the chart endpoint of the same site answers,
// and the chart endpoint also carries the name of the symbol. Every market that Yahoo answers asks it
// after the spark endpoint.
export function readYahooChart(payload) {
  const found = new Map();
  const result = payload?.chart?.result?.[0];
  if (!result) return found;
  const meta = result.meta ?? {};
  const ticker = meta.symbol;
  if (!ticker) return found;
  const price = usable(number(meta.regularMarketPrice), number(meta.chartPreviousClose) ?? number(meta.previousClose));
  if (!price) return found;
  found.set(ticker, { ...price, name: yahooName(meta) });
  return found;
}

// ── Crypto: the exchange of the code answers first ──
// A watchlist imported from TradingView holds the exchange as the first half of the code, and a pair
// is quoted on the exchange it names: BYBIT:MNTUSDT is on Bybit, OKX:BTCUSDT on OKX. Binance and Gate
// answer after it, because the same pair is often there too and a network may reach one exchange of
// several. Every source is one request per pair, and an unknown pair is a null answer, not an error.
const pairWith = (ticker, separator) => splitCoinPair(ticker)?.join(separator) ?? null;

async function cryptoQuote(source, ticker, perp) {
  const pair = splitCoinPair(ticker);
  if (!pair) return null;
  const [base, quote] = pair;
  if (source === 'BINANCE') {
    const url = perp
      ? `https://fapi.binance.com/fapi/v1/ticker/24hr?symbol=${ticker}`
      : `https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${ticker}`;
    const row = await getJson(url).catch(() => null);
    if (!row) return null;
    return usable(number(row.lastPrice), number(row.prevClosePrice) ?? number(row.openPrice));
  }
  if (source === 'BYBIT') {
    const category = perp ? 'linear' : 'spot';
    const payload = await getJson(`https://api.bybit.com/v5/market/tickers?category=${category}&symbol=${ticker}`).catch(() => null);
    const row = payload?.result?.list?.[0];
    if (!row) return null;
    return usable(number(row.lastPrice), number(row.prevPrice24h));
  }
  if (source === 'OKX') {
    const instId = perp ? `${pairWith(ticker, '-')}-SWAP` : pairWith(ticker, '-');
    const payload = await getJson(`https://www.okx.com/api/v5/market/ticker?instId=${instId}`).catch(() => null);
    const row = payload?.data?.[0];
    if (!row) return null;
    return usable(number(row.last), number(row.open24h));
  }
  if (source === 'BITGET') {
    const url = perp
      ? `https://api.bitget.com/api/v2/mix/market/ticker?productType=USDT-FUTURES&symbol=${ticker}`
      : `https://api.bitget.com/api/v2/spot/market/tickers?symbol=${ticker}`;
    const payload = await getJson(url).catch(() => null);
    const row = payload?.data?.[0];
    if (!row) return null;
    return usable(number(row.lastPr), number(row.open) ?? number(row.open24h));
  }
  if (source === 'KUCOIN') {
    const payload = await getJson(`https://api.kucoin.com/api/v1/market/stats?symbol=${pairWith(ticker, '-')}`).catch(() => null);
    const row = payload?.data;
    if (!row) return null;
    const last = number(row.last);
    const rate = number(row.changeRate);
    return usable(last, last !== null && rate !== null ? last / (1 + rate) : null);
  }
  if (source === 'MEXC') {
    if (perp && quote === 'USDT') {
      const payload = await getJson(`https://contract.mexc.com/api/v1/contract/ticker?symbol=${base}_${quote}`).catch(() => null);
      return payload?.success ? usable(number(payload.data?.lastPrice), null) : null;
    }
    const row = await getJson(`https://api.mexc.com/api/v3/ticker/24hr?symbol=${ticker}`).catch(() => null);
    if (!row) return null;
    return usable(number(row.lastPrice), number(row.prevClosePrice) ?? number(row.openPrice));
  }
  if (source === 'GATE') {
    const url = perp && quote === 'USDT'
      ? `https://api.gateio.ws/api/v4/futures/usdt/tickers?contract=${base}_${quote}`
      : `https://api.gateio.ws/api/v4/spot/tickers?currency_pair=${base}_${quote}`;
    const payload = await getJson(url).catch(() => null);
    if (!payload) return null;
    const rows = [...readGate(payload, ticker).values()];
    return rows[0] ?? null;
  }
  return null;
}

const CRYPTO_SOURCES = ['BINANCE', 'BYBIT', 'OKX', 'BITGET', 'GATE', 'KUCOIN', 'MEXC'];

// ── Gate: the fallback of a coin when Binance is not reachable ──
// A spot ticker gives the last price and the change in percent, so the close before it is mixed out of
// the two. A contract gives the same as a spot pair on the futures host.
export function readGate(rows, key) {
  const found = new Map();
  for (const row of Array.isArray(rows) ? rows : [rows]) {
    const last = number(row?.last);
    const percent = number(row?.change_percentage);
    const prev = last !== null && percent !== null ? last / (1 + percent / 100) : null;
    const price = usable(last, prev);
    if (price && key) found.set(key, { ...price, name: '' });
  }
  return found;
}

// The 24-hour ticker of Binance and MEXC: lastPrice, and prevClosePrice or openPrice before it.
export function readBinance(rows) {
  const found = new Map();
  for (const row of Array.isArray(rows) ? rows : [rows]) {
    const price = usable(number(row?.lastPrice), number(row?.prevClosePrice) ?? number(row?.openPrice));
    if (price) found.set(row?.symbol, { ...price, name: '' });
  }
  return found;
}

// ── The readers, one per source, each asking for the codes of the symbols it was given ──
const readers = {
  async tencent(symbols) {
    const codes = symbols.map((symbol) => mainlandCode(symbol) ?? (hongKongCode(symbol) ? `r_hk${hongKongCode(symbol)}` : null));
    const found = new Map();
    for (const part of chunks(codes.filter(Boolean), CHUNK)) {
      const body = await getGbk(`https://qt.gtimg.cn/q=${part.join(',')}`);
      for (const [code, quote] of readTencent(body)) found.set(code, quote);
    }
    return found;
  },

  async sina(symbols) {
    const codes = symbols.map((symbol) => {
      const hk = hongKongCode(symbol);
      if (hk) return `rt_hk${hk}`;
      return mainlandCode(symbol);
    });
    const found = new Map();
    for (const part of chunks(codes.filter(Boolean), CHUNK)) {
      const body = await getGbk(`https://hq.sinajs.cn/list=${part.join(',')}`, 'https://finance.sina.com.cn/');
      for (const [code, quote] of readSina(body)) found.set(code, quote);
    }
    return found;
  },

  async eastmoney(symbols) {
    const ids = symbols.map((symbol) => {
      const hk = hongKongCode(symbol);
      if (hk) return `116.${hk}`;
      const [exchange, ticker = ''] = symbol.split(':');
      return `${exchange === 'SSE' ? 1 : 0}.${ticker}`;
    });
    const found = new Map();
    for (const part of chunks(ids, CHUNK)) {
      const query = new URLSearchParams({ fields: 'f1,f2,f3,f4,f12,f13,f14,f18', secids: part.join(',') });
      const payload = await getJson(`https://push2.eastmoney.com/api/qt/ulist.np/get?${query}`);
      for (const [code, quote] of readEastmoney(payload)) found.set(code, quote);
    }
    return found;
  },

  async taiwan(symbols) {
    // A four-digit code is listed or over-the-counter, and the code alone does not say which: both
    // exchanges are asked, and the row that answers says its own exchange.
    const codes = [];
    for (const symbol of symbols) {
      const code = tickerOf(symbol);
      const listed = symbol.startsWith('TPEX:') ? 'otc' : 'tse';
      codes.push(`${listed}_${code}.tw`, `${listed === 'tse' ? 'otc' : 'tse'}_${code}.tw`);
    }
    const found = new Map();
    for (const part of chunks([...new Set(codes)], 100)) {
      const query = new URLSearchParams({ ex_ch: part.join('|'), json: '1', delay: '0' });
      const payload = await getJson(`https://mis.twse.com.tw/stock/api/getStockInfo.jsp?${query}`);
      for (const [id, quote] of readTaiwan(payload)) found.set(id, quote);
    }
    return found;
  },

  async yahoo(symbols) {
    const tickers = symbols.map((symbol) => yahooKeyOf(symbol));
    const found = new Map();
    for (const part of chunks(tickers, 20)) {
      const query = new URLSearchParams({ symbols: part.join(','), range: '1d', interval: '1h' });
      const payload = await getJson(`https://query1.finance.yahoo.com/v7/finance/spark?${query}`);
      for (const [ticker, quote] of readYahoo(payload)) found.set(ticker, quote);
    }
    return found;
  },

  // The chart endpoint answers when the spark endpoint is refused on some networks, and it carries the
  // name of the symbol in the language that is asked for, so a US row is not left without a name.
  async yahooChart(symbols, options = {}) {
    const language = options.language ?? 'en';
    const tickers = [...new Set(symbols.map((symbol) => yahooKeyOf(symbol)))];
    const found = new Map();
    for (const part of chunks(tickers, 8)) {
      await Promise.all(
        part.map(async (ticker) => {
          const query = new URLSearchParams({ range: '1d', interval: '1d', language });
          const payload = await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?${query}`).catch(() => null);
          if (!payload) return;
          for (const [key, quote] of readYahooChart(payload)) found.set(key, quote);
        }),
      );
    }
    return found;
  },

  // A coin asks the exchange of its code first, then Binance, then Gate. One pair at a time, because
  // an exchange answers a pair or an error, and an unknown pair is a null answer.
  async crypto(symbols) {
    const found = new Map();
    const wanted = new Map();
    for (const symbol of symbols) {
      const ticker = tickerOf(symbol).replace(/\.P$/, '');
      const perp = isPerpetual(symbol);
      wanted.set(`${ticker}${perp ? '.P' : ''}`, { ticker, perp, first: exchangeOf(symbol).toUpperCase() });
    }
    const jobs = [...wanted.entries()].map(([key, { ticker, perp, first }]) => {
      const order = [first, ...CRYPTO_SOURCES.filter((source) => source !== first)];
      return (async () => {
        // The exchange of the code first, with Gate beside it: some pairs are absent from the named
        // exchange, or are refused there by the network, and waiting for every source in turn would
        // leave the row blank for half a minute. Gate is the broadest fallback, so it starts at once;
        // the named exchange still wins when it answers inside a short grace.
        const primary = cryptoQuote(first, ticker, perp);
        const gate = first === 'GATE' ? Promise.resolve(null) : cryptoQuote('GATE', ticker, perp);
        let timer = null;
        const grace = new Promise((resolve) => {
          timer = setTimeout(() => resolve(null), 1500);
        });
        const early = await Promise.race([primary, grace]);
        clearTimeout(timer);
        if (early) return [key, ticker, early];
        const fallback = await gate;
        if (fallback) return [key, ticker, fallback];
        for (const source of order.filter((name) => name !== 'GATE')) {
          const quote = await cryptoQuote(source, ticker, perp);
          if (quote) return [key, ticker, quote];
        }
        return null;
      })();
    });
    for (const part of chunks(jobs, 6)) {
      for (const hit of await Promise.all(part)) if (hit) found.set(hit[1], { ...hit[2], name: '' });
    }
    return found;
  },
};

// The order of the readers of a market. The key of each one says which code of the symbol it answers
// with: the mainland and Hong Kong readers write their own code, and the others keep the symbol or a
// Yahoo ticker.
const CHAINS = {
  cn: [['tencent', (symbol) => mainlandCode(symbol)], ['sina', (symbol) => mainlandCode(symbol)], ['eastmoney', (symbol) => null]],
  hk: [['tencent', (symbol) => (hongKongCode(symbol) ? `r_hk${hongKongCode(symbol)}` : null)], ['sina', (symbol) => (hongKongCode(symbol) ? `rt_hk${hongKongCode(symbol)}` : null)], ['eastmoney', (symbol) => null]],
  tw: [
    [
      'taiwan',
      (symbol) => [symbol, `${symbol.startsWith('TPEX:') ? 'TWSE' : 'TPEX'}:${tickerOf(symbol)}`],
    ],
  ],
  us: [['yahoo', (symbol) => yahooKeyOf(symbol)], ['yahooChart', (symbol) => yahooKeyOf(symbol)]],
  eu: [['yahoo', (symbol) => yahooKeyOf(symbol)], ['yahooChart', (symbol) => yahooKeyOf(symbol)]],
  kr: [['yahoo', (symbol) => yahooKeyOf(symbol)], ['yahooChart', (symbol) => yahooKeyOf(symbol)]],
  jp: [['yahoo', (symbol) => yahooKeyOf(symbol)], ['yahooChart', (symbol) => yahooKeyOf(symbol)]],
  index: [['yahoo', (symbol) => yahooKeyOf(symbol)], ['yahooChart', (symbol) => yahooKeyOf(symbol)]],
  fx: [['yahoo', (symbol) => yahooKeyOf(symbol)], ['yahooChart', (symbol) => yahooKeyOf(symbol)]],
  future: [['yahoo', (symbol) => yahooKeyOf(symbol)], ['yahooChart', (symbol) => yahooKeyOf(symbol)]],
  coin: [['crypto', (symbol) => tickerOf(symbol).replace(/\.P$/, '')]],
};

export const SOURCE_NAME = {
  tencent: 'Tencent',
  sina: 'Sina',
  eastmoney: 'Eastmoney',
  taiwan: 'TWSE MIS',
  yahoo: 'Yahoo',
  yahooChart: 'Yahoo',
  crypto: 'Crypto',
};

// The prices of the symbols, and a line for each market that says which readers answered. A reader
// that throws is reported and the next one tries the symbols that are still missing.
export async function pricesOf(symbols, options = {}) {
  const byMarket = new Map();
  for (const symbol of symbols) {
    const market = marketOf(symbol);
    if (!market || !CHAINS[market]) continue;
    if (!byMarket.has(market)) byMarket.set(market, []);
    byMarket.get(market).push(symbol);
  }

  const prices = new Map();
  const trace = [];
  await Promise.all(
    [...byMarket].map(async ([market, list]) => {
      const used = [];
      const errors = [];
      for (const [source, keyOf] of CHAINS[market]) {
        const wanted = list.filter((symbol) => !prices.has(symbol));
        if (wanted.length === 0) break;
        try {
          const answer = await readers[source](wanted, options);
          let hits = 0;
          for (const symbol of wanted) {
            // The mainland and Hong Kong readers answer with a code, Eastmoney also with one, and a
            // Taiwan code answers on either exchange: a key is one name or a list of names.
            const key = keyOf(symbol);
            const keys = key === null || key === undefined ? [eastmoneyKey(symbol)] : [].concat(key);
            const quote = keys.map((one) => answer.get(one)).find(Boolean);
            if (!quote) continue;
            prices.set(symbol, quote);
            hits += 1;
          }
          if (hits > 0) used.push(SOURCE_NAME[source]);
        } catch (error) {
          errors.push(`${SOURCE_NAME[source]}: ${error.message}`);
        }
      }
      trace.push({ market, source: used.join(' + ') || null, errors });
    }),
  );
  return { prices, trace };
}

function eastmoneyKey(symbol) {
  const hk = hongKongCode(symbol);
  if (hk) return hk;
  const code = mainlandCode(symbol);
  return code ?? null;
}

// ── the pre-market and after-hours price of a US share ──
// The spark endpoint answers the last trade of a session, so the intraday chart of the day is read for
// the last price inside the pre-market or the after-hours window: a price of the regular session that
// came after the window would be shown as an extended one otherwise.
export async function extendedOf(symbols) {
  const found = new Map();
  const tickers = symbols.filter((symbol) => marketOf(symbol) === 'us').map((symbol) => [symbol, yahooKeyOf(symbol)]);
  for (const [symbol, ticker] of tickers) {
    try {
      const query = new URLSearchParams({ range: '1d', interval: '60m', includePrePost: 'true' });
      const payload = await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?${query}`);
      const result = payload?.chart?.result?.[0];
      if (!result) continue;
      const periods = result.meta?.currentTradingPeriod ?? {};
      const stamps = Array.isArray(result.timestamp) ? result.timestamp : [];
      const closes = Array.isArray(result.indicators?.quote?.[0]?.close) ? result.indicators.quote[0].close : [];
      const quote = { last: null, session: null, time: null };
      stamps.forEach((stamp, at) => {
        const close = number(closes[at]);
        if (close === null || close <= 0) return;
        const session = ['pre', 'regular', 'post'].find((name) => periods[name] && stamp >= periods[name].start && stamp < periods[name].end);
        if (!session) return;
        const seconds = Number(stamp) * 1000;
        if (quote.time === null || seconds > quote.time) {
          quote.last = close;
          quote.session = session;
          quote.time = seconds;
        }
      });
      if (quote.last !== null) found.set(symbol, quote);
    } catch {
      // The extended price is an extra: a failure leaves the regular price in place.
    }
  }
  return found;
}

// A change against the previous close, as the panel shows it: null when the source gave no close.
export function changeOf(quote) {
  if (!quote || quote.prev === null) return { change: null, percent: null };
  const change = quote.last - quote.prev;
  return { change, percent: quote.prev === 0 ? null : (change / quote.prev) * 100 };
}

export const priceText = (value, symbol) =>
  value === null || value === undefined ? '—' : value.toFixed(decimalsOf(symbol));
