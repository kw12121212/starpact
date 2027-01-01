# macOS 本地构建（MacBook Apple Silicon，arm64）

从 v0.6.0 起，macOS 桌面包不再由 GitHub Actions 构建，改为在 MacBook 本机构建；v0.6.0、v0.7.0、v0.8.0 与 v0.9.0 Release 已补传 MacBook 本地构建的 arm64 dmg / zip，后续版本同样按本文档在 MacBook 本地构建后补传（README「发布前核对」有说明）。构建环境与结果见文末「已验证」。

> **本文档已在 MacBook 上实测**（2026-12-29 UTC，macOS 27.2.1 / Apple Silicon arm64 / Node v24.13.0 / npm 11.17.0，详见文末「已验证」）。步骤与仓库配置一致；如遇环境差异请以实际为准并补记。

## 环境

| 项目 | 要求 |
|---|---|
| 机型 | Apple Silicon（M1 / M2 / M3 / M4，arm64）。从 v0.5.0 起只出 arm64，不再提供 Intel x64（Intel Mac 请用 v0.4.0 及更早版本的历史资产） |
| macOS | 12 Monterey 或更高（实测 macOS 27.2.1，Apple Silicon arm64） |
| Xcode Command Line Tools | `xcode-select --install`（electron-builder 打 dmg 需要） |
| Node.js / npm | Node.js 24 LTS 或更高、npm 10 或更高（建议用 nvm 或官方安装包） |
| 联网 | 首次需要网络：`npm ci` 要下载依赖与 Electron 二进制，electron-builder 首次会下载 dmg 打包工具。Electron 二进制下载后缓存在 `~/Library/Caches/electron`（配合默认 npmmirror 镜像与预置的 `SHASUMS256.txt`），后续构建可离线就绪、秒级完成，见「已验证」v0.8.0 |

## 步骤

1. 取仓库并进入：

   ```bash
   git clone https://github.com/kw12121212/starpact.git
   cd starpact
   git checkout v0.6.0        # 或要构建的分支 / 提交
   ```

2. 安装依赖、构建网页产物、打 macOS 包：

   ```bash
   npm ci
   npm run build
   npm run electron:build:mac   # = npm run build && electron-builder --mac --arm64 --publish never
   ```

   `electron-builder.yml` 里 `mac.identity: null`、`hardenedRuntime: false`、`gatekeeperAssess: false`，所以不会去找签名身份，也不会公证；如本机装过 Xcode 签名工具，可先 `export CSC_IDENTITY_AUTO_DISCOVERY=false` 避免它尝试自动发现。`--publish never` 表示只在本地产出，不上传。

3. 产物在 `release/`：

   | 文件 | 说明 |
   |---|---|
   | `Starpact-<版本>-macos-arm64.dmg` | 磁盘映像（未签名、未公证） |
   | `Starpact-<版本>-macos-arm64.zip` | 压缩包 |
   | `mac-arm64*/` | 解包目录（调试用，不上传） |

   只有 arm64：配置里 `mac.target` 的 dmg 与 zip 都限定 `arch: [arm64]`，命令只传 `--mac --arm64`，不产 x64 的 dmg / zip。**不产更新元数据**（没有 `latest-mac.yml`）：macOS 应用只检测新版本并打开 GitHub Release 下载页，不做自动安装。

## 未签名、未公证与 Gatekeeper

产物没有 Apple Developer ID 签名，也没有公证。首次打开时 Gatekeeper 可能提示「无法打开，因为无法验证开发者」或「已损坏，无法打开」：

- 在「访达」里**右键点击应用 → 打开**，在弹出的对话框里再点「打开」；或
- 打开一次被拦后，到「系统设置 → 隐私与安全性」底部点「仍要打开」；或
- 若提示「已损坏」，在终端执行 `xattr -dr com.apple.quarantine /Applications/Starpact.app`（去掉下载隔离标记）。

这些做法绕过的正是签名与公证要提供的保证，请只对你自己构建的包这么做。

正式分发需要 **Apple Developer Program** 的 Developer ID Application 证书签名，并用 `notarytool` 公证、`stapler` 装订。配置方式：`electron-builder.yml` 的 `mac.identity`（证书名）、`hardenedRuntime: true`、`entitlements`，以及 `notarize` 选项（Apple ID、App 专用密码、Team ID 走环境变量，不入库、不写进文档）。签名公证后的包才不会触发上面的提示，也才谈得上应用内自动更新。

## 发布

- Release 资产：本地构建完成后可补传 `Starpact-<版本>-macos-arm64.dmg` 与 `.zip`，并同步更新 `SHA256SUMS.txt`（覆盖实际上传的全部产品资产）；v0.6.0、v0.7.0、v0.8.0、v0.9.0 已补传（见「已验证」）。不传 x64 产物，不传 Actions 构建产物。
- 未补传时，Release 说明与 README 如实注明「本版未提供 macOS 产物，请按 docs/BUILD_MACOS.md 本地构建」。

## 已验证

2026-12-29（UTC；本地 2026-12-30 凌晨）在 MacBook 上按本文档的本地构建流程实跑 `v0.6.0`（commit `9946552`）成功：复制本地仓库到独立构建目录（APFS 克隆 `cp -cR`，不改动原 clone）→ 检出 tag `v0.6.0` → `npm ci` → `CSC_IDENTITY_AUTO_DISCOVERY=false npm run electron:build:mac`。

- 环境：macOS 27.2.1（Apple Silicon arm64）、Node v24.13.0、npm 11.17.0、git 2.53.0
- 产物：`Starpact-0.6.0-macos-arm64.dmg` 125,500,755 字节，SHA-256 `aeecbbf0f6bee8cb82a364c14e0cdb8b266294d0ff40ea4a80e7f5cf406cef52`；`Starpact-0.6.0-macos-arm64.zip` 121,458,256 字节，SHA-256 `a8fff7b8f672a3bd441d299b77ea0b5f0bf0644ac6b4f32d9f8ceaf15818489a`；未产出 x64 产物。
- 耗时（构建任务记录）：selfcheck 1.1s、git 6.9s、checkout 1.7s、`npm ci` 15.2s、`electron:build:mac` 1240.1s（首次 Electron 下载失败后设 npmmirror 镜像重试成功）、上传 32.1s，总计约 1295s（约 21.6 分钟）。
- 未在本轮人工验证：Gatekeeper 首次打开提示与右键→打开 / 隐私与安全性「仍要打开」/ `xattr` 去隔离的实际效果、双击 dmg 安装流程、应用长时间游玩。产物未签名、未公证（与上文一致）。

2026-12-30（UTC 11:14–11:26；本地 19:14–19:26）在 MacBook 上按本文档再次实跑 `v0.7.0`（commit `25eb930`）成功（ref `v0.7.0`；构建源 reuse-copy，未改动原 clone）：

- 环境：macOS 27.2.1（Apple Silicon arm64）、Node v24.13.0、npm 11.17.0、git 2.53.0
- 产物：`Starpact-0.7.0-macos-arm64.dmg` 125,728,726 字节，SHA-256 `f31b9f95c3343c1176c3dfe93ebc5d70e554aaf054979f617f397351e1a3fd12`；`Starpact-0.7.0-macos-arm64.zip` 121,648,851 字节，SHA-256 `ff27c1a752b6f169844d6ba158d5e5d08d3940a8d5df4200c3ca55704e820986`；未产出 x64 产物。
- 耗时（构建任务记录，job `j-20261230-110002-d7647b`）：selfcheck 0.9s、git 19.9s、checkout 1.6s、`npm ci` 6.5s（npm 缓存生效）、`electron:build:mac` 638.0s（首次直连 GitHub 下载 Electron 45.8.2 在 600s 后超时，带 npmmirror Electron 镜像重试一次后约 2 秒完成下载与解压）、上传 59.0s、done 1.8s，总计约 723.8s。
- 未在本轮人工验证：Gatekeeper 首次打开提示与右键→打开 / 隐私与安全性「仍要打开」/ `xattr` 去隔离的实际效果、双击 dmg 安装流程、应用长时间游玩。产物未签名、未公证（与上文一致）。

2026-12-31（UTC 01:57–01:59；本地 09:57–09:59）在 MacBook 上按本文档再次实跑 `v0.8.0`（commit `d9e0eb9`）成功（ref `v0.8.0`；构建源 reuse-copy，未改动原 clone）：

- 环境：macOS 27.2.1（Apple Silicon arm64）、Node v24.13.0、npm 11.17.0、git 2.53.0
- 产物：`Starpact-0.8.0-macos-arm64.dmg` 125,730,462 字节，SHA-256 `92d9152c6b8a5fda1a58709573a0e39ab228561c00b9ec786d86687e89d38425`；`Starpact-0.8.0-macos-arm64.zip` 121,651,055 字节，SHA-256 `eb1f130b72f8e379aece342ecec2fb139afb47f4b8ecf3df5dfdc03d7d1ace3c`；未产出 x64 产物。
- Electron 缓存命中：`ELECTRON_CACHE hit`（`electron-v45.8.2-darwin-arm64.zip` 121,176,633 字节，sha256=ok，位于 `~/Library/Caches/electron`；镜像默认 npmmirror，`ELECTRON_SHASUMS seeded entries=67`），`ELECTRON_READY … offline_ready=true seconds=0.0`，`STAGE electron end dur=0.7s`；`electron:build:mac` 35.7s（v0.7.0 因首次直连下载超时为 638.0s）；缓存生效后不再每次重下约 10 分钟。
- 耗时（构建任务记录，job `j-20261230-194129-5c3fa9`）：selfcheck 0.5s、git 8.4s、checkout 1.2s、`npm ci` 16.3s、electron 0.7s、`electron:build:mac` 35.7s、上传 33.3s，总计约 93.0s。
- 未在本轮人工验证：Gatekeeper 首次打开提示与右键→打开 / 隐私与安全性「仍要打开」/ `xattr` 去隔离的实际效果、双击 dmg 安装流程、应用长时间游玩。产物未签名、未公证（与上文一致）。

2027-01-01（UTC 07:40–07:43；本地 15:40–15:43）在 MacBook 上按本文档再次实跑 `v0.9.0`（commit `015123b`）成功（ref `v0.9.0`；构建源 reuse-copy，未改动原 clone）：

- 环境：macOS 27.2.1（Apple Silicon arm64）、Node v24.13.0、npm 11.17.0、git 2.53.0
- 产物：`Starpact-0.9.0-macos-arm64.dmg` 126,143,678 字节，SHA-256 `1bb5decb245052fdeb4176d482f36048145562a4bfeb360592f5d46804236646`；`Starpact-0.9.0-macos-arm64.zip` 122,047,639 字节，SHA-256 `c9603c95a338f3619c0e540eb6b7304802a2fa3e55f52af3451183619e48e9f1`；未产出 x64 产物。
- Electron 缓存命中：`ELECTRON_CACHE hit`（`electron-v45.8.2-darwin-arm64.zip` 121,176,633 字节，sha256=ok，位于 `~/Library/Caches/electron`；镜像默认 npmmirror，`ELECTRON_SHASUMS hit`），`ELECTRON_READY … zip=hit shasums=hit offline_ready=true seconds=0.0`，`STAGE electron end dur=0.3s`；`electron:build:mac` 36.1s。
- 耗时（构建任务记录，job `j-20270101-073329-e8f6fe`）：selfcheck 1.1s、git 91.0s（本次唯一较长阶段）、checkout 0.8s、`npm ci` 20.2s、electron 0.3s、`electron:build:mac` 36.1s、上传 41.2s，总计约 190.3s（约 3.2 分钟）。
- 未在本轮人工验证：Gatekeeper 首次打开提示与右键→打开 / 隐私与安全性「仍要打开」/ `xattr` 去隔离的实际效果、双击 dmg 安装流程、应用长时间游玩。产物未签名、未公证（与上文一致）。
