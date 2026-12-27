// 商店：买 / 卖 / 重摇 / 资金与槽位约束 / 价格更新
import { expect, test, type Page } from './fixtures';
import { JOKERS, jokerDef } from '../../src/content/jokers';
import { openWithSave, shopState } from './helpers';
import { confirmTwoStep } from './ux-polish-helpers';

const priceOf = async (page: Page, slot: number) =>
  Number((await page.getByTestId(`shop-price-${slot}`).innerText()).replace(/\D/g, ''));
const moneyOf = async (page: Page) => Number((await page.getByTestId('money').innerText()).replace(/\D/g, ''));

test.describe('shop', () => {
  test('buy, reroll with escalating price, sell, then leave', async ({ page }) => {
    await openWithSave(page, shopState(20, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    expect(await moneyOf(page)).toBe(20);
    await expect(page.getByTestId('joker-slots')).toHaveText('2 / 5');

    const price0 = await priceOf(page, 0);
    await expect(page.getByTestId('shop-offers').locator('.shop-card')).toHaveCount(2);
    await page.getByTestId('shop-buy-0').click();
    expect(await moneyOf(page)).toBe(20 - price0);
    await expect(page.getByTestId('joker-slots')).toHaveText('3 / 5');
    await expect(page.getByTestId('shop-buy-0')).toBeDisabled();

    await page.getByTestId('reroll-shop').click();
    expect(await moneyOf(page)).toBe(15 - price0);
    await expect(page.getByTestId('reroll-shop')).toContainText('$6');
    // 重摇后两个货架都恢复可买
    await expect(page.getByTestId('shop-buy-0')).toBeEnabled();

    // 出售砾石：+$1
    const before = await moneyOf(page);
    await page.getByTestId('joker-2').click();
    await page.getByTestId('joker-detail').waitFor();
    await expect(page.getByTestId('joker-desc')).toContainText('+50 筹码');
    await confirmTwoStep(page, 'joker-sell-2', 'joker-sell-cancel-2');
    expect(await moneyOf(page)).toBe(before + 1);
    await expect(page.getByTestId('joker-slots')).toHaveText('2 / 5');

    await page.getByTestId('leave-shop').click();
    await page.getByTestId('blind-select-screen').waitFor();
  });

  test('purchase is blocked when broke or when slots are full', async ({ page }) => {
    await openWithSave(page, shopState(0));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    for (const slot of [0, 1]) {
      const btn = page.getByTestId(`shop-buy-${slot}`);
      await expect(btn).toBeDisabled();
      await expect(btn).toContainText('星币不足');
    }
    expect(await moneyOf(page)).toBe(0);
    await expect(page.getByTestId('reroll-shop')).toBeDisabled();

    const full = {
      ...shopState(50),
      jokers: [1, 2, 3, 4, 5].map((uid) => ({ uid, id: 'stardust' as const, disabled: false, faceDown: false })),
      uidCounter: 5,
    };
    await openWithSave(page, full);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('joker-slots')).toHaveText('5 / 5');
    for (const slot of [0, 1]) await expect(page.getByTestId(`shop-buy-${slot}`)).toContainText('契符槽已满');
    expect(await moneyOf(page)).toBe(50);
  });

  test('shown price matches the content table', async ({ page }) => {
    await openWithSave(page, shopState(50));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    for (const slot of [0, 1]) {
      const title = (await page.getByTestId('shop-offers').locator('.shop-card strong').nth(slot).innerText()).trim();
      const def = JOKERS.find((j) => title.startsWith(j.name));
      expect(def, `货架 ${slot} 的契符名应来自内容表：${title}`).toBeDefined();
      expect(await priceOf(page, slot)).toBe(jokerDef(def!.id).cost);
    }
  });
});
