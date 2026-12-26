// Electron 冒烟辅助：用隔离的 userData 目录启动解包后的应用，记录所有非本地请求，并读取主进程的更新日志文件。
import { _electron as electron } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** 解包应用的可执行文件路径（electron-builder --linux dir 产物） */
export function unpackedExecutable(root) {
  return path.join(root, 'release', 'linux-unpacked', 'starpact');
}

export function makeUserDataDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'starpact-smoke-'));
}

/**
 * 启动应用；返回 { app, page, external, requests, readMainLog }
 *   requests:    运行期间出现的全部请求
 *   external:    非 file:// 且不在 ignoreOrigins 内的请求（应为空）
 *   readMainLog(): 读主进程更新日志（[starpact-updates] 开头的行）；文件路径由 options.logFile 指定
 */
export async function launchApp(root, userDataDir, options = {}) {
  const external = [];
  const requests = [];
  const ignore = options.ignoreOrigins ?? [];
  const logFile = options.logFile ?? path.join(userDataDir, 'main-update.log');
  const app = await _launch(root, userDataDir, { ...options.env, STARPACT_UPDATE_LOG_FILE: logFile });
  app.context().on('request', (req) => {
    const url = req.url();
    requests.push(url);
    if (url.startsWith('file://')) return;
    if (ignore.some((origin) => url.startsWith(origin))) return;
    external.push(url);
  });
  const page = await app.firstWindow();
  const readMainLog = () => {
    try {
      return fs
        .readFileSync(logFile, 'utf8')
        .split(/\r?\n/)
        .filter((line) => line.includes('[starpact-updates]'))
        .map((line) => line.trim());
    } catch {
      return [];
    }
  };
  return { app, page, external, requests, readMainLog };
}

async function _launch(root, userDataDir, extraEnv = {}) {
  const executablePath = unpackedExecutable(root);
  if (!fs.existsSync(executablePath)) {
    throw new Error(`找不到解包后的应用 ${path.relative(root, executablePath)}，请先运行 npm run electron:build`);
  }
  return electron.launch({
    executablePath,
    args: [],
    env: { ...process.env, STARPACT_USER_DATA: userDataDir, ...extraEnv },
    timeout: 60_000,
  });
}

export { electron };
