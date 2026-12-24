// Electron 冒烟辅助：用隔离的 userData 目录启动解包后的应用，并记录所有非本地请求。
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
 * 启动应用；返回 { app, page, external }
 *   external: 运行期间出现的非 file:// 请求（应为空）
 */
export async function launchApp(root, userDataDir) {
  const external = [];
  const app = await _launch(root, userDataDir);
  app.context().on('request', (req) => {
    if (!req.url().startsWith('file://')) external.push(req.url());
  });
  const page = await app.firstWindow();
  return { app, page, external };
}

async function _launch(root, userDataDir) {
  const executablePath = unpackedExecutable(root);
  if (!fs.existsSync(executablePath)) {
    throw new Error(`找不到解包后的应用 ${path.relative(root, executablePath)}，请先运行 npm run electron:build`);
  }
  return electron.launch({
    executablePath,
    args: [],
    env: { ...process.env, STARPACT_USER_DATA: userDataDir },
    timeout: 60_000,
  });
}

export { electron };
