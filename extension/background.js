// SelfHostMultiList opens one page: the panel. Everything else happens there, in this browser, on
// this machine. There is no account, no server, and no background work but the icon.
//
// Chrome and Edge keep "the icon opens the side panel" as a setting of the extension, written by the
// worker. The worker is not always awake when a user first clicks, and a side panel that was enabled
// for one tab is not enabled for a tab that was opened before the worker woke. So the setting is
// written at every start, for every tab that becomes active or finishes loading, and again when the
// panel says it is open. A click that still lands on nothing opens the panel in a window of its own,
// so the icon never looks dead.

const PANEL_PAGE = 'panel/index.html';

async function enable() {
  try {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  } catch (error) {
    console.warn('panel behavior', error);
  }
  try {
    await chrome.sidePanel.setOptions({ path: PANEL_PAGE, enabled: true });
  } catch (error) {
    console.warn('panel options', error);
  }
}

async function enableTab(tabId) {
  if (typeof tabId !== 'number') return;
  try {
    await chrome.sidePanel.setOptions({ tabId, path: PANEL_PAGE, enabled: true });
  } catch (error) {
    console.warn('panel options for a tab', error);
  }
}

// The side panel is opened by the browser itself when the setting is in place. This is the fallback for
// a click that comes before the setting, or for a browser that answers no side panel at all: the panel
// is opened in a small window instead.
async function openPanel(tab) {
  const target = tab?.windowId !== undefined ? { windowId: tab.windowId } : tab?.id !== undefined ? { tabId: tab.id } : null;
  if (target) {
    try {
      await chrome.sidePanel.open(target);
      return;
    } catch (error) {
      console.warn('open panel', error);
    }
  }
  try {
    await chrome.windows.create({ url: chrome.runtime.getURL(PANEL_PAGE), type: 'popup', width: 400, height: 900 });
  } catch (error) {
    console.warn('open panel window', error);
  }
}

enable();
chrome.runtime.onInstalled.addListener(enable);
chrome.runtime.onStartup.addListener(enable);
chrome.action.onClicked.addListener(openPanel);
chrome.tabs.onActivated.addListener(({ tabId }) => enableTab(tabId));
chrome.tabs.onCreated.addListener((tab) => enableTab(tab.id));
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === 'complete') enableTab(tabId);
});
// A window that comes back to the front gets the setting again, because a worker that sleeps and wakes
// may have missed an update.
chrome.windows.onFocusChanged.addListener(() => enable());

// The panel asks for the setting when it opens; a worker that just woke answers, and the next click of
// the icon is a panel instead of nothing.
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'ready') return false;
  enable().then(() => {
    sendResponse({ ok: true });
  });
  return true;
});
