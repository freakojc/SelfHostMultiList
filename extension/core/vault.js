// The list on this machine.
//
// One key holds the whole list, so a save writes one value and a read comes back whole: no order key,
// no per-group keys, and no way for two of them to disagree. Settings are a second key. Nothing is
// sent anywhere; chrome.storage.local is a store on this computer, not a sync area.

import { DEFAULT_WIDTHS, readColumns, validWidths } from './columns.js';
import { readTheme } from './theme.js';

export const LIST_KEY = 'shm:list';
export const SETTINGS_KEY = 'shm:settings';
export const LIST_VERSION = 1;
// The tab that shows every group of every tab. It always exists, it is always the first tab, and it
// has no close button.
export const ALL_TAB = 'all';
export const ALL_NAME = '全部';

const newId = (prefix) => `${prefix}${crypto.randomUUID().slice(0, 8)}`;

export const newTab = (name) => ({ id: newId('t'), name, groups: [] });
export const newGroup = (name) => ({ id: newId('g'), name, collapsed: false, symbols: [] });

// An empty list has the all tab, the one that a new install shows.
export function emptyList() {
  const tab = { id: ALL_TAB, name: ALL_NAME, groups: [] };
  return { version: LIST_VERSION, tabs: [tab], active: tab.id };
}

// A mapping of a symbol, kept only when it points at another code.
const mapFields = (symbol) => {
  const fields = {};
  if (typeof symbol.map === 'string' && symbol.map && symbol.map !== symbol.id) fields.map = symbol.map;
  if (typeof symbol.mapName === 'string' && symbol.mapName) fields.mapName = symbol.mapName;
  return fields;
};

// A list read from storage, made safe: a broken value falls back to an empty list rather than
// stopping the panel, and every tab and group gets its fields.
export function normalizeList(value) {
  if (!value || typeof value !== 'object' || !Array.isArray(value.tabs)) return emptyList();
  const tabs = value.tabs
    .filter((tab) => tab && typeof tab.name === 'string')
    .map((tab) => ({
      id: typeof tab.id === 'string' && tab.id ? tab.id : newId('t'),
      name: tab.name,
      groups: (Array.isArray(tab.groups) ? tab.groups : [])
        .filter((group) => group && typeof group.name === 'string')
        .map((group) => ({
          id: typeof group.id === 'string' && group.id ? group.id : newId('g'),
          name: group.name,
          collapsed: group.collapsed === true,
          symbols: (Array.isArray(group.symbols) ? group.symbols : [])
            .filter((symbol) => symbol && typeof symbol.id === 'string')
            .map((symbol) => {
              const name = typeof symbol.name === 'string' ? symbol.name : '';
              return { id: symbol.id, name, ...mapFields(symbol) };
            }),
        })),
    }));
  if (tabs.length === 0) tabs.push({ id: ALL_TAB, name: ALL_NAME, groups: [] });
  // The all tab is always there and always the first: a list saved before it existed gives its first
  // tab the id, so the groups of that tab keep their place and the all view is not empty.
  let all = tabs.find((tab) => tab.id === ALL_TAB);
  if (!all) {
    tabs[0] = { ...tabs[0], id: ALL_TAB };
    all = tabs[0];
  }
  tabs.splice(tabs.indexOf(all), 1);
  tabs.unshift(all);
  if (!all.name) all.name = ALL_NAME;
  const active = tabs.some((tab) => tab.id === value.active) ? value.active : tabs[0].id;
  return { version: LIST_VERSION, tabs, active };
}

export async function readList() {
  const stored = await chrome.storage.local.get(LIST_KEY);
  return normalizeList(stored?.[LIST_KEY]);
}

export function writeList(list) {
  return chrome.storage.local.set({ [LIST_KEY]: normalizeList(list) });
}

// The language of the panel, how it talks to TradingView, the colours and the columns. `consent` is the
// record of the warning that the high-comfort mode shows; without one of the current warning, that mode
// is not used.
export const DEFAULT_SETTINGS = {
  language: 'zh-CN',
  mode: 'local',
  consent: null,
  theme: readTheme(null),
  columns: readColumns(null),
  widths: [...DEFAULT_WIDTHS],
};

const readConsent = (value) => {
  if (!value || typeof value !== 'object' || value.granted !== true) return null;
  const v = Number(value.v);
  const at = Number(value.at);
  return Number.isFinite(v) && Number.isFinite(at) ? { granted: true, v, at } : null;
};

export function readSettings(raw) {
  const value = raw ?? {};
  return {
    language: ['zh-CN', 'zh-TW', 'en'].includes(value.language) ? value.language : DEFAULT_SETTINGS.language,
    mode: value.mode === 'tv' ? 'tv' : 'local',
    consent: readConsent(value.consent),
    theme: readTheme(value.theme),
    columns: readColumns(value.columns),
    widths: validWidths(value.widths) ? [...value.widths] : [...DEFAULT_WIDTHS],
  };
}

export async function loadSettings() {
  const stored = await chrome.storage.local.get(SETTINGS_KEY);
  return readSettings(stored?.[SETTINGS_KEY]);
}

export function saveSettings(settings) {
  return chrome.storage.local.set({ [SETTINGS_KEY]: readSettings(settings) });
}

// ── the file that a list can be carried in ──
// The envelope says what it is, so a file of another program is refused with a sentence, and the
// version says how to read it before anything is read.
export const FILE_KIND = 'selfhost-multilist';
export const FILE_VERSION = 1;

export function toFile(list) {
  const tabs = [];
  for (const tab of list.tabs) {
    const groups = [];
    for (const group of tab.groups) {
      const symbols = group.symbols.map((symbol) => {
        const row = { id: symbol.id, name: symbol.name };
        return { ...row, ...mapFields(symbol) };
      });
      groups.push({ name: group.name, symbols });
    }
    tabs.push({ name: tab.name, groups });
  }
  return { app: FILE_KIND, version: FILE_VERSION, saved: new Date().toISOString(), tabs };
}

// Reads a file, and says what is wrong with it in plain words. Returns { tabs } or { error }.
export function fromFile(text) {
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: 'notJson' };
  }
  if (!data || data.app !== FILE_KIND) return { error: 'notOurs' };
  if (data.version !== FILE_VERSION) return { error: 'version', version: String(data.version) };
  if (!Array.isArray(data.tabs)) return { error: 'shape' };
  const tabs = [];
  for (const tab of data.tabs) {
    if (!tab || typeof tab.name !== 'string' || !Array.isArray(tab.groups)) return { error: 'shape' };
    const groups = [];
    for (const group of tab.groups) {
      if (!group || typeof group.name !== 'string' || !Array.isArray(group.symbols)) return { error: 'shape' };
      const symbols = [];
      for (const symbol of group.symbols) {
        if (!symbol || typeof symbol.id !== 'string' || symbol.id.length > 48) return { error: 'symbol' };
        const row = { id: symbol.id, name: typeof symbol.name === 'string' ? symbol.name : '' };
        if (symbol.map !== undefined) {
          if (typeof symbol.map !== 'string' || !symbol.map || symbol.map.length > 48 || symbol.map === symbol.id) return { error: 'symbol' };
          row.map = symbol.map;
        }
        if (symbol.mapName !== undefined) row.mapName = typeof symbol.mapName === 'string' ? symbol.mapName : '';
        symbols.push(row);
      }
      groups.push({ name: group.name, collapsed: false, symbols });
    }
    tabs.push({ name: tab.name, groups });
  }
  return { tabs };
}

// Adds the tabs of a file after the tabs of the list, with new ids.
export function mergeTabs(list, tabs) {
  const next = normalizeList(list);
  for (const tab of tabs) {
    const created = { id: newId('t'), name: tab.name, groups: [] };
    for (const group of tab.groups) {
      const copy = newGroup(group.name);
      copy.symbols = group.symbols.map((symbol) => Object.assign({}, symbol));
      created.groups.push(copy);
    }
    next.tabs.push(created);
  }
  return next;
}

// Puts the custom tabs in the order that the sort dialog saved. The all tab is still first, and an id
// that is no longer there is passed over.
export function sortTabs(list, ids) {
  const next = normalizeList(list);
  const all = next.tabs.find((tab) => tab.id === ALL_TAB);
  const custom = next.tabs.filter((tab) => tab.id !== ALL_TAB);
  const placed = [];
  for (const id of ids) {
    const tab = custom.find((item) => item.id === id);
    if (tab && !placed.includes(tab)) placed.push(tab);
  }
  for (const tab of custom) if (!placed.includes(tab)) placed.push(tab);
  next.tabs = all ? [all, ...placed] : placed;
  return next;
}

export const fileStamp = (date = new Date()) => {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
};

export const exportName = (date) => `selfhost-multilist-${fileStamp(date)}.json`;
