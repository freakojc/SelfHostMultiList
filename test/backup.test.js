import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backupName, createBackup, readBackup } from '../extension/core/backup.js';
import { emptyList } from '../extension/core/vault.js';

const list = () => {
  const value = emptyList();
  value.tabs[0].groups.push({
    id: 'g1',
    name: '酒',
    collapsed: false,
    symbols: [{ id: 'CBOE:XYZ', name: 'Xyz', map: 'SSE:600519', mapName: '贵州茅台' }],
  });
  return value;
};

const settings = () => ({
  language: 'en',
  mode: 'tv',
  consent: { granted: true, v: 1, at: 1 },
  theme: { preset: 'violet', background: null, text: null, accent: null },
  columns: { visible: ['price'], extendedHours: false },
  widths: [80, 58, 60],
});

test('a backup holds the list and the settings', () => {
  const file = createBackup(list(), settings(), new Date('2026-01-02T03:04:05Z'));
  assert.equal(file.app, 'selfhost-multilist-backup');
  assert.equal(file.version, 1);
  assert.equal(file.saved, '2026-01-02T03:04:05.000Z');
  assert.equal(file.list.app, 'selfhost-multilist');
  assert.equal(file.list.tabs[0].groups[0].symbols[0].map, 'SSE:600519');
  assert.equal(file.settings.theme.preset, 'violet');
});

test('a backup reads back the list and the settings', () => {
  const read = readBackup(JSON.stringify(createBackup(list(), settings())));
  assert.equal(read.error, undefined);
  assert.equal(read.list[0].groups[0].symbols[0].mapName, '贵州茅台');
  assert.equal(read.settings.theme.preset, 'violet');
  assert.deepEqual(read.settings.columns.visible, ['price']);
  assert.equal(read.settings.language, 'en');
});

test('a file that is not a backup is refused with a reason', () => {
  assert.equal(readBackup('no json').error, 'notJson');
  assert.equal(readBackup('{"app":"something"}').error, 'notBackup');
  assert.equal(readBackup(JSON.stringify({ app: 'selfhost-multilist-backup', version: 9, list: {} })).error, 'version');
});

test('the file is named after the day of the backup', () => {
  assert.equal(backupName(new Date(2026, 0, 2)), 'selfhostmultilist-backup-20260102.json');
});
