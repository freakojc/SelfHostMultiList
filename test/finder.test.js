import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import {
  coinNameOf,
  coinResults,
  findSymbols,
  MAX_RESULTS,
  readTpexListing,
  readTwseListing,
  searchResults,
} from '../extension/core/finder.js';
import { useLanguage } from '../extension/core/words.js';

function stubStorage() {
  const store = new Map();
  globalThis.chrome = {
    storage: {
      local: {
        async get(key) {
          return store.has(key) ? { [key]: structuredClone(store.get(key)) } : {};
        },
        async set(items) {
          for (const [key, value] of Object.entries(items)) store.set(key, structuredClone(value));
        },
      },
    },
  };
  return store;
}

// A browser is not here: each source is answered by a stand-in, and the requests are counted.
function stubFetch(answer) {
  const asked = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => {
    asked.push(String(url));
    const reply = answer(String(url));
    if (reply instanceof Error) throw reply;
    return { ok: true, status: 200, async json() { return reply; } };
  };
  return { asked, restore: () => (globalThis.fetch = original) };
}

const EASTMONEY = {
  QuotationCodeTable: {
    Data: [
      { Code: '600519', Name: '贵州茅台', MktNum: '1', Classify: 'AStock' },
      { Code: '000001', Name: '平安银行', MktNum: '0', Classify: 'AStock' },
      { Code: '000001', Name: '上证指数', MktNum: '1', Classify: 'Index' },
      { Code: '00700', Name: '腾讯控股', MktNum: '116', Classify: 'HK' },
      { Code: 'AAPL', Name: '苹果', MktNum: '105', Classify: 'UsStock' },
      { Code: 'AAPL22', Name: '苹果公司债券', MktNum: '106', Classify: 'UsStock' },
      { Code: '0700', Name: '认购证', MktNum: '116', Classify: 'HK' },
      { Code: '7203', Name: '丰田汽车', MktNum: '176', Classify: 'JPX' },
      { Code: '005930', Name: '三星电子', MktNum: '177', Classify: 'KRX' },
      { Code: 'IFX', Name: '英飞凌', MktNum: '185', Classify: 'XETR' },
      { Code: '999999', Name: '某债券', MktNum: '1', Classify: 'Bond' },
      { Code: '600519', Name: '贵州茅台', MktNum: '1', Classify: 'AStock' },
    ],
  },
};

beforeEach(() => {
  stubStorage();
  useLanguage('zh-CN');
});

test('a search row becomes a symbol when a page can be opened for it', () => {
  const found = searchResults(EASTMONEY);
  const ids = found.map((row) => row.id);
  assert.deepEqual(ids, [
    'SSE:600519',
    'SZSE:000001',
    'SSE:000001',
    'HKEX:700',
    'NASDAQ:AAPL',
    'TSE:7203',
    'KRX:005930',
    'XETR:IFX',
  ]);
  assert.equal(found[0].name, '贵州茅台');
  assert.ok(new Set(ids).size === ids.length, 'a code is shown once');
});

test('a warrant, a note and a bond are left out, and the index of a code keeps its exchange', () => {
  const ids = searchResults(EASTMONEY).map((row) => row.id);
  assert.equal(ids.includes('HKEX:0700'), false, 'a warrant has no page');
  assert.equal(ids.some((id) => id.includes('AAPL22')), false, 'a note has no page');
  assert.equal(ids.includes('SSE:999999'), false, 'a bond has no page');
  // The share 000001 is on Shenzhen and the index 000001 is on Shanghai: the class decides.
  assert.ok(ids.includes('SZSE:000001'));
  assert.ok(ids.includes('SSE:000001'));
});

test('an answer that is not the search table is no answer', () => {
  assert.deepEqual(searchResults(null), []);
  assert.deepEqual(searchResults({}), []);
  assert.deepEqual(searchResults({ QuotationCodeTable: { Data: 'no' } }), []);
});

test('the Taiwan listings give the four names of a company, one row each', () => {
  const twse = readTwseListing([
    { 公司代號: '2330', 公司簡稱: '台積電', 公司名稱: '台灣積體電路製造股份有限公司', 英文簡稱: 'TSMC' },
    { 公司代號: '9999', 公司簡稱: '－', 公司名稱: '', 英文簡稱: '' },
    { 公司代號: '12', 公司簡稱: 'too short' },
  ]);
  assert.deepEqual(twse, [{ code: '2330', name: '台積電', full: '台灣積體電路製造股份有限公司', english: 'TSMC' }]);

  const tpex = readTpexListing([
    { SecuritiesCompanyCode: '1240', CompanyAbbreviation: '茂生農經', CompanyName: '茂生農經股份有限公司', Symbol: 'MORNSUN' },
  ]);
  assert.deepEqual(tpex, [{ code: '1240', name: '茂生農經', full: '茂生農經股份有限公司', english: 'MORNSUN' }]);
  assert.deepEqual(readTwseListing({}), []);
});

test('a coin is found by its English name, its Chinese name or its pair base', () => {
  assert.equal(coinResults('比特币')[0].id, 'BINANCE:BTCUSDT');
  assert.equal(coinResults('bitcoin')[0].id, 'BINANCE:BTCUSDT', 'a name that starts with the word comes first');
  assert.deepEqual(coinResults('btc').map((row) => row.id), ['BINANCE:BTCUSDT']);
  assert.deepEqual(coinResults('以太').map((row) => row.id), ['BINANCE:ETHUSDT']);
  assert.deepEqual(coinResults('zzz'), []);
  useLanguage('en');
  assert.equal(coinResults('bitcoin')[0].name, 'Bitcoin');
  useLanguage('zh-TW');
  assert.equal(coinResults('比特币')[0].name, '比特幣');
});

test('a typed mainland code is looked up for its name', async () => {
  const stub = stubFetch(() => EASTMONEY);
  try {
    const found = await findSymbols('600519');
    assert.equal(found[0].id, 'SSE:600519');
    assert.equal(found[0].name, '贵州茅台');
    assert.ok(stub.asked.some((url) => url.includes('600519')), 'the search box is asked for the name');
  } finally {
    stub.restore();
  }
});

test('a name is looked up, and the symbol that answers it is returned', async () => {
  const stub = stubFetch((url) => {
    if (url.startsWith('https://searchapi.eastmoney.com/')) return EASTMONEY;
    return [];
  });
  try {
    const found = await findSymbols('贵州茅台');
    assert.equal(found[0].id, 'SSE:600519');
    assert.equal(found[0].name, '贵州茅台');
    assert.ok(found.length >= 1);
    assert.ok(stub.asked.some((url) => url.includes('input=%E8%B4%B5%E5%B7%9E%E8%8C%85%E5%8F%B0')));
  } finally {
    stub.restore();
  }
});

test('a Taiwan company is found in the listing, and the listing is kept for the next search', async () => {
  let listing = 0;
  const stub = stubFetch((url) => {
    if (url.includes('openapi.twse.com.tw')) {
      listing += 1;
      return [{ 公司代號: '2330', 公司簡稱: '台積電', 公司名稱: '台灣積體電路製造股份有限公司', 英文簡稱: 'TSMC' }];
    }
    if (url.includes('tpex.org.tw')) return [];
    return EASTMONEY;
  });
  try {
    const found = await findSymbols('台積電');
    assert.equal(found[0].id, 'TWSE:2330');
    assert.equal(found[0].name, '台積電');
    assert.ok(listing > 0);

    const asked = stub.asked.length;
    const again = await findSymbols('TSMC');
    assert.equal(again[0].id, 'TWSE:2330');
    assert.equal(stub.asked.filter((url) => url.includes('openapi.twse.com.tw')).length, listing, 'the stored copy answers');
    assert.ok(stub.asked.length > asked, 'the search box is still asked');
  } finally {
    stub.restore();
  }
});

test('a source that fails costs its own answers only', async () => {
  const stub = stubFetch((url) => {
    if (url.startsWith('https://searchapi.eastmoney.com/')) return new Error('no network');
    return [];
  });
  try {
    const found = await findSymbols('bitcoin');
    assert.equal(found[0].id, 'BINANCE:BTCUSDT', 'the coin that the name is of comes first');
    assert.ok(found.every((row) => row.id.startsWith('BINANCE:')), 'and no other index answered');
  } finally {
    stub.restore();
  }
});
test('an exact name comes before a name that starts with the query', async () => {
  const stub = stubFetch((url) => {
    if (url.startsWith('https://searchapi.eastmoney.com/')) {
      return {
        QuotationCodeTable: {
          Data: [
            { Code: 'AAPL', Name: 'Apple Hospitality', MktNum: '106', Classify: 'UsStock' },
            { Code: 'APLE', Name: 'Apple', MktNum: '106', Classify: 'UsStock' },
          ],
        },
      };
    }
    return [];
  });
  try {
    const found = await findSymbols('Apple');
    assert.deepEqual(found.map((row) => row.id), ['NYSE:APLE', 'NYSE:AAPL']);
  } finally {
    stub.restore();
  }
});

test('a coin row is named from its pair, and an unknown coin by the pair itself', () => {
  assert.equal(coinNameOf('BINANCE:BTCUSDT'), '比特币');
  assert.equal(coinNameOf('BINANCE:ETHUSDT.P'), '以太坊');
  assert.equal(coinNameOf('BYBIT:MNTUSDT'), 'MNT/USDT', 'a coin that is not in the table is shown as its pair');
  assert.equal(coinNameOf('FX:USDTWD'), '', 'a currency pair is not a coin');
  assert.equal(coinNameOf('SSE:600519'), '');
  useLanguage('en');
  assert.equal(coinNameOf('BINANCE:BTCUSDT'), 'Bitcoin');
  useLanguage('zh-TW');
  assert.equal(coinNameOf('BINANCE:BTCUSDT'), '比特幣');
});

test('a coin comes before a fund that carries the word in its name', async () => {
  const stub = stubFetch((url) =>
    url.startsWith('https://searchapi.eastmoney.com/')
      ? { QuotationCodeTable: { Data: [{ Code: 'BIXI', Name: 'Bitcoin Infrastructure Acquisition', MktNum: '105', Classify: 'UsStock' }] } }
      : [],
  );
  try {
    const found = await findSymbols('bitcoin');
    assert.equal(found[0].id, 'BINANCE:BTCUSDT');
    assert.ok(found.some((row) => row.id === 'NASDAQ:BIXI'));
  } finally {
    stub.restore();
  }
});

test('a search does not grow without a limit', async () => {
  const many = Array.from({ length: 40 }, (_, at) => ({
    Code: `${String.fromCharCode(65 + Math.floor(at / 26))}${String.fromCharCode(65 + (at % 26))}`,
    Name: `公司${at}`,
    MktNum: '105',
    Classify: 'UsStock',
  }));
  const stub = stubFetch((url) => (url.startsWith('https://searchapi.eastmoney.com/') ? { QuotationCodeTable: { Data: many } } : []));
  try {
    const found = await findSymbols('公司');
    assert.equal(found.length, MAX_RESULTS);
  } finally {
    stub.restore();
  }
});

test('a word in lower case is a name, and a word in upper case can be a ticker', async () => {
  const stub = stubFetch(() => new Error('no network'));
  try {
    assert.deepEqual(await findSymbols('apple'), [], 'a name is not guessed at');
    assert.deepEqual(await findSymbols('AAPL'), [{ id: 'NASDAQ:AAPL', name: '' }], 'a ticker survives no network');
    assert.deepEqual(await findSymbols('BINANCE:BTCUSDT'), [{ id: 'BINANCE:BTCUSDT', name: '比特币' }], 'a coin code carries its name from the table');
  } finally {
    stub.restore();
  }
});
