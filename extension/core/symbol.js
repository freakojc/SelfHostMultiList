// What a listed thing is, in this project's own terms.
//
// A Symbol is written as "EXCHANGE:TICKER", the form that a TradingView address uses, for example
// SSE:600519, HKEX:700 or BINANCE:BTCUSDT. The exchange half decides which price source answers.
//
//   SSE, SZSE      mainland China, quoted as sh600519 and sz000001
//   HKEX           Hong Kong, five digits with a leading zero, quoted as r_hk00700
//   TWSE, TPEX     Taiwan, four digits, quoted through the Taiwan exchange's own service
//   NASDAQ, NYSE, AMEX, CBOE, LSE, XETR, EURONEXT, MIL, BME, SIX, OMXSTO, OMXCOP, OMXHEX, OSL,
//   VIE, GPW, KRX, TSE
//                  the other exchanges that Yahoo or the exchange itself answers for
//   BINANCE and the other crypto exchanges
//                  a pair, quoted from the exchange's public interface
//   TVC, SP, CBOE, INDEX, FX, FX_IDC, OANDA, CME, SGX, ICE, HSI, STOXX, FTSE, CBOEFTSE
//                  an index, a currency pair or a future
//
// The Beijing exchange is not here: TradingView has no page for it, and BSE: is Bombay there, so a
// Beijing code would open the wrong page.

export const ALL_TABS = 'all';

const MARKETS = {
  SSE: 'cn',
  SZSE: 'cn',
  HKEX: 'hk',
  TWSE: 'tw',
  TPEX: 'tw',
  NASDAQ: 'us',
  NYSE: 'us',
  AMEX: 'us',
  CBOE: 'us',
  LSE: 'eu',
  XETR: 'eu',
  EURONEXT: 'eu',
  MIL: 'eu',
  BME: 'eu',
  SIX: 'eu',
  OMXSTO: 'eu',
  OMXCOP: 'eu',
  OMXHEX: 'eu',
  OSL: 'eu',
  VIE: 'eu',
  GPW: 'eu',
  KRX: 'kr',
  TSE: 'jp',
  BINANCE: 'coin',
  BYBIT: 'coin',
  OKX: 'coin',
  BITGET: 'coin',
  GATE: 'coin',
  KUCOIN: 'coin',
  MEXC: 'coin',
};

// A market that a source answers for. The others are lists that can hold a symbol with no price.
const PRICED = new Set(['cn', 'hk', 'tw', 'us', 'eu', 'kr', 'jp', 'coin', 'index', 'fx', 'future']);

const INDEX_EXCHANGES = new Set(['TVC', 'SP', 'INDEX', 'HSI', 'STOXX', 'FTSE', 'CBOEFTSE', 'ICE']);
const FOREX_EXCHANGES = new Set(['FX', 'FX_IDC', 'OANDA', 'SAXO', 'PEPPERSTONE', 'CAPITALCOM', 'FOREXCOM']);
// Brokers that quote currencies, metals and indices, and that the panel shows with the Yahoo rate.
// The futures exchanges are here for their continuous contract: NYMEX:CL1! is the front month of WTI,
// and Yahoo names the same quote CL=F.
const BROKERS = new Set([
  ...FOREX_EXCHANGES,
  'CME',
  'SGX',
  'NYMEX',
  'COMEX',
  'CBOT',
  'ICEUS',
  'ICEEUR',
  'NYBOT',
]);

// A commodity CFD has a readable TradingView code, not the code of a futures exchange: the WTI crude
// contract is TVC:USOIL or CAPITALCOM:USOIL, and the same quote on Yahoo is CL=F. This is the bridge,
// and it is used before the exchange rules, because TVC is otherwise an index exchange and CAPITALCOM
// otherwise a forex broker. Only the exchanges below are matched, so NASDAQ:GOLD stays a share.
export const COMMODITY_FUTURES = Object.freeze({
  USOIL: 'CL=F',
  WTI: 'CL=F',
  CRUDEOIL: 'CL=F',
  OIL: 'CL=F',
  UKOIL: 'BZ=F',
  BRENT: 'BZ=F',
  GOLD: 'GC=F',
  XAU: 'GC=F',
  XAUUSD: 'GC=F',
  SILVER: 'SI=F',
  XAG: 'SI=F',
  XAGUSD: 'SI=F',
  COPPER: 'HG=F',
  NATGAS: 'NG=F',
  NATURALGAS: 'NG=F',
  PLATINUM: 'PL=F',
  XPTUSD: 'PL=F',
  PALLADIUM: 'PA=F',
  XPDUSD: 'PA=F',
  ALUMINUM: 'ALI=F',
  CORN: 'ZC=F',
  WHEAT: 'ZW=F',
  SOYBEAN: 'ZS=F',
  SOYBEANS: 'ZS=F',
  SOYBEANOIL: 'ZL=F',
  SOYBEANMEAL: 'ZM=F',
  RICE: 'ZR=F',
  OATS: 'ZO=F',
  SUGAR: 'SB=F',
  COFFEE: 'KC=F',
  COCOA: 'CC=F',
  COTTON: 'CT=F',
  ORANGEJUICE: 'OJ=F',
  LIVECATTLE: 'LE=F',
  LEANHOGS: 'HE=F',
  FEEDERCATTLE: 'GF=F',
  HEATINGOIL: 'HO=F',
  GASOLINE: 'RB=F',
  RBOBGASOLINE: 'RB=F',
  LUMBER: 'LBR=F',
  // A continuous contract whose Yahoo code is not the exchange ticker.
  'BRN1!': 'BZ=F',
  'UKOIL1!': 'BZ=F',
  'WTI1!': 'CL=F',
  'LBR1!': 'LBR=F',
});

const COMMODITY_EXCHANGES = new Set([
  'TVC',
  ...FOREX_EXCHANGES,
  'FXCM',
  'IG',
  'CMCMARKETS',
  'CMC',
  'BLACKBULL',
  'CFI',
  'SKILLING',
  'VANTAGE',
  'WHSELFINVEST',
  'STONEXTRADING',
  'TRADENATION',
  'TICKMILL',
  'VELOCITYTRADE',
  'GBEBROKERS',
  'CXM',
  'NYMEX',
  'COMEX',
  'CBOT',
  'ICEUS',
  'ICEEUR',
  'NYBOT',
]);

// These codes name a commodity on every exchange that a reader may have picked, including the
// NASDAQ:USOIL that an early search guess wrote. They are not share tickers of a supported exchange,
// so the alias is safe; GOLD is deliberately absent because NASDAQ:GOLD is Barrick Gold.
const COMMODITY_ANYWHERE = new Set([
  'USOIL',
  'UKOIL',
  'WTI',
  'BRENT',
  'NATGAS',
  'NATURALGAS',
  'XAG',
  'XAUUSD',
  'XAGUSD',
  'XPTUSD',
  'XPDUSD',
  'SILVER',
  'COPPER',
  'PLATINUM',
  'PALLADIUM',
  'CORN',
  'WHEAT',
  'SOYBEAN',
  'SOYBEANS',
  'SUGAR',
  'COFFEE',
  'COCOA',
  'COTTON',
  'ORANGEJUICE',
  'LIVECATTLE',
  'LEANHOGS',
  'FEEDERCATTLE',
  'HEATINGOIL',
  'GASOLINE',
  'RBOBGASOLINE',
  'ALUMINUM',
  'LUMBER',
]);

// The Yahoo code of a commodity, or null when the code is not one of the aliases above.
export function commodityYahooOf(symbol) {
  const [exchange, ticker = ''] = String(symbol).split(':');
  if (COMMODITY_ANYWHERE.has(ticker)) return COMMODITY_FUTURES[ticker] ?? null;
  if (!COMMODITY_EXCHANGES.has(exchange)) return null;
  return COMMODITY_FUTURES[ticker] ?? null;
}

const CURRENCIES = new Set(
  'USD EUR JPY GBP AUD NZD CAD CHF CNY CNH HKD TWD KRW SGD INR THB MYR IDR PHP VND SEK NOK DKK PLN CZK HUF TRY ZAR MXN BRL RUB ILS SAR AED'.split(
    ' ',
  ),
);

// The pair of a coin: the longest quote currency first, so BTCUSDT is not BTCU and SDT.
const COIN_QUOTES = 'FDUSD USDT USDC USDE USD1 USD DAI BTC ETH BNB EUR TRY BRL'.split(' ');

// TradingView writes a Hong Kong code without its leading zeros, and a mainland code as it is.
const mainlandPrefix = { SSE: 'sh', SZSE: 'sz' };
const mainlandExchange = { sh: 'SSE', sz: 'SZSE' };

export function exchangeOf(symbol) {
  return String(symbol).split(':')[0] ?? '';
}

export function tickerOf(symbol) {
  const text = String(symbol);
  const at = text.indexOf(':');
  return at === -1 ? text : text.slice(at + 1);
}

export function marketOf(symbol) {
  const [exchange, ticker = ''] = String(symbol).split(':');
  // A commodity alias is a quoted future wherever its CFD code is written.
  if (commodityYahooOf(symbol)) return 'future';
  const known = MARKETS[exchange];
  if (known) return known;
  if (INDEX_EXCHANGES.has(exchange)) return 'index';
  if (BROKERS.has(exchange)) {
    if (isCoinPair(ticker)) return 'coin';
    if (/^[A-Z0-9]+1!$/.test(ticker)) return 'future';
    // A broker quotes currencies, metals and indices: on a forex broker the quote is a rate, and on a
    // futures exchange a currency is a contract.
    if (FOREX_EXCHANGES.has(exchange)) return 'fx';
    return isCurrencyPair(ticker) ? 'future' : 'index';
  }
  // A pair of coins is a pair on every exchange, including the many crypto exchanges that this panel
  // does not list by name: a watchlist imported from TradingView can hold COINBASE:BTCUSD as easily as
  // BINANCE:BTCUSDT, and the price of the pair is still read from a public source.
  if (isCoinPair(ticker)) return 'coin';
  return null;
}

export const isPriced = (symbol) => PRICED.has(marketOf(symbol));

// BTCUSDT is a pair; BTCUSDT.P is the perpetual contract of the same pair.
export const isPerpetual = (symbol) => tickerOf(symbol).endsWith('.P');

export function splitCoinPair(ticker) {
  const clean = ticker.replace(/\.P$/, '');
  for (const quote of COIN_QUOTES) {
    if (clean.length > quote.length && clean.endsWith(quote)) return [clean.slice(0, -quote.length), quote];
  }
  return null;
}

function isCoinPair(ticker) {
  return Boolean(splitCoinPair(ticker));
}

export function isCurrencyPair(ticker) {
  if (ticker.length !== 6) return false;
  const base = ticker.slice(0, 3);
  const quote = ticker.slice(3);
  if (!/^[A-Z]{3}$/.test(base) || !/^[A-Z]{3}$/.test(quote)) return false;
  if (base === quote) return false;
  return CURRENCIES.has(base) && CURRENCIES.has(quote);
}

// The code that the mainland sources write: sh600519, sz000001.
export function mainlandCode(symbol) {
  const [exchange, ticker = ''] = String(symbol).split(':');
  return mainlandPrefix[exchange] ? `${mainlandPrefix[exchange]}${ticker}` : null;
}

// The code that the Hong Kong sources write: 00700. The id itself drops the zeros.
export function hongKongCode(symbol) {
  const [exchange, ticker = ''] = String(symbol).split(':');
  if (exchange !== 'HKEX' || !/^\d{1,5}$/.test(ticker)) return null;
  return String(Number(ticker)).padStart(5, '0');
}

// SSE:600519 gives 600519, and 600519 gives SSE:600519. The run of the numbers decides the exchange:
// 5, 6 and 9 are Shanghai (5 is a fund, 9 a B share), 0, 1, 2 and 3 are Shenzhen (1 is a fund, 2 a
// B share), and 4, 8 and 920 are Beijing, which this panel does not offer.
export function mainlandExchangeOf(code) {
  if (!/^\d{6}$/.test(code)) return null;
  if (/^(4|8|92)/.test(code)) return null;
  return /^(5|6|9)/.test(code) ? 'SSE' : 'SZSE';
}

export function hongKongSymbol(code) {
  const digits = String(code).match(/^\d{1,5}$/);
  return digits ? `HKEX:${Number(digits[0])}` : null;
}

export function mainlandSymbol(code) {
  const exchange = mainlandExchangeOf(code);
  return exchange ? `${exchange}:${code}` : null;
}

// The Yahoo ticker of a symbol, which its price source needs. A European share is asked for with its
// own exchange suffix, and a mainland one with .SS or .SZ.
export function yahooTicker(symbol) {
  const [exchange, ticker = ''] = String(symbol).split(':');
  if (exchange === 'SSE') return `${ticker}.SS`;
  if (exchange === 'SZSE') return `${ticker}.SZ`;
  if (exchange === 'NASDAQ' || exchange === 'NYSE' || exchange === 'AMEX' || exchange === 'CBOE') return ticker.replaceAll('.', '-');
  if (exchange === 'TSE') return `${ticker}.T`;
  if (exchange === 'KRX') return `${ticker}.KS`;
  if (exchange === 'HKEX') return `${hongKongCode(symbol)}.HK`;
  const suffix = { LSE: 'L', XETR: 'DE', MIL: 'MI', BME: 'MC', SIX: 'SW', OMXSTO: 'ST', OMXCOP: 'CO', OMXHEX: 'HE', OSL: 'OL', VIE: 'VI', GPW: 'WA' }[exchange];
  if (suffix) return `${ticker.replaceAll('_', '-')}.${suffix}`;
  if (exchange === 'EURONEXT') return `${ticker}.PA`;
  return ticker;
}

// How many decimals the price of a symbol is shown with: a currency pair moves in the fourth, a
// mainland fund and a Hong Kong share in the third.
export function decimalsOf(symbol) {
  const market = marketOf(symbol);
  if (market === 'fx' || market === 'future') return 4;
  if (market === 'hk') return 3;
  if (market === 'cn' && /^(5|1)/.test(tickerOf(symbol))) return 3;
  return 2;
}

// A row shows its exchange when the code alone would read like another market: a mainland code can be
// Shanghai or Shenzhen, a Hong Kong code reads like a Taiwan one, and a coin is on many exchanges.
export function needsExchange(symbol) {
  const market = marketOf(symbol);
  if (market === null) return true;
  if (market === 'cn' || market === 'hk') return true;
  if (market === 'coin') return exchangeOf(symbol) !== 'BINANCE';
  return false;
}

// Reads what a user typed. Returns { symbol, market } or null, so a typo is answered with a message
// rather than a broken row. The forms that a user types, from the most common:
//   600519 (mainland), 00700 (Hong Kong), 2330 (Taiwan), AAPL (US), 7203.T, 0700.HK, 600519.SS,
//   XETR:IFX, BINANCE:BTCUSDT, BTCUSDT
export function readSymbol(raw) {
  const code = String(raw ?? '').trim().toUpperCase();
  if (!code) return null;

  const colon = code.indexOf(':');
  if (colon > 0 && /^[A-Z_]+$/.test(code.slice(0, colon)) && /^[A-Z0-9._!&-]+$/.test(code.slice(colon + 1))) {
    const symbol = code;
    const market = marketOf(symbol);
    return isPriced(symbol) || market !== null ? { symbol, market } : null;
  }

  const dotted = code.match(/^([A-Z0-9][A-Z0-9^=-]*)\.([A-Z]{1,3})$/);
  if (dotted) {
    const base = dotted[1];
    const suffix = dotted[2];
    const exchange = { SS: 'SSE', SZ: 'SZSE', HK: 'HKEX', T: 'TSE', L: 'LSE', DE: 'XETR', PA: 'EURONEXT', AS: 'EURONEXT', MI: 'MIL', MC: 'BME', SW: 'SIX', ST: 'OMXSTO', CO: 'OMXCOP', HE: 'OMXHEX', OL: 'OSL', VI: 'VIE', WA: 'GPW', KS: 'KRX', KQ: 'KRX' }[suffix];
    // A dot that is not a market suffix is part of the ticker itself, as in BRK.B.
    if (exchange === 'HKEX') return { symbol: hongKongSymbol(base), market: 'hk' };
    if (exchange === 'KRX') return { symbol: `KRX:${base}`, market: 'kr' };
    if (exchange) return { symbol: `${exchange}:${base.replaceAll('-', '.')}`, market: MARKETS[exchange] };
  }

  if (/^\d{6}$/.test(code)) {
    const symbol = mainlandSymbol(code);
    return symbol ? { symbol, market: 'cn' } : null;
  }
  if (/^\d{4,6}[A-Z]?$/.test(code)) {
    if (/^0\d{4}$/.test(code)) return { market: 'hk', symbol: hongKongSymbol(code) };
    return { market: 'tw', symbol: `TWSE:${code}` };
  }
  // A few commodity names are unambiguous, and their TradingView page is the CFD that a reader knows.
  const commodity = {
    USOIL: 'TVC:USOIL',
    UKOIL: 'TVC:UKOIL',
    WTI: 'NYMEX:CL1!',
    BRENT: 'ICEEUR:BRN1!',
    XAUUSD: 'OANDA:XAUUSD',
    XAGUSD: 'OANDA:XAGUSD',
    XPTUSD: 'OANDA:XPTUSD',
    XPDUSD: 'OANDA:XPDUSD',
  }[code];
  if (commodity) return { market: 'future', symbol: commodity };
  const pair = splitCoinPair(code);
  if (pair) return { market: 'coin', symbol: `BINANCE:${code}` };
  if (/^[A-Z][A-Z.\-]{0,6}$/.test(code)) {
    const symbol = `NASDAQ:${code.replaceAll('-', '.')}`;
    return { market: marketOf(symbol) ?? 'us', symbol };
  }
  return null;
}
