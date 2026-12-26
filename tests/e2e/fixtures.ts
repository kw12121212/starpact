// E2E 公共 fixture：默认把 GitHub API 更新检查拦在本地（mock / 失败），任何用例都不产生真实外网请求。
// 所有 spec 都从这里导入 test / expect，自动检查默认开启也不会打到真实 api.github.com。
import { test as base, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export const GITHUB_API_ORIGIN = 'https://api.github.com';
export const RELEASES_LATEST_URL = `${GITHUB_API_ORIGIN}/repos/kw12121212/starpact/releases/latest`;

export interface GithubRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
}

export interface GithubApiMock {
  /** 让 GitHub API 返回给定状态与响应体（默认 200 + 一个低于当前版本的正式版 → 已是最新） */
  respondWith(options: { status?: number; body?: unknown }): void;
  /** 模拟断网：请求直接失败 */
  fail(): void;
  /** 被拦截到的 GitHub API 请求（含方法与请求头） */
  requests(): GithubRequest[];
}

type Mode = { kind: 'respond'; status: number; body: unknown } | { kind: 'fail' };

const NO_UPDATE = {
  tag_name: 'v0.0.0',
  name: 'Starpact v0.0.0',
  body: '',
  html_url: 'https://github.com/kw12121212/starpact/releases/tag/v0.0.0',
  published_at: '2020-01-01T00:00:00Z',
  draft: false,
  prerelease: false,
};

export const test = base.extend<{ githubApi: GithubApiMock }>({
  githubApi: [
    async ({ page }, use) => {
      let mode: Mode = { kind: 'respond', status: 200, body: NO_UPDATE };
      const requests: GithubRequest[] = [];
      await page.route(`${GITHUB_API_ORIGIN}/**`, async (route) => {
        const req = route.request();
        requests.push({ url: req.url(), method: req.method(), headers: req.headers() });
        if (mode.kind === 'fail') {
          await route.abort('connectionfailed');
          return;
        }
        await route.fulfill({
          status: mode.status,
          contentType: 'application/json',
          // 页面由预览服务器提供：带上 CORS 头，被 mock 的跨域响应才读得到
          headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify(mode.body),
        });
      });
      await use({
        respondWith: (options) => {
          mode = { kind: 'respond', status: options.status ?? 200, body: options.body ?? NO_UPDATE };
        },
        fail: () => {
          mode = { kind: 'fail' };
        },
        requests: () => requests.slice(),
      });
    },
    { auto: true },
  ],
});

export { expect };
export type { Page };
