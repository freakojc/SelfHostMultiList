import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSignedOut, parseSearch, watchlistsToTabs } from '../extension/core/tv.js';

const SEARCH = {
  symbols: [
    { symbol: 'AAPL', prefix: 'NASDAQ', description: 'Apple Inc', type: 'stock' },
    { symbol: '<em>AAPL</em>', prefix: 'NASDAQ', description: '<em>Apple</em> Inc', type: 'stock' },
    { symbol: 'NI225', prefix: 'TVC', description: 'Nikkei 225', type: 'index' },
    {
      symbol: 'SUI1!',
      source_id: 'CME',
      description: 'Sui Futures',
      type: 'futures',
      contracts: [
        { symbol: 'SUI2026Z', typespecs: ['dated'] },
        { symbol: 'SUI1!', typespecs: ['continuous'] },
      ],
    },
    { symbol: 'BTCUSDT', exchange: 'BINANCE', description: 'Bitcoin', type: 'spot' },
    { symbol: 'NOPE', description: 'no prefix', type: 'stock' },
    { symbol: 'ABC:def', prefix: 'ABC', description: 'a symbol of a market that is not known', type: 'stock' },
  ],
};

test('a search answer keeps the id, the name and the continuous contract', () => {
  const found = parseSearch(SEARCH);
  assert.deepEqual(found.map((row) => row.id), ['NASDAQ:AAPL', 'TVC:NI225', 'CME:SUI1!', 'BINANCE:BTCUSDT']);
  assert.equal(found[0].name, 'Apple Inc', 'the marks of a match in the name are removed');
  assert.equal(found[2].name, 'Sui Futures');
});

test('an answer that is not a search answer is no answer', () => {
  assert.deepEqual(parseSearch(null), []);
  assert.deepEqual(parseSearch({}), []);
  assert.deepEqual(parseSearch({ symbols: 'no' }), []);
});

const LISTS = [
  {
    id: 12,
    name: '我的清单',
    symbols: ['SSE:600519', 'HKEX:700', '### 白酒', 'SSE:600519', 'SZSE:000858', '### 空组', '### 科技', 'NASDAQ:AAPL'],
  },
  { id: 13, name: 'empty', symbols: [] },
];

test('a watchlist becomes a tab, and a ### line becomes a group', () => {
  const tabs = watchlistsToTabs(LISTS);
  assert.equal(tabs.length, 2);
  assert.equal(tabs[0].name, '我的清单');
  assert.deepEqual(tabs[0].groups.map((group) => group.name), ['我的清单', '白酒', '科技']);
  assert.deepEqual(tabs[0].groups[0].symbols.map((symbol) => symbol.id), ['SSE:600519', 'HKEX:700'], 'the symbols before the first section');
  assert.deepEqual(tabs[0].groups[1].symbols.map((symbol) => symbol.id), ['SSE:600519', 'SZSE:000858'], 'an empty section is left out, and a repeat inside it is kept once');
  assert.deepEqual(tabs[0].groups[2].symbols, [{ id: 'NASDAQ:AAPL', name: '' }]);
  assert.deepEqual(tabs[1].groups, []);
});

test('symbols before the first ### go to a group named after the list', () => {
  const [tab] = watchlistsToTabs([{ name: 'Watch', symbols: ['SSE:600519', 'SZSE:000858'] }]);
  const names = tab.groups.map((group) => group.name);
  assert.deepEqual(names, ['Watch']);
  assert.equal(tab.groups[0].symbols.length, 2);
});

test('the sample list of a signed-out visitor has no id', () => {
  assert.equal(isSignedOut([{ id: null, name: 'Sample', symbols: ['SSE:600519'] }]), true);
  assert.equal(isSignedOut(LISTS), false);
  assert.equal(isSignedOut([]), false);
});
