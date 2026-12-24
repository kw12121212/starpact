# Starpact · 星契牌局

原创星座题材的扑克牌型肉鸽（roguelite）卡牌构筑游戏：用一副标准 52 张扑克牌打出牌型，靠「契符」与底注推进，在 8 个底注的试炼里凑出足够分数。Web 核心，同一份构建产物可打包为 Electron 桌面端与 Android APK，三端共用本地存档。

## 玩法一句话

每轮从洗好的牌组抽 8 张，选 1–5 张出牌（或弃牌），按「牌型筹码 × 倍率」得分；契符按从左到右的顺序在计分中生效。每个底注依次通过小盲注 → 大盲注 → 星蚀（Boss 盲注）三道盲注，击败后结算星币、逛商店买契符，打到第 8 个底注的星蚀即胜利；出牌用尽仍未达标即失败。

**术语**：契符 = 增益牌（5 槽，顺序影响计分）；星蚀 = Boss 盲注及其效果；底注 = 关卡；星币 = 货币。完整的机制还原清单（MVP / P1 / P2）与原创边界见 [docs/MECHANICS.md](docs/MECHANICS.md)。

## 原创声明

本作的名称、题材、世界观、卡面美术、图标、文案与代码均为原创。玩法机制借鉴扑克牌型肉鸽这一通用类型；未使用任何第三方游戏的名称、商标、美术、卡面、音乐或文案。标准扑克牌（52 张、四种花色、13 个点数）属于公有领域。

**美术来源**：全部位图由 Google Flow（`gflow` CLI，`gflow image t2i`）按原创提示词生成（星座 / 占星题材、深靛夜空 + 黄铜金 + 星光米白），逐图的文件、用途、prompt、模型、media id 与 credits 消耗记录在 [docs/ART_ASSETS.md](docs/ART_ASSETS.md)；应用图标、启动图与 favicon 由同一批产物派生。字体使用系统字体栈，不加载任何远程字体、图片、脚本或音频。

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

- **本地自动保存**：每次状态变更后同步写入 `localStorage`，主档键 `starpact:save:v1`、备份键 `starpact:save:v1:backup`（每次保存先把有效主档写入备份）。刷新、关闭应用或重开后，标题页「继续」恢复到最近保存的阶段（含手牌、牌堆、契符顺序、商店与随机数状态）。
- **损坏处理**：主档无法解析或校验失败时回退到最近一次有效备份并提示；主备均损坏时不加载、不静默清空，提示「存档损坏」，直到开始新游戏或导入有效存档码。胜利 / 失败后清理活动存档；新游戏覆盖现有存档前会请求确认。
- **存档码**：`STARPACT1:` + Base64(UTF-8 JSON 信封 `{ schema: "starpact-save", version: 1, run }`)。标题页可导出（复制）与导入（粘贴）；导入校验前缀、Base64、schema / version、字段与 id，失败报错且不改变当前存档。文件级导入导出留待后续版本。
- 存档只在本机；清除浏览器数据或系统回收会丢失进度，请用存档码备份。

## 测试

```bash
npm run typecheck      # tsc --noEmit
npm run test:unit      # Vitest 单元测试（引擎、内容、状态、存档）
npm run test:coverage  # 单元测试 + 行覆盖率门（src/engine、src/content、src/state ≥ 80%）
npm run test:e2e       # 构建 + Playwright：桌面 1280×800 与手机 390×844（核心循环、商店、存档、响应式、终局、原创与美术）
npm run test:electron  # Electron 冒烟（重启续存档）
npm run verify         # typecheck + test:coverage + test:e2e + test:electron
```

所有对局随机走存档内保存状态的种子 PRNG，同种子同操作序列完全可复现；E2E 用固定种子与存档码注入，不依赖随机手牌。

## 已知限制与未验证项

- Windows / macOS 桌面包未构建、未验证（本机只验证 Linux AppImage 与解包目录）。
- Android 只产出 debug 签名 APK；正式发布签名需另行提供密钥。真机冒烟的记录见变更交付（`adb` 安装、启动、出牌、杀进程重开续档）。
- 契符 30 张、星蚀 16 个为本期范围；消耗牌、卡包、优惠券、标签、强化、牌组难度、无尽模式等见 [docs/MECHANICS.md](docs/MECHANICS.md) 的后续清单。
- 音效 / 音乐、多语言与设置界面尚未实现。

## 许可

MIT，见 [LICENSE](LICENSE)。
