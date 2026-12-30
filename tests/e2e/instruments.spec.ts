// v0.2：星仪栏与详情、目标选择、牌面标记与牌型等级、岁金结算、静音开关与无音频降级、v1 存档码迁移。
import { text } from './messageText';
import { expect, test, type Page } from './fixtures';
import { cardEl, cashoutState, claimCashoutUi, freshRound, openWithSave, shopState, shopWith, withInstruments, withMods } from './helpers';
import { startNewRun } from './helpers';
import { confirmTwoStep } from './ux-polish-helpers';
import { leaveShop } from '../../src/engine/run';
import { encodeSaveCode, decodeSaveCode } from '../../src/platform/saveCode';
import { validateRunV1, type CardV1 } from '../../src/engine/saveLegacy';
import { toEnvelope } from '../../src/engine/save';
import { cardFace } from '../../src/engine/cards';
import type { RunState } from '../../src/engine/types';

const badge = (page: Page, face: string, kind: 'enh' | 'ed') => page.locator(`[data-face="${face}"] .mod.${kind} .mod-full`);
const moneyOf = async (page: Page) => Number((await page.getByTestId('money').innerText()).replace(/\D/g, ''));

test.describe('星仪与牌面改造', () => {
  test('对局页显示 2 个星仪槽，空槽可见，星仪有图与名称', async ({ page }) => {
    await openWithSave(page, withInstruments(freshRound(), ['forge-star']));
    await page.getByTestId('continue-run').click();
    await expect(page.getByTestId('instrument-1')).toContainText('铸星');
    await expect(page.getByTestId('instrument-art-1')).toHaveJSProperty('naturalWidth', 256);
    await expect(page.getByTestId('instrument-empty')).toHaveCount(1);
    await expect(page.getByTestId('instrument-slots')).toHaveText('1 / 2');
  });

  test('铸星：打开详情 → 使用 → 选 1 张 → 确认，牌面变炽核、星仪消耗', async ({ page }) => {
    await openWithSave(page, withInstruments(freshRound(), ['forge-star']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('instrument-1').click();
    await expect(page.getByTestId('instrument-detail')).toBeVisible();
    await page.getByTestId('instrument-use').click();
    await expect(page.getByTestId('target-picker')).toBeVisible();
    await expect(page.getByTestId('target-confirm')).toBeDisabled();
    await page.locator('[data-testid="target-picker"] [data-face="9-clubs"]').click();
    await expect(page.getByTestId('target-picker-count')).toContainText('已选 1');
    await page.getByTestId('target-confirm').click();
    await expect(page.getByTestId('instrument-detail')).toHaveCount(0);
    await expect(cardEl(page, '9-clubs')).toHaveAttribute('data-enh', 'ember-core');
    await expect(badge(page, '9-clubs', 'enh')).toHaveText('炽核');
    await expect(page.getByTestId('instrument-empty')).toHaveCount(2);
    await expect(page.getByTestId('instrument-slots')).toHaveText('0 / 2');
  });

  test('目标选择取消：不改动任何牌与星仪', async ({ page }) => {
    await openWithSave(page, withInstruments(freshRound(), ['split-crystal']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('instrument-1').click();
    await page.getByTestId('instrument-use').click();
    await page.locator('[data-testid="target-picker"] [data-face="J-diamonds"]').click();
    await page.getByTestId('target-cancel').click();
    await expect(page.getByTestId('target-picker')).toHaveCount(0);
    await expect(page.getByTestId('instrument-1')).toBeVisible();
    await expect(cardEl(page, 'J-diamonds')).not.toHaveAttribute('data-enh', /.*/);
  });

  test('需要手牌目标的星仪在对局外被阻止并显示原因', async ({ page }) => {
    const base = freshRound();
    const blind: RunState = { ...base, phase: 'blind-select', hand: [], drawPile: base.deck, discardPile: [], roundScore: 0, handsLeft: 0 };
    await openWithSave(page, withInstruments(blind, ['frost-etch']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('instrument-1').click();
    await expect(page.getByTestId('instrument-use')).toBeDisabled();
    await expect(page.getByTestId('instrument-use-blocked')).toContainText('手牌');
  });

  for (const where of ['商店', '选盲'] as const) {
    test(`需要手牌目标的星仪在${where}（有残留手牌）不可用：使用按钮禁用并显示阶段原因，不出现目标选择器`, async ({ page }) => {
      let s = withInstruments(shopState(20, []), ['forge-star']);
      if (where === '选盲') {
        const left = leaveShop(s);
        if (!left.ok) throw new Error(text(left.reason));
        s = left.state;
      }
      expect(s.hand.length).toBeGreaterThan(0);
      await openWithSave(page, s);
      await page.getByTestId('continue-run').click();
      await expect(page.getByTestId(where === '商店' ? 'shop-screen' : 'blind-select-screen')).toBeVisible();
      await page.getByTestId('instrument-1').click();
      await expect(page.getByTestId('instrument-detail')).toBeVisible();
      await expect(page.getByTestId('instrument-use')).toBeDisabled();
      await expect(page.getByTestId('instrument-use-blocked')).toHaveText('需要选择手牌的星仪只能在对局中使用');
      await expect(page.getByTestId('target-picker')).toHaveCount(0);
      await page.getByTestId('modal-close').click();
      await expect(page.getByTestId('instrument-1')).toBeVisible();
      await expect(page.getByTestId('instrument-slots')).toHaveText('1 / 2');
    });
  }

  test('牌面直接显示附魔与星印；出牌结果带 Lv.与逐来源贡献；等级面板列出 12 个牌型', async ({ page }) => {
    let s = withMods(freshRound(), '5-clubs', 'ember-core', 'frost-mark');
    // 底注抬高，避免这一手直接击破盲注跳到结算
    s = { ...s, ante: 4, handLevels: { ...s.handLevels, pair: 2 } };
    await openWithSave(page, s);
    await page.getByTestId('continue-run').click();
    await expect(cardEl(page, '5-clubs')).toHaveAttribute('data-enh', 'ember-core');
    await expect(cardEl(page, '5-clubs')).toHaveAttribute('data-ed', 'frost-mark');
    await expect(badge(page, '5-clubs', 'enh')).toHaveText('炽核');
    await expect(badge(page, '5-clubs', 'ed')).toHaveText('霜印');
    await page.getByTestId('hand-levels-open').click();
    await expect(page.getByTestId('hand-levels-table').locator('tbody tr')).toHaveCount(12);
    await expect(page.getByTestId('hand-level-value-pair')).toHaveText('Lv.2');
    await expect(page.getByTestId('hand-level-value-flush')).toHaveText('Lv.1');
    await page.getByTestId('modal-close').click();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await expect(page.getByTestId('hand-level')).toHaveText('Lv.2');
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('hand-type')).toHaveText('一对');
    await expect(page.getByTestId('hand-level')).toHaveText('Lv.2');
    await expect(page.getByTestId('breakdown')).toContainText('炽核');
    await expect(page.getByTestId('breakdown')).toContainText('霜印');
  });

  test('结算单独列出岁金卡牌收入，确认后一次性入账', async ({ page }) => {
    let s = cashoutState();
    s = withMods(s, '3-spades', 'gold-year', null);
    s = withMods(s, '2-hearts', 'gold-year', null);
    await openWithSave(page, s);
    await page.getByTestId('continue-run').click();
    await expect(page.getByTestId('cashout-gold-row')).toContainText('2 张 × $3');
    await expect(page.getByTestId('cashout-gold')).toHaveText('+$6');
    const text = await page.getByTestId('cashout-screen').innerText();
    const current = Number(text.match(/星币：\$(\d+)/)![1]);
    const after = Number(text.match(/→ \$(\d+)/)![1]);
    const total = Number((await page.getByTestId('cashout-total').innerText()).replace(/\D/g, ''));
    expect(total).toBeGreaterThanOrEqual(6);
    expect(after).toBe(current + total);
    await claimCashoutUi(page);
    await expect(page.getByTestId('shop-screen')).toBeVisible();
    expect(await moneyOf(page)).toBe(after);
  });

  test('商店：星轨可直接使用；买星仪后可出售', async ({ page }) => {
    const shelf = shopWith(
      [
        { kind: 'joker', jokerId: 'stardust' },
        { kind: 'orbit', consumableId: 'lone-star' },
      ],
      [],
    );
    await openWithSave(page, withInstruments(shelf, ['twin-birth']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('instrument-1').click();
    await page.getByTestId('instrument-use').click();
    await expect(page.getByTestId('instrument-detail')).toHaveCount(0);
    await expect(page.getByTestId('instrument-empty')).toHaveCount(2);
    await page.getByTestId('hand-levels-open').click();
    await expect(page.getByTestId('hand-level-value-pair')).toHaveText('Lv.2');
    await page.getByTestId('modal-close').click();
    const before = await moneyOf(page);
    await page.getByTestId('shop-buy-1').click();
    await expect(page.getByTestId('instrument-slots')).toHaveText('1 / 2');
    expect(await moneyOf(page)).toBe(before - 3);
    // 双生占了 uid 1，买进的孤星是 uid 2
    await page.getByTestId('instrument-2').click();
    await confirmTwoStep(page, 'instrument-sell-2', 'instrument-sell-cancel-2');
    await expect(page.getByTestId('instrument-empty')).toHaveCount(2);
    expect(await moneyOf(page)).toBe(before - 3 + 1);
  });
});

test.describe('音频与设置', () => {
  // 设置键里还会有自动更新检查写入的「上次检查时间」等字段（增量合并）：这里只断言静音字段
  const storedMuted = async (page: Page): Promise<unknown> =>
    page.evaluate(() => (JSON.parse(localStorage.getItem('starpact:settings:v1') ?? 'null') as { muted?: unknown } | null)?.muted);

  test('静音开关：立即更新 aria 状态、刷新后保持、与新游戏互不影响，控件至少 44×44', async ({ page }) => {
    await openWithSave(page, freshRound());
    const toggle = page.getByTestId('mute-toggle');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    const box = (await toggle.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(await storedMuted(page)).toBe(true);
    await page.reload();
    await expect(page.getByTestId('mute-toggle')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('mute-toggle').click();
    await expect(page.getByTestId('mute-toggle')).toHaveAttribute('aria-pressed', 'false');
    await page.getByTestId('mute-toggle').click();
    await startNewRun(page);
    await page.getByTestId('confirm-new-game').click();
    await expect(page.getByTestId('blind-select-screen')).toBeVisible();
    expect(await storedMuted(page), '新游戏不改动静音设置').toBe(true);
  });

  test('设置损坏回退为开启；没有 AudioContext 时游戏照常、开关仍可持久化', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('starpact:settings:v1', '{broken');
      Object.defineProperty(window, 'AudioContext', { value: undefined, configurable: true });
    });
    await openWithSave(page, freshRound());
    await expect(page.getByTestId('mute-toggle')).toHaveAttribute('aria-pressed', 'false');
    await page.getByTestId('continue-run').click();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('last-score')).not.toHaveText('');
    await page.getByTestId('mute-toggle').click();
    await expect(page.getByTestId('mute-toggle')).toHaveAttribute('aria-pressed', 'true');
    expect(await storedMuted(page)).toBe(true);
  });
});

test.describe('存档码 v1 导入', () => {
  test('v0.1.0 存档码导入后迁移为 v2：有实例标识、等级全 1、星仪空', async ({ page }) => {
    const base = freshRound();
    const toV1Card = (c: RunState['deck'][number]): CardV1 => ({ id: cardFace(c.rank, c.suit), rank: c.rank, suit: c.suit });
    const v2 = base as unknown as Record<string, unknown>;
    const v1: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(v2)) {
      if (['handLevels', 'instruments', 'shopCount', 'instrumentCounter', 'cardUidCounter', 'forcedCardUid', 'playedThisAnte'].includes(k)) continue;
      v1[k] = v;
    }
    v1.deck = base.deck.map(toV1Card);
    v1.hand = base.hand.map(toV1Card);
    v1.drawPile = base.drawPile.map(toV1Card);
    v1.discardPile = base.discardPile.map(toV1Card);
    v1.playedThisAnte = [];
    v1.forcedCardId = null;
    v1.lastHand = null;
    v1.shop = null;
    v1.uidCounter = 0;
    expect(validateRunV1(v1).ok).toBe(true);
    const code = encodeSaveCode({ schema: 'starpact-save', version: 1, run: v1 } as unknown as ReturnType<typeof toEnvelope>);
    expect(decodeSaveCode(code).ok).toBe(true);
    await page.goto('/');
    await page.getByTestId('import-save').click();
    await page.getByTestId('import-code-text').fill(code);
    await page.getByTestId('do-import').click();
    await expect(page.getByTestId('round-screen')).toBeVisible();
    await expect(page.locator('.notice')).toContainText('迁移');
    await expect(page.getByTestId('instrument-empty')).toHaveCount(2);
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('starpact:save:v3')!)).version).toBe(3);
    expect(await page.evaluate(() => localStorage.getItem('starpact:save:v2'))).toBeNull();
    expect(await page.evaluate(() => localStorage.getItem('starpact:save:v1'))).toBeNull();
    await page.getByTestId('hand-levels-open').click();
    await expect(page.getByTestId('hand-level-value-pair')).toHaveText('Lv.1');
  });
});
