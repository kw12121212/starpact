# AGENTS.md

星契牌局 Starpact 的开发约定。实现以 `.strict-spec-driven/` 中当前 change 的 YAML 为唯一标准；strict YAML 只能经 `strict-spec-cli` 修改，不手改。

## 目录

```
src/engine/      纯 TypeScript 规则引擎（零 DOM，禁止 Math.random / Date / crypto）
src/content/     内容与数值表（契符、星蚀、星仪、星券、星签、牌型、底注、常量；名称与文案集中于此，id 用 kebab-case）
src/state/       状态容器与动作：引擎命令 → 持久化（不直接改 RunState）
src/platform/    存储适配（localStorage 主/备份槽）、存档码、种子生成；更新检查、设置与 Electron / Android 原生桥接（原生一半是 android/app 里的 UpdatePlugin）
src/i18n/        多语言：Locale 模型、强类型界面字典（zh-CN / en 键集合一致）、内容英文术语（中文以 content 表为唯一来源）、结构化消息的渲染
src/ui/          React 表现层：screens / components / art / styles；文案一律经 useT()/useContent()/useMessage() 取词，不硬编码
electron/        Electron 主进程与预加载（上下文隔离、沙箱、禁远程内容）
android/         Capacitor Android 工程（只提交源码与资源；构建产物、local.properties、keystore 忽略）
scripts/         Electron 冒烟、Android release 构建/校验、Windows 更新集成测试与回环更新源、美术派生
tests/unit/      Vitest 单元测试（覆盖率门：src/engine、src/content、src/state 行 ≥80%）
tests/e2e/       Playwright 桌面 1280×800 与手机 390×844
tests/electron/  Electron 冒烟辅助
docs/            MECHANICS.md（机制还原清单）、ART_ASSETS.md（美术清单）、I18N_GLOSSARY.md（英文术语表，唯一译名来源）
```

## 规则

- 测试口径（老板 2026-12-30 定）：**普通变更只跑 `npm run typecheck` + `npm run test:coverage`**（typecheck + 单元测试 + 行覆盖率门 ≥80% 不降），不要求新增或运行 E2E；**完整 E2E 与 Electron 冒烟只在发布新版本前**于最终发布树跑一次 `npm ci && npm run verify`（typecheck + coverage + E2E + Electron）。既有 E2E 套件保留，被新行为打破的断言在实现时同步更新，发布前完整跑通。
- 所有对局随机走存档内保存状态的种子 PRNG；同种子同操作序列必须可复现。
- 名称、文案、美术必须原创；仓库内不得出现对标原版或其它商业游戏的名称、商标、素材链接。公开文档只写「原版 / 对标原版」。
- 公开仓库：不提交密钥、token、本机绝对路径、个人数据、构建产物（dist、release、node_modules、android/app/build）、签名文件；截图与 APK 也不入库。
- 位图美术只用 gflow 生成的原创图，记录在 `docs/ART_ASSETS.md`（文件、用途、prompt、模型、media id、credits）；未采用废稿不入库。全部 130 张关键位图均为 gflow 原图（v0.1.0 52 + v0.2 36 + v0.3 27 + v0.7 15），仓库内不保留任何非 gflow 生成的位图。
- 不使用任何外部游戏框架或 Game-Anything 的模板 / CLI / 代码。
- 多语言：游戏内只支持简体中文（zh-CN，默认与回退）与 English；界面文案只写在 `src/i18n/` 的字典里（两种语言键集合一致，由 `tests/unit/i18n.test.ts` 守卫），内容名称 / 描述按稳定 id 取词；引擎、状态、存储层不得产出句子，只返回结构化消息 `{ key, params }`（`src/i18n/messageCore.ts`），界面按当前语言渲染。英文术语以 `docs/I18N_GLOSSARY.md` 为准，面向玩家的英文不得出现对标原版名称与术语表列出的禁用词；不引入第三方 i18n 框架或远程翻译。

## 常用命令

```bash
npm ci                 # 安装依赖（Node 24）
npm run dev            # 本地开发服务器
npm run build          # 类型检查 + 生产构建（dist/）
npm run test:unit      # 单元测试
npm run test:coverage  # 单元测试 + 覆盖率门（普通变更的日常验收门：与 typecheck 一起跑）
npm run test:e2e       # 构建 + Playwright（桌面 / 手机；默认 locale zh-CN，English 场景显式 en-US）
npm run test:electron  # 构建 Electron 解包应用并做冒烟（无 DISPLAY 自动 xvfb）
npm run verify         # typecheck + coverage + e2e + electron（只在发布新版本前跑）
npm run electron:build # Linux AppImage、latest-linux.yml 与解包目录（release/）；electron-builder 一律 --publish never
npm run android:build  # release 签名 APK（需 JAVA_HOME、ANDROID_HOME 与 4 个 STARPACT_ANDROID_* 签名环境变量，见 README）
npm run verify:android # aapt2 + apksigner 校验 release APK（包名、版本、非 debuggable、release 证书）
npm run test:updater:win # 仅 Windows：更新集成测试（见 README「自动更新」）
```

## 提交流程

- 一 change 一 worktree + 短分支；日常开发在 `dev`，正式发布才合 `main`。
- 只暂存本 change 涉及的文件，禁用 `git add -A`；每完成一项尽快提交。
- 评审通过前不合并 dev/main、不 archive。
- 每个实现 / 测试任务的验证命令是 `npm run typecheck && npm run test:unit`（或 `test:coverage`）；E2E 只在发布前的 `npm ci && npm run verify` 里跑。
