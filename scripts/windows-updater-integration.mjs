#!/usr/bin/env node
// Windows 更新集成测试（未签名 NSIS；只在 Windows 上运行）。
// 供 .github/workflows/desktop-packages.yml 的 “Windows updater integration (unsigned)” job 使用，是 Windows 应用内自动安装的准入门槛。
//
// 验证两件事：
//   A. 更新源里的安装包内容与 latest.yml 的 SHA-512 不符 → 应用报校验失败、不启动安装器、已安装版本不变；
//   B. 正常更新源 → 应用内下载并校验 → 用户确认「重启并安装」→ 安装器结束后重新拉起，运行版本变为临时新版。
//
// 全程只用本机回环更新源（scripts/updater-feed-server.mjs）：不访问 GitHub，不读取任何密钥，不签名。
// 步骤：
//   1. 旧版 = 当前仓库 release/Starpact-<版本>-windows-x64-setup.exe（调用方先 npm run electron:build:win，或加 --build-old）；
//   2. 新版 = 仓库临时副本里把版本号 patch +1 后构建（package.json 与 package-lock 同步，只改临时目录，不进仓库）；
//   3. 静默安装旧版（NSIS /S，按用户安装，不需要管理员）；
//   4. 把安装目录 resources/app-update.yml 改指本地 generic 更新源（仅这台测试机，产品默认配置不变）；
//   5. 以 STARPACT_UPDATE_TEST_API_URL 启动旧版，用 Playwright 驾驭更新面板依次跑场景 A、B。
// 任何一步失败都以非零退出码结束，并打印主进程更新日志与更新源的请求记录。日志在仓库根目录 updater-integration/（已 gitignore）。
import { _electron } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bumpPatch, createUpdaterFeedServer, parseLatestYml, setupFileName, validateLatestYml } from './updater-feed-server.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOG_DIR = path.join(ROOT, 'updater-integration');
const PRODUCT = 'Starpact';
const IS_WIN = process.platform === 'win32';
const ARGS = new Set(process.argv.slice(2));
/** 复制仓库到临时目录时跳过的顶层目录（体积大或与 Windows 构建无关） */
const SKIP_TOP = new Set(['node_modules', 'release', 'dist', '.git', 'test-results', 'coverage', 'playwright-report', 'updater-integration', 'android']);

let failed = false;
let server = null;
let tmpRoot = null;

function log(message) {
  const line = `${new Date().toISOString()} ${message}`;
  console.log(`[updater-integration] ${message}`);
  fs.appendFileSync(path.join(LOG_DIR, 'run.log'), `${line}\n`);
}

function fail(message) {
  failed = true;
  log(`FAIL ${message}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate, label, timeoutMs, intervalMs = 1_000) {
  const start = Date.now();
  for (;;) {
    const value = await predicate();
    if (value) return value;
    if (Date.now() - start > timeoutMs) throw new Error(`等待超时：${label}（${Math.round(timeoutMs / 1000)} 秒）`);
    await sleep(intervalMs);
  }
}

function run(cmd, cmdArgs, cwd) {
  const result = spawnSync(cmd, cmdArgs, { cwd, stdio: 'inherit', shell: IS_WIN });
  if (result.status !== 0) throw new Error(`${cmd} ${cmdArgs.join(' ')} 退出码 ${result.status}`);
}

function readVersion(dir) {
  return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version;
}

/** 旧版安装包：当前仓库的 release 目录（--build-old 时先构建） */
function oldSetupPath(version) {
  if (ARGS.has('--build-old')) {
    log('构建旧版（当前版本）…');
    run('npm', ['run', 'electron:build:win'], ROOT);
  }
  return path.join(ROOT, 'release', setupFileName(version));
}

/** 临时副本里升一档版本并构建新版；返回临时仓库根目录 */
function buildNew(oldVersion, newVersion) {
  tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'starpact-updater-new-'));
  log(`复制仓库到临时目录并升版 ${oldVersion} → ${newVersion}：${tmpRoot}`);
  fs.cpSync(ROOT, tmpRoot, {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(ROOT, src);
      return rel === '' || !SKIP_TOP.has(rel.split(path.sep)[0]);
    },
  });
  const pkgPath = path.join(tmpRoot, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  pkg.version = newVersion;
  fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  const lockPath = path.join(tmpRoot, 'package-lock.json');
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  lock.version = newVersion;
  if (lock.packages && lock.packages['']) lock.packages[''].version = newVersion;
  fs.writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
  run('npm', ['ci'], tmpRoot);
  run('npm', ['run', 'electron:build:win'], tmpRoot);
  return tmpRoot;
}

/** 已安装的可执行文件：按用户安装在 %LOCALAPPDATA%\Programs\Starpact，退回到 Program Files */
function installedExeCandidates() {
  const list = [];
  if (process.env.LOCALAPPDATA) list.push(path.join(process.env.LOCALAPPDATA, 'Programs', PRODUCT, `${PRODUCT}.exe`));
  if (process.env.ProgramFiles) list.push(path.join(process.env.ProgramFiles, PRODUCT, `${PRODUCT}.exe`));
  return list;
}

const findInstalledExe = () => installedExeCandidates().find((p) => fs.existsSync(p)) ?? null;

/** 读 exe 的文件版本（electron-builder 写入 package.json 的版本号）；读不到返回 null */
function fileVersion(file) {
  if (!file || !fs.existsSync(file)) return null;
  const quoted = file.replace(/'/g, "''");
  const result = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', `(Get-Item -LiteralPath '${quoted}').VersionInfo.ProductVersion`],
    { encoding: 'utf8' },
  );
  if (result.status !== 0) return null;
  return (result.stdout || '').trim() || null;
}

async function installOld(setupPath) {
  log(`静默安装旧版：${setupPath}`);
  const result = spawnSync(setupPath, ['/S'], { stdio: 'ignore', timeout: 300_000 });
  if (result.status !== 0) throw new Error(`安装旧版失败：退出码 ${result.status}`);
  return waitFor(() => findInstalledExe(), '旧版安装完成（找到已安装的 Starpact.exe）', 120_000, 2_000);
}

/** 把安装目录的 app-update.yml 改指本地 generic 更新源；原文件备份到日志目录 */
function pointInstalledAppAtFeed(installDir, feedUrl) {
  const file = path.join(installDir, 'resources', 'app-update.yml');
  const original = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(path.join(LOG_DIR, 'app-update.yml.original'), original);
  const cache = /updaterCacheDirName:[ \t]*(\S+)/.exec(original);
  const content = ['provider: generic', `url: ${feedUrl}`, `updaterCacheDirName: ${cache ? cache[1] : 'starpact-updater'}`].join('\n') + '\n';
  fs.writeFileSync(file, content);
  log('已把安装目录的 app-update.yml 指向本地更新源');
}

/**
 * 以回环更新源启动已安装的应用；userData 与主进程更新日志都落在日志目录。
 * v0.4 起界面首启跟随系统语言（Electron 取 app.getLocale()），而 windows-latest 是 en-US、本测试断言的是中文文案：
 * 用 --lang=zh-CN 固定主进程语言（userData 每次都是新目录，没有已保存的语言设置）。
 */
async function launchInstalled(exe, name, baseUrl) {
  const userDataDir = path.join(LOG_DIR, `userdata-${name}`);
  fs.rmSync(userDataDir, { recursive: true, force: true });
  const logFile = path.join(LOG_DIR, `main-${name}.log`);
  fs.rmSync(logFile, { force: true });
  const app = await _electron.launch({
    executablePath: exe,
    args: ['--lang=zh-CN'],
    env: { ...process.env, STARPACT_USER_DATA: userDataDir, STARPACT_UPDATE_TEST_API_URL: baseUrl, STARPACT_UPDATE_LOG_FILE: logFile },
    timeout: 180_000,
  });
  const page = await app.firstWindow();
  page.on('console', (message) => {
    if (message.type() === 'error') log(`[renderer:${name}] ${message.text()}`);
  });
  return { app, page };
}

/** 打开设置里的更新面板，等到出现「发现新版本」；返回面板显示的新版本号 */
async function openUpdatePanel(page, name) {
  await page.getByTestId('title-screen').waitFor({ timeout: 120_000 });
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-dialog').waitFor({ timeout: 30_000 });
  const available = page.getByTestId('update-available');
  try {
    await available.waitFor({ timeout: 45_000 });
  } catch {
    // 同一份 userData 重开且 24 小时内已检查过时入口来自缓存；都没有就手动检查一次
    await page.getByTestId('update-check').click();
    await available.waitFor({ timeout: 45_000 });
  }
  const version = (await available.getAttribute('data-version')) ?? '';
  log(`[${name}] 更新面板显示新版本 ${version}`);
  return version;
}

function readMainLog(name) {
  try {
    return fs
      .readFileSync(path.join(LOG_DIR, `main-${name}.log`), 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.includes('[starpact-updates]'));
  } catch {
    return [];
  }
}

/** 场景 A：安装包被改坏 → SHA-512 校验失败，不启动安装器 */
async function scenarioCorrupted(exe, newVersion) {
  log('场景 A：更新源里的安装包被改坏 → 必须校验失败且不安装');
  server.setCorruptInstaller(true);
  const { app, page } = await launchInstalled(exe, 'corrupted', server.baseUrl);
  try {
    const shown = await openUpdatePanel(page, 'corrupted');
    if (shown !== newVersion) fail(`场景 A：面板显示的新版本为 ${shown}，应为 ${newVersion}`);
    await page.getByTestId('update-download').click();
    const error = page.getByTestId('update-download-error');
    await error.waitFor({ timeout: 300_000 });
    const text = (await error.innerText()).trim();
    log(`[corrupted] 提示：${text}`);
    if (!text.includes('校验失败')) fail(`场景 A 应显示校验失败，实际显示「${text}」`);
    if ((await page.getByTestId('update-install').count()) !== 0) fail('场景 A 不应出现「重启并安装」按钮');
    if ((await page.getByTestId('update-actions').getAttribute('data-phase')) !== 'error') fail('场景 A 的下载状态应为 error');
    if (!readMainLog('corrupted').some((line) => line.includes('download failed code=HASH_MISMATCH'))) {
      fail('场景 A：主进程日志里没有 HASH_MISMATCH');
    }
  } finally {
    await app.close().catch(() => undefined);
  }
}

/** 场景 B：正常更新源 → 下载并校验 → 用户确认后重启安装（应用随后退出，安装器接手） */
async function scenarioUpdate(exe, newVersion) {
  log('场景 B：正常更新源 → 下载并校验 → 重启安装');
  server.setCorruptInstaller(false);
  const { app, page } = await launchInstalled(exe, 'update', server.baseUrl);
  await openUpdatePanel(page, 'update');
  await page.getByTestId('update-download').click();
  const install = page.getByTestId('update-install');
  await install.waitFor({ timeout: 600_000 });
  log('[update] 下载完成并通过 SHA-512 校验，点击「重启并安装」');
  await install.click();
  await app.waitForEvent('close', { timeout: 120_000 }).catch(() => log('[update] 没等到应用的 close 事件，按安装结果继续判断'));
  const mainLog = readMainLog('update');
  for (const expected of ['downloaded', 'install quitAndInstall']) {
    if (!mainLog.some((line) => line.includes(expected))) fail(`场景 B：主进程日志里缺少「${expected}」`);
  }
}

/** 安装器带 --force-run 会自行拉起新版；测试结束前把这些不在驾驭之下的实例关掉 */
async function killStrayInstances() {
  for (let i = 0; i < 10; i += 1) {
    const result = spawnSync('taskkill', ['/F', '/IM', `${PRODUCT}.exe`], { encoding: 'utf8' });
    // taskkill 找不到进程时退出码非 0：说明已经没有残留实例
    if (result.status !== 0) return;
    await sleep(1_000);
  }
}

/** 按映像名判断是否还有同名进程在运行（tasklist） */
function isProcessRunning(image) {
  const result = spawnSync('tasklist', ['/FI', `IMAGENAME eq ${image}`, '/NH', '/FO', 'CSV'], { encoding: 'utf8' });
  return (result.stdout || '').toLowerCase().includes(image.toLowerCase());
}

function dumpDiagnostics() {
  for (const name of ['corrupted', 'update', 'verify']) {
    const lines = readMainLog(name);
    log(`--- 主进程更新日志 main-${name}.log（共 ${lines.length} 行，末尾 40 行）`);
    for (const line of lines.slice(-40)) log(`    ${line}`);
  }
  if (server) {
    log(`--- 更新源请求记录（共 ${server.requests.length} 个，末尾 30 个）`);
    for (const r of server.requests.slice(-30)) log(`    ${r.method} ${r.path}${r.range ? ` range=${r.range}` : ''} -> ${r.status}`);
  }
}

async function main() {
  fs.mkdirSync(LOG_DIR, { recursive: true });
  fs.rmSync(path.join(LOG_DIR, 'run.log'), { force: true });
  if (!IS_WIN) {
    console.error('[updater-integration] 本脚本只在 Windows 上运行（windows-latest 的 “Windows updater integration (unsigned)” job）。');
    process.exit(2);
  }

  const oldVersion = readVersion(ROOT);
  const newVersion = bumpPatch(oldVersion);
  log(`旧版 ${oldVersion} → 临时新版 ${newVersion}`);
  try {
    const oldSetup = oldSetupPath(oldVersion);
    if (!fs.existsSync(oldSetup)) throw new Error(`找不到旧版安装包 ${oldSetup}（先运行 npm run electron:build:win，或加 --build-old）`);

    const newRoot = buildNew(oldVersion, newVersion);
    const feedDir = path.join(newRoot, 'release');
    const newSetup = path.join(feedDir, setupFileName(newVersion));
    const latestYmlPath = path.join(feedDir, 'latest.yml');
    for (const file of [newSetup, `${newSetup}.blockmap`, latestYmlPath]) {
      if (!fs.existsSync(file)) throw new Error(`新版构建缺少 ${path.basename(file)}`);
    }
    const latestYml = fs.readFileSync(latestYmlPath, 'utf8');
    const problems = validateLatestYml(latestYml, { version: newVersion, setupPath: newSetup });
    log(`latest.yml 核对：${problems.length === 0 ? '通过' : problems.join('；')}`);
    if (problems.length > 0) fail('latest.yml 与安装包不一致');
    const meta = parseLatestYml(latestYml);
    log(`latest.yml：version=${meta.version} path=${meta.path} files[0].url=${meta.files[0] ? meta.files[0].url : '(无)'}`);

    const installedExe = await installOld(oldSetup);
    const before = fileVersion(installedExe);
    log(`已安装旧版：${installedExe}（文件版本 ${before}）`);
    if (!before || !before.startsWith(oldVersion)) fail(`安装后的文件版本应为 ${oldVersion}，实际为 ${before}`);

    server = await createUpdaterFeedServer({ oldVersion, newVersion, feedDir });
    log(`本地更新源 ${server.feedUrl}；模拟 GitHub API ${server.baseUrl}`);
    pointInstalledAppAtFeed(path.dirname(installedExe), server.feedUrl);

    await scenarioCorrupted(installedExe, newVersion);
    const afterCorrupted = fileVersion(installedExe);
    if (!afterCorrupted || !afterCorrupted.startsWith(oldVersion)) {
      fail(`场景 A 之后已安装版本应仍为旧版 ${oldVersion}，实际为 ${afterCorrupted}`);
    } else {
      log(`场景 A 通过：校验失败后未安装，已安装版本仍为 ${afterCorrupted}`);
    }

    await scenarioUpdate(installedExe, newVersion);
    const afterInstall = await waitFor(
      () => {
        const version = fileVersion(installedExe);
        return version && version.startsWith(newVersion) ? version : null;
      },
      '安装器结束且已安装文件变为新版',
      600_000,
      3_000,
    );
    log(`安装器已完成：已安装文件版本 ${afterInstall}`);
    // 安装器收尾并（按 --force-run）拉起新版；等安装器进程退出、稍等片刻后关掉这些实例，再由测试重新拉起核对
    await waitFor(() => !isProcessRunning(setupFileName(newVersion)), '安装器进程结束', 300_000, 2_000).catch((err) => {
      log(`没等到安装器进程结束（${err.message}），继续按已安装文件判断`);
    });
    await sleep(5_000);
    await killStrayInstances();

    const { app, page } = await launchInstalled(installedExe, 'verify', server.baseUrl);
    try {
      const running = await app.evaluate(({ app: electronApp }) => electronApp.getVersion());
      await page.getByTestId('settings-open').click();
      await page.getByTestId('settings-dialog').waitFor({ timeout: 30_000 });
      const shown = (await page.getByTestId('settings-version').innerText()).trim();
      log(`重新拉起：app.getVersion()=${running}，设置面板显示 ${shown}`);
      if (running !== newVersion) fail(`重新拉起后的运行版本为 ${running}，应为 ${newVersion}`);
      if (shown !== newVersion) fail(`重新拉起后设置面板显示的版本为 ${shown}，应为 ${newVersion}`);
      // 已是新版：不再提示更新
      await page.getByTestId('update-check').click();
      await page.getByTestId('update-status').filter({ hasText: '已是最新版本' }).waitFor({ timeout: 30_000 });
      log('重新拉起后手动检查：已是最新版本');
    } finally {
      await app.close().catch(() => undefined);
    }
  } catch (err) {
    fail(err && err.message ? err.message : String(err));
  } finally {
    dumpDiagnostics();
    if (server) await server.close().catch(() => undefined);
    if (tmpRoot) fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
  log(failed ? 'FAIL：Windows 更新集成测试未通过' : 'PASS：校验失败不安装；正常更新可下载、安装并以新版重新运行');
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('[updater-integration] 未预期的异常：', err);
  process.exit(1);
});
