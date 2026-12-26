// Electron 主进程：加载本地 dist/index.html，开启上下文隔离与沙箱，禁止远程内容与新窗口。
// v0.4：更新检查只在主进程执行，走独立 session（GitHub HTTPS 白名单）；渲染层所在的默认 session 仍拦截一切非本地请求。
const { app, BrowserWindow, session, net, ipcMain, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const policy = require('./update-policy.cjs');
const updaterModule = require('./updater.cjs');

const INDEX = path.join(__dirname, '..', 'dist', 'index.html');
const LOG = '[starpact-updates]';

// 冒烟测试用：隔离的 userData 目录（不影响正常启动）
if (process.env.STARPACT_USER_DATA) {
  app.setPath('userData', process.env.STARPACT_USER_DATA);
}

// 测试专用回环覆盖：只有严格合法的值才生效，非法值忽略（生产仍只访问 GitHub HTTPS）
const testApiBase = policy.resolveTestApiBase(process.env.STARPACT_UPDATE_TEST_API_URL);
/** 测试模式：loopback（合法回环）/ ignored（非法值被忽略）/ unset（未设置）；只报状态，不打印原始值 */
function testMode() {
  if (testApiBase) return 'loopback';
  return process.env.STARPACT_UPDATE_TEST_API_URL ? 'ignored' : 'unset';
}

/** 仅供自动化测试：设置 STARPACT_UPDATE_LOG_FILE 时把更新日志同步追加到该文件（未设置时只写 stderr） */
const LOG_FILE = process.env.STARPACT_UPDATE_LOG_FILE ? path.resolve(process.env.STARPACT_UPDATE_LOG_FILE) : null;

function logUpdate(line) {
  const text = `${LOG} ${line}`;
  console.error(text);
  if (LOG_FILE) {
    try {
      fs.appendFileSync(LOG_FILE, `${text}\n`);
    } catch {
      // 测试日志写不进去不影响应用
    }
  }
}

function isLocal(url) {
  return url.startsWith('file://');
}

/** 日志里只写协议、主机与路径，不写查询串 */
function describeUrl(url) {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host}${u.pathname}`;
  } catch {
    return 'invalid';
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 390,
    minHeight: 600,
    show: false,
    backgroundColor: '#12123a',
    title: '星契牌局 Starpact',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  // 禁止新窗口
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // 禁止导航到非本地地址
  win.webContents.on('will-navigate', (event, url) => {
    if (!isLocal(url)) event.preventDefault();
  });
  win.webContents.on('will-redirect', (event, url) => {
    if (!isLocal(url)) event.preventDefault();
  });
  win.on('ready-to-show', () => win.show());
  win.loadFile(INDEX);
  return win;
}

/**
 * 主进程更新请求专用 session：更新检查与 electron-updater 的全部请求都走它，只放行 GitHub HTTPS 白名单（测试模式下额外放行严格合法的回环基址）。
 * electron-updater 6.8.11 的 autoUpdater.netSession 只读，固定使用 session.fromPartition('electron-updater', { cache: false })；
 * 这里必须用完全相同的分区名与选项才会拿到同一个 session 实例，白名单才对更新器生效。不要给 autoUpdater.netSession 赋值（严格模式下抛 TypeError）。
 */
function createUpdateSession() {
  const updateSession = session.fromPartition('electron-updater', { cache: false });
  updateSession.webRequest.onBeforeRequest((details, callback) => {
    const allowed = policy.isAllowedUpdateUrl(details.url, testApiBase);
    logUpdate(`${allowed ? 'allowed' : 'blocked'} ${describeUrl(details.url)}`);
    callback({ cancel: !allowed });
  });
  return updateSession;
}

/** GET GitHub Releases latest：返回 { ok, status, body } 或 { ok: false, code }，任何失败都转稳定错误码 */
function fetchLatestRelease(updateSession) {
  const url = policy.latestReleaseUrl(testApiBase);
  return new Promise((resolve) => {
    let req;
    try {
      req = net.request({ method: 'GET', url, session: updateSession, redirect: 'follow', useSessionCookies: false });
    } catch {
      resolve({ ok: false, code: 'INVALID_URL' });
      return;
    }
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      req.abort();
      finish({ ok: false, code: 'TIMEOUT' });
    }, policy.TIMEOUT_MS);
    req.setHeader('Accept', 'application/vnd.github+json');
    req.on('response', (res) => {
      const chunks = [];
      let size = 0;
      let overflowed = false;
      res.on('data', (chunk) => {
        if (overflowed) return;
        size += chunk.length;
        if (size > policy.MAX_BODY_BYTES) {
          overflowed = true;
          req.abort();
          finish({ ok: false, code: 'INVALID_RESPONSE' });
          return;
        }
        chunks.push(chunk);
      });
      res.on('aborted', () => finish({ ok: false, code: 'NETWORK_ERROR' }));
      res.on('error', () => finish({ ok: false, code: 'NETWORK_ERROR' }));
      res.on('end', () => {
        if (overflowed) return;
        const text = Buffer.concat(chunks).toString('utf8');
        let body = null;
        try {
          body = JSON.parse(text);
        } catch {
          body = null;
        }
        finish({ ok: true, status: res.statusCode, body });
      });
    });
    req.on('error', () => finish({ ok: false, code: 'NETWORK_ERROR' }));
    req.end();
  });
}

/** 窄 IPC：版本、检查、打开发布页；不接受渲染层传入任何地址做检查 */
function registerUpdateIpc(updateSession) {
  ipcMain.handle('updates:app-version', () => {
    // 页面一启动就会来取版本：在这里报一次测试模式，便于冒烟/诊断确认生效的是哪种模式
    logUpdate(`app-version testApiBase=${testMode()}`);
    return app.getVersion();
  });
  ipcMain.handle('updates:check-latest', () => fetchLatestRelease(updateSession));
  ipcMain.handle('updates:open-release-page', (_event, url) => {
    if (!policy.isReleasePageUrl(url)) return false;
    return shell.openExternal(url).then(
      () => true,
      () => false,
    );
  });
}

app.whenReady().then(() => {
  // 渲染层所在的默认 session：只允许加载本地文件，拦截一切远程请求（渲染层不能访问外网）
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isLocal(details.url) });
  });
  const updateSession = createUpdateSession();
  registerUpdateIpc(updateSession);
  // 系统语言：渲染层首次启动据此决定界面语言（用户在设置里选过语言后不再使用）
  ipcMain.handle('system-locale', () => app.getLocale());
  // 更新器（Windows / Linux 下载与安装）：只在用户点击后才动，网络同样走白名单 session
  const updater = updaterModule.createUpdater({
    updateSession,
    send: (channel, payload) => {
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed()) win.webContents.send(channel, payload);
      }
    },
    log: logUpdate,
  });
  updaterModule.registerUpdaterIpc(updater);
  logUpdate(
    `updater capability platform=${updater.capability.platform} autoInstall=${updater.capability.autoInstall} code=${updater.capability.code ?? 'none'}`,
  );
  logUpdate(`startup testApiBase=${testMode()} allowedHosts=${policy.GITHUB_HOSTS.length}`);
  if (!fs.existsSync(INDEX)) {
    // 没有构建产物时明确报错，而不是白屏
    throw new Error(`缺少构建产物 ${path.relative(process.cwd(), INDEX)}，请先运行 npm run build`);
  }
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
