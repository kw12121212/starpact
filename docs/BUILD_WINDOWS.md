# Windows 本地构建（Windows 10 / 11 x64）

从 v0.6.0 起，Windows 桌面包不再由 GitHub Actions 构建，改为在 Windows 本机用 Node.js/npm 构建；仓库里不再保留打包 workflow。本文档给出可复现的环境、命令、产物与校验方式。构建产物是**未签名**的 NSIS 安装包与 zip，不提交仓库，只在发布时作为 GitHub Release 资产上传。

## 环境

| 项目 | 要求 | 本机已验证 |
|---|---|---|
| 操作系统 | Windows 10 / 11 x64 | Windows 11 26H2（build 26300） |
| Node.js / npm | Node.js 24 LTS 或更高、npm 10 或更高（两者一起装） | Node v26.13.1 / npm 11.20.0 |
| npm registry | 任意可用的 npm 源 | `https://registry.npmmirror.com`（`npm config get registry`） |
| PowerShell | Windows PowerShell 5.1 或 PowerShell 7 | 5.1.26100.10248 |
| git | 可选（取仓库用） | 2.47.0.windows.1 |
| 联网 | `npm ci` 要下载依赖与 Electron 二进制，electron-builder 首次会下载 NSIS 等工具（之后缓存在 `%LOCALAPPDATA%\electron-builder\Cache`） | 缓存里已有 nsis-3.0.4.1、nsis-resources-3.4.1、7zip |

不需要 wine，也不需要 WSL。依赖里没有原生模块，`npm ci` 不需要编译工具。

### 从 WSL 调用 Windows 侧工具（可选）

如果仓库在 WSL 里，可以在 WSL 的 shell 中用绝对路径调用 Windows 侧的 PowerShell 与 Node，由 Windows 侧进程在 Windows 本地目录里干活：

```bash
/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe -NoProfile -Command "Set-Location $env:USERPROFILE\starpact-winbuild; & \"$env:ProgramFiles\nodejs\node.exe\" -v; & \"$env:ProgramFiles\nodejs\npm.cmd\" -v"
```

Windows 侧的 Node 在 `%ProgramFiles%\nodejs\node.exe`，npm 在 `%ProgramFiles%\nodejs\npm.cmd`。

## 步骤

**不要**直接在 WSL 的 `\\wsl.localhost\...` UNC 路径上跑 `npm ci` 或构建：CMD 不支持 UNC 作为当前目录（npm.cmd 会退回 Windows 目录），跨文件系统也极慢。先把仓库放到 Windows 本地磁盘的一个副本里。

1. 取仓库到 Windows 本地磁盘（二选一）：

   ```powershell
   # 方式 A：从远端克隆到用户目录下的副本，并切到要构建的标签或分支
   git clone https://github.com/kw12121212/starpact.git "$env:USERPROFILE\starpact-winbuild"
   Set-Location "$env:USERPROFILE\starpact-winbuild"
   git checkout v0.6.0        # 或要验证的分支 / 提交
   ```

   方式 B：把 WSL 里的工作树复制到 Windows 本地磁盘（不含 `node_modules`、`release`、`dist`），例如在 PowerShell 里 `Copy-Item -Recurse` 从 `\\wsl.localhost\<发行版>\...` 到 `$env:USERPROFILE\starpact-winbuild`，再 `Set-Location` 进去。

2. 安装依赖、构建网页产物、打 Windows 包：

   ```powershell
   npm ci
   npm run build
   npm run electron:build:win   # = npm run build && electron-builder --win --x64 --publish never
   ```

   `--publish never` 表示只在本地产出，不上传、不创建 Release。整条命令没有任何签名步骤，也不需要证书。

3. 产物在 `release\`：

   | 文件 | 说明 |
   |---|---|
   | `Starpact-<版本>-windows-x64-setup.exe` | NSIS 安装包（按用户安装，不需要管理员；未签名） |
   | `Starpact-<版本>-windows-x64.zip` | 免安装压缩包 |
   | `latest.yml` | Windows 更新元数据（应用内自动更新读取） |
   | `*.blockmap` | 增量更新用的块映射（与 setup.exe 同名） |
   | `win-unpacked\` | 解包目录（调试用，不上传） |

   `<版本>` 取自 `package.json` 的 `version`。

4. 核对更新元数据与安装包一致（`latest.yml` 的 `version` 应等于 `package.json` 的版本；`path` 与 `files[0].url` 应是 setup 文件名；`sha512` 是安装包 SHA-512 的 Base64；`size` 是字节数）：

   ```powershell
   $setup = Get-Item "release\Starpact-*-windows-x64-setup.exe"
   # SHA-512 → Base64
   $sha512 = [Convert]::ToBase64String([Security.Cryptography.SHA512]::Create().ComputeHash([IO.File]::ReadAllBytes($setup.FullName)))
   "$($setup.Name)  $($setup.Length) bytes  sha512=$sha512"
   Get-Content release\latest.yml
   ```

   两边的文件名、`size`、`sha512` 必须逐字一致，否则应用内更新会校验失败。

5. 本地验收（Windows 本机运行，更新集成测试）：

   ```powershell
   npm run test:updater:win
   ```

   它用上一步的安装包作为「旧版」静默安装，再在临时副本里把版本号 +1 构建一个「新版」，以本机回环更新源驱动应用内更新，验证「校验不符 → 拒绝安装」与「正常更新 → 安装新版 → 以新版重新运行」两个场景；全程不访问 GitHub、不读密钥。日志在仓库根目录 `updater-integration\`（已 gitignore）。**通过后才启用 Windows 应用内自动安装**；不通过时应用只保留检测与「打开发布页」。

## 未签名说明与正式签名

- 产物没有 Authenticode 签名：`Get-AuthenticodeSignature release\Starpact-*-windows-x64-setup.exe` 返回 `NotSigned`。首次运行安装包时 Windows SmartScreen 可能提示「Windows 已保护你的电脑」，需点「更多信息」→「仍要运行」。应用内自动更新因此**关闭了发布者签名校验，只校验文件 SHA-512 完整性**（见 README「自动更新」）。
- 正式分发需要代码签名证书（Authenticode，标准或扩展验证）。配置方式：electron-builder 的 `win.certificateFile` + `win.certificatePassword`，或环境变量 `WIN_CSC_LINK`（证书文件或 Base64）与 `WIN_CSC_KEY_PASSWORD`；签名后 `verifyUpdateCodeSignature` 可改回 `true`。**证书与密码只放本机环境或密钥库，不入库、不写进文档、不进日志。**

## 发布

Release 资产取 `release\` 下的 setup.exe、zip、`latest.yml` 与 `.blockmap`（见 README「发布前核对」）；`SHA256SUMS.txt` 覆盖实际上传的全部产品资产。构建产物不提交仓库。

## 已验证

- 环境（2026-12-29 实查）：Windows 11 26H2 build 26300、PowerShell 5.1.26100.10248、Node v26.13.1、npm 11.20.0（registry npmmirror）、git 2.47.0.windows.1、`%LOCALAPPDATA%\electron-builder\Cache` 已有 nsis-3.0.4.1 / nsis-resources-3.4.1 / 7zip。
- 构建与验收：见下节「实跑记录」。

## 实跑记录

- 2026-12-29：`npm ci → npm run build → npm run electron:build:win` 与 `npm run test:updater:win` 在 Windows 本机的实跑结果，待本轮验证后在此补充（环境、日期、产物字节与 SHA-256、`Get-AuthenticodeSignature`、集成测试结论）。
