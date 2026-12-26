'use strict';
// Electron 更新器接线（electron-updater）：更新检查仍走 GitHub API（任务 1），这里只负责 Windows / Linux 的下载、校验与安装。
// 纪律：只有用户在更新面板点击「下载更新」后才去读更新源并下载；只有用户确认「重启并安装」后才 quitAndInstall；
//       关闭 electron-updater 的自动下载与退出时自动安装；全部网络请求走与更新检查相同的白名单 session。
const { app, ipcMain } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const policy = require('./updater-policy.cjs');

function canWrite(file) {
  try {
    fs.accessSync(file, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function withTimeout(promise, ms, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Object.assign(new Error(`${label} timed out`), { code: 'ETIMEDOUT' })), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

/**
 * @param {object} deps
 * @param {Electron.Session} deps.updateSession 更新请求专用 session（GitHub HTTPS 白名单）
 * @param {(channel: string, payload: unknown) => void} deps.send 向渲染层推送状态
 * @param {(line: string) => void} deps.log 更新日志
 */
function createUpdater({ updateSession, send, log }) {
  const appImagePath = typeof process.env.APPIMAGE === 'string' ? process.env.APPIMAGE : '';
  const capability = policy.platformCapability({
    platform: process.platform,
    appImagePath,
    canWriteAppImage: appImagePath !== '' && canWrite(appImagePath),
  });
  Object.assign(capability, { platform: process.platform });
  let auto = null;
  let state = { ...policy.INITIAL_DOWNLOAD_STATE };
  const set = (next) => {
    state = next;
    send('updates:download-state', state);
  };
  const failWith = (code) => {
    set(policy.reduceDownload(state, { type: 'error', code }));
  };

  function ensure() {
    if (auto) return auto;
    const { autoUpdater } = require('electron-updater');
    // autoUpdater.netSession 只读（固定 session.fromPartition('electron-updater', { cache: false })），不能赋值；
    // 只核对它就是主进程挂了白名单的那个 session：不一致就宁可让下载失败，也不让更新器绕过白名单联网
    if (autoUpdater.netSession !== updateSession) {
      throw new Error('electron-updater netSession is not the allowlisted update session');
    }
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.autoRunAppAfterInstall = true;
    autoUpdater.allowPrerelease = false;
    autoUpdater.allowDowngrade = false;
    autoUpdater.logger = {
      info: (message) => log(`eu ${String(message)}`),
      warn: (message) => log(`eu warn ${String(message)}`),
      error: (message) => log(`eu error ${String(message)}`),
    };
    autoUpdater.on('download-progress', (info) => set(policy.reduceDownload(state, { type: 'progress', percent: info && info.percent })));
    // 必须挂 error 监听（EventEmitter 无监听时会抛出）；状态由下面 promise 的失败路径统一处理
    autoUpdater.on('error', (err) => log(`eu error event code=${policy.mapUpdaterError(err)}`));
    auto = autoUpdater;
    return auto;
  }

  /** electron-updater 的待安装缓存目录：校验或下载失败后清掉，避免留下半成品 */
  function pendingDir() {
    let cachePath = null;
    try {
      cachePath = app.getPath('cache');
    } catch {
      cachePath = null;
    }
    let cacheDirName = null;
    try {
      cacheDirName = policy.readUpdaterCacheDirName(fs.readFileSync(path.join(process.resourcesPath, 'app-update.yml'), 'utf8'));
    } catch {
      cacheDirName = null;
    }
    return policy.pendingCacheDir({ cachePath, userDataPath: app.getPath('userData'), updaterCacheDirName: cacheDirName });
  }

  async function clearCache() {
    try {
      const dir = pendingDir();
      await fs.promises.rm(dir, { recursive: true, force: true });
      log(`cache cleared ${path.basename(path.dirname(dir))}/${path.basename(dir)}`);
    } catch (err) {
      log(`cache clear failed ${err && err.code ? err.code : String(err)}`);
    }
  }

  return {
    capability,
    getState: () => state,
    reset() {
      if (policy.isBusy(state)) return;
      set(policy.reduceDownload(state, { type: 'reset' }));
    },
    /** 用户点击「下载更新」：读更新源 → 核对版本与检查结果一致 → 下载（内置 SHA-512 校验） */
    async download(expectedVersion) {
      if (!capability.autoInstall) return { ok: false, code: capability.code };
      if (policy.isBusy(state)) return { ok: false, code: null };
      const expected = policy.normalizeVersion(expectedVersion);
      // 之前针对另一个版本的下载结果/错误：先清掉，再为当前版本开始
      if (state.version && !policy.versionsMatch(state.version, expected)) {
        set(policy.reduceDownload(state, { type: 'reset' }));
      }
      set(policy.reduceDownload(state, { type: 'checking' }));
      log(`download start expected=${expected}`);
      try {
        const updater = ensure();
        const result = await withTimeout(updater.checkForUpdates(), policy.FEED_TIMEOUT_MS, 'feed');
        if (!result || !result.isUpdateAvailable) {
          await clearCache();
          failWith('UPDATE_NOT_AVAILABLE');
          log('download aborted: update not available on feed');
          return { ok: false, code: 'UPDATE_NOT_AVAILABLE' };
        }
        const feedVersion = result.updateInfo && result.updateInfo.version;
        set(policy.reduceDownload(state, { type: 'available', version: feedVersion }));
        if (!policy.versionsMatch(expected, feedVersion)) {
          await clearCache();
          failWith('VERSION_MISMATCH');
          log(`download aborted: version mismatch feed=${policy.normalizeVersion(feedVersion)}`);
          return { ok: false, code: 'VERSION_MISMATCH' };
        }
        await withTimeout(updater.downloadUpdate(), policy.DOWNLOAD_TIMEOUT_MS, 'download');
        set(policy.reduceDownload(state, { type: 'downloaded', version: feedVersion }));
        log('downloaded');
        return { ok: true };
      } catch (err) {
        const code = policy.mapUpdaterError(err);
        await clearCache();
        failWith(code);
        log(`download failed code=${code}`);
        return { ok: false, code };
      }
    },
    /** 用户确认「重启并安装」：只在已下载完成时执行 */
    install() {
      if (state.phase !== 'downloaded') return { ok: false, code: 'INSTALL_FAILED' };
      set(policy.reduceDownload(state, { type: 'installing' }));
      log('install quitAndInstall');
      setImmediate(() => {
        try {
          ensure().quitAndInstall();
        } catch (err) {
          failWith('INSTALL_FAILED');
          log(`install failed ${String(err && err.message ? err.message : err)}`);
        }
      });
      return { ok: true };
    },
  };
}

/** 注册窄 IPC：能力查询、下载、安装 */
function registerUpdaterIpc(updater) {
  ipcMain.handle('updates:capabilities', () => updater.capability);
  ipcMain.handle('updates:download', (_event, expectedVersion) => updater.download(typeof expectedVersion === 'string' ? expectedVersion : ''));
  ipcMain.handle('updates:install', () => updater.install());
}

module.exports = { createUpdater, registerUpdaterIpc };
