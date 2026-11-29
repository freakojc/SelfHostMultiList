// A mapping from the code of a TradingView symbol to the code of a symbol that a quote source knows.
//
// Some codes have a chart page on TradingView and no price in any public interface: a warrant, a
// contract of an exchange without an open feed, a listing that only one source names. A mapping says
// "show the price of this other symbol here", while a click still opens the TradingView page of the
// first one. It is a field of the symbol, so it travels in an export and in a backup.

export const mapOf = (symbol) => (typeof symbol?.map === 'string' && symbol.map && symbol.map !== symbol?.id ? symbol.map : null);

export const feedIdOf = (symbol) => mapOf(symbol) ?? String(symbol?.id ?? '');

// The mapping of a code in the list, for the panel that holds the tabs and the groups.
export function mappingOf(list, id) {
  for (const tab of list?.tabs ?? []) {
    for (const group of tab.groups) {
      for (const symbol of group.symbols) {
        if (symbol.id !== id) continue;
        const map = mapOf(symbol);
        if (map) return { id: map, name: symbol.mapName ?? '' };
      }
    }
  }
  return null;
}

// Sets the mapping of every symbol with this code. A feed that is the code itself removes the mapping.
export function applyMapping(list, id, feed) {
  let changed = 0;
  const cleared = !feed || feed.id === id;
  for (const tab of list?.tabs ?? []) {
    for (const group of tab.groups) {
      for (const symbol of group.symbols) {
        if (symbol.id !== id) continue;
        changed += 1;
        if (cleared) {
          delete symbol.map;
          delete symbol.mapName;
          continue;
        }
        symbol.map = feed.id;
        if (feed.name) symbol.mapName = feed.name;
        else delete symbol.mapName;
      }
    }
  }
  return changed;
}

// The codes that the quote sources are asked about, without repeats.
export const feedIdsOf = (list, ids) => [...new Set(ids.map((id) => mappingOf(list, id)?.id ?? id))];
