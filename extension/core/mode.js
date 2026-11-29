// How the panel talks to TradingView.
//
// The default is the zero-injection mode: the panel never runs anything inside a TradingView page. A
// click opens the chart address in a tab, and a name is looked up in the public indexes, so an install
// that never asked for more stays exactly that.
//
// The high-comfort mode may run a short function inside one of the user's own TradingView tabs. It
// reads the watchlists that the page can read because the user is signed in, and it can set the symbol
// of a chart without reloading the page. It is off until the user reads the warning and agrees, and a
// copy of that agreement is stored with the version of the warning, so a new warning asks again.

export const LOCAL = 'local';
export const TV = 'tv';
export const MODES = [LOCAL, TV];
export const CONSENT_VERSION = 1;

// A consent record of the current warning. An older record (or none) does not count.
export const grantConsent = (now = Date.now()) => ({ v: CONSENT_VERSION, granted: true, at: now });
export const hasConsent = (record) => record?.granted === true && Number(record.v) >= CONSENT_VERSION;

// The mode that the stored settings add up to: a high-comfort setting without a consent of the current
// warning is the default mode, so a record that is missing or stale cannot script a page.
export const modeOf = (settings) => (settings?.mode === TV && hasConsent(settings?.consent) ? TV : LOCAL);

export const usesPage = (mode) => mode === TV;
