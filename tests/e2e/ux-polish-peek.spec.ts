// v05-ux-polish · 快览提示卡与详情相邻导航：桌面悬停 / 键盘聚焦出卡片、移开或失焦消失、不出视口、
// 不压触发卡 / 主操作 / 顶栏；手机详情可切到相邻项并显示位置；中英文。
import { expect, test, type Page } from './fixtures';
import { jokerDef } from '../../src/content/jokers';
import { openWithSave, shopState, withInstruments } from './helpers';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
async function boxOf(page: Page, testId: string): Promise<Rect> {
  const b = await page.getByTestId(testId).boundingBox();
  if (!b) throw new Error(`no box for ${testId}`);
  return b;
}
const overlaps = (a: Rect, b: Rect): boolean =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1;

async function expectPeekPlacedWell(page: Page, peekId: string, triggerId: string, protectedIds: string[]): Promise<void> {
  const peek = await boxOf(page, peekId);
  const vw = page.viewportSize()!.width;
  const vh = page.viewportSize()!.height;
  expect(peek.x, 'peek left edge').toBeGreaterThanOrEqual(0);
  expect(peek.y, 'peek top edge').toBeGreaterThanOrEqual(0);
  expect(peek.x + peek.width, 'peek right edge').toBeLessThanOrEqual(vw);
  expect(peek.y + peek.height, 'peek bottom edge').toBeLessThanOrEqual(vh);
  for (const id of [triggerId, ...protectedIds]) {
    expect(overlaps(peek, await boxOf(page, id)), `peek must not cover ${id}`).toBe(false);
  }
}

/** 悬停类用例只在桌面跑：手机视口 hover: none，快览只走键盘焦点与详情里的相邻切换 */
const desktopOnly = (testInfo: { project: { name: string } }): boolean => testInfo.project.name === 'mobile';

async function tabTo(page: Page, testId: string): Promise<void> {
  for (let i = 0; i < 60; i++) {
    const current = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-testid') ?? '');
    if (current === testId) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`could not tab to ${testId}`);
}

test.describe('v05-ux-polish · quick peek (desktop hover and focus)', () => {
  test('hovering an owned joker shows a peek with name, rarity, effect and sell price; leaving hides it', async ({ page }, testInfo) => {
    test.skip(desktopOnly(testInfo), 'hover-only: the mobile viewport has no hover');
    await openWithSave(page, shopState(20, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    const def = jokerDef('stardust');
    await page.getByTestId('joker-1').hover();
    const peek = page.getByTestId('peek-joker-1');
    await expect(peek).toBeVisible();
    await expect(peek.locator('.peek-title')).toHaveText('星屑');
    await expect(peek.locator('.rarity')).toHaveText(/普通|稀有|传说/);
    expect(await peek.getAttribute('role')).toBe('tooltip');
    await expect(peek).toContainText('$');
    expect(def.cost).toBeGreaterThan(0);
    await expect(page.getByTestId('joker-1')).toHaveAttribute('aria-describedby', /./);
    await expectPeekPlacedWell(page, 'peek-joker-1', 'joker-1', ['leave-shop', 'reroll-shop', 'top-bar', 'mute-toggle']);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t4-peek-joker-${testInfo.project.name}.png` });
    await page.mouse.move(5, page.viewportSize()!.height - 5);
    await expect(peek).toHaveCount(0);
    // 点击仍打开完整详情
    await page.getByTestId('joker-1').click();
    await expect(page.getByTestId('joker-detail')).toBeVisible();
    await expect(peek).toHaveCount(0);
  });

  test('keyboard focus shows the peek, Tab moves it on, blur hides it', async ({ page }) => {
    await openWithSave(page, shopState(20, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.getByTestId('shop-screen').click({ position: { x: 2, y: 2 } });
    await tabTo(page, 'joker-1');
    await expect(page.getByTestId('peek-joker-1')).toBeVisible();
    await expectPeekPlacedWell(page, 'peek-joker-1', 'joker-1', ['leave-shop', 'reroll-shop', 'top-bar']);
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('peek-joker-1')).toHaveCount(0);
    await expect(page.getByTestId('peek-joker-2')).toBeVisible();
    // Enter 打开的是聚焦项的详情，快览随之消失
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('joker-detail')).toBeVisible();
    await expect(page.getByTestId('peek-joker-2')).toHaveCount(0);
  });

  test('the voucher on sale gets a peek too', async ({ page }, testInfo) => {
    test.skip(desktopOnly(testInfo), 'hover-only: the mobile viewport has no hover');
    await openWithSave(page, shopState(20, []));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.getByTestId('voucher-name').hover();
    const peek = page.getByTestId('peek-voucher');
    await expect(peek).toBeVisible();
    await expect(peek).toContainText('星券');
    await expect(peek).toContainText(await page.getByTestId('voucher-name').innerText());
    await expectPeekPlacedWell(page, 'peek-voucher', 'voucher-buy', ['leave-shop', 'top-bar']);
    await page.mouse.move(5, page.viewportSize()!.height - 5);
    await expect(peek).toHaveCount(0);
  });

  test('keyboard: Tab to the voucher buy button shows its peek, moving on hides it', async ({ page }) => {
    await openWithSave(page, shopState(20, []));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.getByTestId('shop-screen').click({ position: { x: 2, y: 2 } });
    // 星券的快览锚点是容器（anchor="self"），获得焦点的是容器里的购买按钮：按事件目标判断
    await tabTo(page, 'voucher-buy');
    await expect(page.getByTestId('peek-voucher')).toBeVisible();
    await expect(page.getByTestId('peek-voucher')).toContainText(await page.getByTestId('voucher-name').innerText());
    await expectPeekPlacedWell(page, 'peek-voucher', 'voucher-buy', ['leave-shop', 'top-bar']);
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('peek-voucher')).toHaveCount(0);
  });
});

test.describe('v05-ux-polish · adjacent items in details', () => {
  test('the detail switches to the previous / next owned joker and shows the position', async ({ page }, testInfo) => {
    await openWithSave(page, shopState(20, ['stardust', 'gravel', 'twin-star']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.getByTestId('joker-1').click();
    const detail = page.getByTestId('joker-detail');
    await expect(detail).toBeVisible();
    await expect(page.getByTestId('detail-position')).toHaveText('1 / 3');
    await expect(page.getByTestId('detail-prev')).toBeDisabled();
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t4-detail-nav-${testInfo.project.name}.png` });
    await page.getByTestId('detail-next').click();
    await expect(page.getByTestId('detail-position')).toHaveText('2 / 3');
    await expect(detail.locator('h2')).toHaveText('砾石');
    await expect(page.getByTestId('joker-sell-2')).toBeVisible();
    await page.getByTestId('detail-next').click();
    await expect(page.getByTestId('detail-position')).toHaveText('3 / 3');
    await expect(page.getByTestId('detail-next')).toBeDisabled();
    await page.getByTestId('detail-prev').click();
    await expect(page.getByTestId('detail-position')).toHaveText('2 / 3');
    // 切换不出横向滚动，导航按钮 ≥44px
    for (const id of ['detail-prev', 'detail-next']) {
      const b = await boxOf(page, id);
      expect(b.width, id).toBeGreaterThanOrEqual(44);
      expect(b.height, id).toBeGreaterThanOrEqual(44);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('instruments switch too, and a single item shows no nav', async ({ page }) => {
    await openWithSave(page, withInstruments(shopState(20, []), ['forge-star', 'frost-etch']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.getByTestId('instrument-1').click();
    await expect(page.getByTestId('detail-position')).toHaveText('1 / 2');
    await page.getByTestId('detail-next').click();
    await expect(page.getByTestId('detail-position')).toHaveText('2 / 2');
    await expect(page.getByTestId('instrument-sell-2')).toBeVisible();
    await page.getByTestId('modal-close').click();
    await expect(page.getByTestId('instrument-detail')).toHaveCount(0);
    await openWithSave(page, withInstruments(shopState(20, []), ['forge-star']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.getByTestId('instrument-1').click();
    await expect(page.getByTestId('instrument-sell-1')).toBeVisible();
    await expect(page.getByTestId('detail-nav')).toHaveCount(0);
  });
});

test.describe('v05-ux-polish · quick peek (English)', () => {
  test.use({ locale: 'en-US' });
  test('peek content and detail navigation are in English', async ({ page }, testInfo) => {
    test.skip(desktopOnly(testInfo), 'hover-only: the mobile viewport has no hover');
    await openWithSave(page, shopState(20, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.getByTestId('joker-1').hover();
    const peek = page.getByTestId('peek-joker-1');
    await expect(peek).toBeVisible();
    await expect(peek.locator('.peek-title')).toHaveText('Stardust');
    await expect(peek).toContainText('Sell');
    expect(/[\u4e00-\u9fff]/.test(await peek.innerText())).toBe(false);
    await page.getByTestId('joker-1').click();
    await expect(page.getByTestId('detail-prev')).toHaveText('Previous');
    await expect(page.getByTestId('detail-next')).toHaveText('Next');
    await expect(page.getByTestId('detail-position')).toHaveText('1 / 2');
  });
});
