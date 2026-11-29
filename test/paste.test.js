import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pasteToTabs } from '../extension/core/paste.js';

test('a pasted list becomes one tab with a group for each ### line', () => {
  const tabs = pasteToTabs('600519\n00700\n### 科技\nAAPL\nNASDAQ:MSFT\n### 空组');
  assert.equal(tabs.length, 1);
  assert.equal(tabs[0].groups.length, 2);
  assert.deepEqual(tabs[0].groups[0].symbols.map((symbol) => symbol.id), ['SSE:600519', 'HKEX:700']);
  assert.deepEqual(tabs[0].groups[1].symbols.map((symbol) => symbol.id), ['NASDAQ:AAPL', 'NASDAQ:MSFT']);
});

test('a repeated code is kept once in its group', () => {
  const [tab] = pasteToTabs('AAPL\nAAPL\nNASDAQ:AAPL');
  assert.deepEqual(tab.groups[0].symbols.map((symbol) => symbol.id), ['NASDAQ:AAPL']);
});

test('a line that is not a code is skipped, and nothing is left empty', () => {
  const tabs = pasteToTabs('hello world\n@@@\n600519');
  assert.deepEqual(tabs[0].groups[0].symbols.map((symbol) => symbol.id), ['SSE:600519']);
  assert.deepEqual(pasteToTabs('nothing here'), [{ name: '粘贴清单', groups: [] }]);
});

test('the section before the first code gets the name of the tab', () => {
  const [tab] = pasteToTabs('### 我的\n600519', '我的粘贴');
  assert.equal(tab.name, '我的粘贴');
  assert.equal(tab.groups[0].name, '我的');
});
