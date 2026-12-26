// 更新检查（平台无关部分）：SemVer、24 小时限频、GitHub latest 响应解析、稳定错误码、Web 传输、更新日志摘要
import { describe, expect, it } from 'vitest';
import {
  AUTO_CHECK_INTERVAL_MS,
  RELEASE_PAGE_URL,
  RELEASES_LATEST_URL,
  UPDATE_ERROR_CODES,
  checkForUpdate,
  compareVersions,
  httpStatusToErrorCode,
  isAutoCheckDue,
  isReleasePageUrl,
  normalizeVersion,
  parseLatestRelease,
  parseSemVer,
  summarizeNotes,
  type HttpResult,
  type UpdateTransport,
} from '../../src/platform/updateCheck';
import { createWebTransport } from '../../src/platform/desktopBridge';
import { UPDATE_ERROR_TEXTS, formatText } from '../../src/i18n';

const release = (tag: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  tag_name: tag,
  name: `Starpact ${tag}`,
  body: '## 更新内容\n\n- **新增** `星券`\n- 修复若干问题',
  html_url: `https://github.com/kw12121212/starpact/releases/tag/${tag}`,
  published_at: '2026-12-26T10:59:35Z',
  draft: false,
  prerelease: false,
  ...extra,
});

function stub(version: string, respond: () => HttpResult | Promise<HttpResult>): UpdateTransport & { calls: number } {
  const t: UpdateTransport & { calls: number } = {
    calls: 0,
    async getVersion() {
      return version;
    },
    async fetchLatestRelease() {
      t.calls += 1;
      return respond();
    },
  };
  return t;
}

const ok = (body: unknown, status = 200): HttpResult => ({ ok: true, status, body });

describe('SemVer', () => {
  it('解析合法版本（允许前导 v 与多余空白），非法返回 null', () => {
    expect(parseSemVer('0.3.0')).toEqual([0, 3, 0]);
    expect(parseSemVer(' v1.2.3 ')).toEqual([1, 2, 3]);
    for (const bad of ['1.2', 'v1.2.3.4', 'abc', '1.2.3-beta', '', '0.3.0+build', '1.2.x']) {
      expect(parseSemVer(bad), bad).toBeNull();
      expect(normalizeVersion(bad), bad).toBeNull();
    }
    expect(normalizeVersion('v0.4.0')).toBe('0.4.0');
  });

  it('比较：大于 / 小于 / 相等；任一非法返回 null', () => {
    expect(compareVersions('0.4.0', '0.3.0')).toBe(1);
    expect(compareVersions('v0.3.0', '0.3.0')).toBe(0);
    expect(compareVersions('0.3.9', '0.4.0')).toBe(-1);
    expect(compareVersions('1.0.0', '0.99.99')).toBe(1);
    expect(compareVersions('bad', '0.3.0')).toBeNull();
    expect(compareVersions('0.3.0', 'bad')).toBeNull();
  });
});

describe('自动检查限频', () => {
  const DAY = AUTO_CHECK_INTERVAL_MS;
  it('从未检查过要检查；24 小时内不检查；满 24 小时再检查；时钟回拨不检查', () => {
    expect(isAutoCheckDue(null, 0)).toBe(true);
    expect(isAutoCheckDue(1_000, 1_000 + DAY - 1)).toBe(false);
    expect(isAutoCheckDue(1_000, 1_000 + DAY)).toBe(true);
    expect(isAutoCheckDue(5_000, 4_000)).toBe(false);
    expect(isAutoCheckDue(Number.NaN, 0)).toBe(true);
  });
});

describe('发布页地址校验', () => {
  it('只接受本仓库 GitHub Release 页（HTTPS、无凭据）', () => {
    expect(isReleasePageUrl(RELEASE_PAGE_URL)).toBe(true);
    expect(isReleasePageUrl(`${RELEASE_PAGE_URL}/`)).toBe(true);
    expect(isReleasePageUrl(`${RELEASE_PAGE_URL}/latest`)).toBe(true);
    expect(isReleasePageUrl(`${RELEASE_PAGE_URL}/tag/v0.4.0`)).toBe(true);
    expect(isReleasePageUrl(`${RELEASE_PAGE_URL}/tag/v0.4.0#notes`)).toBe(true);
    for (const bad of [
      'http://github.com/kw12121212/starpact/releases',
      'https://github.com/other/repo/releases',
      'https://github.com/kw12121212/starpact',
      'https://github.com/kw12121212/starpact/releases/download/v0.4.0/x',
      'https://github.com/kw12121212/starpact/releases/tag/a/b',
      'https://user@github.com/kw12121212/starpact/releases',
      'https://github.com.evil.example/kw12121212/starpact/releases',
      'not a url',
      42,
      null,
    ]) {
      expect(isReleasePageUrl(bad), String(bad)).toBe(false);
    }
  });
});

describe('parseLatestRelease', () => {
  it('取出标签、版本、更新日志、发布页与发布时间', () => {
    expect(parseLatestRelease(release('v0.4.0'))).toEqual({
      tag: 'v0.4.0',
      version: '0.4.0',
      notes: '## 更新内容\n\n- **新增** `星券`\n- 修复若干问题',
      htmlUrl: 'https://github.com/kw12121212/starpact/releases/tag/v0.4.0',
      publishedAt: '2026-12-26T10:59:35Z',
      assets: [],
    });
  });

  it('忽略草稿、预发布、非法标签与非对象响应', () => {
    expect(parseLatestRelease(release('v0.4.0', { draft: true }))).toBeNull();
    expect(parseLatestRelease(release('v0.4.0', { prerelease: true }))).toBeNull();
    expect(parseLatestRelease(release('next'))).toBeNull();
    expect(parseLatestRelease(release('v0.4'))).toBeNull();
    for (const bad of [null, 'x', 42, [], {}, { tag_name: 7 }]) expect(parseLatestRelease(bad)).toBeNull();
  });

  it('发布页不是本仓库时回退为仓库发布页；缺字段时用安全默认值', () => {
    const parsed = parseLatestRelease(release('0.4.0', { html_url: 'https://evil.example/popup', published_at: 'yesterday', body: 42 }));
    expect(parsed).toEqual({
      tag: '0.4.0',
      version: '0.4.0',
      notes: '',
      htmlUrl: RELEASE_PAGE_URL,
      publishedAt: null,
      assets: [],
    });
    expect(parseLatestRelease({ tag_name: 'v0.4.0' })?.htmlUrl).toBe(RELEASE_PAGE_URL);
  });
});

describe('HTTP 状态 → 错误码', () => {
  it('2xx 交由响应解析；403/429 限流；5xx 网络/服务错误；其余非法响应', () => {
    expect(httpStatusToErrorCode(200)).toBeNull();
    expect(httpStatusToErrorCode(204)).toBeNull();
    expect(httpStatusToErrorCode(403)).toBe('RATE_LIMITED');
    expect(httpStatusToErrorCode(429)).toBe('RATE_LIMITED');
    expect(httpStatusToErrorCode(500)).toBe('NETWORK_ERROR');
    expect(httpStatusToErrorCode(503)).toBe('NETWORK_ERROR');
    expect(httpStatusToErrorCode(404)).toBe('INVALID_RESPONSE');
    expect(httpStatusToErrorCode(302)).toBe('INVALID_RESPONSE');
  });
});

describe('checkForUpdate', () => {
  it('最新版更高 → available；相等或更低 → up-to-date（当前版本高于最新版也算已是最新）', async () => {
    const t = stub('0.3.0', () => ok(release('v0.4.0')));
    expect(await checkForUpdate(t, '0.3.0')).toMatchObject({ status: 'available', current: '0.3.0', latest: { version: '0.4.0' } });
    expect(await checkForUpdate(stub('0.3.0', () => ok(release('v0.3.0'))), '0.3.0')).toMatchObject({ status: 'up-to-date' });
    expect(await checkForUpdate(stub('0.4.0', () => ok(release('v0.3.0'))), '0.4.0')).toMatchObject({ status: 'up-to-date' });
  });

  it('传输失败的错误码原样透传；抛错按网络错误处理', async () => {
    expect(await checkForUpdate(stub('0.3.0', () => ({ ok: false, code: 'TIMEOUT' })), '0.3.0')).toEqual({ status: 'error', code: 'TIMEOUT' });
    const throwing = stub('0.3.0', () => {
      throw new Error('boom');
    });
    expect(await checkForUpdate(throwing, '0.3.0')).toEqual({ status: 'error', code: 'NETWORK_ERROR' });
  });

  it('限流、服务错误与非法响应各映射为稳定错误码', async () => {
    expect(await checkForUpdate(stub('0.3.0', () => ok({ message: 'API rate limit exceeded' }, 403)), '0.3.0')).toEqual({
      status: 'error',
      code: 'RATE_LIMITED',
    });
    expect(await checkForUpdate(stub('0.3.0', () => ok(null, 502)), '0.3.0')).toEqual({ status: 'error', code: 'NETWORK_ERROR' });
    expect(await checkForUpdate(stub('0.3.0', () => ok({ message: 'Not Found' }, 404)), '0.3.0')).toEqual({ status: 'error', code: 'INVALID_RESPONSE' });
    expect(await checkForUpdate(stub('0.3.0', () => ok({ foo: 'bar' })), '0.3.0')).toEqual({ status: 'error', code: 'INVALID_RESPONSE' });
    expect(await checkForUpdate(stub('0.3.0', () => ok(release('v9.0.0', { draft: true }))), '0.3.0')).toEqual({ status: 'error', code: 'INVALID_RESPONSE' });
  });

  it('当前版本读不出来时不漏报：有正式版即视为可更新', async () => {
    expect(await checkForUpdate(stub('', () => ok(release('v0.4.0'))), '')).toMatchObject({ status: 'available' });
  });
});

type FetchCall = { url: string; init: RequestInit | undefined };

function fakeFetch(handler: (url: string, init: RequestInit | undefined) => Response | Promise<Response>): { fetch: typeof fetch; calls: FetchCall[] } {
  const calls: FetchCall[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, init });
    return handler(url, init);
  }) as typeof fetch;
  return { fetch: impl, calls };
}

describe('Web 传输', () => {
  it('GET 固定的 GitHub latest 地址：无 token、不带凭据、不读缓存、带指定 Accept', async () => {
    const ff = fakeFetch(() => new Response(JSON.stringify(release('v0.4.0')), { status: 200, headers: { 'content-type': 'application/json' } }));
    const transport = createWebTransport({ version: '0.3.0', fetchImpl: ff.fetch });
    expect(await transport.getVersion()).toBe('0.3.0');
    expect(await transport.fetchLatestRelease()).toEqual({ ok: true, status: 200, body: release('v0.4.0') });
    expect(ff.calls).toHaveLength(1);
    const call = ff.calls[0]!;
    expect(call.url).toBe(RELEASES_LATEST_URL);
    expect(call.url).toBe('https://api.github.com/repos/kw12121212/starpact/releases/latest');
    expect(call.init?.method).toBe('GET');
    expect(new Headers(call.init?.headers).get('Accept')).toBe('application/vnd.github+json');
    expect(new Headers(call.init?.headers).has('Authorization')).toBe(false);
    expect(new Headers(call.init?.headers).has('authorization')).toBe(false);
    expect(call.init?.credentials).toBe('omit');
    expect(call.init?.cache).toBe('no-store');
  });

  it('非 JSON 响应：仍返回状态码，body 为 null（由上层判为非法响应）', async () => {
    const transport = createWebTransport({ version: '0.3.0', fetchImpl: fakeFetch(() => new Response('<html>oops</html>', { status: 200 })).fetch });
    expect(await transport.fetchLatestRelease()).toEqual({ ok: true, status: 200, body: null });
  });

  it('超时 → TIMEOUT；断网或其它异常 → NETWORK_ERROR', async () => {
    const hanging = fakeFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const e = new Error('aborted');
            e.name = 'AbortError';
            reject(e);
          });
        }),
    );
    expect(await createWebTransport({ version: '0.3.0', fetchImpl: hanging.fetch, timeoutMs: 5 }).fetchLatestRelease()).toEqual({
      ok: false,
      code: 'TIMEOUT',
    });
    const down = fakeFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    expect(await createWebTransport({ version: '0.3.0', fetchImpl: down.fetch }).fetchLatestRelease()).toEqual({ ok: false, code: 'NETWORK_ERROR' });
  });
});

describe('更新日志摘要与文案', () => {
  it('去掉常见 Markdown 标记，限制行数与长度', () => {
    const notes = '# Starpact v0.4.0\r\n\r\n## 新增\r\n\r\n- **星券**：`8 张`\r\n- [发布页](https://example.invalid/x)\r\n' + Array.from({ length: 30 }, (_, i) => `第 ${i} 行`).join('\n');
    const s = summarizeNotes(notes, 6, 400);
    expect(s).not.toContain('##');
    expect(s).not.toContain('**');
    expect(s).not.toContain('`');
    expect(s).not.toContain('](');
    expect(s.split('\n')[0]).toBe('Starpact v0.4.0');
    expect(s).toContain('· 星券：8 张');
    expect(s).toContain('发布页');
    expect(s.endsWith('…')).toBe(true);
    expect(summarizeNotes('短内容', 12, 600)).toBe('短内容');
    const long = summarizeNotes('x'.repeat(1000), 12, 600);
    expect(long.length).toBeLessThanOrEqual(600);
    expect(long.endsWith('…')).toBe(true);
  });

  it('每个稳定错误码都有中文文案；模板占位符被替换', () => {
    for (const code of UPDATE_ERROR_CODES) {
      expect(UPDATE_ERROR_TEXTS['zh-CN'][code], code).toBeTruthy();
      expect(UPDATE_ERROR_TEXTS['zh-CN'][code], code).toMatch(/。$/);
    }
    expect(formatText('发现新版本 {version}（{count}）', { version: '0.4.0', count: 3 })).toBe('发现新版本 0.4.0（3）');
    expect(formatText('保留 {unknown}', {})).toBe('保留 {unknown}');
  });
});
