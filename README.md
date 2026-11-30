# SelfHostMultiList

一个自托管的 TradingView 侧边栏自选清单：标签页与分组不限，行情取自公开接口，数据只留在这台浏览器里。不需要账号，不需要 API key。

![icon](art/icon.svg)

<img width="294" height="655" alt="SelfHostMultiList-1" src="https://github.com/user-attachments/assets/8d13298a-ae13-444e-8d08-0ffa3459a60e" /> <img width="292" height="655" alt="SelfHostMultiList-2" src="https://github.com/user-attachments/assets/d2dfa52a-2971-4aba-95e5-a28b19d67465" />  <img width="293" height="651" alt="SelfHostMultiList-3" src="https://github.com/user-attachments/assets/b6e67c91-aec4-4a53-a066-f45565883aba" /> <img width="292" height="653" alt="SelfHostMultiList-4" src="https://github.com/user-attachments/assets/f2abab77-281f-434e-9f28-cfb9fd716d0d" />




> **关于本项目的生成方式**：SelfHostMultiList 完全由 AI 生成。代码、界面文案、图标、测试与打包脚本都由 AI 编写，项目维护者负责提出需求、审查与发布。使用前请自行审阅代码；作者不对行情准确性或使用后果作任何担保。

## 功能

- **标签页与分组**：固定的「全部」标签页汇总所有标签页的分组，不能删除；自定义标签页可新建、改名、删除，删除前会显示该页的分组数与标的数。点击分组名称可折叠或展开该分组，只影响当前分组；标的可在组内排序或拖到其他分组
- **添加标的**：顶部「+ 添加代码」打开行内搜索，可输入代码（`600519`、`00700`、`2330`、`AAPL`、`XETR:IFX`、`BINANCE:BTCUSDT`）或名称（`贵州茅台`、`腾讯控股`、`台積電`、`比特币`），搜索类型可切股票 / 基金 / 加密货币 / 期货 / 指数；结果列表不显示浏览器滚动条，仍可用滚轮上下浏览
- **代码映射**：TradingView 有图表、但公开行情接口取不到的代码，可用「+ 代码映射」把 TV 代码映射到能取到行情的标的。列表显示 `TV 代码 → 实际代码`，价格用实际标的的行情，点击仍打开 TV 代码的图表；已有映射的行可以用行尾的 ✎ 修改。商品 CFD 会自动按下表对应到 Yahoo 期货，不必逐条改映射
- **表格**：代码 / 名称与最新价、涨跌、涨跌幅三列；列可隐藏，列宽可拖动；美股可选显示盘前盘后。菜单可选「主显代码」或「主显名称」，切换后第一行与第二行的内容和字体样式一起互换
- **分组表头置顶**：向下滚动清单时，已经滚过去的分组只留下表头，依次停在顶部；点击分组名称折叠或展开，点击已置顶表头的空白位置可回到该分组。清单不显示滚动条，滚轮仍可上下滚动
- **分组排序**：每个标签页（包括「全部」）的「↕ 分组排序」打开排序弹窗，长按分组上下拖动即可调整顺序；「全部」的排序只改变该视图的显示顺序，不改变分组在各自标签页里的顺序
- **点击切换图表**：点击一行，在**当前** TradingView 图表标签页切换标的；没有图表标签页时才新建
- **行情刷新**：每 30 秒刷新一次，底部状态栏右侧显示最近一次更新时间；导入、导出、备份等提示显示在底部，5 秒后自动关闭，也可点 × 提前关闭
- **标签页排序**：标签栏「+」右侧的排序按钮打开排序弹窗，长按标签页上下拖动即可调整顺序，保存后按新顺序显示；「全部」始终在第一位
- **导入导出**：从 TradingView 导入自选清单（高体验模式；零注入模式下可改用粘贴），导入 / 导出 JSON 文件（可只导出当前标签页），备份全部数据并从备份还原
- **两种连接方式**：零注入（默认，不向网页注入代码）与高体验模式（读取 TradingView 自选清单、调用其符号搜索、切换图表标的；开启前需同意风险说明）
- **配色**：顶部是「涨跌色」（红涨绿跌 / 绿涨红跌），下面是「面板配色」；预设包括跟随系统、日光、午夜、森林、紫罗兰、琥珀，也可自定义背景、文字与强调色。自定义颜色使用带「确定 / 取消」的调色面板：预览下方是二维色卡，点击或拖动选择饱和度与亮度，再配合色相、饱和度、亮度滑杆和十六进制输入，确认后返回配色窗口
- **分组标题高亮**：鼠标移到分组标题栏时，标题文字立即变为强调色，便于看出当前指向哪个列表
- **语言**：简体中文（默认）、繁體中文、English，菜单里即时切换
- **关于**：菜单里的「关于」显示插件名称、版本号、GitHub 地址与各市场的行情来源

## 安装

1. 从 [Releases](https://github.com/freakojc/SelfHostMultiList/releases) 下载 `selfhostmultilist-0.1.3.zip`，解压到一个固定目录，**只解压一次**；升级时用新文件覆盖这个目录，不要删掉目录再解压
2. 打开 `chrome://extensions`（Edge 为 `edge://extensions`），开启右上角「开发者模式」
3. 点「加载已解压的扩展程序」，选择解压出的目录（含 `manifest.json` 的那一层）
4. 把图标固定到工具栏，点图标打开侧边栏

最低 Chrome 117。安装或更新后如果点击图标没反应，在扩展页点一次「重新加载」；扩展会重新启用侧边栏，点击时还有兜底：浏览器拒绝侧边栏时，面板会在独立小窗口中打开。

## 使用

| 操作 | 做法 |
| --- | --- |
| 添加标的 | 「+ 添加代码」→ 输入代码或名称 → 点选结果，或直接回车添加 |
| 按分组添加 | 分组标题栏的 `+` |
| 代码映射 | 「+ 代码映射」→ 输入 TV 代码 → 搜索实际标的 → 点选结果 → 保存；行尾 ✎ 可新增或修改映射 |
| 新建分组 / 标签页 | 「+ 新建分组」；标签栏末尾的 `+` |
| 标签页排序 | 点标签栏 `+` 右侧的 `↕`，长按标签页上下拖动，点「保存」；「全部」固定在第一位 |
| 分组排序 | 点「↕ 分组排序」，长按分组上下拖动后保存；「全部」里的顺序独立于各标签页内部顺序 |
| 改名 | 双击分组名或标签页名，或分组标题栏的 ✎ |
| 折叠分组 | 点击分组名称；表头已经置顶时，点击表头空白处会先回到该分组 |
| 主显代码 / 名称 | 菜单里的「主显代码」「主显名称」切换第一行显示的内容，勾选当前选项 |
| 删除 | 行尾 `×`；分组标题栏的 🗑；标签页的 `×` 会先显示该页的分组数与标的数，确认后才删除，分组移到「全部」 |
| 拖动 | 按住一行拖到其他分组，或在组内调整顺序 |
| 标签页横向滚动 | 按住标签栏左右拖动，或在标签栏上滚动滚轮；不显示横向滚动条 |
| 菜单 | 右上 `⋯`：从 TradingView 导入清单、导入清单、导出清单、备份全部数据、从备份还原、配色、与 TradingView 连接的方式、语言、关于 |

## 行情来源

| 市场 | 来源 |
| --- | --- |
| A 股 | 腾讯 → 新浪 → 东方财富 |
| 港股 | 腾讯 → 新浪 → 东方财富 |
| 台股 | 台湾证券交易所 MIS（上市与上柜） |
| 美股 | Yahoo Finance（一个接口失败时自动改用另一个接口） |
| 欧股、日股、韩股、指数、外汇、期货 | Yahoo Finance |
| 加密货币 | 代码中的交易所（Binance、OKX、Bybit、Bitget、Gate.io、KuCoin、MEXC）→ Binance → Gate.io，现货与永续合约 |

商品 CFD 与常见商品代码会先按下面的表对应到 Yahoo 的期货代码，再取行情；映射目标写这些 CFD 代码或直接写期货连续合约都可以：

| TradingView / CFD 代码 | Yahoo 行情 |
| --- | --- |
| `USOIL`、`WTI`、`NYMEX:CL1!` | `CL=F`（WTI 原油） |
| `UKOIL`、`BRENT`、`ICEEUR:BRN1!` | `BZ=F`（布伦特原油） |
| `TVC:GOLD`、`OANDA:XAUUSD`、`COMEX:GC1!` | `GC=F`（黄金） |
| `TVC:SILVER`、`OANDA:XAGUSD`、`XAG`、`COMEX:SI1!` | `SI=F`（白银） |
| `COPPER`、`COMEX:HG1!` | `HG=F`（铜） |
| `NATGAS`、`NYMEX:NG1!` | `NG=F`（天然气） |
| `PLATINUM`、`PALLADIUM` | `PL=F`、`PA=F` |
| `CORN`、`WHEAT`、`SOYBEAN` | `ZC=F`、`ZW=F`、`ZS=F` |
| `SUGAR`、`COFFEE`、`COCOA`、`COTTON` | `SB=F`、`KC=F`、`CC=F`、`CT=F` |
| `HEATINGOIL`、`GASOLINE`、`RBOBGASOLINE` | `HO=F`、`RB=F` |
| `LUMBER` | `LBR=F`（木材） |
| `LIVECATTLE`、`LEANHOGS`、`FEEDERCATTLE` | `LE=F`、`HE=F`、`GF=F` |

`USOIL` 对应 WTI 原油，最规范的映射目标是 `NYMEX:CL1!`；直接保留 `TVC:USOIL`、`CAPITALCOM:USOIL` 或 `OANDA:USOIL` 也会自动取 `CL=F`。`NASDAQ:XAG` 的 PHLX 白银指数在 Yahoo 的 `^XAG` 已下市，因此改取 COMEX 白银 `SI=F`；`NASDAQ:XAU` 仍取 `^XAU`。

- 无需账号、无需 API key
- 名称来自东方财富搜索、台湾行情与开放数据、内置币种表；高体验模式下也会用 TradingView 搜索
- 代码映射的价格由实际标的的市场决定：例如 `NASDAQ:XAU` 这类纳斯达克指数按 Yahoo 的 `^XAU` 查询；`NASDAQ:XAG` 改取 `SI=F`；Binance 上没有或当前地区取不到的黄金合约会改由 Gate 的 `XAU_USDT` 永续合约查询
- 商品代码的别名表在 `extension/core/symbol.js` 的 `COMMODITY_FUTURES`，要加一个商品时补一行即可；连续合约的 `CL1!` 会去掉合约序号并写成 Yahoo 的 `CL=F`
- 公开接口可能限流；某一轮取不到报价时，下一轮会自动重试，也可用代码映射指向其他市场的标的

## 数据与隐私

- 清单存于 `chrome.storage.local` 的 `shm:list`，设置存于 `shm:settings`
- 没有账号、云同步、服务器或统计，清单不会上传
- 零注入模式不向任何网页注入代码
- 高体验模式只在你已登录的 TradingView 标签页里执行 `page.js` 中的三个函数：读取自选清单、调用 TradingView 符号搜索、切换图表标的；不读取密码或 Cookie 内容，切回零注入模式即停止

## 已知限制

- 北京证券交易所的代码不支持（TradingView 没有对应页面）
- 美股在 Yahoo Finance 完全不可达的网络下没有报价，可用代码映射指向其他市场能取到行情的标的
- 台股按名称搜索依赖证交所 / 柜买中心的开放数据；开放数据不可达时可直接输入 4 位代码，名称会在取到行情后补全

## 开发

```bash
npm test          # Node 22+；单元测试
npm run package   # 生成 dist/selfhostmultilist-<version>.zip 与 dist/unpacked/
```

```
extension/
  core/      symbol · pricebook · finder · mapping · vault · backup · paste · columns · theme · tv · mode · words
  panel/     侧边栏页面
  page.js    高体验模式注入 TradingView 页面的三个函数
  background.js  侧边栏启用与兜底打开
art/icon.svg 图标源文件；extension/icons/*.png 由它渲染
scripts/pack.mjs 打包脚本（无第三方依赖）
test/        Node 内置测试
```

打包脚本直接读 `extension/manifest.json` 的版本号决定 zip 文件名，并保留 manifest 的 `key`，使扩展 ID 在升级时保持不变。

## 许可

Copyright (C) 2026 freakojc

本项目以 **MIT License** 发布，全文见 [LICENSE](LICENSE)。任何人都可以自由使用、修改、分发和商业使用，只需保留版权与许可声明。MIT 是宽松许可证，不要求修改版继续开源。数据和商标声明见 [NOTICE](NOTICE)。
