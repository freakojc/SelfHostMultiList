import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isHex, mix, paletteVars, PRESETS, presetName, readableOn, readTheme } from '../extension/core/theme.js';

test('the presets hold a full palette, and auto is the first one', () => {
  assert.equal(PRESETS[0].id, 'auto');
  for (const preset of PRESETS.slice(1)) {
    assert.ok(isHex(preset.bg) && isHex(preset.card) && isHex(preset.text) && isHex(preset.accent), preset.id);
  }
});

test('a stored theme keeps a known preset and #rrggbb colours only', () => {
  assert.deepEqual(readTheme(null), { preset: 'auto', background: null, text: null, accent: null });
  assert.equal(readTheme({ preset: 'nope', background: 'red' }).preset, 'auto');
  assert.equal(readTheme({ preset: 'nope', background: 'red' }).background, null);
  assert.equal(readTheme({ preset: 'violet', accent: '#ABCDEF' }).accent, '#abcdef');
  assert.equal(readTheme({ preset: 'custom', background: '#101010' }).preset, 'custom', 'a custom palette is a choice too');
});

test('a palette mixes the card and the line out of the colours it is given', () => {
  const vars = paletteVars({ preset: 'day', background: '#000000', text: '#ffffff', accent: '#ff0000' });
  assert.equal(vars['--paper'], '#000000');
  assert.equal(vars['--ink'], '#ffffff');
  assert.equal(vars['--accent'], '#ff0000');
  assert.match(vars['--card'], /^#/);
  assert.notEqual(vars['--card'], vars['--paper']);
  assert.match(vars['--soft'], /^#/);
});

test('a name is chosen by the language of the panel', () => {
  assert.equal(presetName('violet', 0), '紫罗兰');
  assert.equal(presetName('violet', 1), '紫羅蘭');
  assert.equal(presetName('violet', 2), 'Violet');
  assert.equal(presetName('nope', 0), 'nope');
});

test('mix and readableOn follow the colours they are given', () => {
  const mixed = [[0, '#000000'], [1, '#ffffff'], [0.5, '#808080']];
  for (const [at, expected] of mixed) assert.equal(mix('#000000', '#ffffff', at), expected);
  const readable = [['#ffffff', '#12161d'], ['#000000', '#ffffff'], ['nonsense', '#ffffff']];
  for (const [background, expected] of readable) assert.equal(readableOn(background), expected);
});
