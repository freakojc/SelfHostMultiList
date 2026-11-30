import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  commodityYahooOf,
  decimalsOf,
  hongKongCode,
  isCurrencyPair,
  mainlandCode,
  marketOf,
  needsExchange,
  readSymbol,
  splitCoinPair,
  tickerOf,
  yahooTicker,
} from '../extension/core/symbol.js';

test('the exchange half of an id chooses the market', () => {
  const cases = [
    ['SSE:600519', 'cn'],
    ['SZSE:000001', 'cn'],
    ['HKEX:700', 'hk'],
    ['TWSE:2330', 'tw'],
    ['TPEX:6488', 'tw'],
    ['NYSE:IBM', 'us'],
    ['XETR:IFX', 'eu'],
    ['TSE:7203', 'jp'],
    ['KRX:005930', 'kr'],
    ['BINANCE:BTCUSDT', 'coin'],
    ['BYBIT:MNTUSDT', 'coin'],
    ['COINBASE:BTCUSD', 'coin'],
    ['KRAKEN:ETHUSDT', 'coin'],
    ['TVC:VIX', 'index'],
    ['FX:USDTWD', 'fx'],
    ['CME:6E1!', 'future'],
    ['BSE:500325', null],
  ];
  for (const [id, market] of cases) assert.equal(marketOf(id), market, id);
});

test('a commodity CFD is asked as the future it tracks', () => {
  const cases = [
    ['TVC:USOIL', 'future', 'CL=F'],
    ['CAPITALCOM:USOIL', 'future', 'CL=F'],
    ['TVC:UKOIL', 'future', 'BZ=F'],
    ['OANDA:XAUUSD', 'future', 'GC=F'],
    ['OANDA:XAGUSD', 'future', 'SI=F'],
    ['TVC:SILVER', 'future', 'SI=F'],
    ['NYMEX:CL1!', 'future', null],
    ['ICEEUR:BRN1!', 'future', 'BZ=F'],
    ['NASDAQ:XAG', 'future', 'SI=F'],
    ['NASDAQ:USOIL', 'future', 'CL=F'],
    ['NASDAQ:UKOIL', 'future', 'BZ=F'],
    ['NASDAQ:GOLD', 'us', null],
  ];
  for (const [id, market, yahoo] of cases) {
    assert.equal(marketOf(id), market, id);
    assert.equal(commodityYahooOf(id), yahoo, id);
  }
});

test('the mainland code carries its prefix, and Hong Kong keeps its zeros', () => {
  assert.equal(mainlandCode('SSE:600519'), 'sh600519');
  assert.equal(mainlandCode('HKEX:700'), null);
  assert.equal(hongKongCode('HKEX:700'), '00700');
  assert.equal(hongKongCode('HKEX:9988'), '09988');
  assert.equal(hongKongCode('SSE:600519'), null);
});

test('a pair splits at its quote currency, longest first', () => {
  assert.deepEqual(splitCoinPair('MNTUSDT'), ['MNT', 'USDT']);
  assert.deepEqual(splitCoinPair('BTCFDUSD'), ['BTC', 'FDUSD']);
  assert.deepEqual(splitCoinPair('ETHUSDT.P'), ['ETH', 'USDT']);
  assert.equal(splitCoinPair('AAPL'), null);
});

test('a currency pair is two currencies, and never the same one twice', () => {
  assert.equal(isCurrencyPair('USDTWD'), true);
  assert.equal(isCurrencyPair('EURUSD'), true);
  assert.equal(isCurrencyPair('USDUSD'), false);
  assert.equal(isCurrencyPair('XAUUSD'), false);
});

test('what a user types becomes an id, or a refusal', () => {
  assert.deepEqual(readSymbol('600519'), { symbol: 'SSE:600519', market: 'cn' });
  assert.deepEqual(readSymbol('000001'), { symbol: 'SZSE:000001', market: 'cn' });
  assert.equal(readSymbol('430047'), null, 'Beijing has no TradingView page');
  assert.deepEqual(readSymbol('00700'), { symbol: 'HKEX:700', market: 'hk' });
  assert.deepEqual(readSymbol('2330'), { symbol: 'TWSE:2330', market: 'tw' });
  assert.deepEqual(readSymbol('AAPL'), { symbol: 'NASDAQ:AAPL', market: 'us' });
  assert.deepEqual(readSymbol('600519.SS'), { symbol: 'SSE:600519', market: 'cn' });
  assert.deepEqual(readSymbol('0700.HK'), { symbol: 'HKEX:700', market: 'hk' });
  assert.deepEqual(readSymbol('7203.T'), { symbol: 'TSE:7203', market: 'jp' });
  assert.deepEqual(readSymbol('IFX.DE'), { symbol: 'XETR:IFX', market: 'eu' });
  assert.deepEqual(readSymbol('XETR:IFX'), { symbol: 'XETR:IFX', market: 'eu' });
  assert.deepEqual(readSymbol('BTCUSDT'), { symbol: 'BINANCE:BTCUSDT', market: 'coin' });
  assert.deepEqual(readSymbol('binance:btcusdt.p'), { symbol: 'BINANCE:BTCUSDT.P', market: 'coin' });
  assert.deepEqual(readSymbol('USOIL'), { symbol: 'TVC:USOIL', market: 'future' });
  assert.deepEqual(readSymbol('UKOIL'), { symbol: 'TVC:UKOIL', market: 'future' });
  assert.deepEqual(readSymbol('WTI'), { symbol: 'NYMEX:CL1!', market: 'future' });
  assert.deepEqual(readSymbol('BRENT'), { symbol: 'ICEEUR:BRN1!', market: 'future' });
  assert.deepEqual(readSymbol('XAG'), { symbol: 'NASDAQ:XAG', market: 'future' });
  assert.equal(readSymbol(''), null);
  assert.equal(readSymbol('贵州茅台'), null);
});

test('the price is shown with the decimals of its market', () => {
  assert.equal(decimalsOf('SSE:600519'), 2);
  assert.equal(decimalsOf('SSE:510300'), 3, 'a fund');
  assert.equal(decimalsOf('HKEX:700'), 3);
  assert.equal(decimalsOf('FX:USDTWD'), 4);
  assert.equal(decimalsOf('CME:6E1!'), 4);
  assert.equal(decimalsOf('NASDAQ:AAPL'), 2);
});

test('a row says its exchange when the code alone would mislead', () => {
  assert.equal(needsExchange('SSE:000001'), true);
  assert.equal(needsExchange('HKEX:700'), true);
  assert.equal(needsExchange('BYBIT:MNTUSDT'), true);
  assert.equal(needsExchange('BINANCE:BTCUSDT'), false);
  assert.equal(needsExchange('NASDAQ:AAPL'), false);
});

test('the Yahoo ticker of each market', () => {
  assert.equal(tickerOf('NASDAQ:AAPL'), 'AAPL');
  assert.equal(tickerOf('NYSE:BRK.B'), 'BRK.B');
  assert.equal(yahooTicker('SSE:600519'), '600519.SS');
  assert.equal(yahooTicker('SZSE:000001'), '000001.SZ');
  assert.equal(yahooTicker('HKEX:700'), '00700.HK');
  assert.equal(yahooTicker('TSE:7203'), '7203.T');
  assert.equal(yahooTicker('KRX:005930'), '005930.KS');
  assert.equal(yahooTicker('NASDAQ:BRK.B'), 'BRK-B');
  assert.equal(yahooTicker('XETR:IFX'), 'IFX.DE');
  assert.equal(yahooTicker('OMXSTO:SIVE'), 'SIVE.ST');
});
