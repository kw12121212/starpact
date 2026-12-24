// 原创：界面中文可读、无外部域名请求；美术：关键图片为本地资源且加载成功
import { expect, test, type Page } from '@playwright/test';
import { freshRound, openWithSave, shopState } from './helpers';

/** 记录所有非本站（预览服务器）的 http(s) 请求 */
function watchExternalRequests(page: Page): string[] {
  const external: string[] = [];
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.protocol.startsWith('http') && url.host !== '127.0.0.1:4173') external.push(req.url());
  });
  return external;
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
  test('Chinese UI and no external requests across the main screens', async ({ page }) => {
    const external = watchExternalRequests(page);
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('星契牌局');
    await page.getByTestId('seed-input').fill('ORIGINAL');
    await page.getByTestId('new-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('boss-name')).not.toHaveText('');
    await expect(page.getByTestId('boss-desc')).toContainText(/。$/);
    await page.getByTestId('blind-start').click();
    await page.getByTestId('round-screen').waitFor();
    // 每张手牌的无障碍标签都是中文点数与花色
    for (const card of await page.locator('[data-testid^="card-"]').all()) {
      const label = (await card.getAttribute('aria-label')) ?? '';
      expect(label).toMatch(/^(2|3|4|5|6|7|8|9|10|J|Q|K|A) (spades|hearts|clubs|diamonds)/);
    }
    await openWithSave(page, shopState(30, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('shop-offers')).toContainText('普通');
    expect(external, '不应有外部域名请求').toEqual([]);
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
    expect(external, '美术不应请求外部域名').toEqual([]);
  });
});
