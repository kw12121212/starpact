// 更新检查与设置：自动检查只访问 GitHub latest、24 小时限频、手动检查、发现新版本与更新日志、Web 刷新、开关持久化、失败静默与错误文案、布局
import { readFileSync } from 'node:fs';
import { expect, test, RELEASES_LATEST_URL } from './fixtures';
import type { Page } from './fixtures';
import {
  expectNoHorizontalOverflow,
  expectReadableText,
  expectTapTargets,
  freshRound,
  muteToggleCovering,
  openWithSave,
  readSettings,
  waitForAutoCheck,
  watchExternalRequests,
} from './helpers';

const VERSION: string = JSON.parse(readFileSync('package.json', 'utf8')).version;

const NOTES = [
  `Starpact · 星契牌局 v99.0.0「测试版本」`,
  '',
  '## 新增',
  '- **星券**：`8 张`永久优惠券',
  '- 跳过盲注与星签（6 种）',
  '- 牌面匣（第 5 类星匣）',
  '',
  '## 修复',
  '- 修复若干问题；[发布页](https://github.com/kw12121212/starpact/releases/tag/v99.0.0)',
].join('\n');

function release(tag: string, body = NOTES): Record<string, unknown> {
  return {
    id: 999,
    tag_name: tag,
    name: `Starpact ${tag}`,
    body,
    html_url: `https://github.com/kw12121212/starpact/releases/tag/${tag}`,
    published_at: '2026-12-26T10:59:35Z',
    draft: false,
    prerelease: false,
  };
}

function expectOnlyUpdateChecks(external: string[], label: string): void {
  expect(external.filter((u) => !u.startsWith(RELEASES_LATEST_URL)), `${label}: 除更新检查外不应有外部请求`).toEqual([]);
}

async function settled(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
}

test.describe('update check and settings', () => {
  test('launch auto-checks once against GitHub latest without a token; not repeated within 24h', async ({ page, githubApi }) => {
    const external = watchExternalRequests(page);
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await waitForAutoCheck(page);
    const reqs = githubApi.requests();
    expect(reqs, '启动后恰好自动检查一次').toHaveLength(1);
    expect(reqs[0]!.url).toBe(RELEASES_LATEST_URL);
    expect(reqs[0]!.method).toBe('GET');
    expect(reqs[0]!.headers.authorization, '更新检查不带 token').toBeUndefined();
    expect(reqs[0]!.headers.accept).toContain('application/vnd.github+json');
    expectOnlyUpdateChecks(external, '启动');
    // 没有新版本：标题页不出现更新入口
    await expect(page.getByTestId('update-banner')).toHaveCount(0);
    // 设置面板显示当前版本与「已是最新」
    await page.getByTestId('settings-open').click();
    await expect(page.getByTestId('settings-dialog')).toBeVisible();
    await expect(page.getByTestId('settings-version')).toHaveText(VERSION);
    await expect(page.getByTestId('update-status')).toHaveText('已是最新版本。');
    await expect(page.getByTestId('update-auto-toggle')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('update-last-checked')).toContainText('上次检查：');
    await expect(page.getByTestId('update-available')).toHaveCount(0);
    // 开关默认开启且与存档无关
    const settings = await readSettings(page);
    expect(settings.autoUpdateCheck ?? true).toBe(true);
    expect(typeof settings.lastUpdateCheckAt).toBe('number');
    // 24 小时内再次打开：不重复自动检查
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await settled(page);
    expect(githubApi.requests(), '24 小时内不重复自动检查').toHaveLength(1);
  });

  test('a newer release shows a banner, release notes and reloads only on confirm with the version parameter', async ({ page, githubApi }) => {
    githubApi.respondWith({ body: release('v99.0.0') });
    const external = watchExternalRequests(page);
    await page.goto('/');
    const banner = page.getByTestId('update-banner');
    await banner.waitFor();
    await expect(banner).toContainText('发现新版本 99.0.0');
    // 未点击前不会自动刷新或跳转
    expect(new URL(page.url()).searchParams.get('v')).toBeNull();
    await banner.click();
    const dialog = page.getByTestId('settings-dialog');
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('update-status')).toHaveText('发现新版本 99.0.0');
    await expect(page.getByTestId('update-available')).toHaveAttribute('data-version', '99.0.0');
    const notes = page.getByTestId('update-notes');
    await expect(notes).toContainText('新增');
    await expect(notes).toContainText('· 星券：8 张永久优惠券');
    await expect(notes).not.toContainText('**');
    await expect(notes).not.toContainText('`');
    await expect(page.getByTestId('update-reload')).toBeVisible();
    await expect(page.getByTestId('update-open-page')).toBeVisible();
    // 面板布局：无横向溢出、可点控件 ≥44×44、文字可读
    await expectNoHorizontalOverflow(page, 'update dialog');
    await expectTapTargets(page, 'update dialog');
    await expectReadableText(page, 'update dialog');
    await page.getByTestId('settings-close').click();
    await expect(dialog).toBeHidden();
    // 标题页的更新入口与设置入口不被静音开关遮挡
    expect(await muteToggleCovering(page)).toEqual([]);
    await expectNoHorizontalOverflow(page, 'title with banner');
    await expectTapTargets(page, 'title with banner');
    // 用户确认后才刷新，并带上版本参数
    const checksBefore = githubApi.requests().length;
    await banner.click();
    await page.getByTestId('update-reload').click();
    await page.waitForURL((u) => u.searchParams.get('v') === '99.0.0');
    await page.getByTestId('title-screen').waitFor();
    expect(new URL(page.url()).searchParams.get('v')).toBe('99.0.0');
    await expect(page.getByTestId('update-banner')).toBeVisible();
    expectOnlyUpdateChecks(external, '刷新');
    expect(githubApi.requests().length, '刷新后仍在 24 小时内，不重复自动检查').toBe(checksBefore);
  });

  test('auto-check failures are silent; a manual check shows a Chinese reason and can retry', async ({ page, githubApi }) => {
    githubApi.fail();
    const external = watchExternalRequests(page);
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await waitForAutoCheck(page);
    // 静默：没有提示条、没有弹层、没有更新入口，标题页照常可用
    await settled(page);
    await expect(page.getByTestId('notice')).toHaveCount(0);
    await expect(page.getByTestId('settings-dialog')).toHaveCount(0);
    await expect(page.getByTestId('update-banner')).toHaveCount(0);
    await expect(page.getByTestId('new-run')).toBeEnabled();
    expectOnlyUpdateChecks(external, '自动检查失败');
    await page.getByTestId('settings-open').click();
    await expect(page.getByTestId('update-status')).toHaveText('暂未能确认是否有新版本。');
    await page.getByTestId('update-check').click();
    await expect(page.getByTestId('update-status')).toHaveText('网络连接失败，请检查网络后重试。');
    await expect(page.getByTestId('notice')).toHaveCount(0);
    // 网络恢复后可重试（手动检查有 2 秒防抖）
    githubApi.respondWith({ body: release(`v${VERSION}`) });
    await page.waitForTimeout(2_100);
    await page.getByTestId('update-check').click();
    await expect(page.getByTestId('update-status')).toHaveText('已是最新版本。');
    expect(githubApi.requests().length, '自动 1 次 + 手动 2 次').toBe(3);
  });

  test('rate limiting and invalid responses each map to their own message', async ({ page, githubApi }) => {
    githubApi.respondWith({ status: 403, body: { message: 'API rate limit exceeded' } });
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await waitForAutoCheck(page);
    await page.getByTestId('settings-open').click();
    await expect(page.getByTestId('update-status'), '自动检查的限流静默').toHaveText('暂未能确认是否有新版本。');
    await page.getByTestId('update-check').click();
    await expect(page.getByTestId('update-status')).toHaveText('检查过于频繁，请稍后再试。');
    githubApi.respondWith({ status: 200, body: { foo: 'bar' } });
    await page.waitForTimeout(2_100);
    await page.getByTestId('update-check').click();
    await expect(page.getByTestId('update-status')).toHaveText('更新信息无效，请稍后重试或打开发布页。');
    githubApi.respondWith({ body: release('v99.0.0', '') });
    await page.waitForTimeout(2_100);
    await page.getByTestId('update-check').click();
    await expect(page.getByTestId('update-status')).toHaveText('发现新版本 99.0.0');
    await expect(page.getByTestId('update-notes')).toHaveText('');
  });

  test('the auto-check toggle persists across reloads, stays independent of the save, and manual checks still work', async ({ page, githubApi }) => {
    await openWithSave(page, freshRound());
    await waitForAutoCheck(page);
    const saveBefore = await page.evaluate(() => localStorage.getItem('starpact:save:v3'));
    await page.getByTestId('settings-open').click();
    const toggle = page.getByTestId('update-auto-toggle');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toContainText('已关闭');
    expect((await readSettings(page)).autoUpdateCheck).toBe(false);
    expect(await page.evaluate(() => localStorage.getItem('starpact:save:v3')), '改设置不动存档').toBe(saveBefore);
    const checksBefore = githubApi.requests().length;
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await settled(page);
    expect(githubApi.requests().length, '关闭后不再自动请求').toBe(checksBefore);
    // 换一份存档（开新局需要的入口仍在），开关状态不受存档影响
    await openWithSave(page, { ...freshRound(), money: 1 });
    await page.getByTestId('title-screen').waitFor();
    expect((await readSettings(page)).autoUpdateCheck, '切换存档不影响更新开关').toBe(false);
    await page.getByTestId('settings-open').click();
    await expect(toggle, '重开应用后自动检查仍为关闭').toHaveAttribute('aria-pressed', 'false');
    // 手动检查仍可用
    await page.getByTestId('update-check').click();
    await expect(page.getByTestId('update-status')).toHaveText('已是最新版本。');
    expect(githubApi.requests().length).toBe(checksBefore + 1);
    // 重新开启后持久化为开启
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect((await readSettings(page)).autoUpdateCheck).toBe(true);
  });

  test('open release page only targets this repository', async ({ page, context, githubApi }) => {
    githubApi.respondWith({ body: release('v99.0.0') });
    const opened: string[] = [];
    await context.route('https://github.com/**', (route) => {
      opened.push(route.request().url());
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>mock</title>' });
    });
    await page.goto('/');
    await page.getByTestId('update-banner').click();
    await expect(page.getByTestId('update-open-page')).toBeVisible();
    const [popup] = await Promise.all([context.waitForEvent('page'), page.getByTestId('update-open-page').click()]);
    await popup.waitForLoadState('domcontentloaded');
    expect(opened, '只打开本仓库的 Release 页').toEqual(['https://github.com/kw12121212/starpact/releases/tag/v99.0.0']);
    await popup.close();
    await expect(page.getByTestId('update-open-page-failed')).toHaveCount(0);
  });
});
