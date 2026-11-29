// A list that was pasted as text.
//
// TradingView cannot copy a whole watchlist to the clipboard, so this is the way for a reader who keeps
// the zero-injection mode: one code per line, and a line that starts with ### opens a section. The text
// becomes one tab with a group for each section.

import { readSymbol } from './symbol.js';

export const PASTE_NAME = '粘贴清单';

export function pasteToTabs(text, name = PASTE_NAME) {
  const groups = [];
  let current = null;
  const open = (title) => {
    current = { name: title || name, symbols: [] };
    groups.push(current);
  };
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean) continue;
    if (clean.startsWith('###')) {
      open(clean.slice(3).trim());
      continue;
    }
    const read = readSymbol(clean);
    if (!read?.symbol) continue;
    if (!current) open(name);
    if (!current.symbols.some((symbol) => symbol.id === read.symbol)) current.symbols.push({ id: read.symbol, name: '' });
  }
  const kept = groups.filter((group) => group.symbols.length > 0);
  return [{ name, groups: kept }];
}
