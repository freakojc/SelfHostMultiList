// Where a name becomes a code.
//
// A code is exact and needs no search; a name is not. Three indexes answer a name here:
//
//   a coin        this project's own list of the coins that people look up, with the Chinese and the
//                 English name of each, because no public interface of the exchanges searches them
//   a Taiwan      the open data of the two exchanges of Taiwan, which lists every company with its
//   company       code, its short name, its full name and its English name
//   anything      the search box of Eastmoney, which answers a mainland, a Hong Kong, a US, a
//   else          Japanese, a Korean and a European name in one request
//
// The Taiwan list is a megabyte, so it is kept for a week and read from storage: a search after the
// first one costs nothing. An index that does not answer is skipped, and the other two still answer.

import { mainlandSymbol, marketOf, readSymbol, splitCoinPair } from './symbol.js';
import { currentLanguage } from './words.js';

const TIMEOUT_MS = 12_000;
export const MAX_RESULTS = 12;

// ── Eastmoney: one request answers every market ──
const SEARCH_URL = 'https://searchapi.eastmoney.com/api/suggest/get';
// The token of the public search box of the site. It is the same for every visitor, and it is not a
// key of an account.
const SEARCH_TOKEN = 'D43BF722C8E33BDC906FB84D85E326E8';

// The market number of a row, and the exchange that TradingView names the same way.
const EXCHANGE_OF = {
  0: 'SZSE',
  1: 'SSE',
  116: 'HKEX',
  105: 'NASDAQ',
  106: 'NYSE',
  107: 'AMEX',
  176: 'TSE',
  177: 'KRX',
  185: 'XETR',
  186: 'EURONEXT',
};

// A row is a share, a fund or an index of a market that this panel can open. A bond, a warrant and a
// note of a company have no page of their own.
const CLASSES = new Set(['AStock', 'Fund', 'Index', 'UsStock', 'HK', 'JPX', 'KRX', 'XETR', 'XPAR']);
const US_NOTE = /^[A-Z]{2,6}\d{2}$/;
const HK_SHARE = /^0\d{4}$/;

const searchUrl = (query) => `${SEARCH_URL}?input=${encodeURIComponent(query)}&type=14&count=20&token=${SEARCH_TOKEN}`;

// The code of a row that a click can open, or null. The range of a mainland code decides its
// exchange, because Eastmoney lists the index 000001 on Shanghai and the share 000001 on Shenzhen
// under the same number.
function idOfRow(exchange, code, kind) {
  if (exchange === 'SSE' || exchange === 'SZSE') {
    if (!/^\d{6}$/.test(code)) return null;
    if (kind === 'Index') return `${exchange}:${code}`;
    return mainlandSymbol(code);
  }
  if (exchange === 'HKEX') return HK_SHARE.test(code) ? `HKEX:${Number(code)}` : null;
  if (exchange === 'TSE') return /^\d[0-9A-Z]{3}$/.test(code) ? `TSE:${code}` : null;
  if (exchange === 'KRX') return /^\d{5,6}$/.test(code) ? `KRX:${code}` : null;
  if (exchange === 'NASDAQ' || exchange === 'NYSE' || exchange === 'AMEX') {
    return /^[A-Z][A-Z.]{0,6}$/.test(code) && !US_NOTE.test(code) ? `${exchange}:${code}` : null;
  }
  return /^[A-Z0-9]{1,6}$/.test(code) ? `${exchange}:${code}` : null;
}

// Reads the answer of the search box. A row that repeats a code already found is dropped, so the
// same company listed in two classes is shown once.
export function searchResults(payload) {
  const rows = payload?.QuotationCodeTable?.Data;
  if (!Array.isArray(rows)) return [];
  const found = new Map();
  for (const item of rows) {
    const exchange = EXCHANGE_OF[String(item?.MktNum ?? '')];
    if (!exchange) continue;
    if (!CLASSES.has(String(item?.Classify ?? ''))) continue;
    const code = String(item?.Code ?? '').trim().toUpperCase();
    const id = idOfRow(exchange, code, String(item?.Classify ?? ''));
    if (!id || !marketOf(id)) continue;
    if (found.has(id)) continue;
    found.set(id, { id, name: String(item?.Name ?? '').trim() });
  }
  return [...found.values()];
}

// ── Taiwan: the listings of the two exchanges ──
const TAIWAN_SOURCES = [
  { market: 'TWSE', url: 'https://openapi.twse.com.tw/v1/opendata/t187ap03_L', read: readTwseListing },
  { market: 'TPEX', url: 'https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap03_O', read: readTpexListing },
];

const TAIWAN_CODE = /^\d{4,6}$/;
const clean = (value) => {
  const text = (value ?? '').toString().replace(/\s+/g, ' ').trim();
  return text === '－' || text === '-' ? '' : text;
};

// A company is kept with four names, because a Taiwanese user types the short name and a reader of
// the English news types the English one.
const company = (code, short, full, english) => ({
  code: clean(code),
  name: clean(short) || clean(full),
  full: clean(full),
  english: clean(english),
});

const companies = (rows) => rows.filter((row) => TAIWAN_CODE.test(row.code) && row.name !== '');

// 公司代號 2330, 公司簡稱 台積電, 公司名稱 台灣積體電路製造股份有限公司, 英文簡稱 TSMC.
export function readTwseListing(payload) {
  if (!Array.isArray(payload)) return [];
  return companies(payload.map((item) => company(item['公司代號'], item['公司簡稱'], item['公司名稱'], item['英文簡稱'])));
}

// SecuritiesCompanyCode 1240, CompanyAbbreviation 茂生農經, CompanyName 茂生農經股份有限公司, Symbol MORNSUN.
export function readTpexListing(payload) {
  if (!Array.isArray(payload)) return [];
  return companies(payload.map((item) => company(item.SecuritiesCompanyCode, item.CompanyAbbreviation, item.CompanyName, item.Symbol)));
}

const TAIWAN_KEY = 'shm:tw-list';
const TAIWAN_KEEP_MS = 7 * 24 * 60 * 60 * 1000;
const TAIWAN_VERSION = 1;

const taiwanEntry = (market, row) => ({ id: `${market}:${row.code}`, code: row.code, name: row.name, full: row.full, english: row.english });

async function getJson(url) {
  const options = { credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT_MS) };
  const answer = await fetch(url, options);
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
  return answer.json();
}

// The stored companies of both exchanges. A source that fails keeps the copy of the last week, so a
// network that cannot reach the Taiwan exchange still searches what it found before.
async function taiwanList() {
  let stored = null;
  try {
    const answer = await chrome.storage.local.get(TAIWAN_KEY);
    stored = answer?.[TAIWAN_KEY] ?? null;
  } catch {
    stored = null;
  }
  if (stored?.version === TAIWAN_VERSION && Array.isArray(stored.entries) && Date.now() - stored.at < TAIWAN_KEEP_MS) {
    return stored.entries;
  }

  const fresh = await Promise.allSettled(
    TAIWAN_SOURCES.map(async (source) => taiwanEntriesOf(source, await getJson(source.url))),
  );
  const entries = [];
  let changed = false;
  const kept = Array.isArray(stored?.entries) ? stored.entries : [];
  fresh.forEach((answer, at) => {
    const market = TAIWAN_SOURCES[at].market;
    if (answer.status === 'fulfilled' && answer.value.length > 0) {
      entries.push(...answer.value);
      changed = true;
    } else {
      entries.push(...kept.filter((entry) => entry.id.startsWith(`${market}:`)));
    }
  });
  if (entries.length > 0) {
    const next = { version: TAIWAN_VERSION, at: Date.now(), entries };
    if (changed || !stored) await chrome.storage.local.set({ [TAIWAN_KEY]: next }).catch(() => {});
  }
  return entries;
}

const taiwanEntriesOf = (source, payload) => source.read(payload).map((row) => taiwanEntry(source.market, row));

// ── the coins that people look up ──
// [pair base, simplified name, traditional name, English name]
const COINS = [
  ['BTC', '比特币', '比特幣', 'Bitcoin'],
  ['ETH', '以太坊', '以太坊', 'Ethereum'],
  ['SOL', '索拉纳', '索拉納', 'Solana'],
  ['BNB', '币安币', '幣安幣', 'BNB'],
  ['XRP', '瑞波币', '瑞波幣', 'XRP'],
  ['DOGE', '狗狗币', '狗狗幣', 'Dogecoin'],
  ['ADA', '艾达币', '艾達幣', 'Cardano'],
  ['TON', '托纳币', '托納幣', 'Toncoin'],
  ['TRX', '波场', '波場', 'TRON'],
  ['AVAX', '雪崩', '雪崩', 'Avalanche'],
  ['LINK', '链环', '鏈環', 'Chainlink'],
  ['DOT', '波卡', '波卡', 'Polkadot'],
  ['LTC', '莱特币', '萊特幣', 'Litecoin'],
  ['BCH', '比特现金', '比特現金', 'Bitcoin Cash'],
  ['SHIB', '柴犬币', '柴犬幣', 'Shiba Inu'],
  ['SUI', '水币', '水幣', 'Sui'],
  ['APT', '阿普托斯', '阿普托斯', 'Aptos'],
  ['ARB', '阿比特伦', '阿比特倫', 'Arbitrum'],
  ['OP', '乐观', '樂觀', 'Optimism'],
  ['PEPE', '佩佩', '佩佩', 'Pepe'],
  ['WIF', '戴帽狗', '戴帽狗', 'dogwifhat'],
  ['HYPE', '海普', '海普', 'Hyperliquid'],
  ['ENA', '伊瑟纳', '伊瑟納', 'Ethena'],
];

const NAME_COLUMN = { 'zh-CN': 1, 'zh-TW': 2, en: 3 };

const coinRow = (coin) => ({
  id: `BINANCE:${coin[0]}USDT`,
  name: coin[NAME_COLUMN[currentLanguage()] ?? 1],
});

// A coin is found by its English name, its Chinese name in either form, or its pair base. The search
// is a prefix of a name, because a half-typed name is the usual state of a search box.
export function coinResults(query) {
  const asked = String(query ?? '').trim();
  if (!asked) return [];
  const lower = asked.toLowerCase();
  const upper = asked.toUpperCase().replace(/\/.*$/, '');
  return COINS.filter((coin) =>
    [coin[0], coin[1], coin[2], coin[3]].some((name) => name.toLowerCase().startsWith(lower) || name.toLowerCase() === lower) || coin[0] === upper,
  ).map(coinRow);
}

// The name of a coin, from the pair of its id. Binance answers a price without a name, so a row of a
// coin would otherwise stand blank: the pair of a coin in this list is named by this table, and the
// pair of one that is not is shown as the pair itself.
export function coinNameOf(symbol) {
  if (marketOf(symbol) !== 'coin') return '';
  const pair = splitCoinPair(String(symbol).split(':')[1] ?? '');
  if (!pair) return '';
  const coin = COINS.find((item) => item[0] === pair[0]);
  return coin ? coin[NAME_COLUMN[currentLanguage()] ?? 1] : `${pair[0]}/${pair[1]}`;
}

// ── the three indexes together ──
// A name is written as a search box writes it, and a code is written as an exchange writes it: a bare
// run of letters could be a ticker or a name, so it is searched as well as guessed. The guess is kept
// for a word in upper case, which is how a ticker is written, and never for a word in lower case.
const BARE_WORD = /^[A-Za-z][A-Za-z.-]{0,6}$/;
const TICKER = /^[A-Z][A-Z.\-]{0,6}$/;

// One row for each code. A guess that the search box also answered keeps the name it was given.
function unique(rows) {
  const map = new Map();
  for (const row of rows) {
    const had = map.get(row.id);
    map.set(row.id, had ? { ...had, name: had.name || row.name } : row);
  }
  return [...map.values()];
}

// Ranks what the indexes said: the code that was typed, then a coin, then the exact name, then a name
// that starts with the query, and the rest after it.
const coinOf = (id) => {
  const pair = splitCoinPair(String(id).split(':')[1] ?? '');
  return pair ? COINS.find((item) => item[0] === pair[0]) ?? null : null;
};

const namesCoin = (id, lower) => {
  const coin = coinOf(id);
  return coin ? [coin[1], coin[2], coin[3]].some((name) => name.toLowerCase().startsWith(lower)) : false;
};

function ranked(rows, query) {
  const asked = String(query ?? '').trim();
  const lower = asked.toLowerCase();
  const upper = asked.toUpperCase();
  const rankOf = (row) => {
    const ticker = row.id.split(':')[1];
    // A ticker that a search engine named is a real answer; a bare guess has no name and waits.
    if (ticker === upper && row.name !== '') return 0;
    // A coin is what a coin search is about, even when a fund of another market has the word in its
    // name.
    if (marketOf(row.id) === 'coin' && namesCoin(row.id, lower)) return 1;
    if (row.name === asked) return 2;
    if (row.name.startsWith(asked)) return 3;
    if (row.name.toLowerCase().startsWith(lower)) return 4;
    if (row.name.includes(asked)) return 5;
    return 6;
  };
  return rows.map((row, at) => ({ row, at, rank: rankOf(row) })).sort((a, b) => a.rank - b.rank || a.at - b.at).map(({ row }) => row);
}

const matchedCompany = (entry, asked, lower) =>
  entry.code.startsWith(asked) ||
  entry.name === asked ||
  entry.name.startsWith(asked) ||
  entry.name.includes(asked) ||
  entry.full.includes(asked) ||
  entry.english.toLowerCase().includes(lower);

// A search answers: a code that is written in a form of its own, without a request; a coin by its
// name; a Taiwan company by its code, short name, full name or English name; the search box of
// Eastmoney; and, for a bare word, the US ticker that the word could be, so a search with no network
// still adds AAPL.
export async function findSymbols(query) {
  const asked = String(query ?? '').trim();
  if (!asked) return [];

  const typed = readSymbol(asked);
  const bareWord = BARE_WORD.test(asked);
  const guessed = typed?.symbol && bareWord && TICKER.test(asked) ? { id: typed.symbol, name: '' } : null;
  const exact = typed?.symbol ?? null;
  // A mainland, Hong Kong or Taiwan code is looked up so that the result carries the company name;
  // another exact code already has its name here, or gets it from the quote after it is added.
  const needsName = exact !== null && ['cn', 'hk', 'tw'].includes(marketOf(exact));
  if (exact && !bareWord && !needsName) return [{ id: exact, name: coinNameOf(exact) }];
  // A bare word can be read as a ticker, but a name search must still put the named company first.
  const pin = exact !== null && !bareWord;

  const lower = asked.toLowerCase();
  const coins = coinResults(asked);
  const [eastmoney, taiwan] = await Promise.all([
    getJson(searchUrl(asked)).then(searchResults).catch(() => []),
    taiwanList().catch(() => []),
  ]);
  const companies = taiwan.filter((entry) => matchedCompany(entry, asked, lower)).map((entry) => ({ id: entry.id, name: entry.name }));

  const candidates = [...companies, ...coins, ...eastmoney];
  if (guessed) candidates.push(guessed);
  if (pin) candidates.unshift({ id: exact, name: coinNameOf(exact) });
  const rows = ranked(unique(candidates), asked);
  // The code that was typed stays first, whatever the indexes said about it.
  if (pin) {
    const at = rows.findIndex((row) => row.id === exact);
    if (at > 0) rows.unshift(rows.splice(at, 1)[0]);
  }
  return rows.slice(0, MAX_RESULTS);
}
