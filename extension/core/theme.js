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
