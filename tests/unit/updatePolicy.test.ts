// Electron 主进程更新安全策略（electron/update-policy.cjs，纯函数）：测试回环解析、GitHub HTTPS 白名单、发布页校验
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import type { UpdateErrorCode } from '../../src/platform/updateCheck';

interface UpdatePolicy {
  GITHUB_HOSTS: readonly string[];
  TIMEOUT_MS: number;
  resolveTestApiBase(raw: unknown): string | null;
  isGithubUpdateUrl(url: unknown): boolean;
  isAllowedUpdateUrl(url: unknown, testApiBase: string | null): boolean;
  isReleasePageUrl(url: unknown): boolean;
  latestReleaseUrl(testApiBase: string | null): string;
  httpStatusToErrorCode(status: number): UpdateErrorCode | null;
}

const policy = createRequire(import.meta.url)('../../electron/update-policy.cjs') as UpdatePolicy;

const GH = 'https://api.github.com/repos/kw12121212/starpact/releases/latest';

describe('resolveTestApiBase：测试专用回环覆盖', () => {
  it('只接受 http://127.0.0.1 或 http://localhost（可带端口/路径）', () => {
    expect(policy.resolveTestApiBase('http://127.0.0.1')).toBe('http://127.0.0.1');
    expect(policy.resolveTestApiBase('http://localhost:8080')).toBe('http://localhost:8080');
    expect(policy.resolveTestApiBase('http://127.0.0.1:4173/')).toBe('http://127.0.0.1:4173');
    expect(policy.resolveTestApiBase('http://127.0.0.1:4173/api/')).toBe('http://127.0.0.1:4173/api');
    expect(policy.resolveTestApiBase('http://127.0.0.1:8080/')).toBe('http://127.0.0.1:8080');
    expect(policy.resolveTestApiBase('http://LOCALHOST:9/v1///')).toBe('http://localhost:9/v1');
  });

  it('其它协议、主机、带凭据/查询串/片段、空值或非字符串一律忽略', () => {
    for (const bad of [
      'https://127.0.0.1',
      'https://localhost:8080',
      'http://example.com',
      'http://127.0.0.1.evil.example',
      'http://127.0.0.1@evil.example',
      'http://user@127.0.0.1:8080',
      'http://127.0.0.1:8080?x=1',
      'http://127.0.0.1:8080#frag',
      'http://127.0.0.1:99999',
      'http://[::1]:8080',
      '127.0.0.1:8080',
      'file:///tmp',
      '',
      undefined,
      null,
      42,
    ]) {
      expect(policy.resolveTestApiBase(bad), String(bad)).toBeNull();
    }
  });
});

describe('isAllowedUpdateUrl：主进程更新 session 的放行规则', () => {
  it('生产：只放行 GitHub HTTPS 白名单主机', () => {
    for (const host of policy.GITHUB_HOSTS) {
      expect(policy.isAllowedUpdateUrl(`https://${host}/some/path?x=1`, null), host).toBe(true);
    }
    for (const bad of [
      'http://api.github.com/x',
      'https://api.github.com.evil.example/x',
      'https://evil.example/x',
      'https://raw.githubusercontent.com/x',
      'https://user:pw@api.github.com/x',
      'file:///etc/passwd',
      'data:text/html,1',
      'http://127.0.0.1:8080/x',
      'not a url',
    ]) {
      expect(policy.isAllowedUpdateUrl(bad, null), bad).toBe(false);
    }
    expect(policy.isGithubUpdateUrl(GH)).toBe(true);
    expect(policy.isGithubUpdateUrl('http://api.github.com/x')).toBe(false);
  });

  it('测试模式：额外放行回环基址同一 origin、同路径前缀下的明文 HTTP，其余仍拦截', () => {
    const base = policy.resolveTestApiBase('http://127.0.0.1:4173');
    expect(policy.isAllowedUpdateUrl(`${base}/repos/kw12121212/starpact/releases/latest`, base)).toBe(true);
    expect(policy.isAllowedUpdateUrl(`${base}/latest.yml`, base)).toBe(true);
    expect(policy.isAllowedUpdateUrl(`${base}/Starpact-0.9.0-windows-x64-setup.exe`, base)).toBe(true);
    for (const bad of [
      'http://127.0.0.1:4174/x',
      'http://localhost:4173/x',
      'http://evil.example:4173/x',
      'http://user@127.0.0.1:4173/x',
      'https://evil.example/x',
    ]) {
      expect(policy.isAllowedUpdateUrl(bad, base), bad).toBe(false);
    }
    // 带路径前缀的基址：只放行该前缀之下
    const scoped = policy.resolveTestApiBase('http://localhost:9000/api');
    expect(policy.isAllowedUpdateUrl('http://localhost:9000/api/latest', scoped)).toBe(true);
    expect(policy.isAllowedUpdateUrl('http://localhost:9000/other', scoped)).toBe(false);
    expect(policy.isAllowedUpdateUrl('http://localhost:9000/apix', scoped)).toBe(false);
  });

  it('白名单只包含 GitHub 自有主机', () => {
    expect([...policy.GITHUB_HOSTS].every((h) => h === 'github.com' || h === 'api.github.com' || h.endsWith('.githubusercontent.com'))).toBe(true);
    expect(policy.GITHUB_HOSTS).toContain('api.github.com');
    expect(policy.GITHUB_HOSTS).toContain('github.com');
    expect(policy.TIMEOUT_MS).toBe(8000);
  });
});

describe('isReleasePageUrl 与检查地址', () => {
  it('只接受本仓库 GitHub Release 页', () => {
    expect(policy.isReleasePageUrl('https://github.com/kw12121212/starpact/releases')).toBe(true);
    expect(policy.isReleasePageUrl('https://github.com/kw12121212/starpact/releases/tag/v0.4.0')).toBe(true);
    expect(policy.isReleasePageUrl('https://github.com/kw12121212/starpact/releases/latest')).toBe(true);
    for (const bad of [
      'http://github.com/kw12121212/starpact/releases',
      'https://github.com/other/starpact/releases',
      'https://github.com/kw12121212/starpact/releases/download/v0.4.0/x.exe',
      'https://github.com/kw12121212/starpact/releases/tag/v0.4.0/extra',
      'https://evil.example/?u=https://github.com/kw12121212/starpact/releases',
      '',
      null,
    ]) {
      expect(policy.isReleasePageUrl(bad), String(bad)).toBe(false);
    }
  });

  it('检查地址：生产固定为 GitHub API latest；测试模式换成回环基址下的同一路径', () => {
    expect(policy.latestReleaseUrl(null)).toBe(GH);
    expect(policy.latestReleaseUrl('http://127.0.0.1:4173')).toBe('http://127.0.0.1:4173/repos/kw12121212/starpact/releases/latest');
  });

  it('HTTP 状态 → 错误码与渲染层共享模块一致', () => {
    expect(policy.httpStatusToErrorCode(200)).toBeNull();
    expect(policy.httpStatusToErrorCode(403)).toBe('RATE_LIMITED');
    expect(policy.httpStatusToErrorCode(429)).toBe('RATE_LIMITED');
    expect(policy.httpStatusToErrorCode(503)).toBe('NETWORK_ERROR');
    expect(policy.httpStatusToErrorCode(404)).toBe('INVALID_RESPONSE');
  });
});
