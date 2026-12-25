# Starpact · 星契牌局

原创星座题材的扑克牌型肉鸽（roguelite）卡牌构筑游戏：用一副标准 52 张扑克牌打出牌型，靠「契符」「星仪」与牌型等级推进，在 8 个底注的试炼里凑出足够分数。Web 核心，同一份构建产物可打包为 Electron 桌面端与 Android APK，三端共用本地存档。

## 玩法一句话

每轮从洗好的牌组抽 8 张，选 1–5 张出牌（或弃牌），按「牌型筹码 × 倍率」得分；契符按从左到右的顺序在计分中生效，星仪可随时使用：星轨给牌型升等级，星谕给手牌加附魔与星印，星变效果更强。每个底注依次通过小盲注 → 大盲注 → 星蚀（Boss 盲注）三道盲注，击败后结算星币、逛商店买契符、星仪与星匣（开匣 3–5 选 1），打到第 8 个底注的星蚀即胜利；出牌用尽仍未达标即失败。

**术语**：契符 = 增益牌（5 槽，顺序影响计分）；星蚀 = Boss 盲注及其效果；底注 = 关卡；星币 = 货币；星仪 = 消耗牌（2 槽：星轨 / 星谕 / 星变）；星匣 = 卡包；附魔 / 星印 = 牌面改造。完整的机制清单（MVP / v0.2 / P1 / P2）与原创边界见 [docs/MECHANICS.md](docs/MECHANICS.md)。

## v0.2「构筑扩展」新增

- **32 张星仪**：12 星轨（12 个牌型各升 1 级）、12 星谕（6 种附魔、3 种星印、移除、复制、随机升级）、8 星变（仅出自星变匣）。
- **牌型等级**：12 个牌型各有等级，等级越高基础筹码与倍率越高；对局页可查看全部 12 个牌型的当前等级。
- **牌面改造**：6 种附魔（炽核 +30 筹码、流彩 +4 倍率、万华万能花色、铁星留手 ×1.5、岁金回合末每张 +$3、琉璃 ×2 且 1/4 碎裂）与 3 种星印（霜印 +50 筹码、焰印 +10 倍率、虹印 ×1.5），牌面直接显示标记。
- **4 类星匣 × 3 档**：星轨匣 / 星谕匣 / 星变匣 / 契符匣，小 / 大 / 巨（3 / 4 / 5 选 1，$4 / $6 / $8）；商店 2 个商品位 + 2 个星匣位，首店必出契符匣，重摇 4 个位置同时替换；开匣中途也可保存。
- **程序化音频**：背景音乐与 13 种音效全部由代码内 Web Audio 合成，无任何音频文件；全屏静音开关，设置独立于存档持久化。

## 原创声明

本作的名称、题材、世界观、卡面美术、图标、文案与代码均为原创。玩法机制借鉴扑克牌型肉鸽这一通用类型；未使用任何第三方游戏的名称、商标、美术、卡面、音乐或文案。标准扑克牌（52 张、四种花色、13 个点数）属于公有领域。

**美术来源**：原 52 张与 v0.2 新增的 28 张位图由 Google Flow（`gflow` CLI，`gflow image t2i`）按原创提示词生成（星座 / 占星题材、深靛夜空 + 黄铜金 + 星光米白）；v0.2 剩余 8 张星变 / 星匣图为程序生成占位（`scripts/gen-placeholder-art.mjs`，Canvas 矢量绘制），待 gflow 替换。逐图的文件、用途、prompt、模型、media id 与 credits 消耗记录在 [docs/ART_ASSETS.md](docs/ART_ASSETS.md)（gflow 原图 80 张 + 程序生成占位 8 张 = 关键位图 88 张）；应用图标、启动图与 favicon 由同一批产物派生。字体使用系统字体栈；音乐与音效由 Web Audio 在代码内合成，不加载任何远程字体、图片、脚本或音频文件。

## 平台与运行

### Web

```bash
npm ci
npm run dev      # 开发服务器
npm run build    # 生产构建到 dist/（相对路径 base，可静态部署）
npm run preview  # 本地预览构建产物
```

桌面 1280×800 与手机 390×844 竖屏均可完整游玩，无横向页面滚动，可点控件不小于 44×44 CSS 像素。构建目标降到 Chrome 74 / Safari 12（Android 9 自带 WebView 即可运行；flex `gap`、`dvh` 等较新特性均带回退值）。

### Electron 桌面端（Linux）

```bash
npm run electron:build   # npm run build + electron-builder --linux AppImage dir → release/
npm run test:electron    # 构建解包应用并做冒烟：标题可见 → 开新局 → 选盲 → 出牌 → 退出重启 → 「继续」恢复同一存档
```

产物：`release/Starpact-<版本>.AppImage` 与解包目录 `release/linux-unpacked/`。Linux 运行需要 Electron 45 的常规系统库；无显示环境（如 WSL 无 DISPLAY）用 `xvfb-run -a ./release/linux-unpacked/starpact` 启动，冒烟脚本会自动套 xvfb。

Windows / macOS 打包命令：`npx electron-builder --win` / `npx electron-builder --mac`（需在对应系统上运行；本机未验证）。

### Android（Capacitor）

前提：JDK 21、Android SDK（build-tools 含 Linux 侧 `aapt2`、`platforms/android-37`）。SDK 与 JDK 路径通过环境变量传入，不写进仓库：

```bash
export JAVA_HOME=<JDK 21 目录> ANDROID_HOME=<Android SDK 目录>
npm run android:build    # npm run build + cap sync android + gradlew assembleDebug
npm run verify:android   # aapt2 校验包名 / 应用名 / minSdk 26 / targetSdk 37 / debuggable
```

产物：`android/app/build/outputs/apk/debug/app-debug.apk`（debug 签名，可直接安装；正式签名需另行提供 keystore）。应用图标与启动图由 `scripts/derive-art.mjs --android` 从 gflow 产物派生。

## 存档

- **本地自动保存**：每次状态变更后同步写入 `localStorage`，主档键 `starpact:save:v2`、备份键 `starpact:save:v2:backup`（每次保存先把有效主档写入备份）。刷新、关闭应用或重开后，标题页「继续」恢复到最近保存的阶段（含手牌、牌堆、契符与星仪、牌面改造、牌型等级、商店货架、开匣中途的星匣选项与随机数状态）。v0.1.0 的旧存档（`starpact:save:v1`）在首次读取时自动迁移为 v2 并删除旧键。
- **损坏处理**：读取顺序为 v2 主档 → v2 备份 → v1 主档 → v1 备份，取首个有效存档；采用备份时提示已回退。两代主备均损坏时不加载、不静默清空，提示「存档损坏」，直到开始新游戏或导入有效存档码。胜利 / 失败后清理活动存档；新游戏覆盖现有存档前会请求确认。
- **静音设置**：独立保存在 `starpact:settings:v1`，新游戏、清空或导入存档都不影响它；设置损坏时回退为声音开启。
- **存档码**：`STARPACT1:` + Base64(UTF-8 JSON 信封 `{ schema: "starpact-save", version: 2, run }`)。标题页可导出（复制）与导入（粘贴）；导入接受 version 1（先按迁移规则转为 v2）与 version 2，校验前缀、Base64、schema / version、字段、id 与牌实例标识唯一性，失败报错且不改变当前存档。文件级导入导出留待后续版本。
- 存档只在本机；清除浏览器数据或系统回收会丢失进度，请用存档码备份。

## 测试

```bash
npm run typecheck      # tsc --noEmit
npm run test:unit      # Vitest 单元测试（引擎、内容、状态、存档、音频）
npm run test:coverage  # 单元测试 + 行覆盖率门（src/engine、src/content、src/state、src/audio ≥ 80%）
npm run test:e2e       # 构建 + Playwright：桌面 1280×800 与手机 390×844（核心循环、商店与星匣、星仪与改造、存档与迁移、静音、响应式、终局、原创与美术）
npm run test:electron  # Electron 冒烟（重启续存档）
npm run verify         # typecheck + test:coverage + test:e2e + test:electron
```

所有对局随机走存档内保存状态的种子 PRNG，同种子同操作序列完全可复现；E2E 用固定种子与存档码注入，不依赖随机手牌。

## 已知限制与未验证项

- Windows / macOS 桌面包未构建、未验证（本机只验证 Linux AppImage 与解包目录）。
- Android 只产出 debug 签名 APK；正式发布签名需另行提供密钥。Android 冒烟在 Windows 侧的 Android 模拟器上完成（AVD `api31` / Android 12 / WebView 91：安装、启动、新局与继续、使用星仪、开星匣、杀进程重开续档）；未在 WebView 74 的真机上完整验证，构建目标 Chrome 74 只是下限。
- 本期范围为 30 张契符、16 个星蚀、32 张星仪、9 种牌面改造与 4 类星匣；优惠券、标签与跳过盲注、标准牌匣、其余强化与版本、其余契符与星蚀、无尽模式、牌组与难度等见 [docs/MECHANICS.md](docs/MECHANICS.md) 的 P1 清单（未实现）。
- 多语言、设置界面（动画速度等）与文件级存档尚未实现。

## 许可

MIT，见 [LICENSE](LICENSE)。
