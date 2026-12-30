// v0.2：商店 2 商品位 + 2 星匣位、首店契符匣、重摇 4 位同换、开匣/选取/跳过/阻断/刷新恢复。
import { expect, test, type Page } from './fixtures';
import { muteToggleCovering, openWithSave, shopState, shopWith, withInstruments } from './helpers';

const moneyOf = async (page: Page) => Number((await page.getByTestId('money').innerText()).replace(/\D/g, ''));
const optionNames = (page: Page) => page.locator('[data-testid^="pack-option-"] strong').allInnerTexts();
/** 页面无横向滚动，所有可点控件至少 44×44，且顶部没有文字/控件被静音开关压住 */
async function expectLayoutOk(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const small = await page.locator('button:visible, input:visible, [role="button"]:visible').evaluateAll((els) =>
    els.filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && (r.width < 44 || r.height < 44);
    }).map((e) => e.getAttribute('data-testid') ?? e.textContent?.trim().slice(0, 20)),
  );
  expect(small).toEqual([]);
  expect(await muteToggleCovering(page), '静音开关不得遮挡文字或控件').toEqual([]);
}

test.describe('商店与星匣', () => {
  test('首店：2 个商品位 + 2 个星匣位，第 1 个星匣位是契符匣，下一次重摇 $5', async ({ page }) => {
    await openWithSave(page, shopState(20, []));
    await page.getByTestId('continue-run').click();
    await expect(page.locator('[data-testid^="shop-slot-"]')).toHaveCount(2);
    await expect(page.locator('[data-testid^="casket-slot-"]')).toHaveCount(2);
    await expect(page.getByTestId('casket-art-0')).toHaveAttribute('data-casket-type', 'joker');
    await expect(page.getByTestId('casket-art-1')).toHaveJSProperty('naturalWidth', 256);
    await expect(page.getByTestId('reroll-shop')).toContainText('$5');
    await expectLayoutOk(page);
  });

  test('重摇：扣 $5、按钮变 $6、4 个位置全部替换且已售状态清空', async ({ page }) => {
    await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'orbit', consumableId: 'lone-star' }], [{ type: 'orbit', size: 'small' }, { type: 'oracle', size: 'large' }]));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-buy-0').click();
    await expect(page.getByTestId('shop-slot-0')).toHaveAttribute('data-sold', 'true');
    // v0.8（V8-28）：不再有压卡片顶边的「已售出」浮标，已售只由 data-sold 与禁用的购买按钮表示
    await expect(page.getByTestId('shop-slot-0')).toHaveAttribute('data-sold', 'true');
    await expect(page.getByTestId('shop-slot-0').locator('.sold-tag')).toHaveCount(0);
    await expect(page.getByTestId('shop-buy-0')).toBeDisabled();
    await expect(page.getByTestId('shop-buy-0')).toHaveText('已售出');
    const before = await moneyOf(page);
    const namesBefore = await page.locator('[data-testid^="shop-slot-"] strong, [data-testid^="casket-slot-"] strong').allInnerTexts();
    await page.getByTestId('reroll-shop').click();
    expect(await moneyOf(page)).toBe(before - 5);
    await expect(page.getByTestId('reroll-shop')).toContainText('$6');
    await expect(page.locator('[data-testid^="shop-slot-"][data-sold="true"]')).toHaveCount(0);
    const namesAfter = await page.locator('[data-testid^="shop-slot-"] strong, [data-testid^="casket-slot-"] strong').allInnerTexts();
    expect(namesAfter).not.toEqual(namesBefore);
  });

  test('买星匣进入开匣：名称/尺寸、3 个带图选项、星币与槽位；选一后进入槽位并回商店', async ({ page }) => {
    await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'orbit', consumableId: 'lone-star' }], [{ type: 'orbit', size: 'small' }, { type: 'oracle', size: 'large' }]));
    await page.getByTestId('continue-run').click();
    const before = await moneyOf(page);
    await page.getByTestId('casket-buy-0').click();
    await expect(page.getByTestId('pack-screen')).toBeVisible();
    await expect(page.getByTestId('pack-screen').locator('h1')).toHaveText('星轨匣（小）');
    await expect(page.locator('[data-testid^="pack-option-"]')).toHaveCount(3);
    for (let i = 0; i < 3; i++) await expect(page.getByTestId(`pack-art-${i}`)).toHaveJSProperty('naturalWidth', 256);
    expect(await moneyOf(page)).toBe(before - 4);
    await expect(page.getByTestId('pack-slots')).toContainText('星仪：0 / 2');
    // v05-ux-polish：开匣时不再渲染禁用的重摇 / 离店按钮，只有明确的阻断说明
    await expect(page.getByTestId('pack-reroll-blocked')).toHaveCount(0);
    await expect(page.getByTestId('pack-leave-blocked')).toHaveCount(0);
    await expect(page.getByTestId('reroll-shop')).toHaveCount(0);
    await expect(page.getByTestId('leave-shop')).toHaveCount(0);
    await expect(page.getByTestId('pack-blocked-reason')).toBeVisible();
    await expectLayoutOk(page);
    const pick = (await optionNames(page))[0]!;
    await page.getByTestId('pack-option-0').locator('button').click();
    await expect(page.getByTestId('shop-screen')).toBeVisible();
    await expect(page.getByTestId('instrument-slots')).toHaveText('1 / 2');
    await expect(page.getByTestId('instrument-row')).toContainText(pick.replace(/\s*(星轨|星谕|星变)$/, ''));
    await expect(page.getByTestId('casket-slot-0')).toHaveAttribute('data-sold', 'true');
  });

  test('巨匣 5 选 1：5 个带图选项，选一后进入契符槽并回商店', async ({ page }) => {
    await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'orbit', consumableId: 'lone-star' }], [{ type: 'joker', size: 'mega' }, { type: 'mutation', size: 'mega' }]));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('casket-buy-0').click();
    await expect(page.getByTestId('pack-screen').locator('h1')).toHaveText('契符匣（巨）');
    await expect(page.locator('[data-testid^="pack-option-"]')).toHaveCount(5);
    // 契符匣的选项用契符图（JokerCardView）：每个选项都有一张已加载的 256×256 图
    const art = page.locator('[data-testid^="pack-option-"] img');
    await expect(art).toHaveCount(5);
    for (let i = 0; i < 5; i++) await expect(art.nth(i)).toHaveJSProperty('naturalWidth', 256);
    expect(await moneyOf(page)).toBe(12);
    await expectLayoutOk(page);
    await page.getByTestId('pack-option-4').getByRole('button', { name: '选择' }).click();
    await expect(page.getByTestId('shop-screen')).toBeVisible();
    await expect(page.getByTestId('joker-slots')).toHaveText('1 / 5');
    await expect(page.getByTestId('casket-slot-0')).toHaveAttribute('data-sold', 'true');
  });

  test('跳过：不获得任何牌并回商店；开匣中刷新恢复同一界面与选项', async ({ page }) => {
    await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'orbit', consumableId: 'lone-star' }], [{ type: 'oracle', size: 'large' }, { type: 'joker', size: 'small' }]));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('casket-buy-0').click();
    await expect(page.getByTestId('pack-screen')).toBeVisible();
    await expect(page.locator('[data-testid^="pack-option-"]')).toHaveCount(4);
    const names = await optionNames(page);
    const money = await moneyOf(page);
    await page.reload();
    await page.getByTestId('continue-run').click();
    await expect(page.getByTestId('pack-screen')).toBeVisible();
    await expect(page.getByTestId('pack-screen').locator('h1')).toHaveText('星谕匣（大）');
    expect(await optionNames(page)).toEqual(names);
    expect(await moneyOf(page)).toBe(money);
    // v0.8（V8-15）：跳过是次要按钮且需二次确认——第一次只进入确认态（仍在开匣页），再点才跳过
    await page.getByTestId('pack-skip').click();
    await expect(page.getByTestId('pack-skip-cancel')).toBeVisible();
    await expect(page.getByTestId('pack-screen')).toBeVisible();
    await page.getByTestId('pack-skip').click();
    await expect(page.getByTestId('shop-screen')).toBeVisible();
    await expect(page.getByTestId('instrument-slots')).toHaveText('0 / 2');
    await expect(page.getByTestId('joker-slots')).toHaveText('0 / 5');
  });

  test('星币不足 / 星仪槽已满：按钮禁用并显示原因，不扣星币', async ({ page }) => {
    const shelf = shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'oracle', consumableId: 'forge-star' }], [{ type: 'orbit', size: 'small' }, { type: 'joker', size: 'small' }], 1);
    await openWithSave(page, withInstruments(shelf, ['lone-star', 'twin-birth']));
    await page.getByTestId('continue-run').click();
    await expect(page.getByTestId('shop-buy-0')).toBeDisabled();
    await expect(page.getByTestId('shop-buy-0')).toContainText('星币不足');
    await expect(page.getByTestId('shop-buy-1')).toContainText('星仪槽已满');
    await expect(page.getByTestId('casket-buy-0')).toContainText('星仪槽已满');
    expect(await moneyOf(page)).toBe(1);
    await expect(page.getByTestId('instrument-slots')).toHaveText('2 / 2');
  });
});
