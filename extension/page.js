// Code that is handed to one of the user's TradingView tabs, and runs there only in high-comfort mode.
// The tab is already signed in, so a request sent from it carries the session that the extension itself
// never holds; and the chart can be pointed at another symbol without a reload, which would throw away
// the indicators that were never saved.
//
// chrome.scripting copies a function out of this file as text, so each function must be able to stand
// alone: no imports, no names from around it, only the page and the arguments it is handed.

// The signed-in user's watchlists, read the way the page reads them.
export async function readWatchlists() {
  const url = `${location.origin}/api/v1/symbols_list/custom/`;
  const options = { credentials: 'include', signal: AbortSignal.timeout(15000) };
  try {
    const answer = await fetch(url, options);
    if (!answer.ok) return { error: `HTTP ${answer.status}` };
    const lists = await answer.json();
    return { lists };
  } catch (error) {
    if (error.name === 'TimeoutError') return { error: 'timeout' };
    return { error: error.message };
  }
}

// The site's symbol search refuses an extension page, but answers its own pages, so the request is
// made here.
export async function searchSymbols(text, lang) {
  const endpoint = new URL('https://symbol-search.tradingview.com/symbol_search/v3/');
  const query = { text, hl: '1', exchange: '', lang, search_type: '', domain: 'production' };
  for (const key of Object.keys(query)) endpoint.searchParams.append(key, query[key]);
  const options = { credentials: 'omit', signal: AbortSignal.timeout(8000) };
  try {
    const answer = await fetch(endpoint, options);
    if (!answer.ok) return { error: `HTTP ${answer.status}` };
    const json = await answer.json();
    return { json };
  } catch (error) {
    if (error.name === 'TimeoutError') return { error: 'timeout' };
    return { error: error.message };
  }
}

// Points the open chart at a symbol through the page's own search box. A symbol counts as accepted when
// the box closes: a chart that is still drawing is not a failure, and loading a new address instead
// would lose unsaved work.
export async function setChartSymbol(symbolId) {
  const pause = (ms) => new Promise((wake) => window.setTimeout(wake, ms));
  const poll = async (probe, timeout) => {
    const stop = performance.now() + timeout;
    do {
      const found = probe();
      if (found) return found;
      await pause(40);
    } while (performance.now() < stop);
    return null;
  };

  const opener = document.querySelector('#header-toolbar-symbol-search') ?? document.querySelector('[data-name="symbol-search"]');
  if (!opener) return false;
  opener.click();

  const box = await poll(() => {
    const focused = document.activeElement;
    return focused?.matches?.('input[data-role="search"]') ? focused : null;
  }, 1500);
  if (!box) return false;

  // The box is controlled by the page: its own value setter has to be used, or the page does not see
  // the text and the Enter below finds nothing.
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  if (descriptor?.set) descriptor.set.call(box, symbolId);
  else box.value = symbolId;
  box.dispatchEvent(new Event('input', { bubbles: true }));
  await pause(180);
  const enter = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter', code: 'Enter', keyCode: 13, which: 13 });
  box.dispatchEvent(enter);

  return Boolean(await poll(() => !box.isConnected, 5000));
}
