// What TradingView answers, read in this project's own shape.
//
// Two answers matter here: the symbol search of the site, which names a symbol and gives the id that
// its chart page uses, and the list of the watchlists of the signed-in user, which becomes a tab with
// a group for each ### section of a list.

import { marketOf } from './symbol.js';

const SYMBOL_ID = /^[A-Z_]+:[A-Z0-9._!&-]+$/;
const SECTION = '###';

const stripTags = (value) => String(value ?? '').replaceAll('</em>', '').replaceAll('<em>', '').trim();

// A result is {symbol, prefix, exchange, description, contracts}, and a futures result keeps its
// contracts in a list: the continuous contract follows the front month, and the first one is taken
// when no contract is continuous.
const contractOf = (item) => {
  const contracts = Array.isArray(item?.contracts) ? item.contracts : [];
  return contracts.find((contract) => Array.isArray(contract.typespecs) && contract.typespecs.includes('continuous')) ?? contracts[0];
};

export function parseSearch(payload) {
  const rows = Array.isArray(payload?.symbols) ? payload.symbols : [];
  const seen = new Set();
  const found = [];
  for (const item of rows) {
    const exchange = item?.prefix ?? item?.source_id ?? item?.exchange;
    const code = stripTags(contractOf(item)?.symbol ?? item?.symbol);
    if (!exchange || !code) continue;
    const id = `${exchange}:${code}`;
    if (seen.has(id) || !SYMBOL_ID.test(id) || !marketOf(id)) continue;
    seen.add(id);
    found.push({ id, name: stripTags(item.description) });
  }
  return found;
}

// A signed-out user gets the sample list of the site, which has no id.
export const isSignedOut = (lists) => {
  if (!Array.isArray(lists) || lists.length === 0) return false;
  return lists.every((list) => list?.id === null);
};

// A watchlist becomes a tab. A line that starts with ### opens a group, and the symbols before the
// first line go to a group named after the list. An empty group is left out.
export function watchlistsToTabs(lists) {
  const result = [];
  for (const list of Array.isArray(lists) ? lists : []) {
    const name = stripTags(list?.name) || 'TradingView';
    const sections = [];
    let open = null;
    for (const entry of Array.isArray(list?.symbols) ? list.symbols : []) {
      const line = String(entry ?? '').trim();
      if (!line) continue;
      if (line.startsWith(SECTION)) {
        open = { name: stripTags(line.slice(SECTION.length)) || name, symbols: [] };
        sections.push(open);
        continue;
      }
      if (!SYMBOL_ID.test(line)) continue;
      if (!open) {
        open = { name, symbols: [] };
        sections.push(open);
      }
      if (!open.symbols.some((symbol) => symbol.id === line)) open.symbols.push({ id: line, name: '' });
    }
    result.push({ name, groups: sections.filter((section) => section.symbols.length > 0) });
  }
  return result;
}
