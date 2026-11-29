// The three number columns of a row, and the width each of them is given.
//
// The symbol column keeps whatever is left of the row. A number column can be hidden and keeps its
// width while it is hidden, so it returns at the size it had. A drag on a border moves the two
// columns that touch that border, and nothing else.

export const COLUMNS = ['price', 'change', 'percent'];
const WIDTHS = { price: 76, change: 58, percent: 60 };
export const DEFAULT_WIDTHS = COLUMNS.map((id) => WIDTHS[id]);
const SIZES = { min: 36, max: 200, symbol: 80, button: 38 };
export const MIN_WIDTH = SIZES.min;
export const MAX_WIDTH = SIZES.max;
export const MIN_SYMBOL = SIZES.symbol;
export const BUTTON_WIDTH = SIZES.button;

function between(value, low, high) {
  if (value < low) return low;
  if (value > high) return high;
  return value;
}

// A saved choice of columns is only usable when it names some of these columns and no others.
export function isVisible(value) {
  if (!Array.isArray(value) || value.length === 0) return false;
  for (const id of value) if (!COLUMNS.includes(id)) return false;
  return true;
}

export function readColumns(saved) {
  const wanted = isVisible(saved?.visible) ? saved.visible : COLUMNS;
  const visible = COLUMNS.filter((id) => wanted.includes(id));
  return { visible, extendedHours: saved?.extendedHours !== false };
}

// Widths from the storage are used only when all three of them are widths this panel can draw.
export function validWidths(widths) {
  if (!Array.isArray(widths) || widths.length !== COLUMNS.length) return false;
  for (const width of widths) {
    if (!Number.isFinite(width)) return false;
    if (width < MIN_WIDTH || width > MAX_WIDTH) return false;
  }
  return true;
}

export function visibleWidths(widths, visible) {
  const shown = [];
  for (const id of visible) shown.push(widths[COLUMNS.indexOf(id)]);
  return shown;
}

// The widths of the visible columns are dragged about; this puts them back into the full table.
export function withVisibleWidths(widths, visible, shown) {
  const table = widths.slice();
  for (let at = 0; at < visible.length; at += 1) table[COLUMNS.indexOf(visible[at])] = shown[at];
  return table;
}

// Drags the border left of number column `border` by `delta` pixels. `minimums` is what a search or a
// long name asked a column to keep, and it is never allowed below MIN_WIDTH.
export function resizeColumns(widths, border, delta, symbolWidth, minimums = []) {
  const table = widths.slice();
  const floor = (at) => Math.min(widths[at], Math.max(MIN_WIDTH, minimums[at] ?? 0));
  if (border === 0) {
    // The symbol column is on the left of this border, and it gives up only what it can spare.
    const spare = Math.max(0, symbolWidth - MIN_SYMBOL);
    const room = Math.min(MAX_WIDTH - widths[0], spare);
    table[0] = widths[0] + between(-delta, floor(0) - widths[0], room);
    return table;
  }
  const left = border - 1;
  const right = border;
  const least = Math.max(floor(left) - widths[left], widths[right] - MAX_WIDTH);
  const most = Math.min(MAX_WIDTH - widths[left], widths[right] - floor(right));
  const shift = between(delta, least, most);
  table[left] = widths[left] + shift;
  table[right] = widths[right] - shift;
  return table;
}

export function gridTemplate(widths, visible) {
  const parts = [`minmax(${MIN_SYMBOL}px, 1fr)`];
  for (const width of visibleWidths(widths, visible)) parts.push(`minmax(0, ${width}px)`);
  parts.push(`${BUTTON_WIDTH}px`);
  return parts.join(' ');
}
