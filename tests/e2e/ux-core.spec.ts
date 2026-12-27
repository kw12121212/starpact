// v05-ux-core：缺陷清零与布局（真实浏览器几何 / 命中 / 时序；桌面 1280×800 + 手机 390×844，zh-CN + English）。
import { test } from './fixtures';
import { buyCasket, newRun } from '../../src/engine/run';
import {
  bossRound,
  cardEl,
  cashoutState,
  expectNoHorizontalOverflow,
  expectReadableText,
  expectTapTargets,
  muteToggleCovering,
  nearlyDefeated,
  openWithSave,
  shopState,
  shopWith,
} from './helpers';
import {
  blankVisibleImages,
  boxOf,
  cardLayoutIssues,
  contrastOf,
  enterRound,
  hitAtCenter,
  jokerCardIssues,
  nineMarkedHand,
  overlapOf,
  verticalOrder,
  visiblePrimaryButtons,
  withDisabledJoker,
} from './ux-core-helpers';
import { freshRound, SEED } from './helpers';
import { withInstruments } from './helpers';

test.describe('v05-ux-core · card and sigil visuals', () => {
  test('rank, suit, marks, tags and ✓ never intersect on any card', async ({ page }, testInfo) => {
    await enterRound(page, nineMarkedHand());
    await test.expect(page.locator('.hand-row > .pcard')).toHaveCount(9);
    // 选中两张：✓ 与点数同行
    await cardEl(page, '10-clubs').click();
    await cardEl(page, '4-hearts').click();
    test.expect(await cardLayoutIssues(page)).toEqual([]);
    await expectTapTargets(page, 'round');
    await expectReadableText(page, 'round');
    await expectNoHorizontalOverflow(page, 'round');
    await test.expect(page.locator('[data-testid^="card-enh-"]')).toHaveCount(6);
    await test.expect(page.locator('[data-testid^="card-ed-"]')).toHaveCount(3);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task1-cards-${testInfo.project.name}.png` });
  });

  test('debuffed and forced tags stay inside the card; forced + debuffed share one bottom bar', async ({ page }) => {
    // 幽叶：全部扑克牌禁用；并把一张牌设为强制
    const base = bossRound('shadow-frond');
    const forcedUid = base.hand[0]!.uid;
    await enterRound(page, { ...base, forcedCardUid: forcedUid });
    test.expect(await cardLayoutIssues(page)).toEqual([]);
    const forced = page.locator(`[data-testid="card-${forcedUid}"]`);
    await test.expect(forced).toHaveClass(/forced/);
    await test.expect(forced).toHaveClass(/debuffed/);
    await test.expect(forced.locator('.tag')).toHaveCount(1);
    await test.expect(forced).toHaveAttribute('aria-label', /禁用/);
    await test.expect(forced).toHaveAttribute('aria-label', /强制/);
    await expectReadableText(page, 'round-debuffed');
  });

  test('sigil and instrument cards keep the name bar at the bottom and tags inside', async ({ page }) => {
    const run = withDisabledJoker(
      withInstruments(
        { ...bossRound('scarlet-core', ['stardust', 'gravel', 'twin-star', 'tri-glow', 'prism']), forcedCardUid: null },
        ['lone-star', 'twin-birth'],
      ),
      1,
    );
    await enterRound(page, run);
    test.expect(await jokerCardIssues(page)).toEqual([]);
    await test.expect(page.locator('.jcard.disabled .jtag')).toHaveText('禁用');
    await expectReadableText(page, 'round-jokers');

    const faceDown = bossRound('sun-fruit', ['stardust', 'gravel']);
    await enterRound(page, faceDown);
    await test.expect(page.locator('.jcard.facedown')).toHaveCount(2);
    test.expect(await jokerCardIssues(page)).toEqual([]);
  });

  test('shop and casket thumbnails show one buy price and no sell price', async ({ page }) => {
    await openWithSave(page, shopState(30, ['stardust', 'gravel', 'corona']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    for (let slot = 0; slot < 2; slot++) {
      const offer = page.getByTestId(`shop-slot-${slot}`);
      await test.expect(offer.locator('.jprice')).toHaveCount(0);
      await test.expect(offer.getByTestId(`shop-price-${slot}`)).toBeVisible();
      await test.expect(offer.getByTestId(`shop-buy-${slot}`)).toBeVisible();
    }
    await test.expect(page.getByTestId('shop-offers').locator('.jprice')).toHaveCount(0);
    await test.expect(page.getByTestId('shop-caskets').locator('.jprice')).toHaveCount(0);
    test.expect(await jokerCardIssues(page)).toEqual([]);
  });
});

test.describe('v05-ux-core · card and sigil visuals (English)', () => {
  test.use({ locale: 'en-US' });

  test('long English mark names never cover the rank or suit', async ({ page }, testInfo) => {
    await enterRound(page, nineMarkedHand());
    await cardEl(page, '10-clubs').click();
    test.expect(await cardLayoutIssues(page)).toEqual([]);
    await expectReadableText(page, 'round-en');
    await expectTapTargets(page, 'round-en');
    await expectNoHorizontalOverflow(page, 'round-en');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task1-cards-en-${testInfo.project.name}.png` });
  });

  test('English Debuffed label does not overflow the card', async ({ page }) => {
    await enterRound(page, bossRound('shadow-frond'));
    test.expect(await cardLayoutIssues(page)).toEqual([]);
    // 可访问名称仍是完整的 Debuffed；手机底部条显示短形 Debuff，桌面显示 Debuffed
    await test.expect(page.locator('.pcard.debuffed').first()).toHaveAttribute('aria-label', /Debuffed/);
    await expectReadableText(page, 'round-en-debuffed');
  });

  test('English sigil cards: Face down / Disabled stay inside', async ({ page }) => {
    await enterRound(page, withDisabledJoker(bossRound('sun-fruit', ['stardust', 'gravel']), 1));
    test.expect(await jokerCardIssues(page)).toEqual([]);
    await expectReadableText(page, 'round-en-facedown');
  });
});

test.describe('v05-ux-core · layout order, notice and copy defects', () => {
  test('notice × is hittable, closes the notice and leaves mute alone; nothing covers the toggle', async ({ page }) => {
    await openWithSave(page, newRun(SEED));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await page.getByTestId('skip-blind').click();
    await page.getByTestId('notice').waitFor();
    test.expect(await hitAtCenter(page, 'notice-dismiss')).toBe('notice-dismiss');
    test.expect(await overlapOf(page, 'mute-toggle', 'notice-dismiss')).toBe(0);
    test.expect(await overlapOf(page, 'mute-toggle', 'notice')).toBe(0);
    test.expect(await overlapOf(page, 'top-bar', 'notice')).toBe(0);
    const before = await page.getByTestId('mute-toggle').getAttribute('aria-pressed');
    await page.getByTestId('notice-dismiss').click();
    await test.expect(page.getByTestId('notice')).toHaveCount(0);
    test.expect(await page.getByTestId('mute-toggle').getAttribute('aria-pressed')).toBe(before);
    test.expect(await muteToggleCovering(page)).toEqual([]);
    await expectTapTargets(page, 'blind select with notice');
  });

  test('modal body text is left-aligned even on the centered title screen', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('settings-open').click();
    await page.getByTestId('settings-dialog').waitFor();
    const aligns = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid="settings-dialog"] p, [data-testid="settings-dialog"] li')).map((el) => getComputedStyle(el).textAlign),
    );
    test.expect(aligns.length).toBeGreaterThan(0);
    test.expect(aligns.every((a) => a === 'left' || a === 'start')).toBe(true);
  });

  test('the row above the hand says Hand n / max, not Breakdown; images paint on first frame', async ({ page }) => {
    await enterRound(page, freshRound());
    await test.expect(page.getByTestId('hand-count')).toHaveText('手牌 8 / 8');
    await test.expect(page.locator('.hand-levels-row')).not.toContainText('贡献明细');
    await test.expect(page.getByTestId('breakdown')).toBeAttached();
    await page.waitForTimeout(100);
    test.expect(await blankVisibleImages(page)).toEqual([]);
  });

  test('casket screen explains the block once', async ({ page }) => {
    const opened = buyCasket(shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'orbit', consumableId: 'lone-star' }], [{ type: 'orbit', size: 'small' }, { type: 'joker', size: 'small' }]), 0);
    test.expect(opened.ok).toBe(true);
    await openWithSave(page, opened.ok ? opened.state : shopState());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('pack-screen').waitFor();
    const text = await page.getByTestId('pack-screen').innerText();
    test.expect(text.split('开匣中').length - 1).toBe(1);
    await test.expect(page.getByTestId('pack-blocked-reason')).toBeVisible();
    await test.expect(page.locator('[data-testid="pack-hint"]')).toHaveCount(0);
    test.expect(await visiblePrimaryButtons(page)).toEqual(['跳过']);
  });

  test('disabled buttons and their reasons keep at least 4.5:1 contrast; discards exhausted copy', async ({ page }) => {
    await enterRound(page, { ...freshRound(), discardsLeft: 0 });
    await test.expect(page.getByTestId('discard-cards')).toBeDisabled();
    await test.expect(page.getByTestId('discard-cards')).toHaveText('弃牌已用完');
    test.expect(await contrastOf(page, 'discard-cards')).toBeGreaterThanOrEqual(4.5);

    await openWithSave(page, shopState(0));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await test.expect(page.getByTestId('shop-buy-0')).toBeDisabled();
    await test.expect(page.getByTestId('shop-buy-0')).toHaveText('星币不足');
    test.expect(await contrastOf(page, 'shop-buy-0')).toBeGreaterThanOrEqual(4.5);
    await test.expect(page.getByTestId('voucher-buy')).toBeDisabled();
    test.expect(await contrastOf(page, 'voucher-buy')).toBeGreaterThanOrEqual(4.5);
  });

  test('at most one gold primary button per screen', async ({ page }) => {
    const check = async (label: string) => {
      const primaries = await visiblePrimaryButtons(page);
      test.expect(primaries.length, `${label}: 金色主按钮 ${JSON.stringify(primaries)}`).toBeLessThanOrEqual(1);
    };
    await openWithSave(page, freshRound());
    await page.getByTestId('title-screen').waitFor();
    await check('title');
    await page.getByTestId('settings-open').click();
    await page.getByTestId('settings-dialog').waitFor();
    await check('settings');
    await page.getByTestId('settings-close').click();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await check('round');
    await openWithSave(page, newRun(SEED));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await test.expect(page.getByTestId('skip-blind')).toBeVisible();
    await check('blind select');
    await openWithSave(page, shopState(30));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await check('shop');
    await openWithSave(page, cashoutState());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('cashout-screen').waitFor();
    await check('cashout');
    await openWithSave(page, nearlyDefeated());
    await page.getByTestId('continue-run').click();
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('run-end').waitFor();
    await check('run end');
  });

  test('blind select reads blind info → eclipse → omen → preview → start; shop instruments follow owned sigils', async ({ page }) => {
    await openWithSave(page, newRun(SEED));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    test.expect(await verticalOrder(page, ['blind-info', 'boss-panel', 'skip-tag-panel', 'round-preview', 'blind-start'])).toEqual([
      'blind-info',
      'boss-panel',
      'skip-tag-panel',
      'round-preview',
      'blind-start',
    ]);
    await page.waitForTimeout(100);
    test.expect(await blankVisibleImages(page)).toEqual([]);
    await expectNoHorizontalOverflow(page, 'blind select');

    await openWithSave(page, shopState(30, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    test.expect(await verticalOrder(page, ['owned-jokers', 'instruments-panel'])).toEqual(['owned-jokers', 'instruments-panel']);
    const owned = await boxOf(page, 'owned-jokers');
    const instruments = await boxOf(page, 'instruments-panel');
    test.expect(instruments!.top - owned!.bottom).toBeLessThan(24);
    await page.waitForTimeout(100);
    test.expect(await blankVisibleImages(page)).toEqual([]);
    await expectNoHorizontalOverflow(page, 'shop');
  });
});

test.describe('v05-ux-core · layout order, notice and copy defects (English)', () => {
  test.use({ locale: 'en-US' });

  test('notice × works beside the mute toggle; at most one gold button', async ({ page }) => {
    await openWithSave(page, newRun(SEED));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await page.getByTestId('skip-blind').click();
    await page.getByTestId('notice').waitFor();
    test.expect(await hitAtCenter(page, 'notice-dismiss')).toBe('notice-dismiss');
    await page.getByTestId('notice-dismiss').click();
    await test.expect(page.getByTestId('notice')).toHaveCount(0);
    test.expect(await muteToggleCovering(page)).toEqual([]);
    test.expect((await visiblePrimaryButtons(page)).length).toBeLessThanOrEqual(1);
    await expectTapTargets(page, 'blind select en');
  });

  test('No discards left and Not enough Star Coins stay readable', async ({ page }) => {
    await enterRound(page, { ...freshRound(), discardsLeft: 0 });
    await test.expect(page.getByTestId('discard-cards')).toHaveText('No discards left');
    test.expect(await contrastOf(page, 'discard-cards')).toBeGreaterThanOrEqual(4.5);
    await test.expect(page.getByTestId('hand-count')).toHaveText('Hand 8 / 8');
    await openWithSave(page, shopState(0));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await test.expect(page.getByTestId('shop-buy-0')).toHaveText('Not enough Star Coins');
    test.expect(await contrastOf(page, 'shop-buy-0')).toBeGreaterThanOrEqual(4.5);
    test.expect((await visiblePrimaryButtons(page)).length).toBeLessThanOrEqual(1);
    await expectReadableText(page, 'shop en');
  });
});
