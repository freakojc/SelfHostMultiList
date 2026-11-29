import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  COLUMNS,
  DEFAULT_WIDTHS,
  gridTemplate,
  readColumns,
  resizeColumns,
  validWidths,
  visibleWidths,
} from '../extension/core/columns.js';

test('every number column is shown by default, and a broken choice falls back', () => {
  assert.deepEqual(readColumns(null).visible, COLUMNS);
  assert.equal(readColumns(null).extendedHours, true);
  assert.deepEqual(readColumns({ visible: ['nope'] }).visible, COLUMNS);
  assert.deepEqual(readColumns({ visible: ['price', 'percent'] }).visible, ['price', 'percent']);
  assert.equal(readColumns({ visible: [] }).visible.length, 3, 'an empty table would hide the prices for nothing');
});

test('a width outside this panel is replaced by the defaults', () => {
  assert.equal(validWidths(DEFAULT_WIDTHS), true);
  const refused = [[10, 58, 60], [76, 58], ['x', 58, 60]];
  for (const widths of refused) assert.equal(validWidths(widths), false, JSON.stringify(widths));
});

test('the grid gives the symbol column the rest of the row', () => {
  const template = gridTemplate(DEFAULT_WIDTHS, COLUMNS);
  assert.match(template, /^minmax\(80px, 1fr\)/);
  assert.match(template, /38px$/);
  assert.equal((gridTemplate(DEFAULT_WIDTHS, ['price']).match(/minmax\(/g) ?? []).length, 2, 'the symbol column and the one number');
  assert.deepEqual(visibleWidths(DEFAULT_WIDTHS, ['price']), [76]);
});

test('a border drag moves the two columns beside it', () => {
  const next = resizeColumns(DEFAULT_WIDTHS, 1, 10, 200);
  assert.equal(next[0], DEFAULT_WIDTHS[0] + 10);
  assert.equal(next[1], DEFAULT_WIDTHS[1] - 10);
  assert.equal(next[2], DEFAULT_WIDTHS[2]);
});

test('a drag cannot make a column too narrow, too wide, or the symbol column too small', () => {
  const narrow = resizeColumns(DEFAULT_WIDTHS, 0, -500, 200);
  assert.ok(narrow[0] >= 36);
  const wide = resizeColumns(DEFAULT_WIDTHS, 0, 500, 120);
  assert.ok(wide[0] <= 200);
  assert.ok(wide[0] <= 120 - 80 + DEFAULT_WIDTHS[0], 'the symbol column keeps its room');
  const last = resizeColumns(DEFAULT_WIDTHS, 2, 500, 200);
  assert.ok(last[2] <= 200);
  assert.ok(last[1] >= 36);
});

test('a narrow symbol column cannot make the first number column wider than the panel', () => {
  const next = resizeColumns(DEFAULT_WIDTHS, 0, -500, 40);
  assert.ok(next[0] >= DEFAULT_WIDTHS[0], 'no room means no change');
});
