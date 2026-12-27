# Starpact · 星契牌局

原创星座题材的扑克牌型肉鸽（roguelite）卡牌构筑游戏：用一副标准 52 张扑克牌打出牌型，靠「契符」「星仪」与牌型等级推进，在 8 个底注的试炼里凑出足够分数。Web 核心，同一份构建产物可打包为 Electron 桌面端与 Android APK，三端共用本地存档。

## 玩法一句话

每轮从洗好的牌组抽 8 张，选 1–5 张出牌（或弃牌），按「牌型筹码 × 倍率」得分；契符按从左到右的顺序在计分中生效，星仪可随时使用：星轨给牌型升等级，星谕给手牌加附魔与星印，星变效果更强。每个底注依次通过小盲注 → 大盲注 → 星蚀（Boss 盲注）三道盲注，击败后结算星币、逛商店买契符、星仪与星匣（开匣 3–5 选 1），打到第 8 个底注的星蚀即胜利；出牌用尽仍未达标即失败。

**术语**：契符 = 增益牌（5 槽，广契券后 6 槽，顺序影响计分）；星蚀 = Boss 盲注及其效果；底注 = 关卡；星币 = 货币；星仪 = 消耗牌（2 槽，星仪券后 3 槽：星轨 / 星谕 / 星变）；星匣 = 卡包；星券 = 永久优惠券（8 种）；星签 = 跳过盲注时结算的效果（6 种）；附魔 / 星印 = 牌面改造。完整的机制清单（MVP / v0.2 / v0.3 / P1 / P2）与原创边界见 [docs/MECHANICS.md](docs/MECHANICS.md)。

## v0.2「构筑扩展」新增

- **32 张星仪**：12 星轨（12 个牌型各升 1 级）、12 星谕（6 种附魔、3 种星印、移除、复制、随机升级）、8 星变（仅出自星变匣）。
- **牌型等级**：12 个牌型各有等级，等级越高基础筹码与倍率越高；对局页可查看全部 12 个牌型的当前等级。
- **牌面改造**：6 种附魔（炽核 +30 筹码、流彩 +4 倍率、万华万能花色、铁星留手 ×1.5、岁金回合末每张 +$3、琉璃 ×2 且 1/4 碎裂）与 3 种星印（霜印 +50 筹码、焰印 +10 倍率、虹印 ×1.5），牌面直接显示标记。
- **4 类星匣 × 3 档**：星轨匣 / 星谕匣 / 星变匣 / 契符匣，小 / 大 / 巨（3 / 4 / 5 选 1，$4 / $6 / $8）；商店 2 个商品位 + 2 个星匣位，首店必出契符匣，重摇 4 个位置同时替换；开匣中途也可保存。
- **程序化音频**：背景音乐与 13 种音效全部由代码内 Web Audio 合成，无任何音频文件；全屏静音开关，设置独立于存档持久化。

## v0.3「系统机制与内容补齐」新增

- **星券（8 张永久优惠券）**：余息券（利息上限 $5 → $7）、轻摇券（重摇基础价 $5 → $3）、商约券（商品位与星匣各 −$1，最低 $1，星券本身不打折）、广契券（契符槽 5 → 6）、星仪券（星仪槽 2 → 3）、盈手券（手牌上限 +1）、回旋券（弃牌 +1）、续战券（出牌 +1）。每张 $10、只在商店购买、永久生效、不可出售、每张全局只能获得一次；每家商店最多待售 1 张（从未拥有的星券中等概率抽取），未买延续到下一家，买后本店不再出售、下一家再抽下一张，全部拥有后不再出现；购买商约券 / 轻摇券后本店未售位标价与重摇价立即生效；银针下出牌固定 1 次、绝响下弃牌固定 0 次，对应星券不生效；契符、星仪出售价一律按内容表基础价的一半计算。
- **跳过盲注与星签（6 种）**：选盲时可跳过小盲注 / 大盲注（Boss 星蚀不可跳过），立即结算该盲注的星签效果并直接进入同底注下一盲注，不进行对局、不获得盲注奖励、不进结算与商店、不计入已击败盲注数。每底注由独立、随存档保存的星签 RNG 生成两张互不相同的星签：拾遗签（+$4）、启明签（随机 1 个牌型等级 +1）、循轨签 / 聆谕签 / 异变签（获得随机星轨 / 星谕 / 星变，星仪槽已满则改为 $3 / $3 / $4）、砺牌签（随机 1 张无附魔牌获得随机附魔，无可选改为 $3）。选择开始盲注则该星签作废。
- **牌面匣（第 5 类星匣）**：星匣类型权重改为 星轨 20% / 星谕 20% / 星变 15% / 契符 25% / 牌面 20%；牌面匣按尺寸给出 3 / 4 / 5 个互不重复的标准牌面选项，每项独立 40% 获得随机附魔、15% 获得随机星印；选择后以新牌实例加入牌组末尾，不占任何槽位，可跳过。
- **新增 8 张契符（总 38：普通 21 / 少见 12 / 稀有 5）**：润色（每张带附魔的计分牌 +20 筹码）、铭印（每张带星印的计分牌 +4 倍率）、短章（打出的牌不超过 2 张 +60 筹码）、朝露（本回合首次有效计分出牌 +10 倍率）、织星（本回合此前已打出至少 2 种不同牌型 ×2）、孤注（恰好 1 张 ×4）、星利（进入结算时持币 ≥ $10 获得 $2）、共鸣（牌型当前等级 ≥ 3 时 ×3）。
- **新增 4 个常规星蚀（总 20：15 常规 + 5 终局）**：暗灯（J/Q/K 禁用，底注 2 起）、漏星（每次出牌结算后若星币 > 0 失去 $1，含击破盲注那一手，底注 2 起）、封仪（对局阶段不能使用星仪，底注 3 起）、绝响（本轮弃牌固定 0，底注 3 起）。
- **存档 v3**：见下文「存档」；v0.1.0 / v0.2 的本地存档与存档码在读取时自动迁移为 v3。

## 原创声明

本作的名称、题材、世界观、卡面美术、图标、文案与代码均为原创。玩法机制借鉴扑克牌型肉鸽这一通用类型；未使用任何第三方游戏的名称、商标、美术、卡面、音乐或文案。标准扑克牌（52 张、四种花色、13 个点数）属于公有领域。

**美术来源**：全部 115 张位图由 Google Flow（`gflow` CLI，`gflow image t2i`）按原创提示词生成（星座 / 占星题材、深靛夜空 + 黄铜金 + 星光米白）：原 52 张，v0.2 新增 36 张（其中 8 张星变 / 星匣图为 2026-12-26 的替换批），v0.3 新增 27 张（契符 8、星蚀 4、星券 8、星签 6、牌面匣 1，同为 2026-12-26 生成）。逐图的文件、用途、prompt、模型、media id 与 credits 消耗记录在 [docs/ART_ASSETS.md](docs/ART_ASSETS.md)（gflow 原图 115 张 = 关键位图 115 张）；应用图标、启动图与 favicon 由同一批 gflow 产物派生。字体使用系统字体栈；音乐与音效由 Web Audio 在代码内合成，不加载任何远程字体、图片、脚本或音频文件。

## 平台与运行

### Web

```bash
npm ci
npm run dev      # 开发服务器
npm run build    # 生产构建到 dist/（相对路径 base，可静态部署）
npm run preview  # 本地预览构建产物
```

桌面 1280×800 与手机 390×844 竖屏均可完整游玩，无横向页面滚动，可点控件不小于 44×44 CSS 像素。构建目标降到 Chrome 74 / Safari 12（Android 9 自带 WebView 即可运行；flex `gap`、`dvh` 等较新特性均带回退值）。

### Electron 桌面端（Linux / Windows / macOS）

```bash
npm run electron:build       # Linux：npm run build + electron-builder --linux AppImage dir → release/
npm run electron:build:win   # Windows（需在 Windows 上运行）：NSIS 安装包 + zip，未签名
npm run electron:build:mac   # macOS（需在 macOS 上运行）：x64 / arm64 的 dmg + zip，未签名
npm run test:electron        # 构建解包应用并做冒烟：标题可见 → 开新局 → 选盲 → 出牌 → 退出重启 → 「继续」恢复同一存档
npm run test:updater:win      # 仅 Windows：更新集成测试（静默安装当前版本 → 应用内更新到临时新版；见「自动更新」）
```

产物（版本号取自 `package.json`）：

| 平台 | 构建方式 | 产物 |
|---|---|---|
| Linux x86_64 | 本地 `npm run electron:build` | `release/Starpact-<版本>-linux-x86_64.AppImage`、更新元数据 `release/latest-linux.yml` 与解包目录 `release/linux-unpacked/` |
| Windows x64 | GitHub Actions（未签名） | `Starpact-<版本>-windows-x64-setup.exe`（NSIS 安装包）、`Starpact-<版本>-windows-x64.zip`，以及更新元数据 `latest.yml` 与生成的 `.blockmap` |
| macOS x64（Intel）/ arm64（Apple Silicon） | GitHub Actions（未签名） | `Starpact-<版本>-macos-x64.dmg` / `Starpact-<版本>-macos-x64.zip`、`Starpact-<版本>-macos-arm64.dmg` / `Starpact-<版本>-macos-arm64.zip` |

Linux 运行需要 Electron 45 的常规系统库；无显示环境（如 WSL 无 DISPLAY）用 `xvfb-run -a ./release/linux-unpacked/starpact` 启动，冒烟脚本会自动套 xvfb。

**Windows / macOS 包未签名**：这两个平台由 GitHub Actions 工作流 `desktop-packages`（`.github/workflows/desktop-packages.yml`）在 windows-latest 与 macos-latest 上构建，没有做代码签名，macOS 也没有公证；首次打开时 Windows SmartScreen / macOS Gatekeeper 可能提示「未知发布者」或「无法验证」，需自行确认后才能运行，本项目不承诺消除这些提示。Apple Silicon 的 Mac 用 arm64 包，Intel 的 Mac 用 x64 包。

工作流触发方式：① 任意分支推送且改动打包或更新相关文件（工作流本身、`electron-builder.yml`、`package.json`、`package-lock.json`、`build/`、`electron/`、`src/`、`scripts/`、`tests/`）；② 推送 `v*` 标签（不受路径过滤，发布用）；③ 在 Actions 页面手动触发（workflow_dispatch，需工作流已在默认分支）。产物以 `windows-unsigned`（安装包、zip、`latest.yml` 与 blockmap）/ `macos-unsigned` 两个 artifact 上传；Linux AppImage 与 Android APK 仍是本地构建，不由该工作流产出。工作流里还有一个 **Windows updater integration (unsigned)** job，每次分支 push 与标签 run 都执行，是 Windows 应用内自动安装的准入门槛（见下文「自动更新」）。

### Android（Capacitor）

前提：JDK 21、Android SDK（build-tools 含 Linux 侧 `aapt2` 与 `apksigner`、`platforms/android-37`）。SDK、JDK 路径与 release 签名材料都只通过环境变量传入，不写进仓库：

```bash
export JAVA_HOME=<JDK 21 目录> ANDROID_HOME=<Android SDK 目录>
# release 签名所需的 4 个环境变量（这里只列变量名，值与 keystore 都不入库）
export STARPACT_ANDROID_KEYSTORE=<release keystore 文件路径>
export STARPACT_ANDROID_KEYSTORE_PASSWORD=<keystore 密码>
export STARPACT_ANDROID_KEY_ALIAS=<密钥别名>
export STARPACT_ANDROID_KEY_PASSWORD=<密钥密码>
npm run android:build    # npm run build + cap sync android + gradlew assembleRelease
npm run verify:android   # aapt2 + apksigner 校验包名 / 应用名 / minSdk 26 / targetSdk 37 / 非 debuggable / release 签名 / 版本号
```

产物：`android/app/build/outputs/apk/release/app-release.apk`（release 签名、不可调试），发布时改名为 `Starpact-<版本>-android.apk`。应用图标与启动图由 `scripts/derive-art.mjs --android` 从 gflow 产物派生。

- **签名材料**：专用 release keystore 存放在仓库外（文件 0600、目录 0700）并另做离线备份——丢失后将无法再发布可覆盖升级的版本。4 个变量缺失任意一个时，`npm run android:build` 与 Gradle 都直接失败并指出缺哪一项，不会回退到 debug 签名；`npm run verify:android` 会确认 APK 不是 debug 签名，需要时另设 `STARPACT_ANDROID_EXPECTED_SHA256`（签名证书 SHA-256 指纹，公开信息）做逐位比对。
- **从 v0.3.0 升级需卸载重装一次**：v0.3.0 的安装包是 debug 签名，Android 不允许不同签名的包覆盖安装。请先在标题页用存档码导出进度，卸载旧版后再安装 v0.4.0 起的 release 签名包（卸载会清除本机存档）。
- **版本号**：`versionName` 与 `package.json` 一致，`versionCode` 在 `android/app/build.gradle`，每次发布递增；`npm run verify:android` 会核对 `versionName`。

## 自动更新

- **统一检查**：Web、Electron 与 Android 都通过公开的 GitHub Releases API 查询本仓库最新正式版（不带 token；草稿、预发布与非法标签一律忽略）。标题页的「设置」里有更新面板：当前版本、自动检查开关、「检查更新」、更新日志摘要与发布页链接。
- **自动检查默认开启**：启动后最多每 24 小时检查一次（按「上次尝试」计，失败也算），可随时关闭，关闭后仍可手动检查。发现新版本时标题页出现不打断对局的入口。检查失败（断网、超时、限流、响应异常）时，自动检查静默、手动检查按当前界面语言显示原因，游戏照常可玩；离线可完整游玩。
- **下载、安装、刷新都只在用户确认后发生**：不会静默下载、安装或重启。各平台的动作与限制：
  - **Web**：点「刷新页面」重新加载新版本。
  - **Windows**：「下载更新」→ 进度 → SHA-512 校验 →「重启并安装」。安装包未签名，所以更新时**关闭了发布者签名（Authenticode）校验，只校验文件完整性**：这能发现下载损坏或被替换的安装包，但不能证明安装包出自作者，风险与手动安装未签名包相同。任何一步失败都显示原因并可「打开发布页」手动下载。应用内自动安装是否可用，以工作流 `desktop-packages` 里的 **Windows updater integration (unsigned)** 测试为准：它在 windows-latest 上静默安装当前版本，再经本机回环更新源走完「检查 → 下载并校验 → 重启安装 → 以新版重新运行」，并确认安装包内容与 SHA-512 不符时拒绝安装；该测试不通过时 Windows 不启用应用内自动安装，只保留检测与打开发布页。
  - **Linux**：只有以真实、可写的 AppImage 运行时才能应用内安装；以解包目录运行、文件不可写或更新失败时只打开发布页。本机只以解包目录运行验证，真实 AppImage 的自替换安装未实际运行验证。
  - **macOS**：只检测并打开发布页，不尝试自动安装。
  - **Android**（v0.4.0 起为 release 签名包）：「下载并安装」时先由原生层经 HTTPS 取 Release 的 `SHA256SUMS.txt`，找到该版本安装包的 SHA-256，再由原生层下载安装包并边下边校验（只连 GitHub 域名，重定向上限 5 跳）；WebView 里的页面脚本不直接请求 Release 资产。校验通过后交给系统安装器，由你在系统弹窗里确认安装。系统要求先允许「安装未知应用」时会先打开授权页，回来后点「继续安装」。校验不符（文件即被删除）、下载失败或 Release 没有提供安装包与清单时，显示原因并可打开发布页。
- **从旧版升级**：v0.3.0 没有更新器，需要手动安装一次 v0.4.0；v0.4.0 起是自动更新的基线。Android 从 v0.3.0 的 debug 签名包升级需先卸载旧版（见上文「Android」一节）。
- **网络边界**：更新相关请求只发往 HTTPS 的 GitHub 域名（`api.github.com` 查询最新版；`github.com` 及其对象存储域下载安装包与清单），除此之外游戏运行时不请求任何外部域名。Electron 下这些请求只由主进程发起，渲染层仍不能访问外网。
- **测试**：单元测试与 Playwright 用例使用本地模拟的 GitHub API（不访问真实外网），Android 的应用内更新用原生桥替身覆盖；Electron 冒烟用本机回环更新源；`npm run test:updater:win` 就是上面的 Windows 集成测试。

### 发布前核对

- **版本一致**：`git tag`、`package.json`、`package-lock.json` 与 Android 的 `versionName`（`android/app/build.gradle`）是同一个版本号；Android `versionCode` 比上一版递增。
- **Release 资产**：8 个产品资产——`Starpact-<版本>-android.apk`、`Starpact-<版本>-linux-x86_64.AppImage`、`Starpact-<版本>-windows-x64-setup.exe`、`Starpact-<版本>-windows-x64.zip`、`Starpact-<版本>-macos-x64.dmg`、`Starpact-<版本>-macos-x64.zip`、`Starpact-<版本>-macos-arm64.dmg`、`Starpact-<版本>-macos-arm64.zip`；外加更新元数据 `latest.yml`（Windows）、`latest-linux.yml` 与生成的 `.blockmap`，以及覆盖全部 8 个产品资产的 `SHA256SUMS.txt`（`sha256sum -c SHA256SUMS.txt` 全部通过；Android 的应用内更新就靠它校验安装包）。
- **元数据与资产对应**：`latest.yml` 的 `version`、`path`、`files[0].url` 指向同版本的 `setup.exe`；`latest-linux.yml` 的 `version` 与引用的文件名指向同版本的 AppImage。
- **来源一致**：Linux AppImage 与 Android APK 本地构建，Windows / macOS 产物取自同一提交的标签 run；所有 electron-builder 命令都带 `--publish never`，工作流不会自动创建 Release。
- **Release 说明双语**：自 v0.4.0 起（游戏内支持简体中文 / English 后），GitHub Release 说明采用中英双语（先中文、后 English，两段内容一致），更新面板里的更新日志摘要原样展示。

## 多语言（简体中文 / English）

- **两种游戏内语言**：全部界面文案、提示 / 错误 / 确认、结算明细、契符 38 张 / 星蚀 20 个 / 星仪 32 张 / 星券 8 张 / 星签 6 种 / 星匣 5 类 3 档 / 12 个牌型 / 6 种附魔 / 3 种星印 / 稀有度 / 花色与牌面标签、存档码与读档提示、更新面板与更新错误码、现有引导与无障碍标签都提供简体中文与 English；所有文案随包离线提供，不加载远程字体或翻译。
- **默认跟随系统语言**：首次启动没有保存值时，系统语言以 `zh` 开头用简体中文，否则用 English（Electron 取主进程 `app.getLocale()`，Web / Android 取 `navigator.language`）。
- **设置里可切换**：标题页「设置」里的语言选择（简体中文 / English）切换后全部界面立即重绘（包括当前已显示的提示、错误与结算贡献明细），`<html lang>` 与页面标题同步更新；选择保存在 `starpact:settings:v1`（增量写入，与静音、自动更新开关共存），刷新或重启后保持，再次启动不再跟随系统语言。
- **不影响存档与对局**：切换语言只写设置键，存档内容、存档码、对局阶段、星币、手牌、随机数与结果完全不变。语言值损坏或未知时按系统语言回退，不报错也不影响其它设置。
- **英文术语表**：`docs/I18N_GLOSSARY.md` 是英文译名的唯一来源（Pact Sigils、Star Eclipses、Astral Instruments、Star Charters、Star Omens、Star Caskets，附魔与星印译名，牌型与花色，禁用词清单），经副脑审校；新增文案先改术语表再改字典。
- **布局**：English 下桌面 1280×800 与手机 390×844 的标题、选盲、对局、商店 / 开匣、结算、终局、设置 / 更新面板与存档码对话框均无横向滚动、截断或重叠，可点控件保持至少 44×44；中文布局不变。
- **实现约定**：界面文案只在 `src/i18n/` 的强类型字典（zh-CN 与 en 键集合一致，单测守卫）；引擎 / 状态 / 存储层不产出句子，只返回结构化消息 `{ key, params }`，由界面按当前语言渲染；内容名称与描述按稳定 id 取词，中文以内容表为唯一来源。

## 存档

- **本地自动保存（存档 v3）**：每次状态变更后同步写入 `localStorage`，主档键 `starpact:save:v3`、备份键 `starpact:save:v3:backup`（每次保存先把有效主档写入备份）。刷新、关闭应用或重开后，标题页「继续」恢复到最近保存的阶段（含手牌、牌堆、契符与星仪及槽位上限、星券与待售星券、星签与星签随机数、牌面改造、牌型等级、商店货架、开匣中途的星匣与牌面选项、随机数状态）。
- **旧存档迁移**：v0.2 存档（`starpact:save:v2` 主 / 备）读取时迁移为 v3：保留全部 v0.2 状态，星券为空、当前商店不补发星券（下次进店起提供），星签随机数由对局种子派生并为当前底注生成两张星签（早于当前盲注的、以及当前盲注但已不在选盲阶段的，标为已失效）。v0.1.0 存档（`starpact:save:v1` 主 / 备）先按 v1 → v2 迁移（中间态使用冻结的 v0.2 四类星匣规则，不会产出牌面匣），再迁到 v3。迁移成功写 v3 主备并删除 v1 / v2 旧键；任何 v3 写入、导入或清空也都移除旧键。
- **损坏处理**：读取顺序为 v3 主档 → v3 备份 → v2 主档 → v2 备份 → v1 主档 → v1 备份，取首个有效存档；采用备份时提示已回退。三代主备均损坏时不加载、不静默清空，提示「存档损坏」，直到开始新游戏或导入有效存档码。胜利 / 失败后清理活动存档；新游戏覆盖现有存档前会请求确认。
- **设置**（静音、自动检查更新及上次检查时间、界面语言）：独立保存在 `starpact:settings:v1` 并增量写入，新游戏、清空或导入存档都不影响它；损坏的设置项回退为默认值（语言回退为跟随系统）。
- **存档码**：`STARPACT1:` + Base64(UTF-8 JSON 信封 `{ schema: "starpact-save", version: 3, run }`)。标题页可导出（复制）与导入（粘贴）；导入接受 version 1 / 2 / 3（旧版本先按迁移规则转为 v3，含开匣阶段与牌面选项），校验前缀、Base64、schema / version、字段、id、星券 / 星签与牌实例标识唯一性，失败报错且不改变当前存档。文件级导入导出留待后续版本。
- 存档只在本机；清除浏览器数据或系统回收会丢失进度，请用存档码备份。

## 测试

```bash
npm run typecheck      # tsc --noEmit
npm run test:unit      # Vitest 单元测试（引擎、内容、状态、存档、音频、更新）
npm run test:coverage  # 单元测试 + 行覆盖率门（src/engine、src/content、src/state、src/audio ≥ 80%）
npm run test:e2e       # 构建 + Playwright：桌面 1280×800 与手机 390×844（核心循环、商店与星匣、星仪与改造、星签与跳过、星券与牌面匣、存档与迁移、静音、响应式、终局、原创与美术、更新检查与 Android 应用内更新）
npm run test:electron  # Electron 冒烟（重启续存档）
npm run test:updater:win # 仅 Windows：更新集成测试（见「自动更新」）
npm run verify         # typecheck + test:coverage + test:e2e + test:electron
```

多语言相关测试：`tests/unit/i18n.test.ts`（字典完整性、占位符一致、禁用词、内容 38/32/20/8/6 全覆盖、结构化消息渲染、切换语言不改存档）、`tests/e2e/i18n.spec.ts`（English 主要界面与更新面板、切换 / 重载持久化、桌面与手机布局无溢出）、Electron 冒烟里的切 English 与重启保持。Playwright 默认 locale 固定为 zh-CN（既有中文回归不随 CI / 系统语言漂移），English 场景显式 `en-US` 或在设置里切换。

所有对局随机走存档内保存状态的种子 PRNG，同种子同操作序列完全可复现；E2E 用固定种子与存档码注入，不依赖随机手牌。

## 已知限制与未验证项

- Windows / macOS 桌面包由 GitHub Actions 构建，均为未签名包（未做代码签名，macOS 未公证），系统可能提示未知发布者或无法验证；发布前核对产物命名、非空、zip 完整性与更新元数据，未在真实的 Windows / macOS 桌面上做游玩验证（Windows 安装包另由更新集成测试在 windows-latest 上静默安装、启动并走完应用内更新；macOS 只核对产物；Linux 本机只以解包目录运行验证）。
- Android 自 v0.4.0 起产出 release 签名 APK（v0.3.0 为 debug 签名，升级需卸载重装一次，见上文「Android」一节）。Android 冒烟在 Windows 侧的 Android 模拟器上完成（游戏专用 AVD `Starpact_Game` / Android 12 / WebView 91：安装、启动、新局与继续、使用星仪、开星匣、杀进程重开续档）；未在 WebView 74 的真机上完整验证，构建目标 Chrome 74 只是下限。
- 本期范围为 38 张契符、20 个星蚀（15 常规 + 5 终局）、32 张星仪、8 张星券、6 种星签、9 种牌面改造与 5 类星匣；余下消耗牌、负片 / 蜡封等版本类改造、其余强化、其余契符与星蚀、无尽模式、牌组与难度等见 [docs/MECHANICS.md](docs/MECHANICS.md) 的 P1 清单（未实现）。
- 游戏内目前只支持简体中文与 English 两种语言（繁體中文、日本語、한국어 等其它语言尚未实现）；更多设置项（动画速度等）与文件级存档尚未实现（设置面板目前提供语言选择、自动检查更新开关与手动检查；静音开关在右上角）。

## 许可

MIT，见 [LICENSE](LICENSE)。
