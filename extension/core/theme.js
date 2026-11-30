// The colours of the panel.
//
// A preset is a whole palette, and a custom palette may change the background, the text and the accent
// alone: every other colour is mixed from them here, so a user never has to pick ten colours to make a
// readable panel. "auto" leaves the palette to the browser's light or dark setting, which is what a new
// install shows.

export const PRESET_AUTO = 'auto';
export const PRESET_CUSTOM = 'custom';
export const PRESETS = [
  { id: PRESET_AUTO, name: ['跟随系统', '跟隨系統', 'Follow the system'] },
  { id: 'day', name: ['日光', '日光', 'Daylight'], bg: '#f6f7f9', card: '#ffffff', text: '#12161d', soft: '#6b7280', line: '#dfe3ea', accent: '#2563eb' },
  { id: 'night', name: ['午夜', '午夜', 'Midnight'], bg: '#12161d', card: '#1a2029', text: '#e8ecf1', soft: '#98a2b3', line: '#2b323d', accent: '#5b8def' },
  { id: 'forest', name: ['森林', '森林', 'Forest'], bg: '#0f1a15', card: '#16241d', text: '#e6f2ea', soft: '#93ad9f', line: '#27382f', accent: '#2ea36a' },
  { id: 'violet', name: ['紫罗兰', '紫羅蘭', 'Violet'], bg: '#15121f', card: '#1e1a2b', text: '#ece9f6', soft: '#a49bbd', line: '#302a44', accent: '#8b5cf6' },
  { id: 'amber', name: ['琥珀', '琥珀', 'Amber'], bg: '#1b140d', card: '#241b12', text: '#f6ecdf', soft: '#b8a58d', line: '#3a2c1e', accent: '#d98324' },
];

const indexOfTheme = (id) => PRESETS.findIndex((preset) => preset.id === id);

export const isHex = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

// #rrggbb and a weight in [0, 1]: 0 is the first colour, 1 the second.
export function mix(from, to, weight) {
  const part = (hex, at) => parseInt(hex.slice(at, at + 2), 16);
  const channel = (at) => Math.round(part(from, at) * (1 - weight) + part(to, at) * weight);
  return `#${[1, 3, 5].map((at) => channel(at).toString(16).padStart(2, '0')).join('')}`;
}

// Black or white, whichever a reader sees better on the colour.
export function readableOn(background) {
  if (!isHex(background)) return '#ffffff';
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(background.slice(at, at + 2), 16) / 255);
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return light > 0.55 ? '#12161d' : '#ffffff';
}

// #rrggbb to hue (0-360), saturation (0-100) and lightness (0-100). The colour picker keeps its three
// sliders in this form, because a slider is easier to move than a pair of hex digits.
export function hexToHsl(hex) {
  if (!isHex(hex)) return { h: 0, s: 0, l: 0 };
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const l = (high + low) / 2;
  const delta = high - low;
  if (delta === 0) return { h: 0, s: 0, l: Math.round(l * 100) };
  const s = l > 0.5 ? delta / (2 - high - low) : delta / (high + low);
  let h;
  if (high === r) h = (g - b) / delta + (g < b ? 6 : 0);
  else if (high === g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  return { h: Math.round(h * 60), s: Math.round(s * 100), l: Math.round(l * 100) };
}

// The other direction: a colour from the three values of the picker.
export function hslToHex(h, s, l) {
  const hue = (((h % 360) + 360) % 360) / 360;
  const saturation = Math.min(100, Math.max(0, s)) / 100;
  const lightness = Math.min(100, Math.max(0, l)) / 100;
  if (saturation === 0) {
    const grey = Math.round(lightness * 255);
    return `#${[grey, grey, grey].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
  }
  const q = lightness < 0.5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;
  const channel = (position) => {
    let value = position;
    if (value < 0) value += 1;
    if (value > 1) value -= 1;
    if (value < 1 / 6) return p + (q - p) * 6 * value;
    if (value < 1 / 2) return q;
    if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
    return p;
  };
  const values = [hue + 1 / 3, hue, hue - 1 / 3].map((position) => Math.round(channel(position) * 255));
  return `#${values.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

// The 2D card picks saturation and brightness, which is the HSV square that a reader knows from an
// image editor: the top left is white, the top right is the pure hue, and the bottom edge is black.
export function hexToHsv(hex) {
  if (!isHex(hex)) return { h: 0, s: 0, v: 0 };
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const delta = high - low;
  let h = 0;
  if (delta !== 0) {
    if (high === r) h = (g - b) / delta + (g < b ? 6 : 0);
    else if (high === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
  }
  return {
    h: Math.round(h * 60),
    s: high === 0 ? 0 : Math.round((delta / high) * 100),
    v: Math.round(high * 100),
  };
}

export function hsvToHex(h, s, v) {
  const hue = (((h % 360) + 360) % 360) / 60;
  const saturation = Math.min(100, Math.max(0, s)) / 100;
  const value = Math.min(100, Math.max(0, v)) / 100;
  const chroma = value * saturation;
  const part = chroma * (1 - Math.abs((hue % 2) - 1));
  const floor = Math.floor(hue);
  const [r, g, b] = floor === 0 ? [chroma, part, 0]
    : floor === 1 ? [part, chroma, 0]
    : floor === 2 ? [0, chroma, part]
    : floor === 3 ? [0, part, chroma]
    : floor === 4 ? [part, 0, chroma]
    : [chroma, 0, part];
  const base = value - chroma;
  return `#${[r, g, b].map((channel) => Math.round((channel + base) * 255).toString(16).padStart(2, '0')).join('')}`;
}

// The palette that a stored theme adds up to. auto means "no colour of our own"; custom means "the
// colours of the user, mixed here".
export function paletteOf(theme) {
  if (theme?.preset === PRESET_AUTO || theme?.preset === PRESET_CUSTOM || indexOfTheme(theme?.preset) === -1) return null;
  const preset = PRESETS[indexOfTheme(theme.preset)];
  return {
    bg: preset.bg,
    card: preset.card,
    text: preset.text,
    soft: preset.soft,
    line: preset.line,
    accent: preset.accent,
  };
}

// The values of the CSS variables of a palette. A colour that the user changed is used as it is, and
// the card and the lines are mixed from it, so a custom palette stays coherent.
export function paletteVars(theme) {
  const base = paletteOf(theme) ?? paletteOf({ preset: 'day' });
  const bg = isHex(theme?.background) ? theme.background : base.bg;
  const text = isHex(theme?.text) ? theme.text : base.text;
  const accent = isHex(theme?.accent) ? theme.accent : base.accent;
  return {
    '--paper': bg,
    '--card': mix(bg, text, 0.06),
    '--ink': text,
    '--soft': mix(text, bg, 0.45),
    '--line': mix(bg, text, 0.18),
    '--accent': accent,
    '--accent-ink': readableOn(accent),
  };
}

// A stored theme, made safe: a palette that is not known becomes auto, and a colour that is not
// #rrggbb is dropped.
export function readTheme(saved) {
  const theme = saved && typeof saved === 'object' ? saved : {};
  const known = theme.preset === PRESET_CUSTOM || indexOfTheme(theme.preset) !== -1;
  const preset = known ? theme.preset : PRESET_AUTO;
  const colour = (value) => (isHex(value) ? value.toLowerCase() : null);
  return {
    preset,
    background: colour(theme.background),
    text: colour(theme.text),
    accent: colour(theme.accent),
  };
}

export const presetName = (id, column) => PRESETS[indexOfTheme(id)]?.name[column] ?? id;
