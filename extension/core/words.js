// The words of the panel, in the three languages it speaks.
//
// Chrome's own i18n cannot be changed after the browser starts, so the panel keeps this table and
// switches at once. A text fills {name} from the arguments it is given; a text that changes with a
// count is a function. The default language is Simplified Chinese, because the markets and the price
// sources of this project write Chinese in that form.

export const LANGUAGES = ['zh-CN', 'zh-TW', 'en'];
export const LANGUAGE_NAMES = { 'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English' };
const COLUMN = { 'zh-CN': 0, 'zh-TW': 1, en: 2 };

let language = 'zh-CN';

export function useLanguage(value) {
  language = LANGUAGES.includes(value) ? value : 'zh-CN';
}

export const currentLanguage = () => language;

export const WORDS = {
  title: ['自选清单', '自選清單', 'Watchlist'],
  addSymbol: ['添加标的', '新增標的', 'Add symbol'],
  addGroup: ['添加分组', '新增分組', 'New group'],
  addTab: ['添加标签页', '新增分頁', 'New tab'],
  tabs: ['标签页', '分頁', 'Tabs'],
  sortTabs: ['标签页排序', '分頁排序', 'Sort tabs'],
  sortHint: ['长按标签页，上下拖动调整顺序；「全部」固定在第一位。', '長按分頁，上下拖動調整順序；「全部」固定在第一個。', 'Press and hold a tab, then drag it up or down. All stays first.'],
  sortEmpty: ['还没有可排序的标签页。', '還沒有可排序的分頁。', 'There is no tab to sort yet.'],
  tabsSorted: ['标签页顺序已保存', '分頁順序已儲存', 'Tab order saved'],
  tabName: ['标签页名称', '分頁名稱', 'Tab name'],
  groupName: ['分组名称', '分組名稱', 'Group name'],
  rename: ['重命名', '重新命名', 'Rename'],
  remove: ['删除', '移除', 'Remove'],
  cancel: ['取消', '取消', 'Cancel'],
  save: ['保存', '儲存', 'Save'],
  close: ['关闭', '關閉', 'Close'],
  search: ['输入代码或名称，例如 600519、00700、2330、AAPL、BTCUSDT', '輸入代碼或名稱，例如 600519、00700、2330、AAPL、BTCUSDT', 'Type a code or a name, for example 600519, 00700, 2330, AAPL, BTCUSDT'],
  unknownSymbol: ['看不懂「{text}」。请用代码，例如 600519、00700、2330、AAPL、XETR:IFX、BINANCE:BTCUSDT', '看不懂「{text}」。請用代碼，例如 600519、00700、2330、AAPL、XETR:IFX、BINANCE:BTCUSDT', '“{text}” is not a code this panel knows. Try 600519, 00700, 2330, AAPL, XETR:IFX or BINANCE:BTCUSDT'],
  alreadyThere: ['{code} 已在这个分组', '{code} 已在這個分組', '{code} is already in this group'],
  searching: ['正在查找「{text}」…', '正在查找「{text}」…', 'Looking up “{text}”…'],
  pickTitle: ['「{text}」匹配到多个标的，请选择一个', '「{text}」符合多個標的，請選擇一個', '“{text}” matches several symbols. Choose one'],
  noPrice: ['无报价', '無報價', 'no price'],
  emptyGroup: ['还没有标的，按“添加标的”开始', '還沒有標的，按「新增標的」開始', 'Nothing here yet. Press Add symbol to begin'],
  price: ['最新价', '最新價', 'Last'],
  change: ['涨跌', '漲跌', 'Chg'],
  percent: ['涨跌幅', '漲跌幅', 'Chg%'],
  code: ['代码', '代碼', 'Symbol'],
  settings: ['设置', '設定', 'Settings'],
  language: ['语言', '語言', 'Language'],
  export: ['导出清单', '匯出清單', 'Export list'],
  allTabs: ['整个清单', '整個清單', 'The whole list'],
  currentTab: ['当前标签页', '目前分頁', 'The current tab'],
  exportPickBody: ['选择要导出的范围：整个清单，或其中一个标签页。', '選擇要匯出的範圍：整個清單，或其中一個分頁。', 'Choose what to export: the whole list, or one tab.'],
  backupCount: [
    '这次备份包含 {tabs} 个标签页、{symbols} 个标的（含名称与代码映射），以及配色、列宽、列显示、语言和连接方式。',
    '這次備份包含 {tabs} 個分頁、{symbols} 個標的（含名稱與代碼映射），以及配色、欄寬、欄顯示、語言和連線方式。',
    'This backup holds {tabs} tabs, {symbols} symbols (with names and mappings), and the colors, widths, columns, language and connection mode.',
  ],
  import: ['导入清单', '匯入清單', 'Import list'],
  imported: ['已导入 {tabs} 个标签页、{symbols} 个标的', '已匯入 {tabs} 個分頁、{symbols} 個標的', 'Imported {tabs} tabs and {symbols} symbols'],
  exported: ['已写出 {file}', '已寫出 {file}', 'Saved {file}'],
  fileNotJson: ['这个文件不是 JSON', '這個檔案不是 JSON', 'That file is not JSON'],
  fileNotOurs: ['这不是本插件导出的文件', '這不是本外掛匯出的檔案', 'This file was not saved by this panel'],
  fileVersion: ['不支持的文件版本（{version}）', '不支援的檔案版本（{version}）', 'Unsupported file version ({version})'],
  fileShape: ['文件内容不是清单的形状', '檔案內容不是清單的形狀', 'The file does not hold a list'],
  fileSymbol: ['文件里有不能用的代码', '檔案裡有無法使用的代碼', 'The file holds a code that cannot be used'],
  sources: ['行情来源', '行情來源', 'Price sources'],
  about: ['关于', '關於', 'About'],
  aboutTagline: ['自托管的 TradingView 侧边栏自选清单', '自託管的 TradingView 側邊欄自選清單', 'A self-hosted watchlist for the TradingView side panel'],
  aboutVersion: ['版本 {version}', '版本 {version}', 'Version {version}'],
  aboutGithub: ['GitHub 地址', 'GitHub 位址', 'GitHub'],
  sourceCnHk: ['A股、港股：腾讯 → 新浪 → 东方财富', 'A股、港股：騰訊 → 新浪 → 東方財富', 'China A-shares, Hong Kong: Tencent → Sina → Eastmoney'],
  sourceTw: ['台股：台湾证券交易所 MIS（上市与上柜）', '台股：臺灣證券交易所 MIS（上市與上櫃）', 'Taiwan: TWSE MIS (listed and OTC)'],
  sourceYahoo: [
    '美股、欧股、日股、韩股、指数、外汇、期货：Yahoo Finance（备用接口会自动接上）',
    '美股、歐股、日股、韓股、指數、外匯、期貨：Yahoo Finance（備用介面會自動接上）',
    'US, European, Japanese and Korean stocks, indices, forex and futures: Yahoo Finance (spark, with the chart endpoint as fallback)',
  ],
  sourceCoin: ['加密货币：代码中的交易所 → Binance → Gate.io', '加密貨幣：代碼中的交易所 → Binance → Gate.io', 'Crypto: the exchange named in the code → Binance → Gate.io'],
  sourceName: [
    '名称：东方财富搜索、台湾行情、币种名称表；高体验模式下也会用 TradingView 搜索',
    '名稱：東方財富搜尋、臺灣行情、幣種名稱表；高體驗模式下也會用 TradingView 搜尋',
    'Names: Eastmoney search, the Taiwan feed, the coin table, and TradingView search in high-comfort mode',
  ],
  sourceNote: [
    '每 30 秒刷新一次，不需要任何 API key，也不会把清单发送到别处。',
    '每 30 秒重新整理一次，不需要任何 API key，也不會把清單傳送到別處。',
    'Refreshes every 30 seconds. No API key is needed, and your lists are never sent anywhere.',
  ],
  updated: ['更新于 {time}', '更新於 {time}', 'Updated {time}'],
  deleteTab: ['删除清单「{name}」？', '刪除清單「{name}」？', 'Delete the tab “{name}”?'],
  deleteTabBody: [
    '这个清单里有 {groups} 个分组、{symbols} 个标的。删除后分组会移到第一个清单，不会丢失标的。',
    '這個清單裡有 {groups} 個分組、{symbols} 個標的。刪除後分組會移到第一個清單，不會遺失標的。',
    'This tab holds {groups} groups and {symbols} symbols. Its groups move to the first tab, so no symbol is lost.',
  ],
  menuLabel: ['菜单', '選單', 'Menu'],
  allTab: ['全部', '全部', 'All'],
  addGroup: ['新建分组', '新增分組', 'New group'],
  addSymbolAction: ['添加代码', '新增代碼', 'Add symbol'],
  mapAction: ['代码映射', '代碼映射', 'Symbol mapping'],
  searchTypeAll: ['全部', '全部', 'All'],
  searchTypeStocks: ['股票', '股票', 'Stocks'],
  searchTypeFunds: ['基金', '基金', 'Funds'],
  searchTypeCrypto: ['加密货币', '加密貨幣', 'Crypto'],
  searchTypeFutures: ['期货', '期貨', 'Futures'],
  searchTypeIndex: ['指数', '指數', 'Indices'],
  searchNone: ['没有匹配的标的', '沒有匹配的標的', 'No matching symbols'],
  searchTypes: ['搜索类型', '搜尋類型', 'Search type'],
  groupCount: ['{count} 个', '{count}', '{count}'],
  groupCollapse: ['折叠', '摺疊', 'Collapse'],
  columnsTitle: ['显示列', '顯示欄位', 'Columns'],
  columnsReset: ['恢复默认列', '恢復預設欄位', 'Reset columns'],
  extendedHours: ['显示美股盘前盘后', '顯示美股盤前盤後', 'US pre-market and after-hours'],
  extendedNote: ['盘前盘后价格来自 Yahoo，只有美股有。', '盤前盤後價格來自 Yahoo，只有美股有。', 'Pre-market and after-hours prices come from Yahoo, and only for US stocks.'],
  preMarket: ['盘前', '盤前', 'Pre-market'],
  afterHours: ['盘后', '盤後', 'After-hours'],
  backup: ['备份全部数据', '備份全部資料', 'Back up everything'],
  restore: ['从备份还原', '從備份還原', 'Restore from a backup'],
  backupTitle: ['备份全部数据', '備份全部資料', 'Back up everything'],
  backupBody: ['把清单（分页、分组、代码与名称、映射）连同配色、列宽、列显示、语言和连接方式写成一个 JSON 文件。', '把清單（分頁、分組、代碼與名稱、映射）連同配色、欄寬、欄顯示、語言和連線方式寫成一個 JSON 檔。', 'Writes the list (tabs, groups, symbols, names and mappings) with the colors, widths, columns, language and connection mode to a JSON file.'],
  backupSaved: ['已写出 {file}', '已寫出 {file}', 'Saved {file}'],
  restoreTitle: ['从备份还原', '從備份還原', 'Restore from a backup'],
  restoreBody: ['文件里的清单和设置可以合并到现有数据，也可以整份替换。', '檔案裡的清單和設定可以合併到現有資料，也可以整份取代。', 'The list and the settings of the file can be merged into the current data, or replace it.'],
  restoreMerge: ['合并', '合併', 'Merge'],
  restoreReplace: ['整份替换', '整份取代', 'Replace everything'],
  restoreDone: ['已还原 {tabs} 个分页、{symbols} 个代码', '已還原 {tabs} 個分頁、{symbols} 個代碼', 'Restored {tabs} tabs and {symbols} symbols'],
  restoreNotOurs: ['这不是本插件导出的备份文件', '這不是本外掛匯出的備份檔案', 'This file was not saved by this panel as a backup'],
  restoreVersion: ['不支持的备份版本（{version}）', '不支援的備份版本（{version}）', 'Unsupported backup version ({version})'],
  restoreBroken: ['备份文件的内容不完整', '備份檔案的內容不完整', 'The backup file is incomplete'],
  colors: ['配色', '配色', 'Colors'],
  themeTitle: ['配色', '配色', 'Colors'],
  themeNote: ['选一个预设，或者自己调背景、文字和强调色。', '選一個預設，或者自己調背景、文字和強調色。', 'Pick a preset, or set the background, the text and the accent yourself.'],
  themeBackground: ['背景', '背景', 'Background'],
  themeText: ['文字', '文字', 'Text'],
  themeAccent: ['强调色', '強調色', 'Accent'],
  themeReset: ['恢复跟随系统', '恢復跟隨系統', 'Back to the system palette'],
  themeSaved: ['配色已保存', '配色已儲存', 'Colors saved'],
  mapTitle: ['代码映射', '代碼映射', 'Symbol mapping'],
  mapEditTitle: ['修改代码映射', '修改代碼映射', 'Edit symbol mapping'],
  mapClear: ['取消映射', '取消映射', 'Remove mapping'],
  mapBody: ['输入 TradingView 上已有的代码，再搜索本插件能取到行情的标的。保存后列表显示 TradingView 代码 → 实际代码，并用实际代码的行情与名称；点击仍打开 TradingView 图表。', '輸入 TradingView 上已有的代碼，再搜尋本外掛能取得行情的標的。儲存後清單顯示 TradingView 代碼 → 實際代碼，並用實際代碼的行情與名稱；點擊仍開啟 TradingView 圖表。', 'Type a code that exists on TradingView, then search a symbol this panel can price. The row shows TradingView code → real code, with the price and name of the real one, and a click still opens the TradingView chart.'],
  mapTvLabel: ['TradingView 代码', 'TradingView 代碼', 'TradingView code'],
  mapSearchLabel: ['实际代码', '實際代碼', 'Real symbol'],
  mapSearchPlaceholder: ['搜索能取到行情的代码或名称', '搜尋能取得行情的代碼或名稱', 'Search a symbol with a price'],
  mapNone: ['尚未选择实际代码', '尚未選擇實際代碼', 'No real symbol chosen yet'],
  mapChosen: ['已选：{id} {name}', '已選：{id} {name}', 'Chosen: {id} {name}'],
  mapSave: ['保存映射', '儲存映射', 'Save mapping'],
  mapNoFeed: ['请先选择实际代码', '請先選擇實際代碼', 'Choose the real symbol first'],
  mapBadTv: ['看不懂「{text}」这个 TradingView 代码', '看不懂「{text}」這個 TradingView 代碼', '“{text}” is not a TradingView code that this panel knows'],
  mapSaved: ['已映射 {tv} → {feed}', '已映射 {tv} → {feed}', 'Mapped {tv} → {feed}'],
  editMapping: ['修改映射', '修改映射', 'Edit mapping'],
  mapRemoved: ['已取消 {tv} 的映射', '已取消 {tv} 的映射', 'Removed the mapping of {tv}'],
  pasteTitle: ['粘贴清单', '貼上清單', 'Paste a list'],
  pasteBody: ['每行一个代码，`###` 开头的一行会变成分组。TradingView 的自选清单不能直接复制，整份导入请用高体验模式。', '每行一個代碼，`###` 開頭的一行會變成分組。TradingView 的自選清單不能直接複製，整份匯入請用高體驗模式。', 'One code per line; a line starting with `###` opens a group. A TradingView watchlist cannot be copied, so use the high-comfort mode for a whole list.'],
  pasteSave: ['导入', '匯入', 'Import'],
  pasteDone: ['已粘贴 {tabs} 个分页、{symbols} 个代码', '已貼上 {tabs} 個分頁、{symbols} 個代碼', 'Pasted {tabs} tabs and {symbols} symbols'],
  pasteEmpty: ['粘贴的内容里没有可识别的代码', '貼上的內容裡沒有可辨識的代碼', 'Nothing in the pasted text is a code this panel knows'],
  chartReloaded: ['页面里没能切换标的，已改为刷新图表地址；未保存的图表设置可能丢失。', '頁面裡沒能切換標的，已改為重新整理圖表位址；未儲存的圖表設定可能遺失。', 'The page did not take the symbol, so the chart address was loaded instead; unsaved chart settings may be lost.'],
  timeout: ['请求超时', '請求逾時', 'The request timed out'],
  saveFailed: ['保存失败：{message}', '儲存失敗：{message}', 'Could not save: {message}'],
  versionLabel: ['版本', '版本', 'Version'],
  mode: ['与 TradingView 连接的方式', '與 TradingView 連線的方式', 'TradingView connection'],
  modeCurrent: ['当前连接方式：{mode}', '目前連線方式：{mode}', 'Connection: {mode}'],
  modeLocal: ['零注入（默认）', '零注入（預設）', 'Zero injection (default)'],
  modeTv: ['高体验模式', '高體驗模式', 'High-comfort mode'],
  modeLocalNote: [
    '面板不接触 TradingView 页面，只打开图表地址；导入清单用文件。',
    '面板不接觸 TradingView 頁面，只開啟圖表位址；匯入清單用檔案。',
    'The panel never runs anything in a TradingView page: it opens chart addresses, and lists come from a file.',
  ],
  modeTvNote: [
    '在你已登录的 TradingView 页面里读取自选清单、切换图表标的；需要先同意一次风险说明。',
    '在你已登入的 TradingView 頁面裡讀取自選清單、切換圖表標的；需要先同意一次風險說明。',
    'Reads your watchlists and switches the chart symbol inside your signed-in TradingView tab, after a one-time risk agreement.',
  ],
  modeTvOn: ['已开启高体验模式', '已開啟高體驗模式', 'High-comfort mode is on'],
  modeLocalOn: ['已切回零注入模式', '已切回零注入模式', 'Zero-injection mode is on'],
  riskTitle: ['开启高体验模式前请阅读', '開啟高體驗模式前請閱讀', 'Read this before turning it on'],
  riskBody: [
    '高体验模式会在你已登录的 TradingView 标签页里运行一小段本插件的代码：读取你的自选清单，或把你点击的标的切换为图表当前标的。它不会读取你的密码，也不会把清单发送到别处；切回零注入模式后就不再运行。',
    '高體驗模式會在你已登入的 TradingView 分頁裡執行一小段本外掛的程式碼：讀取你的自選清單，或把你點擊的標的切換為圖表目前標的。它不會讀取你的密碼，也不會把清單傳送到別處；切回零注入模式後就不再執行。',
    'High-comfort mode runs a small piece of this extension’s code in your signed-in TradingView tab: it reads your watchlists, or sets the chart to the symbol you clicked. It never sees your password and never sends your lists anywhere, and it stops as soon as you switch back.',
  ],
  riskAccept: ['我了解，开启模式', '我了解，開啟模式', 'I understand, turn it on'],
  tvImport: ['从 TradingView 导入清单', '從 TradingView 匯入清單', 'Import from TradingView'],
  tvImportNote: [
    '读取 TradingView 里的全部自选清单，选择合并或替换当前清单。',
    '讀取 TradingView 裡的全部自選清單，選擇合併或取代目前清單。',
    'Reads every watchlist in TradingView, then merges or replaces the list here.',
  ],
  tvGateTitle: ['导入需要高体验模式', '匯入需要高體驗模式', 'Importing needs the high-comfort mode'],
  tvGateBody: [
    '读取 TradingView 自选清单要在你已登录的页面里运行代码，零注入模式读不到。也可以用文件导入。',
    '讀取 TradingView 自選清單要在你已登入的頁面裡執行程式碼，零注入模式讀不到。也可以用檔案匯入。',
    'Reading a watchlist means running code in your signed-in page, which zero-injection mode does not do. A file works too.',
  ],
  tvGateEnable: ['开启并导入', '開啟並匯入', 'Turn it on and import'],
  noTabTitle: ['没有 TradingView 标签页', '沒有 TradingView 分頁', 'No TradingView tab'],
  noTabBody: [
    '请先在浏览器里打开并登录 TradingView，再回来导入。',
    '請先在瀏覽器裡開啟並登入 TradingView，再回來匯入。',
    'Open TradingView in a tab and sign in, then come back to import.',
  ],
  tvFailed: ['读取 TradingView 失败：{error}', '讀取 TradingView 失敗：{error}', 'Reading TradingView failed: {error}'],
  signedOut: [
    'TradingView 还没有登录，只能读到示例清单。登录后再导入。',
    'TradingView 還沒有登入，只能讀到範例清單。登入後再匯入。',
    'TradingView is not signed in, so there is only the sample list. Sign in and import again.',
  ],
  tvEmpty: ['TradingView 里没有可导入的自选清单。', 'TradingView 裡沒有可匯入的自選清單。', 'TradingView has no watchlist to import.'],
  tvChoiceTitle: ['导入 TradingView 清单', '匯入 TradingView 清單', 'Import TradingView lists'],
  tvChoiceBody: ['读到 {tabs} 个清单、{symbols} 个标的。', '讀到 {tabs} 個清單、{symbols} 個標的。', 'Found {tabs} lists and {symbols} symbols.'],
  tvMerge: ['合并到现有清单', '合併到現有清單', 'Merge into the list'],
  tvReplace: ['替换当前清单', '取代目前清單', 'Replace the list'],
  openTv: ['打开 TradingView', '開啟 TradingView', 'Open TradingView'],
  chartReloaded: [
    '页面里没能切换标的，已改为刷新图表地址；未保存的图表设置可能丢失。',
    '頁面裡沒能切換標的，已改為重新整理圖表位址；未儲存的圖表設定可能遺失。',
    'The page did not take the symbol, so the chart address was loaded instead; unsaved chart settings may be lost.',
  ],
  market: {
    cn: ['A股', 'A股', 'China A-shares'],
    hk: ['港股', '港股', 'Hong Kong'],
    tw: ['台股', '台股', 'Taiwan'],
    us: ['美股', '美股', 'US stocks'],
    eu: ['欧股', '歐股', 'European stocks'],
    kr: ['韩股', '韓股', 'Korean stocks'],
    jp: ['日股', '日股', 'Japanese stocks'],
    coin: ['加密货币', '加密貨幣', 'Crypto'],
    index: ['指数', '指數', 'Indices'],
    fx: ['外汇', '外匯', 'Forex'],
    future: ['期货', '期貨', 'Futures'],
  },
};

// The text of a key, with the {name} holes filled by the arguments.
export function text(key, args = {}) {
  const entry = WORDS[key];
  if (!entry) return key;
  const value = entry[COLUMN[language] ?? 0];
  if (typeof value === 'function') return value(args);
  return String(value).replace(/\{(\w+)\}/g, (whole, name) => {
    if (!Object.hasOwn(args, name)) return whole;
    return String(args[name]);
  });
}

export function marketName(market) {
  const entry = WORDS.market[market];
  return entry ? entry[COLUMN[language] ?? 0] : market;
}
