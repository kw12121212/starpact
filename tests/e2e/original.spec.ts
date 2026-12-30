// 原创：界面中文可读、除被 mock 的 GitHub 更新检查外无外部域名请求（关闭自动检查时零外部请求）；美术：关键图片为本地资源且加载成功
import { expect, test, type Page } from './fixtures';
import { RELEASES_LATEST_URL } from './fixtures';
import { freshRound, openWithSave, openWithSettings, shopState, watchExternalRequests } from './helpers';
import { startNewRun } from './helpers';

/** 更新检查只会访问这一个地址（公共 fixture 已 mock，不产生真实外网请求） */
const isUpdateCheck = (url: string): boolean => url.startsWith(RELEASES_LATEST_URL);

function expectOnlyUpdateChecks(external: string[], label: string): void {
  expect(external.filter((u) => !isUpdateCheck(u)), `${label}: 除被 mock 的 GitHub 更新检查外不应有外部域名请求`).toEqual([]);
  expect(external.filter(isUpdateCheck).every((u) => u === RELEASES_LATEST_URL), `${label}: 更新检查只访问 GitHub latest`).toBe(true);
}

async function expectImagesOk(page: Page, label: string) {
  const broken = await page.evaluate(() =>
    Array.from(document.images)
      .filter((img) => !(img.complete && img.naturalWidth > 0))
      .map((img) => img.getAttribute('src') || ''),
  );
  expect(broken, `${label}: 不应有破图`).toEqual([]);
}

test.describe('original presentation', () => {
  test('Chinese UI and no external requests besides the mocked update check across the main screens', async ({ page }) => {
    const external = watchExternalRequests(page);
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('星契牌局');
    // v05-ux-polish：自定义种子默认收起，先展开
    await page.getByTestId('seed-toggle').click();
    await page.getByTestId('seed-input').fill('ORIGINAL');
    await startNewRun(page);
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('boss-name')).not.toHaveText('');
    await expect(page.getByTestId('boss-desc')).toContainText(/。$/);
    await page.getByTestId('blind-start').click();
    await page.getByTestId('round-screen').waitFor();
    // 每张手牌的无障碍标签都是中文点数与花色
    for (const card of await page.locator('[data-testid^="card-"]').all()) {
      const label = (await card.getAttribute('aria-label')) ?? '';
      expect(label).toMatch(/^(黑桃|红桃|梅花|方片)(2|3|4|5|6|7|8|9|10|J|Q|K|A)/);
    }
    await openWithSave(page, shopState(30, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('shop-offers')).toContainText('普通');
    await page.waitForLoadState('networkidle');
    expectOnlyUpdateChecks(external, '主流程');
    // 默认开启的自动检查确实发生过（且只有它）
    expect(external.filter(isUpdateCheck).length, '启动后应恰好自动检查一次').toBe(1);
  });

  test('generated art loads locally on title, round and shop', async ({ page }) => {
    const external = watchExternalRequests(page);
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await expectImagesOk(page, 'title');
    await expect(page.getByTestId('logo-art')).toBeVisible();

    await openWithSave(page, { ...freshRound(), jokers: [{ uid: 1, id: 'stardust', disabled: false, faceDown: false }] });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await expectImagesOk(page, 'round');
    const jokerImg = page.getByTestId('joker-art-1');
    await expect(jokerImg).toBeVisible();
    expect((await jokerImg.getAttribute('src')) ?? '').toMatch(/assets\//);
    await expect(page.getByTestId('boss-art')).toBeVisible();

    await openWithSave(page, shopState(30, ['stardust']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expectImagesOk(page, 'shop');
    await page.waitForLoadState('networkidle');
    expectOnlyUpdateChecks(external, '美术');
  });

  test('with auto-check off there are zero external requests and every resource is local', async ({ page, githubApi }) => {
    const external = watchExternalRequests(page);
    const all: string[] = [];
    page.on('request', (req) => all.push(req.url()));
    await openWithSettings(page, { muted: false, autoUpdateCheck: false });
    await page.getByTestId('title-screen').waitFor();
    await startNewRun(page);
    await page.getByTestId('blind-select-screen').waitFor();
    await page.getByTestId('blind-start').click();
    await page.getByTestId('round-screen').waitFor();
    await page.waitForLoadState('networkidle');
    expect(external, '关闭自动检查时不应有任何外部请求').toEqual([]);
    expect(githubApi.requests(), '关闭自动检查时不应请求 GitHub').toEqual([]);
    // 图片 / 字体 / 脚本 / 样式 / 媒体全部来自本地预览服务器（同源），没有任何远程资源
    expect(all.length).toBeGreaterThan(0);
    for (const url of all) expect(url.startsWith('http://127.0.0.1:4173/'), `资源应来自本地：${url}`).toBe(true);
    await expectImagesOk(page, 'round');
  });
});
