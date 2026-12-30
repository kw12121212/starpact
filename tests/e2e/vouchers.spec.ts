// 商店星券与牌面匣 UI：待售/购买/已拥有/动态槽位/当店即时改价/星币不足/待售跨店、牌面匣开匣/选牌/跳过/刷新恢复、手机与桌面布局。
import { expect, test, type Page } from './fixtures';
import type { RunState, VoucherId } from '../../src/engine/types';
import { cashoutState, claimCashoutUi, openWithSave, shopWith } from './helpers';

const moneyOf = async (page: Page) => Number((await page.getByTestId('money').innerText()).replace(/\D/g, ''));
const priceOf = (page: Page, testId: string) => page.getByTestId(testId).innerText();
const savedRun = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('starpact:save:v3') ?? '{}').run as RunState);

async function openShop(page: Page, run: RunState) {
  await openWithSave(page, run);
  await page.getByTestId('continue-run').click();
  await page.getByTestId('shop-screen').waitFor();
}

async function expectLayoutOk(page: Page, ...testIds: string[]) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  for (const id of testIds) {
    const box = await page.getByTestId(id).first().boundingBox();
    expect(box, id).not.toBeNull();
    expect(box!.width, id).toBeGreaterThanOrEqual(44);
    expect(box!.height, id).toBeGreaterThanOrEqual(44);
  }
}

const withOffer = (run: RunState, offer: VoucherId | null, over: Partial<RunState> = {}): RunState => ({ ...run, voucherOffer: offer, ...over });

test.describe('shop vouchers', () => {
  test('shop shows the offered voucher (art, name, effect, $10, buy button) and the owned list; buying updates money, list, offer and slot limit', async ({ page }) => {
    const run = withOffer(shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'joker', jokerId: 'gravel' }], [], 30), 'broad-pact');
    await openShop(page, run);
    await expect(page.getByTestId('voucher-offer')).toBeVisible();
    await expect(page.getByTestId('voucher-art')).toHaveJSProperty('naturalWidth', 256);
    await expect(page.getByTestId('voucher-name')).toHaveText('广契券');
    await expect(page.getByTestId('voucher-price')).toHaveText('$10');
    await expect(page.getByTestId('owned-vouchers')).toHaveAttribute('data-count', '0');
    await expect(page.getByTestId('joker-slots')).toHaveText('0 / 5');
    await page.getByTestId('voucher-buy').click();
    await expect(page.getByTestId('money')).toContainText('$20');
    expect(await moneyOf(page)).toBe(20);
    await expect(page.getByTestId('voucher-offer')).toHaveCount(0);
    await expect(page.getByTestId('voucher-none')).toBeVisible();
    await expect(page.getByTestId('owned-voucher-broad-pact')).toBeVisible();
    await expect(page.getByTestId('owned-vouchers')).toHaveAttribute('data-count', '1');
    await expect(page.getByTestId('joker-slots')).toHaveText('0 / 6');
    // 刷新后保持
    await page.reload();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('joker-slots')).toHaveText('0 / 6');
    await expect(page.getByTestId('owned-voucher-broad-pact')).toBeVisible();
    expect((await savedRun(page)).vouchers).toEqual(['broad-pact']);
  });

  test('insufficient money: buy button disabled with the reason, nothing changes', async ({ page }) => {
    await openShop(page, withOffer(shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'joker', jokerId: 'gravel' }], [], 9), 'full-hand'));
    await expect(page.getByTestId('voucher-buy')).toBeDisabled();
    await expect(page.getByTestId('voucher-buy')).toContainText('星币不足');
    expect(await moneyOf(page)).toBe(9);
    expect((await savedRun(page)).vouchers).toEqual([]);
  });

  test('an unbought offer carries over to the next shop', async ({ page }) => {
    const cash = cashoutState(['stardust']);
    await openWithSave(page, withOffer({ ...cash, money: 25 }, 'lingering-interest'));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('cashout-screen').waitFor();
    await claimCashoutUi(page);
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('voucher-offer')).toHaveAttribute('data-voucher', 'lingering-interest');
    await expect(page.getByTestId('voucher-name')).toHaveText('余息券');
  });

  test('buying merchant-pact immediately reprices unsold slots (min $1) in this shop; sold slots and the voucher price stay unchanged', async ({ page }) => {
    const run = withOffer(
      shopWith(
        [
          { kind: 'joker', jokerId: 'stardust' },
          { kind: 'joker', jokerId: 'corona', sold: true },
        ],
        [{ type: 'orbit', size: 'small' }, { type: 'joker', size: 'mega' }],
        50,
      ),
      'merchant-pact',
    );
    await openShop(page, run);
    const before = [await priceOf(page, 'shop-price-0'), await priceOf(page, 'shop-price-1'), await priceOf(page, 'casket-price-0'), await priceOf(page, 'casket-price-1')];
    expect(before).toEqual(['$2', '$8', '$4', '$8']);
    await expect(page.getByTestId('voucher-price')).toHaveText('$10');
    await page.getByTestId('voucher-buy').click();
    expect(await moneyOf(page)).toBe(40);
    const after = [await priceOf(page, 'shop-price-0'), await priceOf(page, 'shop-price-1'), await priceOf(page, 'casket-price-0'), await priceOf(page, 'casket-price-1')];
    // 星屑 $2 → $1（最低 $1）；已售的日冕仍显示 $8；星匣 $4 → $3、$8 → $7
    expect(after).toEqual(['$1', '$8', '$3', '$7']);
  });

  test('buying light-shake in a shop that already paid one reroll: the reroll button immediately shows $3+1=$4 and charges $4', async ({ page }) => {
    const base = shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'joker', jokerId: 'gravel' }], [], 50);
    const run = withOffer({ ...base, shop: { ...base.shop!, paidRerolls: 1 } }, 'light-shake');
    await openShop(page, run);
    await expect(page.getByTestId('reroll-shop')).toContainText('$6');
    await page.getByTestId('voucher-buy').click();
    await expect(page.getByTestId('reroll-shop')).toContainText('$4');
    await page.getByTestId('reroll-shop').click();
    expect(await moneyOf(page)).toBe(36);
    await expect(page.getByTestId('reroll-shop')).toContainText('$5');
  });

  test('slot limits reflect vouchers: 6 sigil slots and 3 instrument slots', async ({ page }) => {
    const base = shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'joker', jokerId: 'gravel' }], [], 20);
    const run = { ...base, vouchers: ['broad-pact' as const, 'instrument-voucher' as const], voucherOffer: null, jokerLimit: 6, instrumentLimit: 3 };
    await openShop(page, run);
    await expect(page.getByTestId('joker-slots')).toHaveText('0 / 6');
    await expect(page.getByTestId('instrument-slots')).toHaveText('0 / 3');
    await expect(page.getByTestId('instrument-empty')).toHaveCount(3);
    await expect(page.getByTestId('owned-vouchers')).toHaveAttribute('data-count', '2');
  });
});

test.describe('standard casket', () => {
  test('buy with full slots, open to 3 card-face options with enh/seal text and art, pick one → back to shop with the card added to the deck', async ({ page }) => {
    const base = shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'joker', jokerId: 'gravel' }], [{ type: 'standard', size: 'small' }, { type: 'orbit', size: 'small' }], 30);
    const run: RunState = {
      ...base,
      jokers: (['stardust', 'gravel', 'twin-star', 'tri-glow', 'prism'] as const).map((id, i) => ({ uid: i + 1, id, disabled: false, faceDown: false })),
      uidCounter: 5,
      instruments: [{ uid: 1, id: 'lone-star' }, { uid: 2, id: 'twin-birth' }],
      instrumentCounter: 2,
    };
    await openShop(page, run);
    await expect(page.getByTestId('casket-art-0')).toHaveJSProperty('naturalWidth', 256);
    await expect(page.getByTestId('casket-art-0')).toHaveAttribute('data-casket-type', 'standard');
    await expect(page.getByTestId('casket-slot-0')).toContainText('牌面匣');
    await expect(page.getByTestId('casket-buy-0')).toBeEnabled();
    await expect(page.getByTestId('casket-buy-1')).toContainText('星仪槽已满');
    const deckBefore = (await savedRun(page)).deck.length;
    await page.getByTestId('casket-buy-0').click();
    await page.getByTestId('pack-screen').waitFor();
    await expect(page.getByTestId('money')).toContainText('$26');
    await expect(page.locator('[data-testid^="pack-option-"]')).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      await expect(page.getByTestId(`pack-option-${i}`)).toHaveAttribute('data-option-kind', 'card');
      await expect(page.getByTestId(`pack-card-${i}`)).toBeVisible();
      await expect(page.getByTestId(`pack-card-face-${i}`)).not.toHaveText('');
      await expect(page.getByTestId(`pack-card-mods-${i}`)).toContainText(/附魔/);
    }
    const facesBefore = await page.locator('[data-testid^="pack-card-face-"]').allInnerTexts();
    // 刷新恢复同一开匣界面与选项
    await page.reload();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('pack-screen').waitFor();
    expect(await page.locator('[data-testid^="pack-card-face-"]').allInnerTexts()).toEqual(facesBefore);
    await page.getByTestId('pack-option-0').getByRole('button', { name: '选择' }).click();
    await page.getByTestId('shop-screen').waitFor();
    expect((await savedRun(page)).deck.length).toBe(deckBefore + 1);
    await expect(page.getByTestId('casket-slot-0')).toHaveAttribute('data-sold', 'true');
    await expectLayoutOk(page, 'casket-buy-1', 'reroll-shop');
  });

  test('skip returns to the shop without changing the deck; pack phase blocks shop actions visibly', async ({ page }) => {
    await openShop(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'joker', jokerId: 'gravel' }], [{ type: 'standard', size: 'mega' }, { type: 'orbit', size: 'small' }], 30));
    const deckBefore = (await savedRun(page)).deck.length;
    await page.getByTestId('casket-buy-0').click();
    await page.getByTestId('pack-screen').waitFor();
    await expect(page.locator('[data-testid^="pack-option-"]')).toHaveCount(5);
    // v05-ux-polish：开匣时不再渲染禁用的重摇 / 离店按钮，只有明确的阻断说明
    await expect(page.getByTestId('pack-reroll-blocked')).toHaveCount(0);
    await expect(page.getByTestId('pack-leave-blocked')).toHaveCount(0);
    await expect(page.getByTestId('pack-blocked-reason')).toBeVisible();
    await expectLayoutOk(page, 'pack-skip');
    // v0.8（V8-15）：跳过需二次确认——第一次只进入确认态，再点才跳过
    await page.getByTestId('pack-skip').click();
    await expect(page.getByTestId('pack-skip-cancel')).toBeVisible();
    await expect(page.getByTestId('pack-screen')).toBeVisible();
    await page.getByTestId('pack-skip').click();
    await page.getByTestId('shop-screen').waitFor();
    expect((await savedRun(page)).deck.length).toBe(deckBefore);
  });

  test('voucher panel and standard casket keep the shop layout within the viewport with tappable controls', async ({ page }) => {
    await openShop(page, withOffer(shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'joker', jokerId: 'gravel' }], [{ type: 'standard', size: 'small' }, { type: 'joker', size: 'small' }], 30), 'merchant-pact'));
    await expectLayoutOk(page, 'voucher-buy', 'casket-buy-0', 'shop-buy-0');
  });
});
