import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hexToHsl, hexToHsv, hslToHex, hsvToHex, isHex, mix, paletteVars, PRESETS, presetName, readableOn, readTheme } from '../extension/core/theme.js';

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

test('the colour picker turns a hex colour into sliders and back', () => {
  const violet = hexToHsl('#8b5cf6');
  assert.ok(violet.h >= 250 && violet.h <= 265, `${violet.h}`);
  assert.ok(violet.s >= 85 && violet.s <= 95, `${violet.s}`);
  assert.ok(violet.l >= 60 && violet.l <= 70, `${violet.l}`);
  assert.equal(hslToHex(0, 100, 50), '#ff0000');
  assert.equal(hslToHex(120, 100, 50), '#00ff00');
  assert.equal(hslToHex(240, 100, 50), '#0000ff');
  assert.equal(hslToHex(200, 100, 100), '#ffffff');
  assert.equal(hslToHex(0, 0, 0), '#000000');
  assert.deepEqual(hexToHsl('#000000'), { h: 0, s: 0, l: 0 });
  assert.deepEqual(hexToHsl('nope'), { h: 0, s: 0, l: 0 });
});

test('the colour card moves in saturation and brightness, and comes back to the same colour', () => {
  assert.deepEqual(hexToHsv('#ff0000'), { h: 0, s: 100, v: 100 });
  assert.deepEqual(hexToHsv('#00ff00'), { h: 120, s: 100, v: 100 });
  assert.deepEqual(hexToHsv('#0000ff'), { h: 240, s: 100, v: 100 });
  assert.deepEqual(hexToHsv('#ffffff'), { h: 0, s: 0, v: 100 });
  assert.deepEqual(hexToHsv('#000000'), { h: 0, s: 0, v: 0 });
  assert.deepEqual(hexToHsv('nope'), { h: 0, s: 0, v: 0 });
  assert.equal(hsvToHex(0, 100, 100), '#ff0000');
  assert.equal(hsvToHex(120, 100, 100), '#00ff00');
  assert.equal(hsvToHex(240, 100, 100), '#0000ff');
  assert.equal(hsvToHex(0, 0, 100), '#ffffff');
  assert.equal(hsvToHex(0, 0, 0), '#000000');
  for (const colour of ['#8b5cf6', '#15121f', '#d98324', '#2ea36a']) {
    const hsv = hexToHsv(colour);
    const back = hsvToHex(hsv.h, hsv.s, hsv.v);
    const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
    const was = channels(colour);
    const now = channels(back);
    assert.ok(was.every((value, at) => Math.abs(value - now[at]) <= 4), `${colour} became ${back}`);
  }
});

test('mix and readableOn follow the colours they are given', () => {
  const mixed = [[0, '#000000'], [1, '#ffffff'], [0.5, '#808080']];
  for (const [at, expected] of mixed) assert.equal(mix('#000000', '#ffffff', at), expected);
  const readable = [['#ffffff', '#12161d'], ['#000000', '#ffffff'], ['nonsense', '#ffffff']];
  for (const [background, expected] of readable) assert.equal(readableOn(background), expected);
});
