// Windows 更新集成测试的回环更新源（scripts/updater-feed-server.mjs，纯 Node）：
// latest.yml 的解析与核对、模拟的 GitHub Releases latest、文件下发（含区间请求）与「改坏安装包但长度不变」
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

interface FeedMeta {
  version: string | null;
  path: string | null;
  sha512: string | null;
  files: Array<{ url: string; sha512: string; size: number | null }>;
}

interface FeedServer {
  baseUrl: string;
  feedUrl: string;
  oldVersion: string;
  newVersion: string;
  installerName: string;
  latestYmlPath: string;
  requests: Array<{ method: string; path: string; range: string | null; status: number | null }>;
  setCorruptInstaller(value: boolean): void;
  close(): Promise<unknown>;
}

interface FeedModule {
  RELEASES_LATEST_PATH: string;
  FEED_PREFIX: string;
  bumpPatch(version: string): string;
  setupFileName(version: string): string;
  sha512Base64(bytes: Buffer): string;
  parseLatestYml(text: string): FeedMeta;
  validateLatestYml(text: string, options: { version: string; setupPath: string }): string[];
  mockLatestRelease(options: { newVersion: string; installerName: string; publishedAt?: string }): Record<string, unknown>;
  corruptBytes(bytes: Buffer): Buffer;
  createUpdaterFeedServer(options: { oldVersion: string; newVersion: string; feedDir: string }): Promise<FeedServer>;
}

const feed = createRequire(import.meta.url)('../../scripts/updater-feed-server.mjs') as FeedModule;

const SAMPLE_SHA = `${'A'.repeat(86)}==`;
const SAMPLE_YML = [
  'version: 0.3.1',
  'files:',
  '  - url: Starpact-0.3.1-windows-x64-setup.exe',
  `    sha512: ${SAMPLE_SHA}`,
  '    size: 124154952',
  'path: Starpact-0.3.1-windows-x64-setup.exe',
  `sha512: ${SAMPLE_SHA}`,
  "releaseDate: '2026-12-26T12:00:00.000Z'",
].join('\n');

function get(url: string, headers: Record<string, string> = {}): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  return new Promise((resolve, reject) => {
    http
      .get(url, { headers }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }));
      })
      .on('error', reject);
  });
}

function request(method: string, url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode ?? 0));
    });
    req.on('error', reject);
    req.end();
  });
}

/** 造一个更新源目录：假安装包（内容确定）、blockmap 与与之一致的 latest.yml */
function makeFeedDir(version: string): { dir: string; installerPath: string; bytes: Buffer } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'starpact-feed-'));
  const bytes = Buffer.alloc(300_000);
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = (i * 7 + 3) & 0xff;
  const name = feed.setupFileName(version);
  fs.writeFileSync(path.join(dir, name), bytes);
  fs.writeFileSync(path.join(dir, `${name}.blockmap`), Buffer.from('blockmap-bytes'));
  const sha = feed.sha512Base64(bytes);
  fs.writeFileSync(
    path.join(dir, 'latest.yml'),
    [
      `version: ${version}`,
      'files:',
      `  - url: ${name}`,
      `    sha512: ${sha}`,
      `    size: ${bytes.length}`,
      `path: ${name}`,
      `sha512: ${sha}`,
      "releaseDate: '2026-12-26T12:00:00.000Z'",
    ].join('\n') + '\n',
  );
  return { dir, installerPath: path.join(dir, name), bytes };
}

const open: FeedServer[] = [];
afterEach(async () => {
  await Promise.all(open.splice(0).map((s) => s.close()));
});

describe('latest.yml 的版本与解析', () => {
  it('版本号 patch 位 +1；非 x.y.z 报错', () => {
    expect(feed.bumpPatch('0.3.0')).toBe('0.3.1');
    expect(feed.bumpPatch('v1.2.9')).toBe('1.2.10');
    expect(feed.setupFileName('0.3.1')).toBe('Starpact-0.3.1-windows-x64-setup.exe');
    expect(() => feed.bumpPatch('0.3')).toThrow();
  });

  it('取顶层 version / path / sha512 与 files[] 的 url / sha512 / size', () => {
    expect(feed.parseLatestYml(SAMPLE_YML)).toEqual({
      version: '0.3.1',
      path: 'Starpact-0.3.1-windows-x64-setup.exe',
      sha512: SAMPLE_SHA,
      files: [{ url: 'Starpact-0.3.1-windows-x64-setup.exe', sha512: SAMPLE_SHA, size: 124154952 }],
    });
    expect(feed.parseLatestYml('')).toEqual({ version: null, path: null, sha512: null, files: [] });
  });

  it('核对：版本、path、files[0].url 都应指向安装包，两处 SHA-512 应与实际文件一致', () => {
    const { dir, installerPath, bytes } = makeFeedDir('0.3.1');
    const text = fs.readFileSync(path.join(dir, 'latest.yml'), 'utf8');
    expect(feed.validateLatestYml(text, { version: '0.3.1', setupPath: installerPath })).toEqual([]);
    expect(feed.validateLatestYml(text, { version: '0.3.2', setupPath: installerPath })).toEqual([expect.stringContaining('version 0.3.1')]);
    const wrongPath = text.replace(/^path: .*$/m, 'path: other-setup.exe');
    expect(feed.validateLatestYml(wrongPath, { version: '0.3.1', setupPath: installerPath })).toEqual([expect.stringContaining('path other-setup.exe')]);
    // 安装包内容变了（latest.yml 没跟着更新）：两处 SHA-512 都对不上
    const tampered = Buffer.from(bytes);
    tampered[100] = (tampered[100] ?? 0) ^ 0xff;
    fs.writeFileSync(installerPath, tampered);
    expect(feed.validateLatestYml(text, { version: '0.3.1', setupPath: installerPath }).length).toBe(2);
  });
});

describe('回环更新源', () => {
  it('模拟 GitHub Releases latest：指向更高的临时版本，资产名与安装包一致', async () => {
    const release = feed.mockLatestRelease({ newVersion: '0.3.1', installerName: feed.setupFileName('0.3.1'), publishedAt: '2026-12-26T00:00:00Z' });
    expect(release).toMatchObject({
      tag_name: 'v0.3.1',
      draft: false,
      prerelease: false,
      html_url: 'https://github.com/kw12121212/starpact/releases/tag/v0.3.1',
      published_at: '2026-12-26T00:00:00Z',
    });
    expect((release.assets as Array<{ name: string }>).map((a) => a.name)).toEqual(['Starpact-0.3.1-windows-x64-setup.exe', 'SHA256SUMS.txt']);
  });

  it('下发 latest.yml、blockmap 与安装包；改坏后长度不变但内容不同；其它路径与非 GET 拒绝；支持区间请求', async () => {
    const { dir, bytes } = makeFeedDir('0.3.1');
    const server = await feed.createUpdaterFeedServer({ oldVersion: '0.3.0', newVersion: '0.3.1', feedDir: dir });
    open.push(server);
    expect(server.feedUrl).toBe(`${server.baseUrl}/feed`);

    const latest = await get(`${server.baseUrl}${feed.RELEASES_LATEST_PATH}`);
    expect(latest.status).toBe(200);
    expect(latest.headers['access-control-allow-origin']).toBe('*');
    expect(JSON.parse(latest.body.toString('utf8'))).toMatchObject({ tag_name: 'v0.3.1' });

    const yml = await get(`${server.feedUrl}/latest.yml`);
    expect(yml.status).toBe(200);
    expect(yml.body.equals(fs.readFileSync(path.join(dir, 'latest.yml')))).toBe(true);

    const installerUrl = `${server.feedUrl}/${server.installerName}`;
    const good = await get(installerUrl);
    expect(good.status).toBe(200);
    expect(good.body.equals(bytes)).toBe(true);

    server.setCorruptInstaller(true);
    const bad = await get(installerUrl);
    expect(bad.status).toBe(200);
    expect(bad.body.length, '改坏后长度不变').toBe(bytes.length);
    expect(bad.body.equals(bytes), '改坏后内容不同').toBe(false);
    expect(feed.sha512Base64(bad.body)).not.toBe(feed.sha512Base64(bytes));

    const blockmap = await get(`${server.feedUrl}/${server.installerName}.blockmap`);
    expect(blockmap.body.toString()).toBe('blockmap-bytes');
    expect((await get(`${server.feedUrl}/other.exe`)).status).toBe(404);
    expect((await get(`${server.feedUrl}/..%2F..%2Fsecret`)).status).toBe(404);
    expect((await get(`${server.baseUrl}/not-the-api`)).status).toBe(404);
    expect(await request('POST', `${server.baseUrl}${feed.RELEASES_LATEST_PATH}`)).toBe(405);

    // HEAD 没有正文；Range 请求返回 206 与 content-range
    const head = await new Promise<{ status: number; body: Buffer }>((resolve, reject) => {
      const req = http.request(installerUrl, { method: 'HEAD' }, (res) => {
        res.resume();
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: Buffer.alloc(0) }));
      });
      req.on('error', reject);
      req.end();
    });
    expect(head.status).toBe(200);
    const partial = await get(installerUrl, { range: 'bytes=10-19' });
    expect(partial.status).toBe(206);
    expect(partial.headers['content-range']).toBe(`bytes 10-19/${bytes.length}`);
    expect(partial.body.equals(bytes.subarray(10, 20))).toBe(true);

    expect(server.requests.every((r) => typeof r.status === 'number'), '每个请求都记录了状态码').toBe(true);
    expect(server.requests.map((r) => r.path)).toContain(feed.RELEASES_LATEST_PATH);
  });
});
