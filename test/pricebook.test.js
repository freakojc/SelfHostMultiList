import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  changeOf,
  priceText,
  pricesOf,
  readBinance,
  readEastmoney,
  readSina,
  readTaiwan,
  readTencent,
  readYahoo,
} from '../extension/core/pricebook.js';

const TENCENT = [
  'v_sh600519="1~贵州茅台~600519~1472.36~1469.00~1470.00~";',
  'v_sz000001="1~平安银行~000001~11.31~11.28~11.30~";',
  'v_r_hk00700="100~腾讯控股~00700~505.500~499.800~507.000~";',
  'v_sh600000="1~~600000~0.00~0.00~";',
].join('');

test('Tencent gives last and previous close, and drops a suspended code', () => {
  const found = readTencent(TENCENT);
  assert.deepEqual(found.get('sh600519'), { last: 1472.36, prev: 1469, name: '贵州茅台' });
  assert.deepEqual(found.get('r_hk00700'), { last: 505.5, prev: 499.8, name: '腾讯控股' });
  assert.equal(found.has('sh600000'), false, 'a zero price is no answer');
});

const SINA = [
  'var hq_str_sh600519="贵州茅台,1469.990,1469.000,1472.360,1478.000,1462.000";',
  'var hq_str_s_sh000001="上证指数,3388.81,9.11,0.27,381233,44215678";',
  'var hq_str_rt_hk00700="TENCENT,腾讯控股,500.000,499.800,508.000,498.000,505.500,5.700,1.141";',
  'var hq_str_sz000002="";',
].join('');

test('Sina gives a share, an index and a Hong Kong share, each from its own fields', () => {
  const found = readSina(SINA);
  assert.deepEqual(found.get('sh600519'), { last: 1472.36, prev: 1469, name: '贵州茅台' });
  assert.deepEqual(found.get('s_sh000001'), { last: 3388.81, prev: null, name: '上证指数' });
  assert.deepEqual(found.get('rt_hk00700'), { last: 505.5, prev: 499.8, name: '腾讯控股' });
  assert.equal(found.has('sz000002'), false);
});

test('Eastmoney scales its integers by the decimals it reports', () => {
  const found = readEastmoney({
    data: {
      diff: [
        { f1: 2, f2: 147236, f12: '600519', f13: 1, f14: '贵州茅台', f18: 146900 },
        { f1: 3, f2: 11310, f12: '000001', f13: 0, f14: '平安银行', f18: 11280 },
        { f1: 3, f2: 505500, f12: '00700', f13: 116, f14: '腾讯控股', f18: 499800 },
        { f1: 2, f2: 100, f12: '430047', f13: 0, f14: '北京股', f18: 100 },
      ],
    },
  });
  assert.deepEqual(found.get('sh600519'), { last: 1472.36, prev: 1469, name: '贵州茅台' });
  assert.deepEqual(found.get('sz000001'), { last: 11.31, prev: 11.28, name: '平安银行' });
  assert.deepEqual(found.get('00700'), { last: 505.5, prev: 499.8, name: '腾讯控股' });
  assert.equal(found.has('sz430047'), false, 'a Beijing code is not offered');
});

test('the Taiwan exchange gives a listed and an over-the-counter share', () => {
  const found = readTaiwan({
    msgArray: [
      { c: '2330', n: '台積電', z: '1085.0000', y: '1070.0000', ex: 'tse' },
      { c: '6488', n: '環球晶', z: '388.5000', y: '390.0000', ex: 'otc' },
      { c: '9999', n: '未成交', z: '-', y: '10.0000', ex: 'tse' },
    ],
  });
  assert.deepEqual(found.get('TWSE:2330'), { last: 1085, prev: 1070, name: '台積電' });
  assert.deepEqual(found.get('TPEX:6488'), { last: 388.5, prev: 390, name: '環球晶' });
  assert.equal(found.has('TWSE:9999'), false);
});

test('Yahoo gives the price and the close before it', () => {
  const found = readYahoo({
    spark: {
      result: [
        { symbol: 'AAPL', response: [{ meta: { regularMarketPrice: 232.14, chartPreviousClose: 230.02, shortName: 'Apple' } }] },
        { symbol: '7203.T', response: [{ meta: { regularMarketPrice: 2810.5, previousClose: 2799 } }] },
        { symbol: 'NOPE', response: [] },
      ],
    },
  });
  assert.deepEqual(found.get('AAPL'), { last: 232.14, prev: 230.02, name: 'Apple' });
  assert.deepEqual(found.get('7203.T'), { last: 2810.5, prev: 2799, name: '' });
  assert.equal(found.has('NOPE'), false);
});

test('Binance gives a pair, and takes the previous close from the open when it must', () => {
  assert.deepEqual(readBinance([{ symbol: 'BTCUSDT', lastPrice: '95000.10', prevClosePrice: '94000.00' }]).get('BTCUSDT'), {
    last: 95000.1,
    prev: 94000,
    name: '',
  });
  assert.deepEqual(readBinance({ symbol: 'ETHUSDT', lastPrice: '3300', openPrice: '3250.5' }).get('ETHUSDT'), {
    last: 3300,
    prev: 3250.5,
    name: '',
  });
});

test('a change follows from the two prices, and is blank without a close', () => {
  assert.deepEqual(changeOf({ last: 11, prev: 10 }), { change: 1, percent: 10 });
  assert.deepEqual(changeOf({ last: 11, prev: null }), { change: null, percent: null });
  assert.deepEqual(changeOf(null), { change: null, percent: null });
  assert.equal(priceText(1472.36, 'SSE:600519'), '1472.36');
  assert.equal(priceText(505.5, 'HKEX:700'), '505.500');
  assert.equal(priceText(null, 'HKEX:700'), '—');
});

// ── the chain ──
// A browser is not here, so the sources are answered by a stand-in that records what was asked. The
// Tencent request fails on purpose: the next source must answer the symbols that are still missing.
function stubFetch(answer) {
  const asked = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    asked.push({ url: String(url), init });
    const reply = answer(String(url), init);
    if (reply instanceof Error) throw reply;
    return {
      ok: reply.status !== undefined ? reply.status < 400 : true,
      status: reply.status ?? 200,
      async json() {
        return reply.json;
      },
      async arrayBuffer() {
        return new TextEncoder().encode(reply.body ?? '').buffer;
      },
    };
  };
  return { asked, restore: () => (globalThis.fetch = original) };
}

// The chain tests read the sources as a browser would, and a GBK body is decoded as GBK: only ASCII
// names are used here, so the byte order of a test file never stands between the parser and its test.
test('a market falls to its next source, and the trace says who answered', async () => {
  const tencentAsks = [];
  const stub = stubFetch((url) => {
    if (url.startsWith('https://qt.gtimg.cn/')) {
      tencentAsks.push(url);
      return { status: 500 };
    }
    if (url.startsWith('https://hq.sinajs.cn/')) {
      return {
        body: [
          'var hq_str_sh600519="Kweichow,1469.990,1469.000,1472.360";',
          'var hq_str_rt_hk00700="TENCENT,Tencent,500.000,499.800,508.000,498.000,505.500,5.700,1.141";',
        ].join(';'),
      };
    }
    return { status: 404 };
  });
  try {
    const { prices, trace } = await pricesOf(['SSE:600519', 'HKEX:700', 'NASDAQ:AAPL']);
    assert.deepEqual(prices.get('SSE:600519'), { last: 1472.36, prev: 1469, name: 'Kweichow' });
    assert.deepEqual(prices.get('HKEX:700'), { last: 505.5, prev: 499.8, name: 'Tencent' });
    assert.equal(prices.has('NASDAQ:AAPL'), false, 'Yahoo refused, and no source is left');

    const byMarket = Object.fromEntries(trace.map((row) => [row.market, row]));
    assert.equal(byMarket.cn.source, 'Sina');
    assert.equal(byMarket.hk.source, 'Sina');
    assert.match(byMarket.cn.errors.join(' '), /Tencent: HTTP 500/);
    assert.match(byMarket.us.errors.join(' '), /Yahoo: HTTP 404/);

    // Each market asks in parallel, so the code of each one is asked once.
    const asked = tencentAsks.join(' ');
    assert.ok(asked.includes('q=sh600519'), 'the mainland code is asked');
    assert.ok(asked.includes('r_hk00700'), 'the Hong Kong code is asked');
  } finally {
    stub.restore();
  }
});

test('a Taiwan code is asked of both exchanges, and the row that answers says which one it is', async () => {
  const asked = [];
  const stub = stubFetch((url) => {
    asked.push(decodeURIComponent(String(url)));
    return { json: { msgArray: [{ c: '1240', n: '茂生農經', z: '55.5000', y: '55.0000', ex: 'otc' }] } };
  });
  try {
    const { prices } = await pricesOf(['TWSE:1240']);
    assert.deepEqual(prices.get('TWSE:1240'), { last: 55.5, prev: 55, name: '茂生農經' });
    assert.ok(asked[0].includes('tse_1240.tw'), 'the listed exchange is asked');
    assert.ok(asked[0].includes('otc_1240.tw'), 'and so is the over-the-counter one');
  } finally {
    stub.restore();
  }
});

test('the chart answer of Yahoo gives the price, the close and the name', async () => {
  const { readYahooChart } = await import('../extension/core/pricebook.js');
  const found = readYahooChart({
    chart: {
      result: [
        { meta: { symbol: 'AAPL', regularMarketPrice: 232.14, chartPreviousClose: 230.02, shortName: 'Apple Inc.' } },
      ],
    },
  });
  assert.deepEqual(found.get('AAPL'), { last: 232.14, prev: 230.02, name: 'Apple Inc.' });
  assert.equal(readYahooChart({ chart: { result: [{ meta: { symbol: 'NONE' } }] } }).size, 0);
});

test('the chart endpoint answers when the spark endpoint is refused', async () => {
  const asked = [];
  const stub = stubFetch((url) => {
    asked.push(String(url));
    if (url.startsWith('https://query1.finance.yahoo.com/v7/finance/spark')) return { status: 403 };
    if (url.startsWith('https://query1.finance.yahoo.com/v8/finance/chart/AAPL')) {
      return { json: { chart: { result: [{ meta: { symbol: 'AAPL', regularMarketPrice: 232.14, chartPreviousClose: 230.02, shortName: 'Apple Inc.' } }] } } };
    }
    return { status: 404 };
  });
  try {
    const { prices } = await pricesOf(['NASDAQ:AAPL']);
    assert.equal(prices.get('NASDAQ:AAPL').last, 232.14);
    assert.equal(prices.get('NASDAQ:AAPL').name, 'Apple Inc.');
    assert.ok(asked.some((url) => url.includes('/v8/finance/chart/AAPL')), 'the chart endpoint was asked');
  } finally {
    stub.restore();
  }
});

test('a NASDAQ index code is asked of Yahoo with a caret', async () => {
  const stub = stubFetch((url) => {
    if (url.includes('v7/finance/spark')) {
      return { json: { spark: { result: [{ symbol: '^XAU', response: [{ meta: { regularMarketPrice: 201.5, chartPreviousClose: 200 } }] }] } } };
    }
    return { status: 404 };
  });
  try {
    const { prices } = await pricesOf(['NASDAQ:XAU']);
    assert.equal(prices.get('NASDAQ:XAU').last, 201.5);
    assert.ok(stub.asked.some((one) => decodeURIComponent(one.url).includes('symbols=^XAU')), stub.asked.map((one) => one.url).join(' | '));
  } finally {
    stub.restore();
  }
});

// Yahoo delisted ^XAG, so NASDAQ:XAG asks for the COMEX silver future instead. The code in the list is
// unchanged: the alias is resolved when the quote is read.
test('the delisted PHLX silver code falls back to the silver future', async () => {
  const stub = stubFetch((url) => {
    if (url.includes('v7/finance/spark')) {
      return { json: { spark: { result: [{ symbol: 'SI=F', response: [{ meta: { regularMarketPrice: 43.22, chartPreviousClose: 43.702 } }] }] } } };
    }
    return { status: 404 };
  });
  try {
    const { prices } = await pricesOf(['NASDAQ:XAG']);
    assert.equal(prices.get('NASDAQ:XAG').last, 43.22);
    assert.ok(stub.asked.some((one) => decodeURIComponent(one.url).includes('symbols=SI=F')), stub.asked.map((one) => one.url).join(' | '));
    assert.ok(!stub.asked.some((one) => decodeURIComponent(one.url).includes('symbols=^XAG')), 'the delisted code is not asked');
  } finally {
    stub.restore();
  }
});

// A commodity CFD such as TVC:USOIL has no quote source of its own. The alias table turns it into the
// Yahoo WTI contract, while the row keeps its TradingView code.
test('a commodity CFD asks for the Yahoo future it tracks', async () => {
  const asked = [];
  const stub = stubFetch((url) => {
    asked.push(decodeURIComponent(String(url)));
    if (url.includes('v7/finance/spark')) {
      return { json: { spark: { result: [{ symbol: 'CL=F', response: [{ meta: { regularMarketPrice: 84.02, chartPreviousClose: 83.08 } }] }] } } };
    }
    return { status: 404 };
  });
  try {
    const { prices } = await pricesOf(['TVC:USOIL']);
    assert.equal(prices.get('TVC:USOIL').last, 84.02);
    assert.ok(asked.some((url) => url.includes('symbols=CL=F')), asked.join(' | '));
  } finally {
    stub.restore();
  }
});

test('a continuous future drops its contract number before =F', async () => {
  const asked = [];
  const stub = stubFetch((url) => {
    asked.push(decodeURIComponent(String(url)));
    if (url.includes('v7/finance/spark')) {
      return {
        json: {
          spark: {
            result: [
              { symbol: '6E=F', response: [{ meta: { regularMarketPrice: 1.0883, chartPreviousClose: 1.09 } }] },
              { symbol: 'BZ=F', response: [{ meta: { regularMarketPrice: 89.07, chartPreviousClose: 88.5 } }] },
            ],
          },
        },
      };
    }
    return { status: 404 };
  });
  try {
    const { prices } = await pricesOf(['CME:6E1!', 'ICEEUR:BRN1!']);
    assert.equal(prices.get('CME:6E1!').last, 1.0883);
    assert.equal(prices.get('ICEEUR:BRN1!').last, 89.07);
    assert.ok(asked.some((url) => url.includes('6E=F')), asked.join(' | '));
    assert.ok(asked.some((url) => url.includes('BZ=F')), asked.join(' | '));
    assert.ok(!asked.some((url) => url.includes('6E1=F') || url.includes('BRN=F')), 'the contract number and the wrong Brent ticker are not asked');
  } finally {
    stub.restore();
  }
});

test('a gold perpetual asks its own exchange, then Gate beside it', async () => {
  const stub = stubFetch((url) => {
    if (url.includes('binance')) return { status: 451 };
    if (url.startsWith('https://api.gateio.ws/api/v4/futures/usdt/tickers')) {
      return { json: [{ contract: 'XAU_USDT', last: '3644.6', change_percentage: '-1' }] };
    }
    return { status: 404 };
  });
  try {
    const { prices } = await pricesOf(['BINANCE:XAUUSDT.P']);
    assert.equal(prices.get('BINANCE:XAUUSDT.P').last, 3644.6);
    assert.ok(stub.asked.some((one) => one.url.startsWith('https://fapi.binance.com/fapi/v1/ticker/24hr?symbol=XAUUSDT')));
    assert.ok(stub.asked.some((one) => one.url.startsWith('https://api.gateio.ws/api/v4/futures/usdt/tickers?contract=XAU_USDT')));
  } finally {
    stub.restore();
  }
});

test('a coin falls back to Gate when Binance does not answer', async () => {  const asked = [];
  const stub = stubFetch((url) => {
    asked.push(String(url));
    if (url.includes('binance')) return { status: 451 };
    if (url.startsWith('https://api.gateio.ws/api/v4/spot/tickers')) {
      return { json: [{ currency_pair: 'BTC_USDT', last: '59327.6', change_percentage: '-1.1' }] };
    }
    return { status: 404 };
  });
  try {
    const { prices } = await pricesOf(['BINANCE:BTCUSDT']);
    const quote = prices.get('BINANCE:BTCUSDT');
    assert.equal(quote.last, 59327.6);
    assert.ok(quote.prev > quote.last, 'a negative change means a higher close before it');
    assert.ok(asked.some((url) => url.includes('gateio')), 'Gate was asked');
  } finally {
    stub.restore();
  }
});

test('the code that Yahoo knows a pair by is the one the answer is keyed with', async () => {
  const asked = [];
  const stub = stubFetch((url) => {
    asked.push(String(url));
    if (url.includes('spark') || url.includes('fx')) return { status: 403 };
    if (url.includes('/v8/finance/chart/USDTWD%3DX') || url.includes('/v8/finance/chart/USDTWD=X')) {
      return { json: { chart: { result: [{ meta: { symbol: 'USDTWD=X', regularMarketPrice: 31.5, previousClose: 31.4 } }] } } };
    }
    return { json: { chart: { result: [] } } };
  });
  try {
    const { prices } = await pricesOf(['FX:USDTWD']);
    assert.equal(prices.get('FX:USDTWD').last, 31.5);
    assert.ok(asked.some((url) => url.includes('USDTWD%3DX') || url.includes('USDTWD=X')), JSON.stringify(asked));
  } finally {
    stub.restore();
  }
});

test('Sina is retried with the referer that its site demands', async () => {
  const goes = [];
  const stub = stubFetch((url, init) => {
    if (!url.startsWith('https://hq.sinajs.cn/')) return { status: 500 };
    goes.push(init.referrer ?? null);
    if (!init.referrer) return { status: 403 };
    return { body: 'var hq_str_sh600519="Kweichow,1469.990,1469.000,1472.360";' };
  });
  try {
    const { prices } = await pricesOf(['SSE:600519']);
    assert.equal(prices.get('SSE:600519').last, 1472.36);
    assert.deepEqual(goes, [null, 'https://finance.sina.com.cn/']);
  } finally {
    stub.restore();
  }
});

test('a coin asks the exchange of its code, and the spot or the futures host of Binance', async () => {
  const seen = [];
  const stub = stubFetch((url) => {
    seen.push(String(url));
    if (url.includes('binance')) {
      const { searchParams } = new URL(url);
      return { json: { symbol: searchParams.get('symbol'), lastPrice: '10', prevClosePrice: '9' } };
    }
    if (url.includes('okx')) return { json: { data: [{ last: '11', open24h: '10' }] } };
    return { status: 404 };
  });
  try {
    const { prices, trace } = await pricesOf(['BINANCE:BTCUSDT', 'BINANCE:ETHUSDT.P', 'OKX:SOLUSDT']);
    assert.equal(prices.get('BINANCE:BTCUSDT').last, 10);
    assert.equal(prices.get('BINANCE:ETHUSDT.P').last, 10);
    assert.equal(prices.get('OKX:SOLUSDT').last, 11);
    assert.ok(seen.some((url) => url.startsWith('https://data-api.binance.vision/api/v3/ticker/24hr')), 'the spot host');
    assert.ok(seen.some((url) => url.startsWith('https://fapi.binance.com/fapi/v1/ticker/24hr')), 'the futures host');
    assert.ok(seen.some((url) => url.startsWith('https://www.okx.com/api/v5/market/ticker')), 'the exchange of the code');
    assert.equal(trace.find((line) => line.market === 'coin').source, 'Crypto');
  } finally {
    stub.restore();
  }
});
