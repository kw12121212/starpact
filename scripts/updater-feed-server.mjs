// Windows 更新集成测试用的本地回环更新源（纯 Node、无第三方依赖，可单测）。
//  - 模拟 GitHub Releases latest：应用以 STARPACT_UPDATE_TEST_API_URL 指向这里做更新检查；
//  - 提供更新源目录里的 latest.yml、安装包与 blockmap：测试把安装目录的 app-update.yml 改指这里（generic provider），
//    electron-updater 从这里下载并校验 SHA-512；
//  - 可把安装包内容改坏（长度不变），用来验证校验失败时不会安装。
// 只监听 127.0.0.1，不访问任何外网，不读取任何密钥。
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

export const OWNER = 'kw12121212';
export const REPO = 'starpact';
export const RELEASES_LATEST_PATH = `/repos/${OWNER}/${REPO}/releases/latest`;
export const FEED_PREFIX = '/feed/';
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** 版本号的 patch 位 +1（只接受 x.y.z，允许前导 v） */
export function bumpPatch(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(version).trim().replace(/^v/, ''));
  if (!m) throw new Error(`unrecognized version: ${version}`);
  return `${m[1]}.${m[2]}.${Number(m[3]) + 1}`;
}

/** Windows 安装包的产物名（与 electron-builder.yml 的 nsis.artifactName 一致） */
export function setupFileName(version) {
  return `Starpact-${version}-windows-x64-setup.exe`;
}

/** 文件的 SHA-512，按 latest.yml 的写法输出 base64 */
export function sha512Base64(bytes) {
  return crypto.createHash('sha512').update(bytes).digest('base64');
}

/**
 * 解析 electron-builder 生成的 latest.yml。文件很小，只取用得到的键，不引入 YAML 依赖：
 * 顶层 version / path / sha512，以及 files[] 每项的 url / sha512 / size。
 */
export function parseLatestYml(text) {
  const scalar = (key) => {
    const m = new RegExp(`^${key}:[ \\t]*(.*?)[ \\t]*$`, 'm').exec(text);
    return m ? m[1].replace(/^['"]|['"]$/g, '') : null;
  };
  const files = [];
  const fileRe = /^[ \t]+-[ \t]+url:[ \t]*(\S+)[ \t]*\r?\n[ \t]+sha512:[ \t]*(\S+)[ \t]*(?:\r?\n[ \t]+size:[ \t]*(\d+)[ \t]*)?(?:\r?\n|$)/gm;
  let m;
  while ((m = fileRe.exec(text)) !== null) {
    files.push({ url: m[1], sha512: m[2], size: m[3] ? Number(m[3]) : null });
  }
  return { version: scalar('version'), path: scalar('path'), sha512: scalar('sha512'), files };
}

/**
 * 核对 latest.yml 与本次构建：version 等于新版本号，path 与 files[0].url 都指向安装包文件名，
 * 两处 SHA-512 都与安装包的实际内容一致（size 若给出也应一致）。返回问题列表，空数组即通过。
 */
export function validateLatestYml(text, { version, setupPath }) {
  const problems = [];
  const meta = parseLatestYml(text);
  const setupName = path.basename(setupPath);
  const bytes = fs.readFileSync(setupPath);
  const actual = sha512Base64(bytes);
  if (meta.version !== version) problems.push(`version ${meta.version}（应为 ${version}）`);
  if (meta.path !== setupName) problems.push(`path ${meta.path}（应为 ${setupName}）`);
  const first = meta.files[0];
  if (!first) {
    problems.push('没有 files 条目');
  } else {
    if (first.url !== setupName) problems.push(`files[0].url ${first.url}（应为 ${setupName}）`);
    if (first.sha512 !== actual) problems.push('files[0].sha512 与安装包实际 SHA-512 不符');
    if (first.size !== null && first.size !== bytes.length) problems.push(`files[0].size ${first.size}（应为 ${bytes.length}）`);
  }
  if (meta.sha512 !== actual) problems.push('顶层 sha512 与安装包实际 SHA-512 不符');
  return problems;
}

/** 应用更新检查会拿到的 GitHub Releases latest 响应（指向一个比已安装版本更高的临时版本） */
export function mockLatestRelease({ newVersion, installerName, publishedAt = new Date().toISOString() }) {
  const asset = (name) => ({ name, browser_download_url: `https://github.com/${OWNER}/${REPO}/releases/download/v${newVersion}/${name}` });
  return {
    id: 999,
    tag_name: `v${newVersion}`,
    name: `Starpact v${newVersion}`,
    body: 'Windows updater integration test build',
    html_url: `https://github.com/${OWNER}/${REPO}/releases/tag/v${newVersion}`,
    published_at: publishedAt,
    draft: false,
    prerelease: false,
    assets: [asset(installerName), asset('SHA256SUMS.txt')],
  };
}

/** 把安装包内容改坏：从中段起翻转 4096 个字节的每一位，长度保持不变 */
export function corruptBytes(bytes) {
  const out = Buffer.from(bytes);
  const start = Math.max(0, Math.floor(out.length * 0.4) - 2048);
  const end = Math.min(out.length, start + 4096);
  for (let i = start; i < end; i += 1) out[i] ^= 0xff;
  return out;
}

function sendBytes(req, res, status, contentType, bytes, headers = {}) {
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
  res.setHeader('content-type', contentType);
  res.setHeader('cache-control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  if (status === 200 && range) {
    const start = Number(range[1]);
    const end = range[2] === '' ? bytes.length - 1 : Math.min(Number(range[2]), bytes.length - 1);
    if (start <= end && start < bytes.length) {
      res.statusCode = 206;
      res.setHeader('content-range', `bytes ${start}-${end}/${bytes.length}`);
      res.setHeader('content-length', String(end - start + 1));
      res.setHeader('accept-ranges', 'bytes');
      res.end(req.method === 'HEAD' ? undefined : bytes.subarray(start, end + 1));
      return 206;
    }
  }
  res.statusCode = status;
  res.setHeader('content-length', String(bytes.length));
  res.setHeader('accept-ranges', 'bytes');
  res.end(req.method === 'HEAD' ? undefined : bytes);
  return status;
}

/**
 * 启动回环更新源。返回：
 *   baseUrl  http://127.0.0.1:<port>，作为 STARPACT_UPDATE_TEST_API_URL
 *   feedUrl  `${baseUrl}/feed`，写进安装目录 app-update.yml 的 generic provider 地址
 *   requests 收到的请求记录；setCorruptInstaller(bool) 切换安装包是否被改坏；close() 关闭
 */
export async function createUpdaterFeedServer({ oldVersion, newVersion, feedDir }) {
  const installerName = setupFileName(newVersion);
  const installerPath = path.join(feedDir, installerName);
  const latestYmlPath = path.join(feedDir, 'latest.yml');
  const requests = [];
  const state = { corruptInstaller: false };
  let installerBytes = null;

  const handler = (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const entry = { method: req.method, path: url.pathname, range: req.headers.range ?? null, status: null };
    requests.push(entry);
    const done = (status) => {
      entry.status = status;
      return status;
    };
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405;
      res.end();
      return done(405);
    }
    if (url.pathname === RELEASES_LATEST_PATH) {
      const body = Buffer.from(JSON.stringify(mockLatestRelease({ newVersion, installerName })));
      return done(sendBytes(req, res, 200, 'application/json', body, { 'access-control-allow-origin': '*' }));
    }
    if (!url.pathname.startsWith(FEED_PREFIX)) {
      res.statusCode = 404;
      res.end('not found');
      return done(404);
    }
    let name;
    try {
      name = decodeURIComponent(url.pathname.slice(FEED_PREFIX.length));
    } catch {
      name = '';
    }
    if (!SAFE_NAME.test(name) || name.includes('..')) {
      res.statusCode = 404;
      res.end('not found');
      return done(404);
    }
    if (name === installerName) {
      if (installerBytes === null) {
        installerBytes = fs.readFileSync(installerPath);
      }
      return done(sendBytes(req, res, 200, 'application/octet-stream', state.corruptInstaller ? corruptBytes(installerBytes) : installerBytes));
    }
    // 更新源目录里只下发更新元数据与 blockmap（安装包在上面单独处理），其它一律 404
    if (name !== 'latest.yml' && !name.endsWith('.blockmap')) {
      res.statusCode = 404;
      res.end('not found');
      return done(404);
    }
    const file = path.join(feedDir, name);
    if (!fs.existsSync(file)) {
      res.statusCode = 404;
      res.end('not found');
      return done(404);
    }
    return done(sendBytes(req, res, 200, 'application/octet-stream', fs.readFileSync(file)));
  };

  const server = http.createServer(handler);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    feedUrl: `${baseUrl}${FEED_PREFIX.replace(/\/$/, '')}`,
    oldVersion,
    newVersion,
    installerName,
    latestYmlPath,
    requests,
    setCorruptInstaller(value) {
      state.corruptInstaller = value === true;
    },
    close() {
      return new Promise((resolve) => server.close(resolve));
    },
  };
}
