import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const extension = join(root, 'extension');
const read = (path) => readFile(path, 'utf8');
const manifest = JSON.parse(await read(join(extension, 'manifest.json')));

async function exists(path) {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

// Every text file of the extension, for the identity guard below.
async function textFiles(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await textFiles(path)));
    else if (/\.(js|json|html|css|md)$/.test(entry.name)) found.push(path);
  }
  return found;
}

test('the manifest is a version 3 side panel of this version', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, '__MSG_extName__');
  assert.equal(manifest.description, '__MSG_extDescription__');
  assert.equal(manifest.version, '0.1.3');
  assert.equal(manifest.default_locale, 'en');
  assert.equal(manifest.side_panel.default_path, 'panel/index.html');
  assert.equal(manifest.background.type, 'module');
  assert.equal(manifest.background.service_worker, 'background.js');
  assert.ok(manifest.permissions.includes('sidePanel'));
  assert.ok(manifest.permissions.includes('storage'));
  // The high-comfort mode may run a short function in a TradingView tab, and only after the user
  // accepted the warning; the zero-injection default never does.
  assert.ok(manifest.permissions.includes('scripting'));
  assert.ok(manifest.host_permissions.includes('https://*.tradingview.com/*'));
  assert.ok(manifest.host_permissions.includes('https://qt.gtimg.cn/*'));
  assert.ok(manifest.host_permissions.includes('https://searchapi.eastmoney.com/*'));
});

test('every file the manifest names is there, and no icon is missing a size', async () => {
  const named = [
    manifest.background.service_worker,
    manifest.side_panel.default_path,
    ...Object.values(manifest.icons),
    ...Object.values(manifest.action.default_icon),
    ...manifest.declarative_net_request.rule_resources.map((rule) => rule.path),
  ];
  for (const path of new Set(named)) {
    assert.equal(await exists(join(extension, path)), true, path);
  }
  assert.deepEqual(Object.keys(manifest.icons).sort(), ['128', '16', '32', '48']);
  assert.deepEqual(manifest.icons, manifest.action.default_icon);
});

test('the extension has a key of its own, so it does not share the storage of another one', () => {
  assert.match(manifest.key, /^MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A/);
  assert.equal(manifest.key.length, 392);
});

test('the three locales name the panel the same and describe it in their own words', async () => {
  const locales = ['en', 'zh_CN', 'zh_TW'];
  const described = new Set();
  for (const locale of locales) {
    const messages = JSON.parse(await read(join(extension, '_locales', locale, 'messages.json')));
    assert.equal(messages.extName.message, 'SelfHostMultiList', locale);
    assert.ok(messages.extDescription.message.length > 20, locale);
    assert.ok(messages.extDescription.message.length <= 132, `${locale} keeps the store limit`);
    described.add(messages.extDescription.message);
  }
  assert.equal(described.size, locales.length, 'a description translated is not a description copied');
});

test('the Sina rule adds the referer that the site demands', async () => {
  const rules = JSON.parse(await read(join(extension, 'rules.json')));
  assert.equal(rules.length, 1);
  const [rule] = rules;
  assert.equal(rule.action.type, 'modifyHeaders');
  assert.deepEqual(rule.action.requestHeaders, [
    { header: 'referer', operation: 'set', value: 'https://finance.sina.com.cn/' },
  ]);
  assert.deepEqual(rule.condition.requestDomains, ['hq.sinajs.cn']);
  assert.ok(manifest.permissions.includes('declarativeNetRequestWithHostAccess'));
});

test('the panel loads its own files only, and runs no inline code', async () => {
  const html = await read(join(extension, 'panel', 'index.html'));
  assert.match(html, /<link rel="stylesheet" href="panel\.css"/);
  assert.match(html, /<script type="module" src="panel\.js"><\/script>/);
  assert.doesNotMatch(html, /https?:\/\//, 'no file is fetched from another site');
  assert.doesNotMatch(html, /\son[a-z]+=/i, 'an attribute is not a script');
  assert.doesNotMatch(html, /<style/i);
  assert.match(html, /<html lang="zh-CN">/, 'the panel opens in the language it starts in');
});

test('the panel asks for a price on a timer, and shows the sources it used', async () => {
  const js = await read(join(extension, 'panel', 'panel.js'));
  assert.match(js, /setInterval\(/);
  assert.match(js, /pricesOf\(/);
  assert.match(js, /chrome\.storage\.local/);
  assert.doesNotMatch(js, /document\.cookie/);
  assert.doesNotMatch(js, /localStorage/);
});

test('the page functions stand alone, so a copy of one carries everything it needs', async () => {
  const source = await read(join(extension, 'page.js'));
  assert.doesNotMatch(source, /^import /m, 'a copied function cannot import a module');
  for (const name of ['readWatchlists', 'searchSymbols', 'setChartSymbol']) {
    assert.match(source, new RegExp(`export async function ${name}\\(`), name);
  }
  // The functions are the only place that talks to a TradingView page, and they never read the list
  // storage: the panel decides what is done with an answer.
  assert.doesNotMatch(source, /chrome\.storage/);
  assert.doesNotMatch(source, /shm:/);
});

test('the worker arms the panel on every start and for every tab, so a click never lands on nothing', async () => {
  const source = await read(join(extension, 'background.js'));
  assert.match(source, /setPanelBehavior\(\{ openPanelOnActionClick: true \}\)/);
  assert.match(source, /setOptions\(\{ path: PANEL_PAGE, enabled: true \}\)/);
  assert.match(source, /runtime\.onInstalled\.addListener/);
  assert.match(source, /runtime\.onStartup\.addListener/);
  assert.match(source, /action\.onClicked\.addListener/);
  // A tab that was open before the worker woke has no panel until it is enabled for that tab.
  assert.match(source, /tabs\.onActivated\.addListener/);
  assert.match(source, /tabs\.onCreated\.addListener/);
  assert.match(source, /tabs\.onUpdated\.addListener/);
  assert.match(source, /setOptions\(\{ tabId/);
  // A click that lands on nothing opens the panel in a window of its own, and the panel asks the
  // worker for the setting when it opens.
  assert.match(source, /windows\.create\(\{ url: chrome\.runtime\.getURL\(PANEL_PAGE\)/);
  assert.match(source, /runtime\.onMessage\.addListener/);
  assert.match(source, /message\?\.type !== 'ready'/);
});

test('the bottom message closes, and About names the version, the address and the sources', async () => {
  const html = await read(join(extension, 'panel', 'index.html'));
  assert.match(html, /id="message-bar"/);
  assert.match(html, /id="message-text"/);
  assert.match(html, /id="message-close"/);
  assert.match(html, /id="version"/);
  assert.match(html, /id="updated"/);
  assert.doesNotMatch(html, /id="sources"/, 'the status bar holds the version and the time only');

  const js = await read(join(extension, 'panel', 'panel.js'));
  assert.match(js, /GITHUB_URL = 'https:\/\/github\.com\/freakojc\/SelfHostMultiList'/);
  assert.match(js, /function aboutDialog\(/);
  assert.match(js, /menuItem\(text\('about'\), aboutDialog\)/);
  assert.match(js, /text\('sourceNote'\)/);
  assert.match(js, /\$\('message-close'\)\.addEventListener\('click'/);
});

test('the groups of every tab can be sorted from the action row', async () => {
  const html = await read(join(extension, 'panel', 'index.html'));
  assert.match(html, /id="add-map"[\s\S]*id="sort-groups"/);
  const js = await read(join(extension, 'panel', 'panel.js'));
  assert.match(js, /function groupSortDialog\(/);
  assert.match(js, /sortGroups\(state\.list, tab\.id, ids\)/);
  assert.match(js, /sortAllGroups\(state\.list, ids\)/);
  assert.match(js, /orderedGroups\(state\.list\)/);
  assert.doesNotMatch(js, /\$\('sort-groups'\)\.hidden/, 'the sort button is shown in the all tab as well');
});

test('the group folds by its name, the search bar is hidden, and the card can show the name first', async () => {
  const js = await read(join(extension, 'panel', 'panel.js'));
  assert.match(js, /class: 'group-name-button'/);
  assert.match(js, /onclick: \(\) => toggleGroup\(group\)/);
  assert.match(js, /state\.settings\.primary === 'name'/);
  assert.match(js, /menuItem\(text\('primaryCode'\)/);
  assert.match(js, /menuItem\(text\('primaryName'\)/);
  assert.match(js, /function openColorPicker[\s\S]*class: 'picker-card'/);
  assert.match(js, /pointerdown/);
  assert.match(js, /pointermove/);
  assert.match(js, /hsvToHex/);
  assert.doesNotMatch(js, /EyeDropper/);
  const css = await read(join(extension, 'panel', 'panel.css'));
  assert.match(css, /\.search-results\s*\{[^}]*scrollbar-width: none/s);
  assert.match(css, /\.search-results::-webkit-scrollbar\s*\{[^}]*display: none/s);
  assert.match(css, /\.group-name-button/);
  assert.match(css, /\.picker-card/);
  assert.match(css, /\.picker-dot/);
  assert.doesNotMatch(css, /\.picker-dropper/);
});

test('the colour dialog holds a picker with a decision, and a rise colour', async () => {
  const js = await read(join(extension, 'panel', 'panel.js'));
  assert.match(js, /function openColorPicker\(/);
  assert.match(js, /function colorsDialog\(/);
  assert.match(js, /trendDraft/);
  assert.match(js, /text\('trendColours'\)/);
  assert.match(js, /text\('colourPick'\)/);
  assert.match(js, /text\('confirm'\)/);
  assert.match(js, /root\.dataset\.trend/);
  const css = await read(join(extension, 'panel/panel.css'));
  assert.match(css, /:root\[data-trend='red'\]/);
  assert.match(css, /:root\[data-trend='green'\]/);
  assert.match(css, /\.group-header:hover \.group-name/);
  assert.match(css, /\.picker-preview/);
});

test('the tabs can be sorted, and a message closes itself', async () => {
  const js = await read(join(extension, 'panel', 'panel.js'));
  assert.match(js, /MESSAGE_MS = 5_000/);
  assert.match(js, /function setMessage[\s\S]*setTimeout\([\s\S]*setMessage\(''\)/);
  assert.match(js, /function tabSortDialog\(/);
  assert.match(js, /sortTabs\(state\.list, ids\)/);
  const css = await read(join(extension, 'panel/panel.css'));
  assert.match(css, /\.sort-item\.dragging/);
  assert.match(css, /touch-action: none/);
});

test('the group headers stick in a column, and the list bar is hidden', async () => {
  const css = await read(join(extension, 'panel', 'panel.css'));
  assert.match(css, /\.groups\s*\{[^}]*scrollbar-width: none/s);
  assert.match(css, /\.groups::-webkit-scrollbar\s*\{[^}]*display: none/);
  assert.match(css, /\.group-header\s*\{[^}]*position: sticky/s);
  assert.match(css, /\.group-header\.drag-into,\s*\.group-body\.drag-into/, 'a group is marked on both parts');
  const js = await read(join(extension, 'panel', 'panel.js'));
  assert.match(js, /function stackGroupHeaders\(/);
  assert.match(js, /header\.style\.top =/);
  assert.match(js, /class: `group-header/);
  assert.match(js, /class: 'group-body'/);
  assert.match(js, /header\.offsetTop - stickTop/, 'a pinned header scrolls back to its group');
});

test('the tab bar hides its scrollbar and is scrolled by dragging and by the wheel', async () => {
  const css = await read(join(extension, 'panel', 'panel.css'));
  assert.match(css, /\.tabs::-webkit-scrollbar\s*\{[^}]*display: none/);
  assert.match(css, /scrollbar-width: none/);
  assert.match(css, /\.tab-with-close\s*\{[^}]*display: inline-flex/);
  const js = await read(join(extension, 'panel', 'panel.js'));
  assert.match(js, /tabsBar\.scrollLeft/);
  assert.match(js, /'wheel'/);
  assert.match(js, /'pointermove'/);
  assert.match(js, /deleteTabBody/);
});

test('nothing of the panel it was built from is left: no address, no author, no other name', async () => {
  const files = await textFiles(extension);
  const own = 'https://github.com/freakojc/SelfHostMultiList';
  for (const path of files) {
    // The one address the extension may hold is this project's own GitHub page, written in the
    // About dialog.
    const body = (await read(path)).replaceAll(own, '');
    const where = relative(extension, path);
    assert.doesNotMatch(body, /xingyen0613/i, where);
    assert.doesNotMatch(body, /gmail\.com/i, where);
    assert.doesNotMatch(body, /[a-z0-9._%-]+@[a-z0-9.-]+\.[a-z]{2,}/i, where);
    // The name of this project is the only place where the old name may appear, and only as a suffix.
    for (const hit of body.matchAll(/MultiList/gi)) {
      const before = body.slice(Math.max(0, hit.index - 9), hit.index);
      assert.match(before, /selfhost-?$/i, `${where}: ${JSON.stringify(body.slice(Math.max(0, hit.index - 20), hit.index + 20))}`);
    }
  }
});
