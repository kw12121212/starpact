// Android 应用内更新（用原生桥替身）：用户确认后才取清单并下载、WebView 不直接请求 Release 资产、
// 缺「安装未知应用」授权时引导后可继续、校验不符被拒且不弹安装器、缺资产只给发布页、布局与无「刷新页面」
import { readFileSync } from 'node:fs';
import { expect, test, RELEASES_LATEST_URL } from './fixtures';
import type { Page } from './fixtures';
import { expectNoHorizontalOverflow, expectReadableText, expectTapTargets, watchExternalRequests } from './helpers';
import { APK_NAME_99, APK_SHA256_99, installFakeAndroidNative, type FakeAndroidNative } from './fake-android-native';

const VERSION: string = JSON.parse(readFileSync('package.json', 'utf8')).version;
const BASE = 'https://github.com/kw12121212/starpact/releases/download/v99.0.0';
const APK_URL = `${BASE}/${APK_NAME_99}`;
const SUMS_URL = `${BASE}/SHA256SUMS.txt`;

/** GitHub API 的资产形状：名字 + browser_download_url */
function asset(name: string, browser_download_url: string): Record<string, unknown> {
  return { name, browser_download_url };
}

function release(assets: unknown[] = [asset(APK_NAME_99, APK_URL), asset('SHA256SUMS.txt', SUMS_URL)]): Record<string, unknown> {
  return {
    id: 999,
    tag_name: 'v99.0.0',
    name: 'Starpact v99.0.0',
    body: '- Android 应用内更新',
    html_url: 'https://github.com/kw12121212/starpact/releases/tag/v99.0.0',
    published_at: '2026-12-26T10:59:35Z',
    draft: false,
    prerelease: false,
    assets,
  };
}

function native(page: Page): Promise<FakeAndroidNative> {
  return page.evaluate(() => (window as unknown as { __androidNative: FakeAndroidNative }).__androidNative);
}

const nativeMethods = async (page: Page): Promise<string[]> => (await native(page)).calls.map((c) => c.method);

async function boot(page: Page): Promise<string[]> {
  await page.addInitScript(installFakeAndroidNative, { version: VERSION, apkName: APK_NAME_99, apkSha256: APK_SHA256_99 });
  const external = watchExternalRequests(page);
  await page.goto('/');
  await page.getByTestId('update-banner').click();
  await expect(page.getByTestId('update-available')).toBeVisible();
  return external;
}

function expectOnlyUpdateChecks(external: string[], label: string): void {
  expect(external.filter((u) => !u.startsWith(RELEASES_LATEST_URL)), `${label}: WebView 只做更新检查，不直接请求 Release 资产`).toEqual([]);
}

test.describe('Android in-app update', () => {
  test('downloads and hands over to the system installer only after the user confirms; guides the unknown-sources permission', async ({ page, githubApi }) => {
    githubApi.respondWith({ body: release() });
    const external = await boot(page);
    // 当前版本来自原生 getAppInfo；发现新版本后尚未下载：没有清单请求、没有下载
    await expect(page.getByTestId('settings-version')).toHaveText(VERSION);
    expect(await nativeMethods(page)).toEqual(['getAppInfo', 'addListener']);
    await expect(page.getByTestId('update-reload'), 'Android 不提供「刷新页面」').toHaveCount(0);
    await expect(page.getByTestId('update-download')).toBeVisible();
    await expectNoHorizontalOverflow(page, 'android update dialog');
    await expectTapTargets(page, 'android update dialog');
    await expectReadableText(page, 'android update dialog');

    await page.getByTestId('update-download').click();
    await expect(page.getByTestId('update-progress')).toBeVisible();
    await expect(page.getByTestId('update-download-status')).toHaveText('下载中 45%', { timeout: 3_000 });
    // 下载完成 → 交给系统安装器；替身模拟还缺授权 → 引导并给出「继续安装」
    await expect(page.getByTestId('update-download-error')).toHaveText(
      '系统要求先允许「安装未知应用」，已为你打开授权页；授权后回到这里继续安装。',
      { timeout: 5_000 },
    );
    await expect(page.getByTestId('update-install')).toBeVisible();
    await expect(page.getByTestId('update-progress')).toHaveCount(0);
    const calls = (await native(page)).calls;
    expect(calls.map((c) => c.method)).toEqual(['getAppInfo', 'addListener', 'fetchText', 'downloadApk', 'installApk']);
    expect(calls[2]!.options, '清单由原生层取回').toEqual({ url: SUMS_URL, maxBytes: 65536 });
    expect(calls[3]!.options, '下载地址、清单里的哈希与缓存文件名').toEqual({ url: APK_URL, sha256: APK_SHA256_99, fileName: APK_NAME_99 });

    await page.getByTestId('update-install').click();
    await expect(page.getByTestId('update-download-status')).toHaveText('安装包已校验通过，已交给系统安装器，请在系统弹窗中确认安装。');
    expect((await nativeMethods(page)).slice(-1)).toEqual(['installApk']);
    await expectNoHorizontalOverflow(page, 'android update installing');
    await expectTapTargets(page, 'android update installing');
    expectOnlyUpdateChecks(external, 'Android 更新');
    expect(githubApi.requests(), '只有启动时的一次自动检查').toHaveLength(1);
  });

  test('a hash mismatch is rejected: the installer is never started and the release page stays available', async ({ page, githubApi }) => {
    githubApi.respondWith({ body: release() });
    const external = await boot(page);
    await page.evaluate(() => {
      (window as unknown as { __androidNative: FakeAndroidNative }).__androidNative.behavior.downloadError = {
        code: 'HASH_MISMATCH',
        message: 'sha256 mismatch',
      };
    });
    await page.getByTestId('update-download').click();
    await expect(page.getByTestId('update-download-error')).toHaveText('文件校验失败，已丢弃下载内容，请重新下载或打开发布页。', {
      timeout: 5_000,
    });
    await expect(page.getByTestId('update-install')).toHaveCount(0);
    expect(await nativeMethods(page)).toEqual(['getAppInfo', 'addListener', 'fetchText', 'downloadApk']);
    // 仍可打开发布页（经原生层交给系统浏览器，WebView 不跳转）
    await page.getByTestId('update-open-page').click();
    await expect(page.getByTestId('update-open-page-failed')).toHaveCount(0);
    const opened = (await native(page)).calls.find((c) => c.method === 'openReleasePage');
    expect(opened?.options).toEqual({ url: 'https://github.com/kw12121212/starpact/releases/tag/v99.0.0' });
    expectOnlyUpdateChecks(external, '校验不符');
  });

  test('a release without SHA256SUMS.txt or without the APK offers the release page only', async ({ page, githubApi }) => {
    githubApi.respondWith({ body: release([asset(APK_NAME_99, APK_URL)]) });
    const external = await boot(page);
    await page.getByTestId('update-download').click();
    await expect(page.getByTestId('update-download-error')).toHaveText(
      '该版本没有提供可校验的 Android 安装包（缺安装包或 SHA256SUMS.txt），请打开发布页下载。',
    );
    expect(await nativeMethods(page)).toEqual(['getAppInfo', 'addListener']);
    await expect(page.getByTestId('update-open-page')).toBeVisible();
    expectOnlyUpdateChecks(external, '缺清单');
  });

  test('a manifest without a line for the APK stops before downloading', async ({ page, githubApi }) => {
    githubApi.respondWith({ body: release() });
    await boot(page);
    await page.evaluate(() => {
      (window as unknown as { __androidNative: FakeAndroidNative }).__androidNative.behavior.sumsText = '';
    });
    await page.getByTestId('update-download').click();
    await expect(page.getByTestId('update-download-error')).toHaveText(
      '该版本没有提供可校验的 Android 安装包（缺安装包或 SHA256SUMS.txt），请打开发布页下载。',
    );
    expect(await nativeMethods(page)).toEqual(['getAppInfo', 'addListener', 'fetchText']);
  });
});
