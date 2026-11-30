// The panel: the list, the quotes, and every dialog that changes them.
//
// The list is one value in chrome.storage.local (core/vault.js). Prices come from the readers of
// core/pricebook.js, one round per refresh, and a reader that fails only costs the symbols it was
// asked about. A mapped symbol asks with the code of its feed symbol, and its answer is kept under the
// code of the list. Nothing is sent anywhere but the price and name requests themselves.

import { backupName, createBackup, readBackup } from '../core/backup.js';
import { COLUMNS, DEFAULT_WIDTHS, gridTemplate, readColumns, resizeColumns, validWidths, visibleWidths } from '../core/columns.js';
import { coinNameOf, findSymbols } from '../core/finder.js';
import { applyMapping, feedIdsOf, mappingOf } from '../core/mapping.js';
import { grantConsent, LOCAL, modeOf, TV, usesPage } from '../core/mode.js';
import { pasteToTabs } from '../core/paste.js';
import { changeOf, extendedOf, priceText, pricesOf } from '../core/pricebook.js';
import { decimalsOf, marketOf, needsExchange, readSymbol, tickerOf } from '../core/symbol.js';
import { hexToHsl, hexToHsv, hslToHex, hsvToHex, isHex, paletteVars, PRESETS, presetName, readableOn } from '../core/theme.js';
import { isSignedOut, parseSearch, watchlistsToTabs } from '../core/tv.js';
import {
  ALL_TAB,
  DEFAULT_SETTINGS,
  emptyList,
  exportName,
  fromFile,
  loadSettings,
  mergeTabs,
  newGroup,
  newTab,
  normalizeList,
  orderedGroups,
  readList,
  saveSettings,
  sortAllGroups,
  sortGroups,
  sortTabs,
  toFile,
  writeList,
} from '../core/vault.js';
import { currentLanguage, LANGUAGE_NAMES, LANGUAGES, text, useLanguage } from '../core/words.js';
import { readWatchlists, searchSymbols, setChartSymbol } from '../page.js';

const REFRESH_MS = 30_000;
const MESSAGE_MS = 5_000;
const DEFAULT_GROUP = '自选';
const VERSION = chrome.runtime.getManifest().version;
const GITHUB_URL = 'https://github.com/freakojc/SelfHostMultiList';

const SEARCH_TYPES = [
  ['', 'searchTypeAll'],
  ['stocks', 'searchTypeStocks'],
  ['funds', 'searchTypeFunds'],
  ['crypto', 'searchTypeCrypto'],
  ['futures', 'searchTypeFutures'],
  ['index', 'searchTypeIndex'],
];

const state = {
  list: emptyList(),
  settings: null,
  mode: LOCAL,
  prices: new Map(),
  extended: new Map(),
  lastAt: null,
  message: '',
  bad: false,
  busy: false,
  selected: null,
  addingTo: null,
  search: { text: '', type: '', results: [], active: 0, for: '' },
  drag: null,
};

const $ = (id) => document.getElementById(id);
const groupsBox = $('groups');
const tabsBar = $('tabs');
const menu = $('menu');

// ── small helpers ──
const unused = (value) => value === null || value === undefined || value === false;

function node(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const key of Object.keys(props)) {
    const value = props[key];
    if (unused(value)) continue;
    if (key === 'class') element.className = value;
    else if (key === 'style') Object.assign(element.style, value);
    else if (key === 'dataset') Object.assign(element.dataset, value);
    else if (typeof value === 'function' && key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else element.setAttribute(key, String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (unused(child)) continue;
    element.append(child instanceof Node ? child : String(child));
  }
  return element;
}

const activeTab = () => state.list.tabs.find((tab) => tab.id === state.list.active) ?? state.list.tabs[0];
const allSymbols = () => state.list.tabs.flatMap((tab) => tab.groups.flatMap((group) => group.symbols));
const uniqueSymbols = () => {
  const seen = new Map();
  for (const symbol of allSymbols()) if (!seen.has(symbol.id)) seen.set(symbol.id, symbol);
  return [...seen.values()];
};
const save = () => writeList(state.list);
const saveSettingsNow = () => saveSettings(state.settings).catch((error) => report(text('saveFailed', { message: error.message })));

function groupForAdding() {
  const tab = activeTab();
  const existing = tab.groups.find((group) => group.name === DEFAULT_GROUP) ?? tab.groups[0];
  if (existing) return existing;
  const group = newGroup(DEFAULT_GROUP);
  tab.groups.push(group);
  return group;
}

let messageTimer = null;

function setMessage(message, bad = false) {
  state.message = message;
  state.bad = bad;
  renderMessage();
  if (messageTimer) {
    clearTimeout(messageTimer);
    messageTimer = null;
  }
  // A line at the bottom is a note that the step was done, not a badge: it goes away by itself, and a
  // newer note starts the wait again.
  if (message) {
    messageTimer = setTimeout(() => {
      messageTimer = null;
      setMessage('');
    }, MESSAGE_MS);
  }
}

// A message stays until it is replaced or closed: the panel is a page that a reader leaves open, and
// an old line at the bottom must not stay there for good.
function renderMessage() {
  const box = $('message-bar');
  box.classList.toggle('bad', state.bad);
  $('message-text').textContent = state.message;
  box.hidden = !state.message;
}

// ── dialogs ──
function dialog({ title, body = [], actions = [], onDismiss, closeOnBackdrop = true }) {
  const box = node('dialog', { class: 'dialog' });
  const close = () => {
    box.close();
    box.remove();
  };
  const dismiss = () => {
    close();
    onDismiss?.();
  };
  if (title) box.append(node('h2', { class: 'dialog-title' }, title));
  for (const part of [body].flat()) if (part) box.append(part);
  if (actions.length > 0) {
    const bar = node('div', { class: 'dialog-actions' });
    for (const action of actions) {
      bar.append(
        node(
          'button',
          {
            type: 'button',
            class: `text-button ${action.tone ?? ''}`.trim(),
            onclick: () => {
              close();
              action.onClick?.();
            },
          },
          action.label,
        ),
      );
    }
    box.append(bar);
  }
  box.addEventListener('cancel', dismiss);
  if (closeOnBackdrop) {
    box.addEventListener('click', (event) => {
      if (event.target === box) dismiss();
    });
  }
  document.body.append(box);
  box.showModal();
  return box;
}

function askText(title, value = '') {
  return new Promise((resolve) => {
    const input = node('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', value });
    dialog({
      title,
      body: node('div', { class: 'field' }, input),
      onDismiss: () => resolve(null),
      actions: [
        { label: text('cancel'), onClick: () => resolve(null) },
        { label: text('save'), tone: 'primary', onClick: () => resolve(input.value.trim()) },
      ],
    });
    input.focus();
    input.select();
  });
}

const report = (message) => dialog({ title: text('title'), body: node('p', { class: 'dialog-body' }, message), actions: [{ label: text('close'), tone: 'primary' }] });

// What the panel is, which version is running, where the code lives, and where the prices come from.
// The address is written here as well as in the manifest because a reader of the panel should not have
// to open the browser's extension page to find it.
function aboutDialog() {
  const sources = ['sourceCnHk', 'sourceTw', 'sourceYahoo', 'sourceCoin', 'sourceName'];
  dialog({
    title: text('about'),
    body: node(
      'div',
      { class: 'about' },
      node('p', { class: 'about-name' }, 'SelfHostMultiList'),
      node('p', { class: 'about-version' }, text('aboutVersion', { version: VERSION })),
      node('p', { class: 'about-tagline' }, text('aboutTagline')),
      node('p', { class: 'about-github' }, `${text('aboutGithub')}：`, node('a', { href: GITHUB_URL, target: '_blank', rel: 'noreferrer' }, GITHUB_URL)),
      node('h3', { class: 'about-heading' }, text('sources')),
      node('ul', { class: 'about-list' }, ...sources.map((key) => node('li', {}, text(key)))),
      node('p', { class: 'about-note' }, text('sourceNote')),
    ),
    actions: [{ label: text('close'), tone: 'primary' }],
  });
}

function confirmValue({ title, body, options }) {
  return new Promise((resolve) => {
    dialog({
      title,
      body: node('p', { class: 'dialog-body' }, body),
      onDismiss: () => resolve(null),
      actions: options.map((option) => ({
        label: option.label,
        tone: option.tone,
        onClick: () => resolve(option.value),
      })),
    });
  });
}

// ── the colours ──
function applyTheme() {
  const root = document.documentElement;
  root.dataset.trend = state.settings?.trend === 'red' ? 'red' : 'green';
  const theme = state.settings?.theme;
  for (const name of ['--paper', '--card', '--ink', '--soft', '--line', '--accent', '--accent-ink']) root.style.removeProperty(name);
  if (!theme || theme.preset === 'auto') {
    root.removeAttribute('data-theme');
    return;
  }
  root.setAttribute('data-theme', 'set');
  for (const [name, value] of Object.entries(paletteVars(theme))) root.style.setProperty(name, value);
}

// ── the list on the screen ──
function paint() {
  for (const element of document.querySelectorAll('[data-word]')) element.textContent = text(element.dataset.word);
  for (const element of document.querySelectorAll('[data-word-placeholder]')) element.placeholder = text(element.dataset.wordPlaceholder);
  document.title = text('title');
  document.documentElement.lang = currentLanguage();
  $('menu-button').textContent = '⋯';
  $('menu-button').title = text('menuLabel');
  $('menu-button').setAttribute('aria-label', text('menuLabel'));
  $('message-close').textContent = '×';
  $('message-close').title = text('close');
  $('message-close').setAttribute('aria-label', text('close'));
  tabsBar.setAttribute('aria-label', text('tabs'));
  $('columns-button').textContent = '▤';
  $('columns-button').title = text('columnsTitle');
  $('columns-button').setAttribute('aria-label', text('columnsTitle'));
  applyTheme();
  paintTabs();
  paintSearch();
  paintColumns();
  paintGroups();
  paintStatus();
}

function paintTabs() {
  const parts = state.list.tabs.map((tab) => {
    const chosen = tab.id === state.list.active;
    const isAll = tab.id === ALL_TAB;
    const label = isAll ? text('allTab') : tab.name;
    const button = node(
      'button',
      {
        type: 'button',
        class: 'tab',
        role: 'tab',
        title: label,
        'aria-selected': String(chosen),
        onclick: () => {
          state.list.active = tab.id;
          save();
          paint();
          refresh();
        },
        ondblclick: isAll ? null : () => renameTab(tab),
      },
      label,
    );
    // The all tab shows every group of the list, so it is not a tab that can be closed.
    if (isAll || state.list.tabs.length < 2) return node('span', { class: 'tab-with-close' }, button);
    if (!chosen) return node('span', { class: 'tab-with-close' }, button);
    return node(
      'span',
      { class: 'tab-with-close' },
      button,
      node(
        'button',
        {
          type: 'button',
          class: 'tab-close',
          title: text('deleteTab', { name: label }),
          'aria-label': text('deleteTab', { name: label }),
          onclick: (event) => {
            event.stopPropagation();
            removeTab(tab);
          },
        },
        '×',
      ),
    );
  });
  if (state.list.active !== ALL_TAB) {
    parts.push(node('button', { type: 'button', class: 'tab-add', title: text('rename'), 'aria-label': text('rename'), onclick: () => renameTab(activeTab()) }, '✎'));
  }
  parts.push(node('button', { type: 'button', class: 'tab-add', title: text('addTab'), 'aria-label': text('addTab'), onclick: addTab }, '+'));
  parts.push(node('button', { type: 'button', class: 'tab-add', title: text('sortTabs'), 'aria-label': text('sortTabs'), onclick: tabSortDialog }, '↕'));
  tabsBar.replaceChildren(...parts);
}

function paintColumns() {
  const { columns, widths } = state.settings;
  const visible = columns.visible;
  const box = $('columns');
  box.style.gridTemplateColumns = gridTemplate(widths, visible);
  for (const cell of box.querySelectorAll('[data-column]')) cell.hidden = !visible.includes(cell.dataset.column);
  for (const handle of box.querySelectorAll('.resize-handle')) handle.remove();
  // A border is dragged for the column on its right.
  visible.forEach((id, at) => {
    const cell = box.querySelector(`[data-column="${id}"]`);
    if (!cell) return;
    const handle = node('span', { class: 'resize-handle', role: 'separator', 'aria-orientation': 'vertical' });
    handle.addEventListener('pointerdown', (event) => startResize(event, at));
    cell.append(handle);
  });
}

function startResize(event, index) {
  event.preventDefault();
  const startX = event.clientX;
  const start = [...state.settings.widths];
  const row = groupsBox.querySelector('.row');
  const symbolWidth = row ? row.querySelector('.symbol')?.getBoundingClientRect().width ?? 200 : 200;
  const move = (moveEvent) => {
    const next = resizeColumns(start, index, moveEvent.clientX - startX, symbolWidth);
    state.settings.widths = next;
    $('columns').style.gridTemplateColumns = gridTemplate(next, state.settings.columns.visible);
    for (const each of groupsBox.querySelectorAll('.row')) each.style.gridTemplateColumns = gridTemplate(next, state.settings.columns.visible);
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    saveSettingsNow();
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

const ownerOf = (groupId) => state.list.tabs.find((tab) => tab.groups.some((group) => group.id === groupId)) ?? null;

function paintGroups() {
  const tab = activeTab();
  if (!tab) {
    groupsBox.replaceChildren();
    return;
  }
  // The all tab is every group of the list, in the order saved for that view; another tab is its own
  // groups only.
  const shown = tab.id === ALL_TAB ? orderedGroups(state.list) : tab.groups.map((group) => ({ tab, group }));
  const parts = shown.flatMap(({ tab: owner, group }) => paintGroup(owner, group));
  if (parts.length === 0) {
    parts.push(node('p', { class: 'group-empty' }, text('emptyGroup')));
  }
  groupsBox.replaceChildren(...parts);
  paintRows();
  stackGroupHeaders();
}

// Every group is a header and a body that are siblings of the scroll box, so a header can stick at
// the top after its own rows have gone by. Each header is given the height of the headers above it:
// the pinned headers then stand in a column instead of on top of each other.
function stackGroupHeaders() {
  let top = 0;
  for (const header of groupsBox.querySelectorAll('.group-header')) {
    header.style.top = `${top}px`;
    top += header.offsetHeight;
  }
}

// A header that the list has scrolled past stays pinned; clicking the empty part of it goes back to
// its group. The name itself folds the group, so a reader can always open or close it.
function jumpToGroup(header) {
  const stickTop = Number.parseFloat(header.style.top) || 0;
  groupsBox.scrollTo({ top: Math.max(0, header.offsetTop - stickTop), behavior: 'smooth' });
}

function toggleGroup(group) {
  group.collapsed = !group.collapsed;
  save();
  paint();
}

function paintGroup(tab, group) {
  const rows = group.collapsed ? [] : group.symbols.map((symbol) => paintRow(group, symbol));
  const header = node('header', {
    class: `group-header${group.collapsed ? ' collapsed' : ''}`,
    dataset: { group: group.id },
  });
  const name = node(
    'button',
    {
      type: 'button',
      class: 'group-name-button',
      'aria-expanded': String(!group.collapsed),
      onclick: () => toggleGroup(group),
    },
    node('span', { class: 'group-name' }, group.name),
  );
  header.append(
    node(
      'div',
      { class: 'group-title' },
      node('span', { class: 'chevron' }, '▾'),
      name,
      node('span', { class: 'group-count' }, text('groupCount', { count: group.symbols.length })),
    ),
    node(
      'span',
      { class: 'group-actions' },
      node('button', { type: 'button', class: 'group-button', title: text('addSymbol'), 'aria-label': text('addSymbol'), onclick: () => openSearch(group.id) }, '+'),
      node('button', { type: 'button', class: 'group-button', title: text('rename'), 'aria-label': text('rename'), onclick: () => renameGroup(group) }, '✎'),
      node('button', { type: 'button', class: 'group-button', title: text('remove'), 'aria-label': text('remove'), onclick: () => removeGroup(group) }, '🗑'),
    ),
  );
  header.addEventListener('click', (event) => {
    if (event.target.closest('.group-title') || event.target.closest('.group-actions')) return;
    const stickTop = Number.parseFloat(header.style.top) || 0;
    if (groupsBox.scrollTop > header.offsetTop - stickTop + 0.5) jumpToGroup(header);
  });
  const body = group.collapsed
    ? null
    : node(
      'div',
      { class: 'group-body', dataset: { group: group.id } },
      rows.length > 0 ? rows : node('p', { class: 'group-empty' }, text('emptyGroup')),
    );
  const mark = (on) => {
    header.classList.toggle('drag-into', on);
    body?.classList.toggle('drag-into', on);
  };
  const accept = (event) => {
    if (!state.drag || state.drag.kind !== 'symbol') return;
    event.preventDefault();
    mark(true);
  };
  const drop = (event) => {
    mark(false);
    if (state.drag?.kind === 'symbol') {
      event.preventDefault();
      moveSymbolTo(state.drag, group, null);
    }
  };
  for (const part of [header, body].filter(Boolean)) {
    part.addEventListener('dragover', accept);
    part.addEventListener('dragleave', () => mark(false));
    part.addEventListener('drop', drop);
  }
  return [header, body].filter(Boolean);
}

function rowTemplate() {
  return gridTemplate(state.settings.widths, state.settings.columns.visible);
}

function rowLabel(symbol, mapping) {
  if (mapping) return mapping.name || symbol.name || '';
  if (!needsExchange(symbol.id)) return symbol.name;
  const exchange = symbol.id.split(':')[0];
  return symbol.name ? `${exchange} · ${symbol.name}` : exchange;
}

function paintRow(group, symbol) {
  const mapping = mappingOf(state.list, symbol.id);
  const ticker = mapping ? `${tickerOf(symbol.id)} → ${tickerOf(mapping.id)}` : tickerOf(symbol.id);
  const label = rowLabel(symbol, mapping);
  const quote = state.prices.get(symbol.id);
  const { change, percent } = changeOf(quote);
  const direction = change === null ? '' : change > 0 ? 'up' : change < 0 ? 'down' : '';
  const cells = state.settings.columns.visible.map((id) => {
    const content = id === 'price'
      ? quote ? priceText(quote.last, mapping?.id ?? symbol.id) : '—'
      : id === 'change'
        ? change === null ? '—' : change.toFixed(decimalsOf(mapping?.id ?? symbol.id))
        : percent === null ? '—' : `${percent.toFixed(2)}%`;
    return node('span', { class: `cell ${id}${id !== 'price' ? ` ${direction}` : ''}` }, content);
  });
  const row = node(
    'div',
    {
      class: `row${state.selected === symbol.id ? ' selected' : ''}`,
      role: 'button',
      tabindex: '0',
      title: symbol.id,
      draggable: 'true',
      style: { gridTemplateColumns: rowTemplate() },
      dataset: { symbol: symbol.id, group: group.id },
      onclick: () => openChart(symbol.id),
      onkeydown: (event) => {
        if (event.key === 'Enter') openChart(symbol.id);
      },
    },
    node(
      'span',
      { class: 'symbol' },
      // The first line keeps the style of the code, the second the style of the name: "show name"
      // swaps the two, without giving either its own new look.
      node('span', { class: 'ticker' }, state.settings.primary === 'name' && label ? label : ticker),
      node('span', { class: 'name' }, state.settings.primary === 'name' && label ? ticker : label),
    ),
    ...cells,
    node(
      'span',
      { class: 'row-actions' },
      mapping || !quote
        ? node(
            'button',
            {
              type: 'button',
              class: 'row-edit',
              title: text('editMapping'),
              'aria-label': `${text('editMapping')} ${ticker}`,
              onclick: (event) => {
                event.stopPropagation();
                mappingDialogFor(symbol);
              },
            },
            '✎',
          )
        : null,
      node(
        'button',
        {
          type: 'button',
          class: 'row-remove',
          title: text('remove'),
          'aria-label': `${text('remove')} ${ticker}`,
          onclick: (event) => {
            event.stopPropagation();
            removeSymbol(group, symbol.id);
          },
        },
        '×',
      ),
    ),
  );
  const extended = state.extended.get(symbol.id);
  if (extended && (extended.session === 'pre' || extended.session === 'post')) {
    row.append(
      node(
        'span',
        { class: 'ext-line' },
        `${text(extended.session === 'pre' ? 'preMarket' : 'afterHours')} ${priceText(extended.last, symbol.id)}`,
      ),
    );
  }
  row.addEventListener('dragstart', (event) => {
    state.drag = { kind: 'symbol', groupId: group.id, symbolId: symbol.id };
    event.dataTransfer.effectAllowed = 'move';
  });
  row.addEventListener('dragend', () => {
    state.drag = null;
    clearDragMarks();
  });
  const belowMiddle = (event) => {
    const box = row.getBoundingClientRect();
    return event.clientY - box.top > box.height / 2;
  };
  row.addEventListener('dragover', (event) => {
    const drag = state.drag;
    if (drag?.kind !== 'symbol') return;
    event.preventDefault();
    const below = belowMiddle(event);
    row.classList.toggle('drag-after', below);
    row.classList.toggle('drag-before', !below);
  });
  row.addEventListener('dragleave', () => {
    row.classList.remove('drag-before');
    row.classList.remove('drag-after');
  });
  row.addEventListener('drop', (event) => {
    const drag = state.drag;
    if (drag?.kind !== 'symbol') return;
    event.preventDefault();
    const below = belowMiddle(event);
    const position = group.symbols.indexOf(symbol);
    const before = below ? group.symbols[position + 1]?.id ?? null : symbol.id;
    clearDragMarks();
    moveSymbolTo(drag, group, before);
  });
  return row;
}

function clearDragMarks() {
  for (const marked of groupsBox.querySelectorAll('.drag-before, .drag-after, .drag-into')) {
    marked.classList.remove('drag-before', 'drag-after', 'drag-into');
  }
}

// Re-rendering everything on each paint would lose the focus, so the cells of the rows are painted
// again without touching the rows.
function paintRows() {
  for (const row of groupsBox.querySelectorAll('.row')) {
    const symbol = allSymbols().find((item) => item.id === row.dataset.symbol);
    if (!symbol) continue;
    const mapping = mappingOf(state.list, symbol.id);
    const quote = state.prices.get(symbol.id);
    const { change, percent } = changeOf(quote);
    const direction = change === null ? '' : change > 0 ? 'up' : change < 0 ? 'down' : '';
    for (const cell of row.querySelectorAll('.cell')) {
      const id = [...cell.classList].find((name) => COLUMNS.includes(name));
      if (!id) continue;
      cell.textContent = id === 'price'
        ? quote ? priceText(quote.last, mapping?.id ?? symbol.id) : '—'
        : id === 'change'
          ? change === null ? '—' : change.toFixed(decimalsOf(mapping?.id ?? symbol.id))
          : percent === null ? '—' : `${percent.toFixed(2)}%`;
      if (id !== 'price') {
        cell.classList.toggle('up', direction === 'up');
        cell.classList.toggle('down', direction === 'down');
      }
    }
    const extended = state.extended.get(symbol.id);
    const line = extended && (extended.session === 'pre' || extended.session === 'post')
      ? `${text(extended.session === 'pre' ? 'preMarket' : 'afterHours')} ${priceText(extended.last, symbol.id)}`
      : null;
    const old = row.querySelector('.ext-line');
    if (line && old) old.textContent = line;
    else if (line) row.append(node('span', { class: 'ext-line' }, line));
    else if (old) old.remove();
  }
}

function paintStatus() {
  $('version').textContent = `v${VERSION}`;
  $('updated').textContent = state.lastAt ? text('updated', { time: state.lastAt.toLocaleTimeString(currentLanguage() === 'en' ? 'en-GB' : 'zh-CN') }) : '';
  renderMessage();
}

// ── the search panel ──
function openSearch(groupId) {
  state.addingTo = groupId;
  state.search = { text: '', type: state.search.type, results: [], active: 0, for: '' };
  $('search-panel').hidden = false;
  paintSearch();
  const input = $('search-input');
  input.value = '';
  input.focus();
}

function closeSearch() {
  state.addingTo = null;
  state.search = { text: '', type: '', results: [], active: 0, for: '' };
  $('search-panel').hidden = true;
}

function selectSearchType(value) {
  state.search.type = value;
  paintSearch();
  runSearch();
}

function paintSearch() {
  if ($('search-panel').hidden) return;
  const types = [];
  for (const [value, key] of SEARCH_TYPES) {
    types.push(
      node(
        'button',
        {
          'aria-pressed': String(state.search.type === value),
          class: 'search-type',
          type: 'button',
          onclick: () => selectSearchType(value),
        },
        text(key),
      ),
    );
  }
  $('search-types').replaceChildren(...types);
  const results = [];
  for (const [at, row] of state.search.results.entries()) {
    results.push(
      node(
        'button',
        {
          class: `search-result${at === state.search.active ? ' active' : ''}`,
          onclick: () => addResult(row),
          role: 'option',
          type: 'button',
        },
        node('span', { class: 'result-ticker' }, row.ticker ?? tickerOf(row.id)),
        node('span', { class: 'result-meta' }, row.exchange ?? row.id.split(':')[0]),
        node('span', { class: 'result-name' }, row.name ?? ''),
      ),
    );
  }
  $('search-results').replaceChildren(...results);
  const none = state.search.text && state.search.for === state.search.text && state.search.results.length === 0;
  $('search-message').textContent = none ? text('searchNone') : '';
}

const kindOf = (id) => marketOf(id);

function matchesType(id, type) {
  if (!type) return true;
  const market = kindOf(id);
  if (type === 'crypto') return market === 'coin';
  if (type === 'futures') return market === 'future';
  if (type === 'index') return market === 'index';
  if (type === 'stocks') return ['cn', 'hk', 'tw', 'us', 'eu', 'jp', 'kr'].includes(market);
  if (type === 'funds') return market === 'cn' && /^[15]/.test(tickerOf(id));
  return true;
}

let searchTimer = null;
let searchRun = 0;

function onSearchInput() {
  state.search.text = $('search-input').value;
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => runSearch(), 200);
}

async function searchRows(term) {
  const [local, answer] = await Promise.all([
    findSymbols(term).catch(() => []),
    usesPage(state.mode) ? runInTradingView(searchSymbols, [term, tvLanguage()]) : Promise.resolve(null),
  ]);
  let rows = local;
  if (answer?.json) {
    const taken = new Set(rows.map((row) => row.id));
    rows = [...rows, ...parseSearch(answer.json).filter((row) => !taken.has(row.id))];
  }
  return rows.map((row) => ({ ...row, ticker: row.ticker ?? tickerOf(row.id), exchange: row.id.split(':')[0] }));
}

async function runSearch() {
  const term = state.search.text.trim();
  const current = ++searchRun;
  if (!term) {
    state.search.results = [];
    state.search.for = '';
    paintSearch();
    return;
  }
  const rows = await searchRows(term);
  if (current !== searchRun) return;
  state.search.results = rows.filter((row) => matchesType(row.id, state.search.type));
  state.search.for = state.search.text;
  state.search.active = 0;
  paintSearch();
}

function addResult(row) {
  const group = activeTab().groups.find((item) => item.id === state.addingTo) ?? groupForAdding();
  if (group.symbols.some((symbol) => symbol.id === row.id)) {
    setMessage(text('alreadyThere', { code: row.id }));
    return;
  }
  group.symbols.push({ id: row.id, name: row.name ?? '' });
  save();
  closeSearch();
  setMessage('');
  paint();
  refresh();
}

async function addTokens(raw) {
  const tokens = String(raw).split(/[\s,，、]+/).filter((token) => token.length > 0);
  const group = activeTab().groups.find((item) => item.id === state.addingTo) ?? groupForAdding();
  let added = 0;
  for (const token of tokens) {
    // findSymbols answers a structured code without a request, and looks a bare ticker up so the row
    // gets the name of the company instead of an empty line under the code.
    const rows = await findSymbols(token).catch(() => []);
    const row = rows[0] ?? (readSymbol(token)?.symbol ? { id: readSymbol(token).symbol, name: '' } : null);
    if (!row) continue;
    if (!group.symbols.some((symbol) => symbol.id === row.id)) {
      group.symbols.push({ id: row.id, name: row.name ?? '' });
      added += 1;
    }
  }
  if (added === 0) {
    setMessage(text('unknownSymbol', { text: tokens[0] ?? '' }), true);
    return;
  }
  save();
  closeSearch();
  setMessage('');
  paint();
  refresh();
}

$('search-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const term = $('search-input').value.trim();
  if (!term) return;
  if (state.search.results.length > 0 && state.search.for.trim() === term) addResult(state.search.results[state.search.active] ?? state.search.results[0]);
  else addTokens(term);
});
$('search-input').addEventListener('input', onSearchInput);
$('search-input').addEventListener('keydown', (event) => {
  const count = state.search.results.length;
  if (count === 0) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    state.search.active = (state.search.active + (event.key === 'ArrowDown' ? 1 : -1) + count) % count;
    paintSearch();
  } else if (event.key === 'Escape') {
    closeSearch();
  }
});

// ── the groups and the tabs ──
function addGroup() {
  askText(text('addGroup')).then((name) => {
    if (!name) return;
    const tab = activeTab();
    tab.groups.push(newGroup(name));
    save();
    paint();
  });
}

function renameGroup(group) {
  askText(text('groupName'), group.name).then((name) => {
    if (!name) return;
    group.name = name;
    save();
    paint();
  });
}

function removeGroup(group) {
  const owner = ownerOf(group.id);
  if (!owner) return;
  confirmValue({
    title: text('remove'),
    body: text('groupName'),
    options: [
      { label: text('cancel'), value: null },
      { label: text('remove'), value: 'yes', tone: 'danger' },
    ],
  }).then((answer) => {
    if (answer !== 'yes') return;
    owner.groups = owner.groups.filter((groupInTab) => groupInTab.id !== group.id);
    save();
    paint();
  });
}

function removeSymbol(group, id) {
  group.symbols = group.symbols.filter((symbol) => symbol.id !== id);
  save();
  paint();
}

function moveSymbolTo(drag, group, beforeId) {
  if (!drag) return;
  const source = ownerOf(drag.groupId)?.groups.find((item) => item.id === drag.groupId);
  const target = ownerOf(group.id)?.groups.find((item) => item.id === group.id);
  const symbol = source?.symbols.find((item) => item.id === drag.symbolId);
  if (!source || !target || !symbol) return;
  if (source.id !== target.id) {
    const already = target.symbols.some((entry) => entry.id === symbol.id);
    if (already) return;
  }
  source.symbols = source.symbols.filter((entry) => entry.id !== symbol.id);
  const at = target.symbols.findIndex((item) => item.id === beforeId);
  target.symbols.splice(at === -1 ? target.symbols.length : at, 0, symbol);
  state.drag = null;
  save();
  paint();
}

function addTab() {
  askText(text('tabName')).then((name) => {
    if (!name) return;
    const tab = newTab(name);
    state.list.tabs.push(tab);
    state.list.active = tab.id;
    save();
    paint();
  });
}

function renameTab(tab) {
  askText(text('tabName'), tab.name).then((name) => {
    if (!name) return;
    tab.name = name;
    save();
    paint();
  });
}

function removeTab(tab) {
  if (tab.id === ALL_TAB) return;
  const rest = state.list.tabs.filter((item) => item.id !== tab.id);
  if (rest.length === 0) return;
  const groups = tab.groups.length;
  let symbols = 0;
  for (const group of tab.groups) symbols += group.symbols.length;
  confirmValue({
    title: text('deleteTab', { name: tab.name }),
    body: text('deleteTabBody', { groups, symbols }),
    options: [
      { label: text('cancel'), value: null },
      { label: text('remove'), value: 'yes', tone: 'danger' },
    ],
  }).then((answer) => {
    if (answer !== 'yes') return;
    const all = rest.find((item) => item.id === ALL_TAB) ?? rest[0];
    all.groups.push(...tab.groups);
    state.list.tabs = rest;
    state.list.active = all.id;
    save();
    paint();
  });
}

// The one dialog that puts a list of rows in an order. A long press lifts a row, a drag moves it, and
// Save hands the ids back in the order that is on the screen.
function orderDialog({ title, hint, empty, items, onSave }) {
  const list = node('div', { class: 'sort-list', role: 'list' });
  // A long press is also the gesture that opens the browser's own menu; here it lifts a row.
  list.addEventListener('contextmenu', (event) => event.preventDefault());
  let drag = null;

  const rowFor = (item) => {
    const row = node(
      'div',
      { class: 'sort-item', role: 'listitem', dataset: { id: item.id } },
      node('span', { class: 'sort-handle', 'aria-hidden': 'true' }, '⋮⋮'),
      node('span', { class: 'sort-name' }, item.name),
      item.meta ? node('span', { class: 'sort-meta' }, item.meta) : null,
    );
    row.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      const startY = event.clientY;
      const timer = setTimeout(() => {
        drag = row;
        row.classList.add('dragging');
        try {
          row.setPointerCapture(event.pointerId);
        } catch {
          // The pointer may already be gone; the window listeners below still move the row.
        }
      }, 300);
      const finish = () => {
        clearTimeout(timer);
        window.removeEventListener('pointermove', around);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        if (drag) {
          drag.classList.remove('dragging');
          drag = null;
        }
      };
      const around = (moveEvent) => {
        if (!drag) {
          if (Math.abs(moveEvent.clientY - startY) > 8) finish();
          return;
        }
        if (drag !== row) return;
        moveEvent.preventDefault();
        const rows = [...list.querySelectorAll('.sort-item')];
        const target = rows.find((other) => {
          if (other === row) return false;
          const box = other.getBoundingClientRect();
          return moveEvent.clientY < box.top + box.height / 2;
        });
        if (target) list.insertBefore(row, target);
        else list.append(row);
      };
      window.addEventListener('pointermove', around);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    });
    return row;
  };

  if (items.length === 0) {
    list.append(node('p', { class: 'sort-empty' }, empty));
  } else {
    for (const item of items) list.append(rowFor(item));
  }

  dialog({
    title,
    body: [items.length > 1 ? node('p', { class: 'sort-hint' }, hint) : null, list],
    actions: [
      { label: text('cancel') },
      {
        label: text('save'),
        tone: 'primary',
        onClick: () => {
          if (items.length === 0) return;
          onSave([...list.querySelectorAll('.sort-item')].map((item) => item.dataset.id));
        },
      },
    ],
  });
}

// The order of the custom tabs. All is not in the dialog because it is always first.
function tabSortDialog() {
  orderDialog({
    title: text('sortTabs'),
    hint: text('sortHint'),
    empty: text('sortEmpty'),
    items: state.list.tabs.filter((tab) => tab.id !== ALL_TAB).map((tab) => ({ id: tab.id, name: tab.name })),
    onSave: (ids) => {
      state.list = sortTabs(state.list, ids);
      save();
      paint();
      setMessage(text('tabsSorted'));
    },
  });
}

// The order of the groups in the tab that is shown. In the all tab the order belongs to that view: the
// groups keep their place inside their own tabs, and each tab keeps its own order.
function groupSortDialog() {
  const tab = activeTab();
  if (!tab) return;
  const all = tab.id === ALL_TAB;
  const rows = all ? orderedGroups(state.list) : tab.groups.map((group) => ({ tab, group }));
  orderDialog({
    title: text('sortGroups'),
    hint: all ? text('sortAllGroupHint') : text('sortGroupHint'),
    empty: text('sortGroupEmpty'),
    items: rows.map(({ tab: owner, group }) => ({
      id: group.id,
      name: group.name,
      meta: all
        ? `${owner.name} · ${text('groupCount', { count: group.symbols.length })}`
        : text('groupCount', { count: group.symbols.length }),
    })),
    onSave: (ids) => {
      state.list = all ? sortAllGroups(state.list, ids) : sortGroups(state.list, tab.id, ids);
      save();
      paint();
      setMessage(text('groupsSorted'));
    },
  });
}

// ── TradingView ──
const TRADINGVIEW_URL = 'https://www.tradingview.com/';
const isChartUrl = (url) => /^https:\/\/(www\.)?tradingview\.com\/chart\//.test(String(url ?? ''));
const tvLanguage = () => ({ en: 'en', 'zh-TW': 'zh_TW', 'zh-CN': 'zh_CN' }[currentLanguage()] ?? 'zh_CN');
const pageError = (error) => (error === 'timeout' ? text('timeout') : error);

function chartUrl(id, base) {
  try {
    const url = new URL(isChartUrl(base) ? base : 'https://www.tradingview.com/chart/');
    url.searchParams.set('symbol', id);
    return url.toString();
  } catch {
    return `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(id)}`;
  }
}

async function tradingViewTabs() {
  const found = await chrome.tabs.query({ url: 'https://*.tradingview.com/*' });
  const active = found.filter((tab) => tab.active);
  const rest = found.filter((tab) => !tab.active).sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));
  return [...active, ...rest];
}

async function runInTradingView(func, args = []) {
  const tabs = await tradingViewTabs();
  if (tabs.length === 0) return null;
  let last = null;
  for (const tab of tabs) {
    const answer = await chrome.scripting
      .executeScript({ func, args, target: { tabId: tab.id } })
      .catch(() => []);
    const result = (answer[0] ?? {}).result;
    if (result && !result.error) return result;
    if (result) last = result;
  }
  return last;
}

async function frontTab() {
  const [tab] = await chrome.tabs.query({ currentWindow: true, active: true });
  return tab ?? null;
}

async function chartTab() {
  const front = await frontTab();
  if (isChartUrl(front?.url)) return front;
  return (await tradingViewTabs()).find((tab) => isChartUrl(tab.url)) ?? null;
}

async function openChart(id) {
  state.selected = id;
  const chart = await chartTab();
  if (!chart) {
    chrome.tabs.create({ url: chartUrl(id) });
    return;
  }
  const front = await frontTab();
  if (chart.id !== front?.id) await chrome.tabs.update(chart.id, { active: true });
  if (!usesPage(state.mode)) {
    await chrome.tabs.update(chart.id, { url: chartUrl(id, chart.url) });
    return;
  }
  const answer = await chrome.scripting
    .executeScript({ func: setChartSymbol, args: [id], target: { tabId: chart.id } })
    .catch(() => []);
  if (answer[0]?.result) return;
  if (chart.status === 'complete') setMessage(text('chartReloaded'));
  await chrome.tabs.update(chart.id, { active: true, url: chartUrl(id, chart.url) });
}

// ── how the panel talks to TradingView ──
async function setMode(mode) {
  state.settings = { ...state.settings, mode, consent: mode === TV ? grantConsent() : state.settings.consent };
  state.mode = modeOf(state.settings);
  await saveSettingsNow();
  setMessage(text(state.mode === TV ? 'modeTvOn' : 'modeLocalOn'));
  paintStatus();
}

async function askRisk(onAccept) {
  const answer = await confirmValue({
    title: text('riskTitle'),
    body: text('riskBody'),
    options: [
      { label: text('cancel'), value: null },
      { label: text('riskAccept'), value: 'accept', tone: 'danger' },
    ],
  });
  if (answer !== 'accept') return false;
  await setMode(TV);
  await onAccept?.();
  return true;
}

async function modeDialog() {
  const answer = await confirmValue({
    title: text('mode'),
    body: text('modeCurrent', { mode: text(state.mode === TV ? 'modeTv' : 'modeLocal') }),
    options: [
      { label: text('modeLocal'), value: LOCAL, tone: state.mode === LOCAL ? 'primary' : undefined },
      { label: text('modeTv'), value: TV, tone: state.mode === TV ? 'primary' : undefined },
    ],
  });
  if (answer === LOCAL) await setMode(LOCAL);
  if (answer === TV) await askRisk();
}

function listFromTabs(tabs) {
  const list = emptyList();
  list.tabs = tabs.map((tab) => {
    const created = newTab(tab.name);
    created.groups = tab.groups.map((group) => {
      const made = newGroup(group.name);
      made.symbols = group.symbols.map((symbol) => Object.assign({}, symbol));
      return made;
    });
    return created;
  });
  list.active = list.tabs[0].id;
  return list;
}

async function importFromTv() {
  if (!usesPage(state.mode)) {
    const answer = await confirmValue({
      title: text('tvGateTitle'),
      body: text('tvGateBody'),
      options: [
        { label: text('cancel'), value: null },
        { label: text('pasteTitle'), value: 'paste' },
        { label: text('tvGateEnable'), value: 'enable', tone: 'primary' },
      ],
    });
    if (answer === 'paste') {
      pasteDialog();
      return;
    }
    if (answer !== 'enable') return;
    if (!(await askRisk())) return;
  }
  if (!usesPage(state.mode)) return;
  const answer = await runInTradingView(readWatchlists);
  if (answer === null) {
    const pick = await confirmValue({
      title: text('noTabTitle'),
      body: text('noTabBody'),
      options: [
        { label: text('cancel'), value: null },
        { label: text('openTv'), value: 'open', tone: 'primary' },
      ],
    });
    if (pick === 'open') chrome.tabs.create({ url: TRADINGVIEW_URL });
    return;
  }
  if (answer.error) {
    report(text('tvFailed', { error: pageError(answer.error) }));
    return;
  }
  const lists = Array.isArray(answer.lists) ? answer.lists : Array.isArray(answer.lists?.lists) ? answer.lists.lists : [];
  if (isSignedOut(lists)) {
    report(text('signedOut'));
    return;
  }
  const tabs = watchlistsToTabs(lists).filter((tab) => tab.groups.length > 0);
  if (tabs.length === 0) {
    report(text('tvEmpty'));
    return;
  }
  const symbols = new Set(tabs.flatMap((tab) => tab.groups.flatMap((group) => group.symbols.map((symbol) => symbol.id))));
  const way = await confirmValue({
    title: text('tvChoiceTitle'),
    body: text('tvChoiceBody', { tabs: tabs.length, symbols: symbols.size }),
    options: [
      { label: text('cancel'), value: null },
      { label: text('tvMerge'), value: 'merge', tone: 'primary' },
      { label: text('tvReplace'), value: 'replace', tone: 'danger' },
    ],
  });
  if (way !== 'merge' && way !== 'replace') return;
  if (way === 'merge') {
    state.list = mergeTabs(state.list, tabs);
    state.list.active = state.list.tabs[state.list.tabs.length - tabs.length].id;
  } else {
    state.list = listFromTabs(tabs);
  }
  await save();
  paint();
  setMessage(text('imported', { tabs: tabs.length, symbols: symbols.size }));
  refresh();
  fillNames();
}

// ── mapping ──
async function tradingViewIdOf(raw) {
  const clean = String(raw ?? '').trim().toUpperCase();
  if (!clean) return null;
  if (/^[A-Z0-9_]+:[A-Z0-9._!&-]+$/.test(clean)) return clean;
  const read = readSymbol(clean);
  return read?.symbol ?? null;
}

function mappingDialog(rawInitial = null) {
  // A click hands an event object to a listener, so only a real { tvId } object is an initial state.
  const initial = rawInitial && typeof rawInitial === 'object' && typeof rawInitial.tvId === 'string' ? rawInitial : null;
  let chosen = initial?.feedId ? { id: initial.feedId, name: initial.feedName ?? '' } : null;
  let timer = null;
  let run = 0;
  const tv = node('input', {
    type: 'text',
    autocomplete: 'off',
    spellcheck: 'false',
    value: initial?.tvId ?? '',
    placeholder: 'NASDAQ:XYZ / 600519',
  });
  const search = node('input', {
    type: 'text',
    autocomplete: 'off',
    spellcheck: 'false',
    placeholder: text('mapSearchPlaceholder'),
    value: initial?.feedId ?? '',
  });
  const results = node('div', { class: 'search-results mapping-results' });
  const chosenLine = node(
    'p',
    { class: 'mapping-chosen' },
    initial?.feedId ? text('mapChosen', { id: initial.feedId, name: initial.feedName ?? '' }) : text('mapNone'),
  );
  const choose = (row) => {
    chosen = row;
    chosenLine.textContent = text('mapChosen', { id: row.id, name: row.name ?? '' });
    for (const button of results.querySelectorAll('.search-result')) button.classList.toggle('active', button.dataset.id === row.id);
  };
  const searchNow = async () => {
    const term = search.value.trim();
    const current = ++run;
    if (!term) {
      results.replaceChildren();
      return;
    }
    const rows = await searchRows(term).catch(() => []);
    if (current !== run) return;
    results.replaceChildren(
      ...rows.slice(0, 12).map((row) =>
        node(
          'button',
          { type: 'button', class: 'search-result', dataset: { id: row.id }, onclick: () => choose(row) },
          node('span', { class: 'result-ticker' }, row.ticker ?? tickerOf(row.id)),
          node('span', { class: 'result-meta' }, row.exchange ?? row.id.split(':')[0]),
          node('span', { class: 'result-name' }, row.name ?? ''),
        ),
      ),
    );
  };
  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(searchNow, 250);
  });
  const actions = [
    { label: text('cancel') },
    { label: text('mapSave'), tone: 'primary', onClick: () => saveMapping(tv.value, chosen) },
  ];
  if (initial?.feedId) {
    actions.splice(1, 0, {
      label: text('mapClear'),
      tone: 'danger',
      onClick: () => saveMapping(initial.tvId, { id: initial.tvId, name: '' }),
    });
  }
  if (initial?.feedId) searchNow();
  dialog({
    title: initial ? text('mapEditTitle') : text('mapTitle'),
    body: [
      node('p', { class: 'dialog-body' }, text('mapBody')),
      node(
        'div',
        { class: 'search-panel mapping-panel' },
        node('div', { class: 'field' }, node('label', {}, text('mapTvLabel')), tv),
        node('div', { class: 'field' }, node('label', {}, text('mapSearchLabel')), search),
        results,
        chosenLine,
      ),
    ],
    actions,
  });
}

// The mapping of a row can be changed from the row itself. A row that shows no number may have no
// mapping yet: those are the codes imported from TradingView that no public feed knows (DXY, US10Y),
// and the same popup is where a feed symbol is given to them.
function mappingDialogFor(symbol) {
  const mapping = mappingOf(state.list, symbol.id);
  mappingDialog({
    tvId: symbol.id,
    feedId: mapping?.id ?? '',
    feedName: mapping?.name ?? '',
  });
}

async function saveMapping(rawTv, feed) {
  const tvId = await tradingViewIdOf(rawTv);
  if (!tvId) {
    report(text('mapBadTv', { text: String(rawTv ?? '').trim() }));
    return;
  }
  if (!feed) {
    report(text('mapNoFeed'));
    return;
  }
  const known = allSymbols().some((symbol) => symbol.id === tvId);
  if (!known) groupForAdding().symbols.push({ id: tvId, name: '' });
  applyMapping(state.list, tvId, feed.id === tvId ? null : { id: feed.id, name: feed.name ?? '' });
  await save();
  paint();
  refresh();
  setMessage(feed.id === tvId ? text('mapRemoved', { tv: tvId }) : text('mapSaved', { tv: tvId, feed: feed.id }));
}

// ── names of an imported symbol ──
// A watchlist imported from TradingView holds the codes only. A quote fills the name of the markets
// whose feed carries one; a US or European code is looked up in the search indexes, a few at a time so
// that an import does not become a flood of requests.
const FILL_BATCH = 4;
let filling = false;

async function fillNames() {
  if (filling) return;
  filling = true;
  try {
    const missing = uniqueSymbols().filter((symbol) => !symbol.name && ['us', 'eu'].includes(marketOf(symbol.id)));
    for (let at = 0; at < missing.length; at += FILL_BATCH) {
      const part = missing.slice(at, at + FILL_BATCH);
      let changed = false;
      await Promise.all(
        part.map(async (symbol) => {
          if (symbol.name) return;
          const rows = await searchRows(tickerOf(symbol.id)).catch(() => []);
          const hit = rows.find((row) => row.id === symbol.id);
          if (hit?.name) {
            symbol.name = hit.name;
            changed = true;
          }
        }),
      );
      if (changed) {
        await save();
        paint();
      }
      if (at + FILL_BATCH < missing.length) await new Promise((done) => setTimeout(done, 1000));
    }
  } finally {
    filling = false;
  }
}

// ── files ──
function download(name, data, type = 'application/json') {
  const file = new Blob([JSON.stringify(data, null, 2)], { type });
  const href = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
  }
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function pickFile(onFile) {
  const chooser = document.createElement('input');
  chooser.type = 'file';
  chooser.accept = '.json,application/json';
  chooser.hidden = true;
  chooser.addEventListener('change', async () => {
    const file = chooser.files?.[0];
    chooser.remove();
    if (file) onFile(await file.text(), file.name);
  });
  document.body.append(chooser);
  chooser.click();
}

function exportList(tabId = 'all') {
  // The all view is the whole list; any other choice is one tab of the list, without the others.
  const list = tabId === 'all' ? state.list : { ...state.list, tabs: state.list.tabs.filter((tab) => tab.id === tabId) };
  const name = exportName(new Date());
  download(name, toFile(list));
  setMessage(text('exported', { file: name }));
}

// The export of the original asks which tab. The popup holds three buttons only, because a list can
// have more tabs than a popup can show: the whole list, or the tab that is shown now.
function exportDialog() {
  confirmValue({
    title: text('export'),
    body: text('exportPickBody'),
    options: [
      { label: text('cancel'), value: null },
      { label: text('allTabs'), value: 'all', tone: 'primary' },
      { label: text('currentTab'), value: 'current' },
    ],
  }).then((choice) => {
    if (!choice) return;
    exportList(choice === 'current' ? state.list.active : 'all');
  });
}

function importList() {
  pickFile((textFile) => {
    const read = fromFile(textFile);
    if (read.error) {
      report(
        {
          notJson: text('fileNotJson'),
          notOurs: text('fileNotOurs'),
          version: text('fileVersion', { version: read.version ?? '' }),
          shape: text('fileShape'),
          symbol: text('fileSymbol'),
        }[read.error] ?? text('fileShape'),
      );
      return;
    }
    state.list = mergeTabs(state.list, read.tabs);
    save();
    paint();
    setMessage(text('imported', { tabs: read.tabs.length, symbols: read.tabs.flatMap((tab) => tab.groups.flatMap((group) => group.symbols)).length }));
    refresh();
    fillNames();
  });
}

function backupAll() {
  const name = backupName(new Date());
  download(name, createBackup(state.list, state.settings));
  setMessage(text('backupSaved', { file: name }));
}

// A backup says first what it holds: how many tabs and symbols, and which settings.
function backupDialog() {
  const tabs = state.list.tabs.length;
  const symbols = uniqueSymbols().length;
  confirmValue({
    title: text('backupTitle'),
    body: text('backupCount', { tabs, symbols }),
    options: [
      { label: text('cancel'), value: null },
      { label: text('backup'), value: 'yes', tone: 'primary' },
    ],
  }).then((answer) => {
    if (answer === 'yes') backupAll();
  });
}

function restoreBackup() {
  pickFile((content) => {
    const read = readBackup(content);
    if (read.error) {
      report(
        {
          notJson: text('fileNotJson'),
          notBackup: text('restoreNotOurs'),
          version: text('restoreVersion', { version: read.version ?? '' }),
          shape: text('restoreBroken'),
          symbol: text('fileSymbol'),
        }[read.error] ?? text('restoreBroken'),
      );
      return;
    }
    const list = { version: 1, tabs: read.list, active: read.list[0]?.id };
    confirmValue({
      title: text('restoreTitle'),
      body: text('restoreBody'),
      options: [
        { label: text('cancel'), value: null },
        { label: text('restoreMerge'), value: 'merge', tone: 'primary' },
        { label: text('restoreReplace'), value: 'replace', tone: 'danger' },
      ],
    }).then((way) => {
      if (way === 'merge') {
        state.list = mergeTabs(state.list, read.list);
      } else if (way === 'replace') {
        const tabs = read.list.map((tab) => ({
          id: `t${Math.random().toString(36).slice(2, 10)}`,
          name: tab.name,
          groups: tab.groups.map((group) => ({
            id: `g${Math.random().toString(36).slice(2, 10)}`,
            name: group.name,
            collapsed: false,
            symbols: group.symbols.map((symbol) => ({ ...symbol })),
          })),
        }));
        state.list = normalizeList({ version: 1, tabs, active: tabs[0]?.id });
        state.settings = { ...read.settings };
        useLanguage(state.settings.language);
        applyTheme();
      }
      save();
      saveSettingsNow();
      paint();
      setMessage(text('restoreDone', { tabs: read.list.length, symbols: list.tabs.flatMap((tab) => tab.groups.flatMap((group) => group.symbols)).length }));
      refresh();
    fillNames();
    });
  });
}

function pasteDialog() {
  const area = node('textarea', { placeholder: '600519\n00700\n### 科技\nNASDAQ:AAPL' });
  dialog({
    title: text('pasteTitle'),
    body: [node('p', { class: 'dialog-body' }, text('pasteBody')), node('div', { class: 'field' }, area)],
    actions: [
      { label: text('cancel') },
      {
        label: text('pasteSave'),
        tone: 'primary',
        onClick: () => {
          const tabs = pasteToTabs(area.value);
          const symbols = tabs.flatMap((tab) => tab.groups.flatMap((group) => group.symbols));
          if (symbols.length === 0) {
            report(text('pasteEmpty'));
            return;
          }
          state.list = mergeTabs(state.list, tabs);
          save();
          paint();
          setMessage(text('pasteDone', { tabs: tabs.length, symbols: symbols.length }));
          refresh();
    fillNames();
        },
      },
    ],
  });
}

// ── colours, columns ──
const COLOUR_FALLBACK = { background: '#15121f', text: '#ece9f6', accent: '#8b5cf6' };

// The colour box of the panel: a 2D card, three sliders and a hex value, with a decision at the end.
// The card is the saturation/brightness square of an image editor: the top left is white, the top right
// is the pure hue, and the bottom edge is black. A click or a drag inside it chooses a colour, and the
// preview, the sliders and the hex field follow at once; nothing is applied until OK.
function openColorPicker(initial, onPick) {
  const start = isHex(initial) ? initial.toLowerCase() : COLOUR_FALLBACK.accent;
  const hsl = hexToHsl(start);
  let colour = start;
  const preview = node('div', { class: 'picker-preview', style: { background: colour } });
  const card = node('div', {
    class: 'picker-card',
    role: 'group',
    tabindex: '0',
    'aria-label': text('colourCard'),
  });
  const dot = node('span', { class: 'picker-dot' });
  card.append(dot);
  const hex = node('input', { type: 'text', class: 'picker-hex', value: colour, autocomplete: 'off', spellcheck: 'false' });
  const paintCard = () => {
    const hsv = hexToHsv(colour);
    card.style.background = `linear-gradient(to top, #000, rgba(0, 0, 0, 0)), linear-gradient(to right, #fff, hsl(${hsv.h}, 100%, 50%))`;
    dot.style.left = `${hsv.s}%`;
    dot.style.top = `${100 - hsv.v}%`;
    dot.style.background = colour;
    dot.style.borderColor = readableOn(colour);
    card.setAttribute('aria-valuetext', colour);
  };
  const setColour = (value, syncHex = true) => {
    colour = value;
    preview.style.background = value;
    if (syncHex) hex.value = value;
    paintCard();
  };
  const usePicked = (value) => {
    const next = hexToHsl(value);
    hsl.h = next.h;
    hsl.s = next.s;
    hsl.l = next.l;
    hue.input.value = String(next.h);
    sat.input.value = String(next.s);
    light.input.value = String(next.l);
    setColour(value);
  };
  const row = (key, max, value, onChange) => {
    const input = node('input', { type: 'range', min: '0', max: String(max), value: String(value) });
    input.addEventListener('input', () => onChange(Number(input.value)));
    return { input, element: node('label', { class: 'picker-row' }, text(key), input) };
  };
  const hue = row('hue', 360, hsl.h, (value) => {
    hsl.h = value;
    setColour(hslToHex(hsl.h, hsl.s, hsl.l));
  });
  const sat = row('saturation', 100, hsl.s, (value) => {
    hsl.s = value;
    setColour(hslToHex(hsl.h, hsl.s, hsl.l));
  });
  const light = row('lightness', 100, hsl.l, (value) => {
    hsl.l = value;
    setColour(hslToHex(hsl.h, hsl.s, hsl.l));
  });
  const applyHex = () => {
    const value = hex.value.trim().toLowerCase();
    if (!isHex(value)) {
      hex.value = colour;
      return;
    }
    usePicked(value);
  };
  hex.addEventListener('change', applyHex);
  hex.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    applyHex();
  });
  const pickAt = (event) => {
    const box = card.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const y = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
    const hsv = hexToHsv(colour);
    usePicked(hsvToHex(hsv.h, x * 100, (1 - y) * 100));
  };
  card.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    try {
      card.setPointerCapture(event.pointerId);
    } catch {
      // A browser without pointer capture still gets the click; the move is an extra.
    }
    pickAt(event);
  });
  card.addEventListener('pointermove', (event) => {
    if (event.buttons !== 1) return;
    pickAt(event);
  });
  card.addEventListener('pointerup', (event) => {
    try {
      card.releasePointerCapture(event.pointerId);
    } catch {
      // Nothing was captured, and nothing needs releasing.
    }
  });
  card.addEventListener('keydown', (event) => {
    const step = event.shiftKey ? 10 : 2;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[event.key];
    if (!move) return;
    event.preventDefault();
    const hsv = hexToHsv(colour);
    usePicked(hsvToHex(hsv.h, hsv.s + move[0], hsv.v + move[1]));
  });
  paintCard();
  dialog({
    title: text('colourPick'),
    body: node(
      'div',
      { class: 'picker' },
      preview,
      card,
      hue.element,
      sat.element,
      light.element,
      node('label', { class: 'picker-hexline' }, text('colourHex'), hex),
    ),
    actions: [
      { label: text('cancel') },
      { label: text('confirm'), tone: 'primary', onClick: () => onPick(colour) },
    ],
  });
}

function colorsDialog() {
  const draft = { ...state.settings.theme };
  let trendDraft = state.settings.trend === 'red' ? 'red' : 'green';
  const preview = () => {
    const saved = state.settings;
    state.settings = { ...saved, theme: draft, trend: trendDraft };
    applyTheme();
    state.settings = saved;
  };
  const fields = {};
  const colourField = (label, key) => {
    const sample = node('span', { class: 'colour-sample' });
    const code = node('span', { class: 'colour-code' });
    const button = node('button', { type: 'button', class: 'colour-button' }, sample, code);
    const paint = () => {
      const value = draft[key] ?? COLOUR_FALLBACK[key];
      sample.style.background = value;
      code.textContent = value;
      button.setAttribute('aria-label', `${label} ${value}`);
    };
    button.addEventListener('click', () => {
      openColorPicker(draft[key] ?? COLOUR_FALLBACK[key], (value) => {
        draft[key] = value;
        draft.preset = 'custom';
        paint();
        preview();
        for (const each of swatches.children) each.setAttribute('aria-pressed', String(each.dataset.preset === draft.preset));
      });
    });
    paint();
    fields[key] = paint;
    return node('label', { class: 'colour-line' }, node('span', {}, label), button);
  };
  const swatches = node(
    'div',
    { class: 'theme-grid' },
    ...PRESETS.map((preset) =>
      node(
        'button',
        {
          type: 'button',
          class: 'theme-swatch',
          'aria-pressed': String(draft.preset === preset.id),
          onclick: () => {
            draft.preset = preset.id;
            if (preset.bg) {
              draft.background = preset.bg;
              draft.text = preset.text;
              draft.accent = preset.accent;
            }
            for (const paint of Object.values(fields)) paint();
            preview();
            for (const each of swatches.children) each.setAttribute('aria-pressed', String(each.dataset.preset === draft.preset));
          },
          dataset: { preset: preset.id },
        },
        node('span', { class: 'swatch', style: { background: preset.bg ?? 'linear-gradient(135deg, #f6f7f9, #12161d)' } }),
        presetName(preset.id, currentLanguage() === 'en' ? 2 : currentLanguage() === 'zh-TW' ? 1 : 0),
      ),
    ),
  );
  const trendOptions = node('div', { class: 'trend-options' });
  const paintTrend = () => {
    for (const each of trendOptions.children) {
      const chosen = each.dataset.trend === trendDraft;
      each.classList.toggle('primary', chosen);
      each.setAttribute('aria-pressed', String(chosen));
    }
  };
  for (const [value, key] of [['red', 'riseRed'], ['green', 'riseGreen']]) {
    trendOptions.append(
      node(
        'button',
        {
          type: 'button',
          class: 'option',
          dataset: { trend: value },
          onclick: () => {
            trendDraft = value;
            preview();
            paintTrend();
          },
        },
        text(key),
      ),
    );
  }
  paintTrend();
  const reset = () => {
    draft.preset = 'auto';
    draft.background = null;
    draft.text = null;
    draft.accent = null;
    state.settings = { ...state.settings, theme: { ...draft } };
    saveSettingsNow();
    applyTheme();
    setMessage(text('themeSaved'));
  };
  dialog({
    title: text('themeTitle'),
    body: [
      node(
        'div',
        { class: 'colour-section' },
        node('h3', { class: 'section-title' }, text('trendColours')),
        node('p', { class: 'section-note' }, text('trendNote')),
        trendOptions,
      ),
      node(
        'div',
        { class: 'colour-section' },
        node('h3', { class: 'section-title' }, text('panelColours')),
        node('p', { class: 'section-note' }, text('themeNote')),
        swatches,
        node(
          'div',
          { class: 'colour-fields' },
          colourField(text('themeBackground'), 'background'),
          colourField(text('themeText'), 'text'),
          colourField(text('themeAccent'), 'accent'),
        ),
      ),
    ],
    onDismiss: () => applyTheme(),
    actions: [
      { label: text('themeReset'), onClick: reset },
      {
        label: text('cancel'),
        onClick: () => applyTheme(),
      },
      {
        label: text('save'),
        tone: 'primary',
        onClick: () => {
          state.settings = { ...state.settings, theme: draft, trend: trendDraft };
          saveSettingsNow();
          applyTheme();
          setMessage(text('themeSaved'));
        },
      },
    ],
  });
}

function columnsDialog() {
  const visible = [...state.settings.columns.visible];
  const boxes = COLUMNS.map((id) => {
    const box = node('input', { type: 'checkbox', checked: visible.includes(id) });
    box.addEventListener('change', () => {
      const next = COLUMNS.filter((item) => (item === id ? box.checked : visible.includes(item)));
      visible.splice(0, visible.length, ...next);
      state.settings.columns = { ...state.settings.columns, visible: next };
      saveSettingsNow();
      paint();
    });
    return node('label', { class: 'check-line' }, box, text(id === 'price' ? 'price' : id === 'change' ? 'change' : 'percent'));
  });
  const extended = node('input', { type: 'checkbox', checked: state.settings.columns.extendedHours });
  extended.addEventListener('change', () => {
    state.settings.columns = { ...state.settings.columns, extendedHours: extended.checked };
    saveSettingsNow();
  });
  dialog({
    title: text('columnsTitle'),
    body: [node('div', { class: 'options' }, ...boxes), node('label', { class: 'check-line' }, extended, text('extendedHours'))],
    actions: [
      {
        label: text('columnsReset'),
        onClick: () => {
          state.settings.columns = readColumns(null);
          state.settings.widths = [...DEFAULT_WIDTHS];
          saveSettingsNow();
          paint();
        },
      },
      { label: text('close'), tone: 'primary' },
    ],
  });
}

// ── the menu ──
function closeMenu() {
  menu.hidden = true;
  $('menu-button').setAttribute('aria-expanded', 'false');
}

function menuItem(label, onClick, { tick = false } = {}) {
  return node('button', { type: 'button', class: 'menu-item', role: 'menuitem', onclick: () => { closeMenu(); onClick(); } }, node('span', { class: 'tick' }, tick ? '✓' : ''), label);
}

function renderMenu() {
  menu.replaceChildren(
    menuItem(text('tvImport'), importFromTv),
    menuItem(text('import'), importList),
    menuItem(text('export'), exportDialog),
    menuItem(text('backup'), backupDialog),
    menuItem(text('restore'), restoreBackup),
    node('div', { class: 'menu-separator' }),
    menuItem(text('colors'), colorsDialog),
    menuItem(text('mode'), modeDialog),
    node('div', { class: 'menu-separator' }),
    menuItem(text('primaryCode'), () => setPrimary('code'), { tick: state.settings.primary !== 'name' }),
    menuItem(text('primaryName'), () => setPrimary('name'), { tick: state.settings.primary === 'name' }),
    node('div', { class: 'menu-separator' }),
    ...LANGUAGES.map((language) => menuItem(LANGUAGE_NAMES[language], () => switchLanguage(language), { tick: currentLanguage() === language })),
    node('div', { class: 'menu-separator' }),
    menuItem(text('about'), aboutDialog),
  );
}

function toggleMenu() {
  if (!menu.hidden) return closeMenu();
  renderMenu();
  menu.hidden = false;
  $('menu-button').setAttribute('aria-expanded', 'true');
}

async function switchLanguage(language) {
  useLanguage(language);
  state.settings = { ...state.settings, language: currentLanguage() };
  await saveSettingsNow();
  paint();
}

async function setPrimary(value) {
  state.settings = { ...state.settings, primary: value === 'name' ? 'name' : 'code' };
  await saveSettingsNow();
  paint();
}

// ── the quotes ──
async function refresh() {
  if (state.busy) return;
  const symbols = uniqueSymbols();
  if (symbols.length === 0) {
    state.prices = new Map();
    state.lastAt = null;
    paint();
    return;
  }
  state.busy = true;
  try {
    const feedIds = feedIdsOf(state.list, symbols.map((symbol) => symbol.id));
    const { prices } = await pricesOf(feedIds, { language: currentLanguage() });
    const byId = new Map();
    for (const symbol of symbols) {
      const mapping = mappingOf(state.list, symbol.id);
      const quote = prices.get(mapping?.id ?? symbol.id);
      if (quote) byId.set(symbol.id, quote);
    }
    state.prices = byId;
    state.lastAt = new Date();
    let named = false;
    for (const symbol of symbols) {
      if (symbol.name) continue;
      const name = byId.get(symbol.id)?.name || coinNameOf(symbol.id);
      if (name) {
        symbol.name = name;
        named = true;
      }
    }
    if (named) await save();
    // The pre-market and after-hours price is an extra, so a failure there costs the regular prices
    // nothing.
    if (state.settings.columns.extendedHours) {
      const own = symbols.filter((symbol) => !mappingOf(state.list, symbol.id)).map((symbol) => symbol.id);
      state.extended = await extendedOf(own).catch(() => new Map());
    } else {
      state.extended = new Map();
    }
  } finally {
    state.busy = false;
    paint();
    paintStatus();
  }
}

// ── the events of the chrome side ──
$('menu-button').addEventListener('click', (event) => {
  event.stopPropagation();
  toggleMenu();
});

// The tab bar is scrolled by dragging it with the left button, or by the wheel, and it draws no
// scrollbar: a long row of tabs stays a row of tabs.
let tabDrag = null;
let suppressTabClickUntil = 0;

tabsBar.addEventListener('pointerdown', (event) => {
  if (event.button === 0) tabDrag = { x: event.clientX, left: tabsBar.scrollLeft, moved: false };
});
window.addEventListener('pointermove', (event) => {
  if (!tabDrag) return;
  const distance = event.clientX - tabDrag.x;
  if (!tabDrag.moved && Math.abs(distance) < 5) return;
  tabDrag.moved = true;
  tabsBar.classList.add('dragging');
  tabsBar.scrollLeft = tabDrag.left - distance;
  event.preventDefault();
});
const endTabDrag = () => {
  if (tabDrag?.moved) suppressTabClickUntil = performance.now() + 250;
  tabDrag = null;
  tabsBar.classList.remove('dragging');
};
window.addEventListener('pointerup', endTabDrag);
window.addEventListener('pointercancel', endTabDrag);
tabsBar.addEventListener(
  'click',
  (event) => {
    if (performance.now() >= suppressTabClickUntil) return;
    event.stopPropagation();
    event.preventDefault();
  },
  true,
);
tabsBar.addEventListener(
  'wheel',
  (event) => {
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    if (tabsBar.scrollWidth <= tabsBar.clientWidth) return;
    tabsBar.scrollLeft += event.deltaY;
    event.preventDefault();
  },
  { passive: false },
);
document.addEventListener('click', (event) => {
  if (menu.hidden) return;
  if (menu.contains(event.target) || event.target === $('menu-button')) return;
  closeMenu();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !menu.hidden) closeMenu();
});
$('add-group').addEventListener('click', addGroup);
$('add-symbol').addEventListener('click', () => openSearch(groupForAdding().id));
$('add-map').addEventListener('click', mappingDialog);
$('sort-groups').addEventListener('click', groupSortDialog);
$('columns-button').addEventListener('click', columnsDialog);
$('message-close').addEventListener('click', () => setMessage(''));
window.addEventListener('resize', stackGroupHeaders);

// ── boot ──
async function boot() {
  // The worker may have just woken up; it enables the panel again for the next click.
  chrome.runtime.sendMessage?.({ type: 'ready' })?.catch?.(() => {});
  state.settings = await loadSettings();
  state.mode = modeOf(state.settings);
  useLanguage(state.settings.language);
  state.list = await readList();
  paint();
  await refresh();
  setInterval(() => {
    if (!document.hidden) refresh();
  }, REFRESH_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });
}

boot().catch((error) => {
  console.error(error);
  report(`${text('title')}: ${error?.message ?? error}`);
});
