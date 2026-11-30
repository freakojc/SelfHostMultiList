import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import {
  DEFAULT_SETTINGS,
  emptyList,
  exportName,
  fromFile,
  LIST_KEY,
  loadSettings,
  mergeTabs,
  normalizeList,
  orderedGroups,
  readList,
  readSettings,
  saveSettings,
  SETTINGS_KEY,
  sortAllGroups,
  sortGroups,
  sortTabs,
  toFile,
  writeList,
} from '../extension/core/vault.js';

// chrome.storage.local is a browser thing; this stand-in keeps the same shape.
function stubStorage() {
  const store = new Map();
  globalThis.chrome = {
    storage: {
      local: {
        async get(key) {
          if (key === null || key === undefined) return Object.fromEntries(store);
          if (Array.isArray(key)) return Object.fromEntries(key.filter((item) => store.has(item)).map((item) => [item, store.get(item)]));
          return store.has(key) ? { [key]: store.get(key) } : {};
        },
        async set(items) {
          for (const [key, value] of Object.entries(items)) store.set(key, structuredClone(value));
        },
      },
    },
  };
  return store;
}

beforeEach(() => stubStorage());

test('an empty list has the all tab, and that tab is active', () => {
  const list = emptyList();
  assert.equal(list.tabs.length, 1);
  assert.equal(list.tabs[0].id, 'all');
  assert.equal(list.tabs[0].name, '全部');
  assert.equal(list.active, list.tabs[0].id);
  assert.deepEqual(list.tabs[0].groups, []);
});

test('the all tab is always there, always first, and a legacy list gives its first tab the id', () => {
  const two = normalizeList({
    tabs: [
      { id: 't1', name: 'A', groups: [{ name: 'G', symbols: [{ id: 'SSE:600519' }] }] },
      { id: 't2', name: 'B', groups: [] },
    ],
    active: 't2',
  });
  assert.equal(two.tabs[0].id, 'all', 'the all view takes the first tab of an older list');
  assert.equal(two.tabs[1].name, 'B');
  assert.equal(two.active, 't2');

  const withAll = normalizeList({
    tabs: [{ id: 't2', name: 'B', groups: [] }, { id: 'all', name: '全部', groups: [] }],
    active: 't2',
  });
  assert.deepEqual(withAll.tabs.map((tab) => tab.id), ['all', 't2'], 'the all tab moves to the front');
});

test('a broken stored value falls back to an empty list instead of stopping the panel', () => {
  assert.deepEqual(normalizeList(null).tabs.length, 1);
  assert.deepEqual(normalizeList({ tabs: 'no' }).tabs.length, 1);
  const fixed = normalizeList({
    tabs: [
      { name: 'A', groups: [{ name: 'G', symbols: [{ id: 'SSE:600519', name: '贵州茅台' }, { name: 'no id' }] }, null] },
      { noName: true },
    ],
    active: 'missing',
  });
  assert.equal(fixed.tabs.length, 1);
  assert.equal(fixed.tabs[0].groups.length, 1);
  assert.deepEqual(fixed.tabs[0].groups[0].symbols, [{ id: 'SSE:600519', name: '贵州茅台' }]);
  assert.equal(fixed.active, fixed.tabs[0].id);
});

test('a list is written and read whole, under one key', async () => {
  const store = stubStorage();
  const list = emptyList();
  list.tabs[0].groups.push({ id: 'g1', name: '白酒', collapsed: false, symbols: [{ id: 'SSE:600519', name: '贵州茅台' }] });
  await writeList(list);
  assert.deepEqual([...store.keys()], [LIST_KEY]);
  const back = await readList();
  assert.deepEqual(back.tabs[0].groups[0].symbols, [{ id: 'SSE:600519', name: '贵州茅台' }]);
});

test('settings are read with defaults, and the language is one of the three', () => {
  assert.deepEqual(readSettings(null), DEFAULT_SETTINGS);
  assert.equal(readSettings({ language: 'fr' }).language, 'zh-CN');
  assert.equal(readSettings({ language: 'en' }).language, 'en');
  assert.equal(readSettings({ language: 'zh-TW' }).language, 'zh-TW');
  assert.equal(readSettings({ trend: 'red' }).trend, 'red');
  assert.equal(readSettings({ trend: 'green' }).trend, 'green');
  assert.equal(readSettings({ trend: 'nope' }).trend, 'green');
  assert.equal(readSettings({ primary: 'name' }).primary, 'name');
  assert.equal(readSettings({ primary: 'code' }).primary, 'code');
  assert.equal(readSettings({ primary: 'nope' }).primary, 'code');
  assert.deepEqual(readSettings({ other: true }), DEFAULT_SETTINGS, 'a field this panel does not keep is dropped');
});

test('settings survive a save and a load', async () => {
  const store = stubStorage();
  await saveSettings({
    language: 'en',
    mode: 'tv',
    consent: { granted: true, v: 1, at: 1700000000000 },
    theme: { preset: 'violet', background: '#101010', text: '#eeeeee', accent: '#ff0000' },
    columns: { visible: ['price', 'percent'], extendedHours: false },
    widths: [90, 60, 70],
  });
  assert.deepEqual([...store.keys()], [SETTINGS_KEY]);
  const back = await loadSettings();
  assert.equal(back.language, 'en');
  assert.equal(back.mode, 'tv');
  assert.deepEqual(back.consent, { granted: true, v: 1, at: 1700000000000 });
  assert.equal(back.theme.preset, 'violet');
  assert.equal(back.theme.background, '#101010');
  assert.deepEqual(back.columns.visible, ['price', 'percent']);
  assert.equal(back.columns.extendedHours, false);
  assert.deepEqual(back.widths, [90, 60, 70]);
});

test('a broken setting falls back to what this panel can show', () => {
  const settings = readSettings({
    theme: { preset: 'nope', background: 'red' },
    columns: { visible: ['nope'], extendedHours: 'yes' },
    widths: [10, 900, 'x'],
    keys: { alpacaId: 42 },
  });
  assert.equal(settings.theme.preset, 'auto');
  assert.equal(settings.theme.background, null);
  assert.deepEqual(settings.columns.visible, ['price', 'change', 'percent']);
  assert.equal(settings.columns.extendedHours, true);
  assert.deepEqual(settings.widths, [76, 58, 60]);
  assert.equal('keys' in settings, false, 'a quote key is not part of this panel');
});

test('a consent record that is broken is dropped, and the mode with it', async () => {
  assert.equal(readSettings({ mode: 'tv', consent: null }).consent, null);
  assert.equal(readSettings({ mode: 'tv', consent: { granted: false, v: 1, at: 1 } }).consent, null);
  assert.equal(readSettings({ mode: 'tv', consent: { granted: true, v: 'x', at: 1 } }).consent, null);
  assert.equal(readSettings({ mode: 'elsewhere' }).mode, 'local');
  assert.equal(readSettings({ mode: 'tv' }).mode, 'tv', 'the mode is stored as it was chosen; modeOf decides');
});

test('a written file carries its name and version, and reads back the same rows', () => {
  const list = emptyList();
  list.tabs[0].groups.push({ id: 'g1', name: '白酒', collapsed: false, symbols: [{ id: 'SSE:600519', name: '贵州茅台' }] });
  const file = toFile(list);
  assert.equal(file.app, 'selfhost-multilist');
  assert.equal(file.version, 1);
  assert.ok(Date.parse(file.saved) > 0);
  const read = fromFile(JSON.stringify(file));
  assert.equal(read.error, undefined);
  assert.equal(read.tabs[0].name, list.tabs[0].name);
  assert.deepEqual(read.tabs[0].groups[0].symbols, [{ id: 'SSE:600519', name: '贵州茅台' }]);
});

test('a file is refused with a reason, not a throw', () => {
  const refused = (tabs) => fromFile(JSON.stringify({ app: 'selfhost-multilist', version: 1, tabs })).error;
  assert.equal(fromFile('not json').error, 'notJson');
  assert.equal(fromFile('{}').error, 'notOurs');
  assert.equal(fromFile(JSON.stringify({ app: 'another-watchlist', version: 1, tabs: [] })).error, 'notOurs');
  assert.equal(fromFile(JSON.stringify({ app: 'selfhost-multilist', version: 7, tabs: [] })).error, 'version');
  assert.equal(fromFile(JSON.stringify({ app: 'selfhost-multilist', version: 1 })).error, 'shape');
  const group = (symbol) => [{ name: 'A', groups: [{ name: 'G', symbols: [symbol] }] }];
  assert.equal(refused(group({ id: 42 })), 'symbol');
  assert.equal(refused(group({ id: 'X'.repeat(60) })), 'symbol');
});

test('the groups are put in the saved order inside their own tab', () => {
  const list = normalizeList({
    tabs: [
      { id: 'all', name: '全部', groups: [] },
      {
        id: 't',
        name: 'T',
        groups: [
          { id: 'g1', name: 'One', symbols: [] },
          { id: 'g2', name: 'Two', symbols: [] },
          { id: 'g3', name: 'Three', symbols: [] },
        ],
      },
      { id: 'u', name: 'U', groups: [{ id: 'h1', name: 'Other', symbols: [] }] },
    ],
    active: 't',
  });
  const sorted = sortGroups(list, 't', ['g3', 'g1', 'gone']);
  assert.deepEqual(sorted.tabs[1].groups.map((group) => group.id), ['g3', 'g1', 'g2']);
  assert.deepEqual(sorted.tabs[2].groups.map((group) => group.id), ['h1'], 'another tab is untouched');
  assert.equal(sortGroups(list, 'gone', ['g1']).tabs[1].groups[0].id, 'g1', 'an unknown tab changes nothing');
});

test('the all tab has an order of its own, and the tabs keep theirs', () => {
  const list = normalizeList({
    tabs: [
      { id: 'all', name: '全部', groups: [] },
      {
        id: 'a',
        name: 'A',
        groups: [
          { id: 'a1', name: '清单一', symbols: [] },
          { id: 'a2', name: '清单二', symbols: [] },
        ],
      },
      { id: 'b', name: 'B', groups: [{ id: 'b1', name: '清单三', symbols: [] }] },
    ],
  });
  const sorted = sortAllGroups(list, ['a2', 'b1', 'a1', 'gone']);
  assert.deepEqual(sorted.allOrder, ['a2', 'b1', 'a1']);
  assert.deepEqual(sorted.tabs[1].groups.map((group) => group.id), ['a1', 'a2'], 'the tab itself is untouched');
  assert.deepEqual(
    orderedGroups(sorted).map(({ group }) => group.id),
    ['a2', 'b1', 'a1'],
    'the all view follows its own order',
  );
  assert.deepEqual(
    orderedGroups({ ...sorted, allOrder: [] }).map(({ group }) => group.id),
    ['a1', 'a2', 'b1'],
    'a group without a saved place falls back to its tab order',
  );
  const inTab = sortGroups(sorted, 'a', ['a2', 'a1']);
  assert.deepEqual(inTab.allOrder, ['a2', 'b1', 'a1'], 'sorting a tab does not move the all view');
  assert.deepEqual(inTab.tabs[1].groups.map((group) => group.id), ['a2', 'a1']);
  assert.deepEqual(normalizeList({ ...sorted, allOrder: ['a2', 'gone', 'a2'] }).allOrder, ['a2'], 'unknown ids are dropped');
});

test('folding a group in the all view reaches the group that is saved', () => {
  const list = normalizeList({
    tabs: [
      { id: 'all', name: '全部', groups: [] },
      { id: 'a', name: 'A', groups: [{ id: 'a1', name: '清单一', symbols: [] }] },
      { id: 'b', name: 'B', groups: [{ id: 'b1', name: '清单二', symbols: [] }] },
    ],
  });
  const shown = orderedGroups(list);
  shown[0].group.collapsed = !shown[0].group.collapsed;
  assert.equal(list.tabs[1].groups[0].collapsed, true, 'a clone would lose the fold');
  shown[0].group.collapsed = !shown[0].group.collapsed;
  assert.equal(list.tabs[1].groups[0].collapsed, false);
});

test('the tabs are put in the saved order, with the all tab still first', () => {
  const list = normalizeList({
    tabs: [
      { id: 'all', name: '全部', groups: [] },
      { id: 'a', name: 'A', groups: [] },
      { id: 'b', name: 'B', groups: [] },
      { id: 'c', name: 'C', groups: [] },
    ],
    active: 'b',
  });
  const sorted = sortTabs(list, ['c', 'a', 'gone']);
  assert.deepEqual(sorted.tabs.map((tab) => tab.id), ['all', 'c', 'a', 'b']);
  assert.equal(sorted.active, 'b', 'the open tab does not change');
  const again = sortTabs(sorted, ['b', 'c']);
  assert.deepEqual(again.tabs.map((tab) => tab.id), ['all', 'b', 'c', 'a']);
});

test('a merged file keeps the list and adds the file after it', () => {
  const list = emptyList();
  list.tabs[0].groups.push({ id: 'g1', name: 'mine', collapsed: false, symbols: [{ id: 'SSE:600519', name: '贵州茅台' }] });
  const merged = mergeTabs(list, [{ name: 'brought', groups: [{ name: 'theirs', symbols: [{ id: 'HKEX:700', name: '腾讯控股' }] }] }]);
  assert.equal(merged.tabs.length, 2);
  assert.equal(merged.tabs[0].groups[0].name, 'mine');
  assert.equal(merged.tabs[1].name, 'brought');
  assert.notEqual(merged.tabs[1].id, list.tabs[0].id);
  assert.deepEqual(merged.tabs[1].groups[0].symbols, [{ id: 'HKEX:700', name: '腾讯控股' }]);
  assert.equal(merged.tabs[1].groups[0].id.length > 0, true);
});

test('the export file is named after the day', () => {
  assert.equal(exportName(new Date(2026, 1, 3)), 'selfhost-multilist-20260203.json');
});
