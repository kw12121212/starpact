#!/usr/bin/env node
// Electron 冒烟：构建解包应用 → 启动 → 标题可见 → 设置与更新检查 → 开新局 → 选盲 → 出牌 → 切静音 → 退出 → 重启 → 「继续」恢复同一存档且静音设置保留。
// v0.4：更新检查只在主进程执行并用本地回环 stub 验证（不访问真实外网）；渲染层的非本地请求仍被拦截；测试专用地址的非法值被忽略。
// 回归：Linux 解包应用以 APPIMAGE 指向可写临时文件运行时，点「下载更新」后 electron-updater 必须经主进程白名单 session 向回环更新源发出 feed 请求。
// v0.4 i18n：首次启动跟随系统语言（冒烟固定用 zh_CN 环境启动主进程 app.getLocale()）；标题页设置里切 English 后界面与已显示的更新入口立即重绘，
//            切回简体中文继续原流程；第 3 次启动切到 English 后，第 4 次在 C.UTF-8 宿主语言下重启仍保持 English（已保存的选择优先于系统语言）。
// Linux 无 DISPLAY 时自动用 xvfb-run 承载；任一步失败输出原因并以非零退出码结束。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchApp, makeUserDataDir, unpackedExecutable } from '../tests/electron/launcher.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const LATEST_PATH = '/repos/kw12121212/starpact/releases/latest';
/** 渲染层故意请求的外域：应被主进程拦截（.example 是保留的测试域名，不会解析到真实主机） */
const PROBE_URL = 'https://renderer-blocked.example/ping';
const STUB_VERSION = '99.0.0';
/** 让主进程 app.getLocale() 报 zh-CN：既有中文断言不随宿主语言漂移 */
const ZH_LOCALE_ENV = { LANG: 'zh_CN.UTF-8', LC_ALL: 'zh_CN.UTF-8' };

/** 当前界面语言与页面标题必须与给定语言一致 */
async function expectLocale(page, locale, titleH1) {
  const lang = await page.evaluate(() => document.documentElement.lang);
  if (lang !== locale) fail(`document.lang 应为 ${locale}，实际：${lang}`);
  const title = await page.evaluate(() => document.title);
  if (locale === 'en' ? title !== 'Starpact' : title !== '星契牌局 Starpact') fail(`页面标题未随语言更新：${title}`);
  const h1 = (await page.locator('h1').first().innerText()).trim();
  if (h1 !== titleH1) fail(`标题应为「${titleH1}」，实际：「${h1}」`);
}

// 无显示环境：用 xvfb-run 重新拉起自己（只包一次）
if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.STARPACT_XVFB) {
  const r = spawnSync('xvfb-run', ['-a', process.execPath, fileURLToPath(import.meta.url)], {
    stdio: 'inherit',
    cwd: ROOT,
    env: { ...process.env, STARPACT_XVFB: '1' },
  });
  process.exit(r.status ?? 1);
}

const fail = (msg) => {
  console.error(`[electron-smoke] FAIL: ${msg}`);
  process.exit(1);
};

async function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: ROOT, shell: !!process.platform.match(/win32/) });
  if (r.status !== 0) fail(`${cmd} ${args.join(' ')} 退出码 ${r.status}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate, label, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await sleep(50);
  }
  fail(`等待超时：${label}`);
}

/** 本地回环 stub：充当 GitHub Releases latest 与 generic 更新源（/feed/），分别记录收到的请求 */
function startStub() {
  const requests = [];
  /** electron-updater 向回环更新源发出的请求（/feed/…） */
  const feedRequests = [];
  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url.startsWith('/feed/')) {
      feedRequests.push({ method: req.method, url: req.url });
      // 回归只需要「请求确实到达并经过主进程白名单」：更新源不提供 latest-linux.yml，electron-updater 以 404 结束即可
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
      return;
    }
    requests.push({ method: req.method, url: req.url, headers: req.headers });
    if (req.method === 'GET' && req.url.startsWith(LATEST_PATH)) {
      const body = JSON.stringify({
        tag_name: `v${STUB_VERSION}`,
        name: `Starpact v${STUB_VERSION}`,
        body: '## 冒烟测试更新\n\n- **仅用于** `Electron 冒烟`',
        html_url: 'https://github.com/kw12121212/starpact/releases/tag/v' + STUB_VERSION,
        published_at: '2026-12-26T12:00:00Z',
        draft: false,
        prerelease: false,
      });
      res.writeHead(200, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) });
      res.end(body);
      return;
    }
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({ server, port, base: `http://127.0.0.1:${port}`, requests, feedRequests });
    });
  });
}

async function readState(page) {
  return {
    score: await page.getByTestId('score-total').innerText(),
    hands: await page.getByTestId('hands-left').innerText(),
    seed: await page.getByTestId('seed').innerText(),
    hand: await page.locator('[data-testid^="card-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid'))),
  };
}

/** 设置面板里的公共断言：当前版本来自主进程 app.getVersion()，Web 的刷新按钮不出现 */
async function expectDesktopSettings(page) {
  const version = (await page.getByTestId('settings-version').innerText()).trim();
  if (version !== VERSION) fail(`设置面板显示的当前版本为「${version}」，应为 package.json 的 ${VERSION}`);
  if ((await page.getByTestId('update-reload').count()) !== 0) fail('Electron 下不应出现 Web 的「刷新页面」按钮');
  if ((await page.getByTestId('update-open-page').count()) !== 1) fail('发现新版本时应有「打开发布页」按钮');
}

let stub = null;
try {
  console.log('[electron-smoke] 构建解包应用（npm run build && electron-builder --linux dir --publish never）');
  await run('npm', ['run', 'build']);
  await run('npx', ['electron-builder', '--linux', 'dir', '--config', 'electron-builder.yml', '--publish', 'never']);
  if (!fs.existsSync(unpackedExecutable(ROOT))) fail('release/linux-unpacked 下没有可执行文件');

  stub = await startStub();
  const userDataDir = makeUserDataDir();
  const SEED = 'SMOKE42';

  // ── 第一次启动：合法的回环测试地址 ──────────────────────────────────────────
  let { app, page, external, readMainLog } = await launchApp(ROOT, userDataDir, {
    env: { ...ZH_LOCALE_ENV, STARPACT_UPDATE_TEST_API_URL: stub.base },
    ignoreOrigins: [stub.base, 'https://renderer-blocked.example'],
  });
  await page.getByTestId('title-screen').waitFor({ timeout: 30_000 });
  if (!(await page.getByTestId('logo-art').isVisible())) fail('标题页主视觉不可见');
  await expectLocale(page, 'zh-CN', '星契牌局');
  console.log('[electron-smoke] 标题页可见');
  await waitFor(() => readMainLog().some((line) => line.includes('testApiBase=loopback')), '主进程报告已进入回环测试模式', 10_000);

  // 自动检查：主进程经白名单访问回环 stub，面板显示发现新版本
  await page.getByTestId('update-banner').waitFor({ timeout: 20_000 }).catch(() => undefined);
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-dialog').waitFor();
  await expectDesktopSettings(page);
  if ((await page.getByTestId('update-auto-toggle').getAttribute('aria-pressed')) !== 'true') fail('自动检查开关默认应为开启');
  await page.getByTestId('update-available').waitFor({ timeout: 20_000 });
  if ((await page.getByTestId('update-available').getAttribute('data-version')) !== STUB_VERSION) fail('更新面板未显示 stub 给出的新版本');
  if (!(await page.getByTestId('update-status').innerText()).includes(STUB_VERSION)) fail('更新状态行未显示新版本');
  if (!(await page.getByTestId('update-notes').innerText()).includes('冒烟测试更新')) fail('更新日志未显示');
  console.log(`[electron-smoke] 主进程经白名单完成更新检查：发现新版本 ${STUB_VERSION}`);
  // 解包目录运行（不是真实 AppImage）：只说明原因并保留发布页，不提供应用内下载/安装（更新器全程未被触碰）
  const reason = page.getByTestId('update-download-unavailable');
  await reason.waitFor({ timeout: 10_000 });
  if ((await reason.getAttribute('data-code')) !== 'NOT_APPIMAGE') fail(`解包目录运行应判定为 NOT_APPIMAGE，实际：${await reason.getAttribute('data-code')}`);
  if (!(await reason.innerText()).includes('不支持应用内安装')) fail('应提示当前运行方式不支持应用内安装');
  for (const id of ['update-download', 'update-install', 'update-actions', 'update-progress']) {
    if ((await page.getByTestId(id).count()) !== 0) fail(`解包目录运行不应出现 ${id}`);
  }
  await page.getByTestId('settings-close').click();

  // 渲染层自己请求外域：仍被拦截
  const probeFailed = page.waitForEvent('requestfailed', { predicate: (r) => r.url() === PROBE_URL, timeout: 15_000 });
  const probe = await page.evaluate((url) => fetch(url, { mode: 'cors' }).then(() => 'resolved', () => 'blocked'), PROBE_URL);
  const failed = await probeFailed.catch(() => null);
  if (probe !== 'blocked') fail(`渲染层的外域请求没有被拦截（${probe}）`);
  if (!failed || !/BLOCKED/i.test(failed.failure()?.errorText ?? '')) fail(`渲染层外域请求应被主进程取消，实际错误：${failed?.failure()?.errorText ?? '无'}`);

  // 第一次启动只应有一次自动检查，且请求形状正确、不带凭据
  if (stub.requests.length !== 1) fail(`回环 stub 应收到 1 次请求，实际 ${stub.requests.length}`);
  const req = stub.requests[0];
  if (req.method !== 'GET' || req.url !== LATEST_PATH) fail(`更新检查请求形状不对：${req.method} ${req.url}`);
  if (req.headers.authorization) fail('更新检查不应携带 Authorization');
  if (!String(req.headers.accept ?? '').includes('application/vnd.github+json')) fail(`更新检查应带 GitHub 的 Accept 头，实际：${req.headers.accept}`);
  const mainLog = readMainLog();
  if (!mainLog.some((line) => line.includes(`allowed ${stub.base}${LATEST_PATH}`))) fail(`主进程日志没有放行回环检查地址：${mainLog.join(' | ')}`);
  if (!mainLog.some((line) => line.includes('updater capability platform=linux autoInstall=false code=NOT_APPIMAGE'))) {
    fail(`主进程未报告更新器能力：${mainLog.join(' | ')}`);
  }
  if (mainLog.some((line) => /\] (download |downloaded|install |eu )/.test(line))) {
    fail(`冒烟期间更新器被触发（应禁止静默下载/安装）：${mainLog.join(' | ')}`);
  }
  if (mainLog.some((line) => /api\.github\.com|github\.com\//.test(line))) fail(`冒烟期间主进程访问了真实 GitHub：${mainLog.join(' | ')}`);
  if (mainLog.some((line) => line.startsWith('[starpact-updates] blocked'))) fail(`出现被拦截的主进程更新请求：${mainLog.join(' | ')}`);
  console.log(`[electron-smoke] 渲染层外域请求仍被拦截；主进程更新日志 ${mainLog.length} 行，均为白名单放行`);

  // v0.4 i18n：设置里切到 English → 设置面板、标题页、已显示的更新入口、document.lang 与页面标题立即重绘；再切回简体中文
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-dialog').waitFor();
  if ((await page.getByTestId('language-select').getAttribute('data-following-system')) !== 'true') fail('首次启动应跟随系统语言');
  await page.getByTestId('language-select').selectOption('en');
  await page.waitForFunction(() => document.documentElement.lang === 'en', null, { timeout: 5_000 });
  if ((await page.locator('[data-testid="settings-dialog"] h2').innerText()).trim() !== 'Settings & Updates') fail('切换后设置面板标题应为英文');
  if ((await page.getByTestId('update-check').innerText()).trim() !== 'Check for updates') fail('切换后「检查更新」按钮未重绘为英文');
  // v0.9 按钮文字规范（v09-button-text-layout）：update-auto-toggle 英文定稿 Auto update check: on（原 Automatic update check: on）
  if ((await page.getByTestId('update-auto-toggle').innerText()).trim() !== 'Auto update check: on') fail('切换后自动检查开关文案未重绘为英文');
  if ((await page.getByTestId('language-select').getAttribute('data-following-system')) !== 'false') fail('选择语言后应不再跟随系统');
  await page.getByTestId('settings-close').click();
  await expectLocale(page, 'en', 'Starpact');
  if ((await page.getByTestId('new-run').innerText()).trim() !== 'New Game') fail('切换后标题页按钮未重绘为英文');
  if ((await page.getByTestId('update-banner').innerText()).trim() !== 'New version 99.0.0 · View') fail('已显示的更新入口未重绘为英文');
  const englishSettings = await page.evaluate(() => JSON.parse(localStorage.getItem('starpact:settings:v1') ?? '{}'));
  if (englishSettings.locale !== 'en') fail(`切换语言应写入 settings 的 locale：${JSON.stringify(englishSettings)}`);
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-dialog').waitFor();
  await page.getByTestId('language-select').selectOption('zh-CN');
  await page.waitForFunction(() => document.documentElement.lang === 'zh-CN', null, { timeout: 5_000 });
  if ((await page.locator('[data-testid="settings-dialog"] h2').innerText()).trim() !== '设置与更新') fail('切回中文后设置面板标题未重绘');
  await page.getByTestId('settings-close').click();
  await expectLocale(page, 'zh-CN', '星契牌局');
  if ((await page.getByTestId('update-banner').innerText()).trim() !== '发现新版本 99.0.0 · 查看') fail('切回中文后更新入口未重绘');
  console.log('[electron-smoke] 切 English 后设置面板、标题页、更新入口、document.lang 与标题立即重绘；切回简体中文同样即时生效');

  // 关闭自动检查（持久化到设置，独立于存档）
  await page.getByTestId('settings-open').click();
  await page.getByTestId('update-auto-toggle').click();
  if ((await page.getByTestId('update-auto-toggle').getAttribute('aria-pressed')) !== 'false') fail('关闭自动检查后开关状态未变');
  await page.getByTestId('settings-close').click();

  // 原有流程：开新局并出一张牌
  // v05-ux-polish：自定义种子默认收起，先展开再填
  await page.getByTestId('seed-toggle').click();
  await page.getByTestId('seed-input').fill(SEED);
  await page.getByTestId('new-run').click();
  // v0.8（V8-14 方案 B）：新游戏先进入牌组/难度选择面板，确认后才开始新局（与 tests/e2e/helpers.ts 一致）
  await page.getByTestId('run-options-dialog').waitFor();
  await page.getByTestId('run-options-confirm').click();
  await page.getByTestId('blind-select-screen').waitFor();
  await page.getByTestId('blind-start').click();
  await page.getByTestId('round-screen').waitFor();
  await page.locator('[data-testid^="card-"]').first().click();
  await page.getByTestId('play-hand').click();
  await page.getByTestId('last-score').waitFor({ state: 'visible' });
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="last-score"]');
    return el && el.textContent && el.textContent.trim().length > 0;
  });
  const before = await readState(page);
  console.log(`[electron-smoke] 出牌后：分数 ${before.score}，出牌 ${before.hands}，${before.seed}`);
  if (external.length > 0) fail(`出现非本地请求：${external.join(', ')}`);
  // v0.3：主存档为 v3；静音设置独立持久化
  const saved = await page.evaluate(() => localStorage.getItem('starpact:save:v3'));
  if (!saved || JSON.parse(saved).version !== 3) fail('主存档不是 version 3');
  await page.getByTestId('mute-toggle').click();
  if ((await page.getByTestId('mute-toggle').getAttribute('aria-pressed')) !== 'true') fail('静音开关点击后未变为静音');
  if ((await page.evaluate(() => localStorage.getItem('starpact:save:v3'))) !== saved) fail('切换静音改动了存档');
  const settingsAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('starpact:settings:v1') ?? '{}'));
  if (settingsAfter.autoUpdateCheck !== false || settingsAfter.muted !== true) fail(`设置未同时保留静音与更新开关：${JSON.stringify(settingsAfter)}`);
  console.log('[electron-smoke] 已切换静音，存档为 version 3，设置保留静音与更新开关');
  await app.close();

  // ── 第二次启动：测试地址为非法值（应被忽略），自动检查已关闭 ─────────────
  ({ app, page, external, readMainLog } = await launchApp(ROOT, userDataDir, { env: { STARPACT_UPDATE_TEST_API_URL: 'http://evil.example:8080' } }));
  await page.getByTestId('title-screen').waitFor({ timeout: 30_000 });
  await waitFor(() => readMainLog().some((line) => line.includes('testApiBase=ignored')), '主进程报告非法的测试地址已忽略', 10_000);
  // v0.4 i18n：这次启动不带 zh 环境变量（宿主 C.UTF-8 → app.getLocale 非 zh），已保存的简体中文选择仍优先于系统语言
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-dialog').waitFor();
  if ((await page.getByTestId('update-auto-toggle').getAttribute('aria-pressed')) !== 'false') fail('重启后自动检查开关应保持关闭');
  await expectDesktopSettings(page);
  if ((await page.getByTestId('language-select').inputValue()) !== 'zh-CN') fail('重启后语言选择应保持简体中文');
  await page.getByTestId('settings-close').click();
  await expectLocale(page, 'zh-CN', '星契牌局');
  await sleep(800);
  if (stub.requests.length !== 1) fail(`自动检查关闭后不应再请求，stub 请求数为 ${stub.requests.length}`);
  if (external.length > 0) fail(`重启后出现非本地请求：${external.join(', ')}`);
  console.log('[electron-smoke] 重启：非法测试地址已忽略，自动检查保持关闭，无任何外部请求，已知更新入口仍在');
  if (!(await page.getByTestId('continue-run').isVisible())) fail('重启后没有出现「继续」');
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
  const after = await readState(page);
  if (JSON.stringify(before) !== JSON.stringify(after)) {
    fail(`重启前后状态不一致：${JSON.stringify({ before, after })}`);
  }
  if (external.length > 0) fail(`继续游戏后出现非本地请求：${external.join(', ')}`);
  if ((await page.getByTestId('mute-toggle').getAttribute('aria-pressed')) !== 'true') fail('重启后静音设置未保留');
  console.log(`[electron-smoke] 重启后继续：分数 ${after.score}，出牌 ${after.hands}，手牌 ${after.hand.length} 张，与退出前一致；静音设置已保留`);
  await app.close();

  // ── 第三次启动：重新开启自动检查并手动检查，仍只走回环 ──────────────────
  ({ app, page, external, readMainLog } = await launchApp(ROOT, userDataDir, {
    env: { ...ZH_LOCALE_ENV, STARPACT_UPDATE_TEST_API_URL: stub.base },
    ignoreOrigins: [stub.base],
  }));
  await page.getByTestId('title-screen').waitFor({ timeout: 30_000 });
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-dialog').waitFor();
  await page.getByTestId('update-auto-toggle').click();
  if ((await page.getByTestId('update-auto-toggle').getAttribute('aria-pressed')) !== 'true') fail('重新开启自动检查失败');
  await page.getByTestId('update-check').click();
  await waitFor(() => stub.requests.length >= 2, '手动检查应到达回环 stub');
  await page.waitForFunction((v) => document.querySelector('[data-testid="update-available"]')?.getAttribute('data-version') === v, STUB_VERSION, { timeout: 15_000 });
  const lastChecked = await page.getByTestId('update-last-checked').innerText();
  if (!lastChecked.includes('上次检查：')) fail(`未显示上次检查时间：${lastChecked}`);
  if (external.length > 0) fail(`手动检查期间出现非本地请求：${external.join(', ')}`);
  if (readMainLog().some((line) => /api\.github\.com|github\.com\//.test(line))) fail('手动检查期间主进程访问了真实 GitHub');
  console.log(`[electron-smoke] 手动检查经主进程白名单到达回环 stub（共 ${stub.requests.length} 次请求），未访问真实外网`);
  // v0.4 i18n：切到 English，已显示的「上次检查」与按钮立即重绘；存档不变；保留 English 给下一次启动
  const saveBeforeSwitch = await page.evaluate(() => localStorage.getItem('starpact:save:v3'));
  // 时间按语言本地化（zh 2026/12/27 04:52:01 · en 12/27/2026, 04:52:01）：比较时分秒与年月日数字集合
  const clockOf = (s) => /\d{2}:\d{2}:\d{2}/.exec(s)?.[0];
  const datePartsOf = (s) => s.replace(clockOf(s) ?? '', '').split(/\D+/).filter(Boolean).map(Number).sort().join('-');
  await page.getByTestId('language-select').selectOption('en');
  await page.waitForFunction(() => document.documentElement.lang === 'en', null, { timeout: 5_000 });
  const lastCheckedEn = (await page.getByTestId('update-last-checked').innerText()).trim();
  if (!lastCheckedEn.startsWith('Last checked:') || clockOf(lastCheckedEn) !== clockOf(lastChecked) || datePartsOf(lastCheckedEn) !== datePartsOf(lastChecked)) {
    fail(`切换后「上次检查」未重绘为英文：${lastCheckedEn}`);
  }
  if ((await page.getByTestId('update-check').innerText()).trim() !== 'Check for updates') fail('切换后「检查更新」按钮未重绘为英文');
  if ((await page.evaluate(() => localStorage.getItem('starpact:save:v3'))) !== saveBeforeSwitch) fail('切换语言改动了存档');
  await page.getByTestId('settings-close').click();
  await expectLocale(page, 'en', 'Starpact');
  console.log(`[electron-smoke] 切 English：已显示的「上次检查」与按钮立即重绘（${lastCheckedEn}），存档未变`);
  await app.close();

  // ── 第四次启动（回归）：APPIMAGE 指向可写的临时文件，让能力判定为「可应用内安装」，再点「下载更新」。
  //    electron-updater 必须经主进程挂了白名单的那个 session 向回环更新源发出 feed 请求。
  //    （曾因对只读的 autoUpdater.netSession 赋值而在发请求前就失败，本机此前抓不到）──────────────────
  const appImageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'starpact-smoke-appimage-'));
  const appImage = path.join(appImageDir, 'Starpact.AppImage');
  fs.writeFileSync(appImage, '#!/bin/sh\n# 冒烟用的占位 AppImage（只用于能力判定，不会被执行）\n');
  fs.chmodSync(appImage, 0o755);
  const appUpdateYml = path.join(ROOT, 'release', 'linux-unpacked', 'resources', 'app-update.yml');
  const originalAppUpdateYml = fs.readFileSync(appUpdateYml, 'utf8');
  const cacheDirName = /updaterCacheDirName:[ \t]*(\S+)/.exec(originalAppUpdateYml);
  let appStderr = '';
  try {
    // 只改测试用的解包目录（构建产物，不入库）：更新源指向本地回环
    fs.writeFileSync(
      appUpdateYml,
      ['provider: generic', `url: ${stub.base}/feed`, `updaterCacheDirName: ${cacheDirName ? cacheDirName[1] : 'starpact-updater'}`].join('\n') + '\n',
    );
    const userDataDir4 = makeUserDataDir();
    ({ app, page, external, readMainLog } = await launchApp(ROOT, userDataDir4, {
      env: { ...ZH_LOCALE_ENV, STARPACT_UPDATE_TEST_API_URL: stub.base, APPIMAGE: appImage },
      ignoreOrigins: [stub.base],
    }));
    app.process().stderr.on('data', (chunk) => {
      appStderr += String(chunk);
    });
    await page.getByTestId('title-screen').waitFor({ timeout: 30_000 });
    await expectLocale(page, 'zh-CN', '星契牌局');
    await waitFor(
      () => readMainLog().some((line) => line.includes('updater capability platform=linux autoInstall=true code=none')),
      '主进程报告更新器能力为可应用内安装',
      10_000,
    );
    await page.getByTestId('settings-open').click();
    await page.getByTestId('settings-dialog').waitFor();
    await page.getByTestId('update-available').waitFor({ timeout: 20_000 });
    await page.getByTestId('update-download').click();
    await waitFor(() => stub.feedRequests.length >= 1, 'electron-updater 应经主进程 session 向回环更新源发出 feed 请求', 30_000);
    // 回环更新源回 404：这一轮下载以错误结束即可，不应出现安装按钮
    await page.getByTestId('update-download-error').waitFor({ timeout: 30_000 });
    const feedLog = readMainLog();
    if (!stub.feedRequests.some((r) => r.url.startsWith('/feed/latest-linux.yml'))) {
      fail(`回环更新源没有收到 latest-linux.yml 请求，实际：${JSON.stringify(stub.feedRequests)}`);
    }
    if (!feedLog.some((line) => line.includes(`allowed ${stub.base}/feed/latest-linux.yml`))) {
      fail(`feed 请求没有经过主进程白名单 session：${feedLog.join(' | ')}`);
    }
    if (!feedLog.some((line) => /\] eu /.test(line))) fail(`更新器的日志器没有生效（ensure() 没走完配置）：${feedLog.join(' | ')}`);
    if (!feedLog.some((line) => line.includes(`download start expected=${STUB_VERSION}`))) fail(`主进程没有开始下载：${feedLog.join(' | ')}`);
    if (feedLog.some((line) => /\] downloaded|\] install /.test(line))) fail(`回归期间不应下载完成或安装：${feedLog.join(' | ')}`);
    if (/TypeError|netSession/.test(appStderr) || feedLog.some((line) => /TypeError|netSession/.test(line))) {
      fail(`出现 netSession / TypeError：${appStderr.slice(-800)} | ${feedLog.join(' | ')}`);
    }
    if (external.length > 0) fail(`回归期间出现非本地请求：${external.join(', ')}`);
    if (feedLog.some((line) => /api\.github\.com|github\.com\//.test(line))) fail('回归期间主进程访问了真实 GitHub');
    if ((await page.getByTestId('update-install').count()) !== 0) fail('更新源回 404 时不应出现「重启并安装」');
    console.log(
      `[electron-smoke] APPIMAGE 回归：点「下载更新」后 electron-updater 经主进程白名单 session 请求了回环更新源（${stub.feedRequests
        .map((r) => r.url.split('?')[0])
        .join('、')}），以 404 结束，无 netSession TypeError`,
    );
    await app.close();
    fs.rmSync(userDataDir4, { recursive: true, force: true });
  } finally {
    await app?.close().catch(() => undefined);
    fs.writeFileSync(appUpdateYml, originalAppUpdateYml);
    fs.rmSync(appImageDir, { recursive: true, force: true });
  }

  // ── 第五次启动（i18n）：复用第一个 userData（第 3 次启动末尾已切成 English），不带 zh 环境变量 → 重启保持 English，对局存档原样
  ({ app, page, external, readMainLog } = await launchApp(ROOT, userDataDir, { env: { STARPACT_UPDATE_TEST_API_URL: 'http://evil.example:8080' } }));
  await page.getByTestId('title-screen').waitFor({ timeout: 30_000 });
  await expectLocale(page, 'en', 'Starpact');
  if ((await page.getByTestId('settings-open').innerText()).trim() !== 'Settings') fail('重启后标题页按钮应为英文');
  // v05-ux-polish：继续按钮带进度副行（底注 · 阶段 · 星币），只要求主行是英文 Continue
  if (!(await page.getByTestId('continue-run').innerText()).trim().startsWith('Continue')) fail('重启后英文标题页应有「Continue」');
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
  // v0.9 按钮文字规范：play-hand 英文定稿 Play（原 Play Hand）
  if ((await page.getByTestId('play-hand').innerText()).trim() !== 'Play') fail('重启后对局页应为英文');
  const afterSwitch = await readState(page);
  // seed 标签随语言变化（种子 → Seed），只比较分数、出牌次数与手牌
  if (afterSwitch.score !== before.score || afterSwitch.hands !== before.hands || JSON.stringify(afterSwitch.hand) !== JSON.stringify(before.hand)) {
    fail(`切语言并重启前后状态不一致：${JSON.stringify({ before, afterSwitch })}`);
  }
  if (afterSwitch.seed !== `Seed ${SEED}`) fail(`重启后种子标签应为英文：${afterSwitch.seed}`);
  if (external.length > 0) fail(`重启后出现非本地请求：${external.join(', ')}`);
  console.log(`[electron-smoke] 重启（宿主 C.UTF-8）保持 English：标题页与对局页为英文，分数 ${afterSwitch.score}，出牌 ${afterSwitch.hands}，与切语言前一致`);
  await app.close();

  fs.rmSync(userDataDir, { recursive: true, force: true });
  console.log('[electron-smoke] PASS');
  process.exit(0);
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
} finally {
  stub?.server.close();
}
