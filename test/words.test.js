import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { currentLanguage, LANGUAGES, LANGUAGE_NAMES, marketName, text, useLanguage, WORDS } from '../extension/core/words.js';

const flatten = (table, path = []) =>
  Object.entries(table).flatMap(([key, value]) =>
    Array.isArray(value) ? [[[...path, key].join('.'), value]] : flatten(value, [...path, key]),
  );

const ENTRIES = flatten(WORDS);

afterEach(() => useLanguage('zh-CN'));

test('the panel speaks three languages, and the first is Simplified Chinese', () => {
  assert.deepEqual(LANGUAGES, ['zh-CN', 'zh-TW', 'en']);
  assert.equal(currentLanguage(), 'zh-CN');
  useLanguage('zh-TW');
  assert.equal(currentLanguage(), 'zh-TW');
  useLanguage('klingon');
  assert.equal(currentLanguage(), 'zh-CN', 'an unknown language falls back');
  assert.deepEqual(Object.keys(LANGUAGE_NAMES), LANGUAGES);
});

test('every text exists in all three languages and is not left blank', () => {
  assert.ok(ENTRIES.length > 30, 'the table holds the words of the panel');
  for (const [key, entry] of ENTRIES) {
    assert.equal(entry.length, 3, `${key} has one column per language`);
    entry.forEach((value, at) => {
      assert.equal(typeof value, 'string', `${key} in column ${at}`);
      assert.ok(value.trim().length > 0, `${key} in column ${at} is blank`);
    });
    if (typeof entry[0] === 'string') {
      // The holes are the same in every language, or a call would leave one unfilled.
      const holes = (value) => (String(value).match(/\{\w+\}/g) ?? []).sort().join(',');
      assert.equal(holes(entry[0]), holes(entry[2]), `${key} fills different holes per language`);
    }
  }
});

test('a text fills its holes and keeps an unknown one', () => {
  useLanguage('zh-CN');
  assert.equal(text('alreadyThere', { code: 'SSE:600519' }), 'SSE:600519 已在这个分组');
  assert.equal(text('updated', { time: '21:04:11' }), '更新于 21:04:11');
  assert.equal(text('imported', { tabs: 2, symbols: 14 }), '已导入 2 个标签页、14 个标的');
  assert.equal(text('unknownSymbol', {}), text('unknownSymbol'), 'an unfilled hole stays as written');
  assert.match(text('unknownSymbol', { text: 'ZZZ' }), /ZZZ/);
});

test('the same key says the same thing in the other languages', () => {
  useLanguage('zh-TW');
  assert.equal(text('title'), '自選清單');
  useLanguage('en');
  assert.equal(text('title'), 'Watchlist');
  assert.equal(text('remove'), 'Remove');
  useLanguage('zh-CN');
  assert.equal(text('remove'), '删除');
  assert.equal(text('no_such_key'), 'no_such_key', 'a missing key shows itself instead of a blank');
});

test('a Chinese text does not carry English interface words', () => {
  for (const [key, entry] of ENTRIES) {
    for (const column of [0, 1]) {
      // A hole is a name to be filled, a code is written the way the exchange writes it, and the name
      // of the site is a brand, not a word of the interface.
      const words = String(entry[column]).replace(/\{\w+\}/g, ' ').replaceAll('TradingView', ' ').replaceAll('Yahoo Finance', ' ').replaceAll('Yahoo', ' ').replaceAll('Binance', ' ').replaceAll('Gate', ' ').replaceAll('Alpaca', ' ').match(/[a-z]{4,}/g) ?? [];
      assert.deepEqual(words, [], `${key} has English words in its Chinese text: ${words.join(', ')}`);
    }
  }
});

test('every market that the price book knows has a name in every language', () => {
  const markets = ['cn', 'hk', 'tw', 'us', 'eu', 'kr', 'jp', 'coin', 'index', 'fx', 'future'];
  for (const market of markets) {
    for (const language of LANGUAGES) {
      useLanguage(language);
      assert.notEqual(marketName(market), market, `${market} in ${language}`);
    }
  }
  useLanguage('en');
  assert.equal(marketName('coin'), 'Crypto');
  useLanguage('zh-CN');
  assert.equal(marketName('hk'), '港股');
  assert.equal(marketName('mars'), 'mars', 'an unknown market is shown as it was written');
});
