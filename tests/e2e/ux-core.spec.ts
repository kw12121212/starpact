// v05-ux-core：缺陷清零与布局（真实浏览器几何 / 命中 / 时序；桌面 1280×800 + 手机 390×844，zh-CN + English）。
import { test } from './fixtures';
import { buyCasket, newRun } from '../../src/engine/run';
import { contentLabel } from '../../src/i18n/content';
import type { RunState } from '../../src/engine/types';
import {
  bossRound,
  cardEl,
  cashoutState,
  expectNoHorizontalOverflow,
  expectReadableText,
  expectTapTargets,
  muteToggleCovering,
  nearlyDefeated,
  openWithSettings,
  openWithSave,
  shopState,
  shopWith,
  watchExternalRequests,
  withJokers,
  claimCashoutUi,
} from './helpers';
import {
  blankVisibleImages,
  boxOf,
  card,
  cardLayoutIssues,
  contrastOf,
  enterRound,
  hitAtCenter,
  jokerCardIssues,
  nineMarkedHand,
  settingsSelectRowIssues,
  overlapOf,
  verticalOrder,
  visiblePrimaryButtons,
  withDisabledJoker,
  withHand,
} from './ux-core-helpers';
import { freshRound, SEED } from './helpers';
import { startNewRun } from './helpers';
import { withInstruments } from './helpers';
import { confirmTwoStep } from './ux-polish-helpers';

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
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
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
    // v0.8（V8-15）：开匣页「选择」是主按钮（每个选项一个），「跳过」降为次要按钮且需二次确认
    test.expect(await visiblePrimaryButtons(page)).toEqual(['选择', '选择', '选择']);
  });

  test('disabled buttons and their reasons keep at least 4.5:1 contrast; discards exhausted copy', async ({ page }) => {
    await enterRound(page, { ...freshRound(), discardsLeft: 0 });
    await test.expect(page.getByTestId('discard-cards')).toBeDisabled();
    await test.expect(page.getByTestId('discard-cards')).toHaveText('弃牌用尽'); // v0.9 按钮文字规范定稿（v09-button-text-layout）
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
    await page.getByTestId('outcome-continue').click(); // v06：停留不再自动进入，显式点「继续」
    await page.getByTestId('run-end').waitFor();
    await check('run end');
  });

  test('blind select reads blind info → eclipse → omen → preview → start; shop instruments follow owned sigils', async ({ page, isMobile }) => {
    await openWithSave(page, newRun(SEED));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    if (isMobile) {
      // 手机单列：盲注信息 → 星蚀 → 星签 / 预览 → 开始对局
      test.expect(await verticalOrder(page, ['blind-info', 'boss-panel', 'skip-tag-panel', 'round-preview', 'blind-start'])).toEqual([
        'blind-info',
        'boss-panel',
        'skip-tag-panel',
        'round-preview',
        'blind-start',
      ]);
    } else {
      // 桌面双栏：左列 盲注信息 → 星蚀 → 预览 → 开始；星签在右列
      const g = await pageGeometry(page, ['blind-info', 'boss-panel', 'skip-tag-panel', 'round-preview', 'blind-start']);
      test.expect(g.boxes['boss-panel']!.top).toBeGreaterThanOrEqual(g.boxes['blind-info']!.bottom);
      test.expect(g.boxes['round-preview']!.top).toBeGreaterThanOrEqual(g.boxes['boss-panel']!.bottom);
      test.expect(g.boxes['blind-start']!.top).toBeGreaterThanOrEqual(g.boxes['round-preview']!.bottom);
      test.expect(g.boxes['skip-tag-panel']!.left).toBeGreaterThanOrEqual(g.boxes['blind-info']!.right);
    }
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
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    await page.getByTestId('notice').waitFor();
    test.expect(await hitAtCenter(page, 'notice-dismiss')).toBe('notice-dismiss');
    await page.getByTestId('notice-dismiss').click();
    await test.expect(page.getByTestId('notice')).toHaveCount(0);
    test.expect(await muteToggleCovering(page)).toEqual([]);
    test.expect((await visiblePrimaryButtons(page)).length).toBeLessThanOrEqual(1);
    await expectTapTargets(page, 'blind select en');
  });

  test('None left and Need more coins stay readable', async ({ page }) => {
    await enterRound(page, { ...freshRound(), discardsLeft: 0 });
    await test.expect(page.getByTestId('discard-cards')).toHaveText('None left'); // v0.9 按钮文字规范定稿
    test.expect(await contrastOf(page, 'discard-cards')).toBeGreaterThanOrEqual(4.5);
    await test.expect(page.getByTestId('hand-count')).toHaveText('Hand 8 / 8');
    await openWithSave(page, shopState(0));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await test.expect(page.getByTestId('shop-buy-0')).toHaveText('Need more coins'); // v0.9 按钮文字规范定稿
    test.expect(await contrastOf(page, 'shop-buy-0')).toBeGreaterThanOrEqual(4.5);
    test.expect((await visiblePrimaryButtons(page)).length).toBeLessThanOrEqual(1);
    await expectReadableText(page, 'shop en');
  });
});

/** 局内菜单入口：可见、≥44×44、在顶栏内、与静音开关并列不重叠 */
async function expectMenuEntry(page: import('./fixtures').Page): Promise<void> {
  await test.expect(page.getByTestId('run-menu-open')).toBeVisible();
  const box = await page.getByTestId('run-menu-open').boundingBox();
  test.expect(box).not.toBeNull();
  test.expect(box!.width).toBeGreaterThanOrEqual(44);
  test.expect(box!.height).toBeGreaterThanOrEqual(44);
  test.expect(await overlapOf(page, 'run-menu-open', 'mute-toggle')).toBe(0);
  test.expect(await overlapOf(page, 'run-menu-open', 'top-bar')).toBeGreaterThan(0);
  test.expect(await overlapOf(page, 'mute-toggle', 'top-bar')).toBeGreaterThan(0);
}

const savedRunText = (page: import('./fixtures').Page): Promise<string | null> =>
  page.evaluate(() => localStorage.getItem('starpact:save:v3'));

const handFaces = (page: import('./fixtures').Page): Promise<string[]> =>
  page.evaluate(() => Array.from(document.querySelectorAll('.hand-row > .pcard')).map((el) => el.getAttribute('data-face') ?? ''));

async function continueInto(page: import('./fixtures').Page, run: RunState, testId: string): Promise<void> {
  await openWithSave(page, run);
  await page.getByTestId('continue-run').click();
  await page.getByTestId(testId).waitFor();
}

test.describe('v05-ux-core · in-run menu', () => {
  test('the entry sits in the top bar beside the mute toggle in all five in-run phases, never on the end screen', async ({ page }) => {
    const phases: [string, () => Promise<void>][] = [
      ['blind-select-screen', () => continueInto(page, newRun(SEED), 'blind-select-screen')],
      ['round-screen', () => continueInto(page, freshRound(), 'round-screen')],
      ['cashout-screen', () => continueInto(page, cashoutState(), 'cashout-screen')],
      ['shop-screen', () => continueInto(page, shopState(), 'shop-screen')],
      [
        'pack-screen',
        async () => {
          const opened = buyCasket(
            shopWith(
              [{ kind: 'joker', jokerId: 'stardust' }, { kind: 'orbit', consumableId: 'lone-star' }],
              [{ type: 'orbit', size: 'small' }, { type: 'joker', size: 'small' }],
            ),
            0,
          );
          await continueInto(page, opened.ok ? opened.state : shopState(), 'pack-screen');
        },
      ],
    ];
    for (const [testId, enter] of phases) {
      await enter();
      await expectMenuEntry(page);
      await page.getByTestId('run-menu-open').click();
      await page.getByTestId('run-menu').waitFor();
      for (const item of ['run-menu-resume', 'run-menu-settings', 'run-menu-export', 'run-menu-back-title', 'run-menu-abandon']) {
        await test.expect(page.getByTestId(item)).toBeVisible();
        const box = await page.getByTestId(item).boundingBox();
        test.expect(box!.height, `${testId}/${item}`).toBeGreaterThanOrEqual(44);
      }
      await expectTapTargets(page, `menu on ${testId}`);
      await page.getByTestId('run-menu-resume').click();
      await test.expect(page.getByTestId('run-menu')).toHaveCount(0);
    }

    await continueInto(page, nearlyDefeated(), 'round-screen');
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click(); // v06：停留不再自动进入，显式点「继续」
    await page.getByTestId('run-end').waitFor();
    await test.expect(page.getByTestId('run-menu-open')).toHaveCount(0);
  });

  test('opening, switching language inside the menu and resuming never touch the save; nothing goes to the network', async ({ page }) => {
    const external = watchExternalRequests(page);
    await openWithSettings(page, { autoUpdateCheck: false });
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    const before = await savedRunText(page);
    const facesBefore = await handFaces(page);

    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu').waitFor();
    await page.getByTestId('run-menu-settings').click();
    await page.getByTestId('settings-dialog').waitFor();
    await page.getByTestId('language-select').selectOption('en');
    await test.expect(page.locator('[data-testid="settings-dialog"] h2')).toHaveText('Settings & Updates');
    await page.getByTestId('settings-close').click();
    await page.getByTestId('run-menu').waitFor();
    await test.expect(page.locator('[data-testid="run-menu"] h2')).toHaveText('In-run Menu');
    await test.expect(page.getByTestId('run-menu-abandon')).toHaveText('Abandon Run');
    await page.getByTestId('run-menu-resume').click();
    await test.expect(page.getByTestId('run-menu')).toHaveCount(0);
    await test.expect(page.getByTestId('play-hand')).toHaveText('Play'); // v0.9 按钮文字规范定稿（Play Hand → Play）
    test.expect(await savedRunText(page)).toBe(before);
    test.expect(await handFaces(page)).toEqual(facesBefore);
    test.expect(external.filter((u) => !u.includes('127.0.0.1'))).toEqual([]);
  });

  test('Save and Return to Title, then Continue restores the identical run', async ({ page }) => {
    await enterRound(page, freshRound());
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await test.expect(page.getByTestId('hands-left')).toHaveText('3');
    await test.expect(page.getByTestId('last-score')).not.toHaveText('');
    const faces = await handFaces(page);
    const score = await page.getByTestId('score-total').innerText();
    const money = await page.getByTestId('money').innerText();

    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu').waitFor();
    await test.expect(page.getByTestId('run-menu-back-title-hint')).toContainText('已自动保存');
    await page.getByTestId('run-menu-back-title').click();
    await page.getByTestId('title-screen').waitFor();
    await test.expect(page.getByTestId('run-menu-open')).toHaveCount(0);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    test.expect(await handFaces(page)).toEqual(faces);
    await test.expect(page.getByTestId('score-total')).toHaveText(score);
    await test.expect(page.getByTestId('money')).toHaveText(money);
    await test.expect(page.getByTestId('hands-left')).toHaveText('3');
  });

  test('Abandon: cancel keeps everything; confirm clears the save and hides Continue', async ({ page }) => {
    await enterRound(page, freshRound());
    const before = await savedRunText(page);
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-abandon').click();
    await page.getByTestId('abandon-confirm').waitFor();
    await page.getByTestId('abandon-cancel').click();
    await test.expect(page.getByTestId('abandon-confirm')).toHaveCount(0);
    // 取消放弃：回到局内菜单主面板，对局与存档都不变
    await page.getByTestId('run-menu').waitFor();
    test.expect(await savedRunText(page)).toBe(before);
    await page.getByTestId('run-menu-abandon').click();
    await page.getByTestId('abandon-confirm').waitFor();
    await page.getByTestId('abandon-confirm-button').click();
    await page.getByTestId('title-screen').waitFor();
    await test.expect(page.getByTestId('continue-run')).toHaveCount(0);
    test.expect(await savedRunText(page)).toBeNull();
    // 设置不受放弃影响
    test.expect(await page.evaluate(() => localStorage.getItem('starpact:settings:v1'))).not.toBeNull();
  });

  test('browser Back opens and closes the menu instead of leaving the run', async ({ page }) => {
    await enterRound(page, freshRound());
    await page.goBack();
    await page.getByTestId('run-menu').waitFor();
    await test.expect(page.getByTestId('title-screen')).toHaveCount(0);
    await page.goBack();
    await test.expect(page.getByTestId('run-menu')).toHaveCount(0);
    await test.expect(page.getByTestId('round-screen')).toBeVisible();
    await page.goBack();
    await page.getByTestId('run-menu').waitFor();
    await page.goBack();
    await test.expect(page.getByTestId('run-menu')).toHaveCount(0);
    await test.expect(page.getByTestId('round-screen')).toBeVisible();
  });

  test('keyboard: Enter opens, focus moves into the dialog, Esc closes and focus returns to the entry', async ({ page }) => {
    await enterRound(page, freshRound());
    await page.getByTestId('run-menu-open').focus();
    await page.keyboard.press('Enter');
    await page.getByTestId('run-menu').waitFor();
    test.expect(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="run-menu"]'))).toBe(true);
    await page.keyboard.press('Escape');
    await test.expect(page.getByTestId('run-menu')).toHaveCount(0);
    await test.expect
      .poll(() => page.evaluate(() => document.activeElement?.closest('[data-testid]')?.getAttribute('data-testid') ?? null))
      .toBe('run-menu-open');
    // 设置弹层同样焦点移入 / 归还
    await page.keyboard.press('Enter');
    await page.getByTestId('run-menu-settings').click();
    await page.getByTestId('settings-dialog').waitFor();
    test.expect(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="settings-dialog"]'))).toBe(true);
    await page.keyboard.press('Escape');
    await test.expect(page.getByTestId('settings-dialog')).toHaveCount(0);
    await page.getByTestId('run-menu').waitFor();
    test.expect(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="run-menu"]'))).toBe(true);
  });
});

test.describe('v05-ux-core · in-run menu (English)', () => {
  test.use({ locale: 'en-US' });

  test('English entry name and menu items, with a notice showing beside the toggle', async ({ page }, testInfo) => {
    await openWithSave(page, newRun(SEED));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    await page.getByTestId('notice').waitFor();
    await expectMenuEntry(page);
    test.expect(await hitAtCenter(page, 'run-menu-open')).toBe('run-menu-open');
    test.expect(await overlapOf(page, 'run-menu-open', 'notice-dismiss')).toBe(0);
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu').waitFor();
    await test.expect(page.getByTestId('run-menu-open')).toHaveAttribute('aria-label', 'Menu');
    await test.expect(page.getByTestId('run-menu-resume')).toHaveText('Continue');
    await test.expect(page.getByTestId('run-menu-settings')).toHaveText('Settings');
    await test.expect(page.getByTestId('run-menu-export')).toHaveText('Export Save'); // v0.9 按钮文字规范定稿
    await test.expect(page.getByTestId('run-menu-back-title')).toHaveText('Save and Return to Title');
    await test.expect(page.getByTestId('run-menu-abandon')).toHaveText('Abandon Run');
    await expectTapTargets(page, 'menu en');
    await expectReadableText(page, 'menu en');
    test.expect((await visiblePrimaryButtons(page)).length).toBe(0);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task3-menu-en-${testInfo.project.name}.png` });
  });
});

/** 手机对局首屏几何：文档高度、各面板与手牌的位置 */
async function roundFirstScreen(page: import('./fixtures').Page): Promise<{
  scrollHeight: number;
  scrollWidth: number;
  innerWidth: number;
  innerHeight: number;
  items: Record<string, { top: number; bottom: number; left: number; right: number } | null>;
  cards: { testid: string; top: number; bottom: number; left: number; right: number }[];
}> {
  return page.evaluate(() => {
    const ids = ['top-bar', 'blind-info', 'score-panel', 'boss-panel', 'panel-jokers', 'instruments-panel', 'hand-eval', 'hand', 'play-hand', 'discard-cards', 'mute-toggle', 'run-menu-open'];
    const rect = (id: string) => {
      const el = document.querySelector(`[data-testid="${id}"]`) ?? document.querySelector(`.${id}`);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { top: b.top, bottom: b.bottom, left: b.left, right: b.right };
    };
    const items: Record<string, { top: number; bottom: number; left: number; right: number } | null> = {};
    for (const id of ids) items[id] = rect(id);
    const cards = Array.from(document.querySelectorAll('.hand-row > .pcard')).map((el) => {
      const b = el.getBoundingClientRect();
      return { testid: el.getAttribute('data-testid') ?? '', top: b.top, bottom: b.bottom, left: b.left, right: b.right };
    });
    return { scrollHeight: document.documentElement.scrollHeight, scrollWidth: document.documentElement.scrollWidth, innerWidth, innerHeight, items, cards };
  });
}

/** 叠放 / 平铺的手牌：每张露出的可点宽度与该区域中心真正命中的 testid */
async function handExposure(page: import('./fixtures').Page): Promise<{ testid: string; exposed: number; hit: string | null; row: number }[]> {
  return page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.hand-row > .pcard'));
    const rows = Array.from(new Set(cards.map((c) => Math.round(c.getBoundingClientRect().top)))).sort((a, b) => a - b);
    const geoms = cards.map((el) => ({ el, b: el.getBoundingClientRect() }));
    return geoms
      .map(({ el, b }) => ({ el, b, row: rows.indexOf(Math.round(b.top)) }))
      .sort((a, b) => a.row - b.row || a.b.left - b.b.left)
      .map(({ el, b, row }, i, all) => {
        const next = all[i + 1];
        const sameRowNext = next && next.row === row ? next : null;
        const exposed = sameRowNext ? sameRowNext.b.left - b.left : b.width;
        const hitEl = document.elementFromPoint(b.left + exposed / 2, b.top + b.height / 2);
        return { testid: el.getAttribute('data-testid') ?? '', exposed, hit: hitEl?.closest('.pcard')?.getAttribute('data-testid') ?? null, row };
      });
  });
}

const FULL_JOKERS = ['stardust', 'gravel', 'twin-star', 'tri-glow', 'prism'] as const;

test.describe('v05-ux-core · mobile round fits one screen', () => {
  test('8 cards: everything needed is on the first screen, every card exposes ≥44px and is hittable', async ({ page, isMobile }, testInfo) => {
    test.skip(!isMobile, '一屏口径只针对手机 390×844');
    await enterRound(page, freshRound());
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task4-round-${testInfo.project.name}.png` });
    const s = await roundFirstScreen(page);
    test.expect(s.scrollHeight, '页面不应纵向滚动').toBeLessThanOrEqual(s.innerHeight);
    test.expect(s.scrollWidth, '页面不应横向滚动').toBeLessThanOrEqual(s.innerWidth);
    for (const id of ['top-bar', 'blind-info', 'score-panel', 'boss-panel', 'panel-jokers', 'instruments-panel', 'hand-eval', 'hand', 'play-hand', 'discard-cards']) {
      test.expect(s.items[id], `${id} 应存在`).not.toBeNull();
      test.expect(s.items[id]!.top, `${id} 顶部应在首屏内`).toBeGreaterThanOrEqual(0);
      test.expect(s.items[id]!.bottom, `${id} 底部应在首屏内`).toBeLessThanOrEqual(s.innerHeight);
    }
    test.expect(await verticalOrder(page, ['blind-info', 'score-panel', 'boss-panel', 'instruments-panel', 'hand-eval', 'play-hand'])).toEqual([
      'blind-info',
      'score-panel',
      'boss-panel',
      'instruments-panel',
      'hand-eval',
      'play-hand',
    ]);
    test.expect(await handExposure(page).then((h) => h.length)).toBe(8);
    for (const c of await handExposure(page)) {
      test.expect(c.exposed, `${c.testid} 露出宽度`).toBeGreaterThanOrEqual(44);
      test.expect(c.hit, `${c.testid} 露出区域中心应命中自己`).toBe(c.testid);
    }
    await expectTapTargets(page, 'mobile round');
    await expectReadableText(page, 'mobile round');
  });

  test('worst case 5 sigils + 2 instruments stays on one screen; the sigil rows do not wrap', async ({ page, isMobile }, testInfo) => {
    test.skip(!isMobile, '一屏口径只针对手机 390×844');
    await enterRound(page, withInstruments(withJokers(freshRound(), [...FULL_JOKERS]), ['lone-star', 'twin-birth']));
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task4-round-full-${testInfo.project.name}.png` });
    const s = await roundFirstScreen(page);
    test.expect(s.scrollHeight, '最坏情况也不应纵向滚动').toBeLessThanOrEqual(s.innerHeight);
    for (const id of ['instruments-panel', 'hand-eval', 'hand', 'play-hand', 'discard-cards']) {
      test.expect(s.items[id]!.bottom, `${id} 底部应在首屏内`).toBeLessThanOrEqual(s.innerHeight);
    }
    const rows = await page.evaluate(() =>
      ['.panel-jokers .joker-row', '.panel-instruments .joker-row'].map((sel) => {
        const tops = Array.from(document.querySelectorAll(`${sel} > *`)).map((el) => Math.round(el.getBoundingClientRect().top));
        return { sel, distinct: new Set(tops).size, width: (document.querySelector(sel) as HTMLElement).scrollWidth, client: (document.querySelector(sel) as HTMLElement).clientWidth };
      }),
    );
    for (const r of rows) {
      test.expect(r.distinct, `${r.sel} 应只有一行`).toBe(1);
      test.expect(r.width, `${r.sel} 不应横向溢出`).toBeLessThanOrEqual(r.client + 1);
    }
    for (const c of await handExposure(page)) {
      test.expect(c.exposed).toBeGreaterThanOrEqual(44);
      test.expect(c.hit).toBe(c.testid);
    }
  });

  test('9–11 cards switch to two rows, each card ≥44px wide, no horizontal overflow', async ({ page, isMobile }) => {
    test.skip(!isMobile, '一屏口径只针对手机 390×844');
    const eleven = ['A-spades', 'K-hearts', 'Q-diamonds', 'J-clubs', '10-spades', '9-hearts', '8-diamonds', '7-clubs', '6-spades', '5-hearts', '4-diamonds'];
    await enterRound(page, withHand({ ...freshRound(), handSize: 11 }, eleven.map((f) => card(f))));
    const s = await roundFirstScreen(page);
    test.expect(s.scrollWidth, '页面不应横向滚动').toBeLessThanOrEqual(s.innerWidth);
    const exposure = await handExposure(page);
    test.expect(exposure.length).toBe(11);
    test.expect(new Set(exposure.map((c) => c.row)).size, '应为两行').toBe(2);
    for (const c of exposure) {
      test.expect(c.exposed, `${c.testid} 宽度`).toBeGreaterThanOrEqual(44);
      test.expect(c.hit).toBe(c.testid);
    }
    test.expect(await page.evaluate(() => Math.round((document.querySelector('.hand-row') as HTMLElement).scrollWidth))).toBeLessThanOrEqual(
      await page.evaluate(() => Math.round((document.querySelector('.hand-row') as HTMLElement).clientWidth) + 1),
    );
    await expectTapTargets(page, 'eleven cards');
  });

  test('tapping the exposed strip of a stacked card toggles it', async ({ page, isMobile }) => {
    test.skip(!isMobile, '触屏用例只在手机项目运行');
    await enterRound(page, freshRound());
    await cardEl(page, '3-spades').click();
    await test.expect(cardEl(page, '3-spades')).toHaveClass(/selected/);
    await test.expect(page.getByTestId('play-hand')).toBeEnabled();
    await cardEl(page, '3-spades').click();
    await test.expect(cardEl(page, '3-spades')).not.toHaveClass(/selected/);
    await test.expect(page.getByTestId('play-hand')).toBeDisabled();
  });

  test('selecting cards does not push the round past one screen', async ({ page, isMobile }, testInfo) => {
    test.skip(!isMobile, '一屏口径只针对手机 390×844');
    await enterRound(page, withInstruments(withJokers(freshRound(), [...FULL_JOKERS]), ['lone-star', 'twin-birth']));
    for (const f of ['5-clubs', '5-diamonds', '3-spades', '2-hearts', '9-clubs']) await cardEl(page, f).click();
    // 选牌后计分区出现牌型与等级：同行显示，不多出一行
    await test.expect(page.getByTestId('hand-type')).toHaveText('一对');
    await test.expect(page.getByTestId('hand-level')).toHaveText('Lv.1');
    const s = await roundFirstScreen(page);
    test.expect(s.scrollHeight, '选牌后也不应纵向滚动').toBeLessThanOrEqual(s.innerHeight);
    test.expect(await hitAtCenter(page, 'play-hand'), '出牌按钮应在首屏内可点').toBe('play-hand');
    const handToBar = await page.evaluate(() => {
      const hand = document.querySelector('.hand-row')!.getBoundingClientRect();
      return document.querySelector('.round-bottom')!.getBoundingClientRect().top - hand.bottom;
    });
    test.expect(handToBar, '操作栏不应压住手牌').toBeGreaterThanOrEqual(0);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task4-round-selected-${testInfo.project.name}.png` });
  });

  test('after a hand is played, the contribution chips stay on one row and the round still fits one screen', async ({ page, isMobile }, testInfo) => {
    test.skip(!isMobile, '一屏口径只针对手机 390×844');
    // 1 张契符 → 出一对有 5 个贡献标签（此前在 390 宽折成两行，把操作栏顶出首屏 25px；AVD 冒烟发现）
    await enterRound(page, withJokers(freshRound(), ['stardust']));
    const idleEval = await boxOf(page, 'hand-eval');
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('played-row').waitFor();
    await page.getByTestId('played-row').waitFor({ state: 'detached', timeout: 8000 });
    await test.expect(page.getByTestId('last-score')).toHaveText('120');
    const chips = await page.evaluate(() => {
      const row = document.querySelector('[data-testid="breakdown"]')!;
      const last = document.querySelector('.hand-last-score')!;
      const label = last.querySelector('.small')!.getBoundingClientRect();
      const value = last.querySelector('.hand-score')!.getBoundingClientRect();
      return {
        count: row.querySelectorAll('.contrib').length,
        h: Math.round(row.getBoundingClientRect().height),
        scrollW: row.scrollWidth,
        clientW: row.clientWidth,
        overflowX: getComputedStyle(row).overflowX,
        sameLine: Math.abs(label.top - value.top) < 12 && value.bottom - label.bottom < 18,
        lastH: Math.round(last.getBoundingClientRect().height),
      };
    });
    test.expect(chips.count).toBe(5);
    test.expect(chips.h, '贡献标签单行，与提示行同高').toBeLessThanOrEqual(20);
    test.expect(chips.overflowX).toBe('auto');
    test.expect(chips.scrollW, '标签不被压缩').toBeGreaterThanOrEqual(chips.clientW - 1);
    test.expect(chips.sameLine, '「本次得分」标签与数值同一行').toBe(true);
    test.expect(chips.lastH).toBeLessThanOrEqual(30);
    const afterEval = await boxOf(page, 'hand-eval');
    test.expect(afterEval!.height, '计分区高度与出牌前相同').toBe(idleEval!.height);
    const s = await roundFirstScreen(page);
    test.expect(s.scrollHeight, '出牌后也不应纵向滚动').toBeLessThanOrEqual(s.innerHeight);
    test.expect(s.scrollWidth, '不应横向滚动').toBeLessThanOrEqual(s.innerWidth);
    for (const id of ['play-hand', 'discard-cards', 'hand-sort']) test.expect(await hitAtCenter(page, id), `${id} 应在首屏内可点`).toBe(id);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task12-after-hand-${testInfo.project.name}.png` });
  });

  test('the eclipse entry opens its full description', async ({ page, isMobile }) => {
    test.skip(!isMobile, '一屏口径只针对手机 390×844');
    await enterRound(page, freshRound());
    await test.expect(page.getByTestId('boss-panel')).toBeVisible();
    await test.expect(page.getByTestId('boss-desc')).toBeHidden();
    await page.getByTestId('boss-panel').click();
    await page.getByTestId('boss-detail').waitFor();
    await test.expect(page.getByTestId('boss-detail-desc')).not.toHaveText('');
    await page.keyboard.press('Escape');
    await test.expect(page.getByTestId('boss-detail')).toHaveCount(0);
  });
});

test.describe('v05-ux-core · mobile round fits one screen (English)', () => {
  test.use({ locale: 'en-US' });

  test('English labels stay on one screen with 5 sigils and 2 instruments', async ({ page, isMobile }, testInfo) => {
    test.skip(!isMobile, '一屏口径只针对手机 390×844');
    await enterRound(page, withInstruments(withJokers(freshRound(), [...FULL_JOKERS]), ['lone-star', 'twin-birth']));
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task4-round-en-${testInfo.project.name}.png` });
    const s = await roundFirstScreen(page);
    test.expect(s.scrollHeight, 'English 也不应纵向滚动').toBeLessThanOrEqual(s.innerHeight);
    test.expect(s.scrollWidth).toBeLessThanOrEqual(s.innerWidth);
    await test.expect(page.getByTestId('hand-count')).toHaveText('Hand 8 / 8');
    await expectTapTargets(page, 'mobile round en');
    await expectReadableText(page, 'mobile round en');
  });
});

/** 页面高度与若干 testid 的几何（桌面一屏断言用） */
async function pageGeometry(page: import('./fixtures').Page, ids: string[]): Promise<{ scrollHeight: number; innerHeight: number; innerWidth: number; scrollWidth: number; boxes: Record<string, { top: number; bottom: number; left: number; right: number } | null> }> {
  return page.evaluate((list) => {
    const boxes: Record<string, { top: number; bottom: number; left: number; right: number } | null> = {};
    for (const id of list) {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) {
        boxes[id] = null;
        continue;
      }
      const b = el.getBoundingClientRect();
      boxes[id] = { top: b.top, bottom: b.bottom, left: b.left, right: b.right };
    }
    return { scrollHeight: document.documentElement.scrollHeight, innerHeight, innerWidth, scrollWidth: document.documentElement.scrollWidth, boxes };
  }, ids);
}

/** 某个条（契符 / 星仪）里的卡是否都在同一行 */
async function rowsOf(page: import('./fixtures').Page, selector: string): Promise<number> {
  return page.evaluate((sel) => new Set(Array.from(document.querySelectorAll(`${sel} > *`)).map((el) => Math.round(el.getBoundingClientRect().top))).size, selector);
}

/** v06：对局页无「中部空洞」——手牌底部距操作栏 ≤24px，或 .round-main 内相邻可视区块（含顶部到首块）的空隙都 ≤48px */
async function noDeadZone(page: import('./fixtures').Page): Promise<boolean> {
  return page.evaluate(() => {
    const hand = document.querySelector('[data-testid="hand"]')!.getBoundingClientRect();
    const bar = document.querySelector('.round-bottom')!.getBoundingClientRect();
    if (bar.top - hand.bottom <= 24) return true;
    const main = document.querySelector('.round-main')!.getBoundingClientRect();
    const kids = Array.from(document.querySelector('.round-main')!.children).filter((el) => el.getBoundingClientRect().height > 0) as HTMLElement[];
    if (!kids.length) return false;
    const gaps = [kids[0]!.getBoundingClientRect().top - main.top];
    for (let i = 1; i < kids.length; i++) gaps.push(kids[i]!.getBoundingClientRect().top - kids[i - 1]!.getBoundingClientRect().bottom);
    return gaps.every((g) => g <= 48);
  });
}

test.describe('v05-ux-core · desktop layouts fit one screen', () => {
  test.skip(({ isMobile }) => isMobile, '桌面口径只在桌面项目运行');

  test('blind select: standard state fits 800px in two columns; Start sits on the first screen', async ({ page }, testInfo) => {
    await openWithSave(page, newRun(SEED));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task5-blind-${testInfo.project.name}.png` });
    const g = await pageGeometry(page, ['blind-info', 'boss-panel', 'skip-tag-panel', 'round-preview', 'blind-start', 'skip-blind', 'instruments-panel']);
    test.expect(g.scrollHeight, '选盲页常规态应一屏').toBeLessThanOrEqual(800);
    test.expect(g.scrollWidth).toBeLessThanOrEqual(g.innerWidth);
    test.expect(g.boxes['blind-start']!.bottom).toBeLessThanOrEqual(800);
    test.expect(g.boxes['skip-blind']!.bottom).toBeLessThanOrEqual(800);
    test.expect(g.boxes['instruments-panel']!.bottom).toBeLessThanOrEqual(800);
    // 双栏：星签在盲注信息右侧；星蚀仍在盲注信息下方
    test.expect(g.boxes['skip-tag-panel']!.left).toBeGreaterThanOrEqual(g.boxes['blind-info']!.right);
    test.expect(g.boxes['boss-panel']!.top).toBeGreaterThanOrEqual(g.boxes['blind-info']!.bottom);
    test.expect(g.boxes['round-preview']!.top).toBeGreaterThanOrEqual(g.boxes['boss-panel']!.bottom);
    test.expect(await rowsOf(page, '.blind-select .panel-jokers .joker-row')).toBe(1);
    await expectTapTargets(page, 'desktop blind select');
    await expectReadableText(page, 'desktop blind select');
  });

  test('round: hand sits within 24px of the action bar, sigils stay on one row, the target shows once', async ({ page }, testInfo) => {
    await enterRound(page, withJokers(freshRound(), [...FULL_JOKERS]));
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task5-round-${testInfo.project.name}.png` });
    const g = await pageGeometry(page, ['hand', 'play-hand', 'blind-info', 'score-panel', 'hand-eval']);
    test.expect(g.scrollHeight, '对局页应一屏').toBeLessThanOrEqual(800);
    test.expect(g.boxes['play-hand']!.top - g.boxes['hand']!.bottom).toBeGreaterThanOrEqual(0);
    // v06：手牌距操作栏 ≤24，或主栏相邻区块（含顶部）空隙都 ≤48——不再出现中部大段空白
    test.expect(await noDeadZone(page), '手牌距操作栏 ≤24 或主栏无大段空白').toBe(true);
    test.expect(await rowsOf(page, '.round .panel-jokers .joker-row')).toBe(1);
    test.expect(await rowsOf(page, '.blind-select .panel-jokers .joker-row').catch(() => 0)).toBe(0);
    const text = await page.getByTestId('round-screen').innerText();
    test.expect(text.split('目标').length - 1, '目标分数只显示一处').toBe(1);
    await test.expect(page.getByTestId('score-target')).toBeVisible();
    await test.expect(page.getByTestId('blind-target-row')).toBeHidden();
  });

  test('shop: standard state (2 offers + 2 caskets + 1 voucher + owned sigils) fits 800px in two columns', async ({ page }, testInfo) => {
    await openWithSave(page, shopState(30, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task5-shop-${testInfo.project.name}.png` });
    const g = await pageGeometry(page, ['voucher-panel', 'shop-offers', 'shop-caskets', 'owned-jokers', 'instruments-panel', 'reroll-shop', 'leave-shop', 'seed']);
    test.expect(g.scrollHeight, '常规商店标准态应一屏').toBeLessThanOrEqual(800);
    test.expect(g.scrollWidth).toBeLessThanOrEqual(g.innerWidth);
    for (const id of ['voucher-panel', 'shop-offers', 'shop-caskets', 'owned-jokers', 'instruments-panel', 'reroll-shop', 'leave-shop', 'seed']) {
      test.expect(g.boxes[id], `${id} 应存在`).not.toBeNull();
      test.expect(g.boxes[id]!.bottom, `${id} 底部应在首屏内`).toBeLessThanOrEqual(800);
    }
    test.expect(g.boxes['owned-jokers']!.left, '持有契符在右栏').toBeGreaterThanOrEqual(g.boxes['voucher-panel']!.right);
    test.expect(g.boxes['instruments-panel']!.top).toBeGreaterThanOrEqual(g.boxes['owned-jokers']!.bottom);
    test.expect(await rowsOf(page, '.shop-screen [data-testid="owned-jokers"] .joker-row')).toBe(1);
    await test.expect(page.getByTestId('shop-price-0')).toBeVisible();
    await test.expect(page.getByTestId('casket-price-0')).toBeVisible();
    await test.expect(page.getByTestId('voucher-price')).toBeVisible();
    test.expect((await visiblePrimaryButtons(page)).length).toBeLessThanOrEqual(1);
    await expectTapTargets(page, 'desktop shop');
    await expectReadableText(page, 'desktop shop');
  });

  test('shop with a notice and three owned vouchers may scroll gently, but Reroll and Leave stay on the first screen', async ({ page }, testInfo) => {
    const base = shopState(30, ['stardust', 'gravel']);
    await openWithSave(page, { ...base, vouchers: ['lingering-interest', 'light-shake', 'merchant-pact'] });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task5-shop-stacked-${testInfo.project.name}.png` });
    const g = await pageGeometry(page, ['reroll-shop', 'leave-shop', 'notice']);
    test.expect(g.boxes['reroll-shop']!.bottom).toBeLessThanOrEqual(800);
    test.expect(g.boxes['leave-shop']!.bottom).toBeLessThanOrEqual(800);
    test.expect(await hitAtCenter(page, 'leave-shop')).toBe('leave-shop');
    test.expect(await hitAtCenter(page, 'reroll-shop')).toBe('reroll-shop');
    test.expect(g.scrollHeight).toBeLessThanOrEqual(900);
    await test.expect(page.locator('[data-testid="owned-vouchers"] .voucher-chip')).toHaveCount(3);
  });

  test('blind select with a notice: Start stays on the first screen', async ({ page }) => {
    await openWithSave(page, newRun(SEED));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    await page.getByTestId('notice').waitFor();
    const g = await pageGeometry(page, ['blind-start', 'notice', 'mute-toggle']);
    test.expect(g.boxes['blind-start']!.bottom).toBeLessThanOrEqual(800);
    test.expect(await hitAtCenter(page, 'blind-start')).toBe('blind-start');
    test.expect(await overlapOf(page, 'notice', 'mute-toggle')).toBe(0);
  });
});

test.describe('v05-ux-core · desktop layouts fit one screen (English)', () => {
  test.use({ locale: 'en-US' });
  test.skip(({ isMobile }) => isMobile, '桌面口径只在桌面项目运行');

  test('English blind select, round and shop stay within 800px', async ({ page }, testInfo) => {
    await openWithSave(page, newRun(SEED));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    let g = await pageGeometry(page, ['blind-start']);
    test.expect(g.scrollHeight, 'English 选盲应一屏').toBeLessThanOrEqual(800);
    test.expect(g.boxes['blind-start']!.bottom).toBeLessThanOrEqual(800);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task5-blind-en-${testInfo.project.name}.png` });

    await enterRound(page, withInstruments(withJokers(freshRound(), [...FULL_JOKERS]), ['lone-star', 'twin-birth']));
    g = await pageGeometry(page, ['hand', 'play-hand']);
    test.expect(g.scrollHeight, 'English 对局应一屏').toBeLessThanOrEqual(800);
    test.expect(await noDeadZone(page), 'English：手牌距操作栏 ≤24 或主栏无大段空白').toBe(true);
    test.expect(await rowsOf(page, '.round .panel-jokers .joker-row')).toBe(1);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task5-round-en-${testInfo.project.name}.png` });

    await openWithSave(page, shopState(30, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    g = await pageGeometry(page, ['leave-shop', 'reroll-shop', 'voucher-panel', 'shop-caskets']);
    test.expect(g.scrollHeight, 'English 商店应一屏').toBeLessThanOrEqual(800);
    test.expect(g.boxes['leave-shop']!.bottom).toBeLessThanOrEqual(800);
    test.expect(g.scrollWidth).toBeLessThanOrEqual(g.innerWidth);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task5-shop-en-${testInfo.project.name}.png` });
    await expectReadableText(page, 'desktop en');
    await expectTapTargets(page, 'desktop en');
  });
});

test.describe('v05-ux-core · phone primary buttons stay reachable', () => {
  test.skip(({ isMobile }) => !isMobile, '吸底口径只针对手机');

  test('Start (blind select) and Reroll / Leave (shop) stay visible and hittable without scrolling, notice or not', async ({ page }, testInfo) => {
    await openWithSave(page, newRun(SEED));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    const startBox = await page.getByTestId('blind-start').boundingBox();
    test.expect(startBox!.y + startBox!.height).toBeLessThanOrEqual(844);
    test.expect(await hitAtCenter(page, 'blind-start')).toBe('blind-start');
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    await page.getByTestId('notice').waitFor();
    test.expect(await hitAtCenter(page, 'blind-start')).toBe('blind-start');
    test.expect(await hitAtCenter(page, 'notice-dismiss')).toBe('notice-dismiss');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task5-blind-${testInfo.project.name}.png` });

    await openWithSave(page, shopState(30, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task5-shop-${testInfo.project.name}.png` });
    test.expect(await hitAtCenter(page, 'leave-shop')).toBe('leave-shop');
    test.expect(await hitAtCenter(page, 'reroll-shop')).toBe('reroll-shop');
    test.expect(await overlapOf(page, 'leave-shop', 'mute-toggle')).toBe(0);
    // 吸底栏不挡住货架价格
    test.expect(await overlapOf(page, 'leave-shop', 'shop-price-0')).toBe(0);
    await expectNoHorizontalOverflow(page, 'phone shop with docked actions');
  });
});

/** 牌组查看里各位置类别的缩略牌数量 */
const deckZoneCounts = (page: import('./fixtures').Page): Promise<Record<string, number>> =>
  page.evaluate(() => {
    const out: Record<string, number> = {};
    for (const el of document.querySelectorAll('[data-testid="deck-grid"] .deck-chip')) {
      const z = el.getAttribute('data-zone') ?? '?';
      out[z] = (out[z] ?? 0) + 1;
    }
    return out;
  });

test.describe('v05-ux-core · hand sort and deck viewer', () => {
  test('sorting only changes the display order: selection, run.hand order, save and RNG stay untouched', async ({ page }, testInfo) => {
    await enterRound(page, freshRound());
    await test.expect(page.getByTestId('hand-sort')).toHaveAttribute('data-mode', 'rank');
    await test.expect(page.getByTestId('hand-sort')).toHaveText('按点数');
    // 默认按点数：从大到小
    const byRank = await handFaces(page);
    const ranks = byRank.map((f) => Number(f.split('-')[0]!.replace('J', '11').replace('Q', '12').replace('K', '13').replace('A', '14')));
    test.expect(ranks).toEqual([...ranks].sort((a, b) => b - a));
    const before = await savedRunText(page);

    await cardEl(page, '5-clubs').click();
    await test.expect(cardEl(page, '5-clubs')).toHaveClass(/selected/);
    await page.getByTestId('hand-sort').click();
    await test.expect(page.getByTestId('hand-sort')).toHaveAttribute('data-mode', 'suit');
    await test.expect(page.getByTestId('hand-sort')).toHaveText('按花色');
    const bySuit = await handFaces(page);
    const suitOrder = ['spades', 'hearts', 'clubs', 'diamonds'];
    const suits = bySuit.map((f) => suitOrder.indexOf(f.split('-')[1]!));
    test.expect(suits).toEqual([...suits].sort((a, b) => a - b));
    test.expect([...bySuit].sort()).toEqual([...byRank].sort());
    test.expect(bySuit.join(',')).not.toBe(byRank.join(','));
    await test.expect(cardEl(page, '5-clubs')).toHaveClass(/selected/);
    test.expect(await savedRunText(page)).toBe(before);
    test.expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starpact:settings:v1') ?? '{}').handSort)).toBe('suit');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task6-sort-${testInfo.project.name}.png` });

    // 出牌仍按点击顺序计分，且存档只在出牌时写（不含排序）
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await test.expect(page.getByTestId('hands-left')).toHaveText('3');
    await test.expect(page.getByTestId('last-score')).not.toHaveText('');
    await test.expect(page.getByTestId('hand-sort')).toHaveAttribute('data-mode', 'suit');
    test.expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starpact:settings:v1') ?? '{}').handSort)).toBe('suit');
  });

  test('the sort preference survives a reload', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.evaluate(() => localStorage.setItem('starpact:settings:v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('starpact:settings:v1') ?? '{}'), handSort: 'suit' })));
    await page.reload();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await test.expect(page.getByTestId('hand-sort')).toHaveAttribute('data-mode', 'suit');
    const suitOrder = ['spades', 'hearts', 'clubs', 'diamonds'];
    const suits = (await handFaces(page)).map((f) => suitOrder.indexOf(f.split('-')[1]!));
    test.expect(suits).toEqual([...suits].sort((a, b) => a - b));
  });

  test('draw pile count and the deck viewer track the run; the view never reveals draw order; focus returns', async ({ page }, testInfo) => {
    await enterRound(page, freshRound());
    await test.expect(page.getByTestId('deck-count')).toHaveText('牌堆 44 / 52');
    await page.getByTestId('deck-view-open').click();
    await page.getByTestId('deck-view').waitFor();
    test.expect(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="deck-view"]'))).toBe(true);
    await test.expect(page.getByTestId('deck-summary')).toContainText('共 52 张');
    await test.expect(page.getByTestId('deck-summary')).toContainText('在手 8');
    await test.expect(page.getByTestId('deck-summary')).toContainText('牌堆 44');
    test.expect(await deckZoneCounts(page)).toEqual({ draw: 44, hand: 8 });
    await test.expect(page.locator('[data-testid="deck-grid"] .deck-chip')).toHaveCount(52);
    // 按花色 × 点数排列（A 高到 2），而不是抽牌顺序
    const first = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="deck-grid"] .deck-chip')).slice(0, 4).map((el) => el.getAttribute('data-testid')));
    test.expect(first).toEqual(['deck-card-A-spades', 'deck-card-K-spades', 'deck-card-Q-spades', 'deck-card-J-spades']);
    const testids = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="deck-grid"] .deck-chip')).map((el) => el.getAttribute('data-testid')));
    test.expect(new Set(testids).size).toBe(52);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task6-deck-${testInfo.project.name}.png` });
    await page.keyboard.press('Escape');
    await test.expect(page.getByTestId('deck-view')).toHaveCount(0);
    await test.expect
      .poll(() => page.evaluate(() => document.activeElement?.closest('[data-testid]')?.getAttribute('data-testid') ?? null))
      .toBe('deck-view-open');

    // 出两张 → 本底注已出 2、牌堆 42；弃一张 → 已弃 1
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await test.expect(page.getByTestId('hands-left')).toHaveText('3');
    await test.expect(page.getByTestId('deck-count')).toHaveText('牌堆 42 / 52');
    await page.getByTestId('deck-view-open').click();
    test.expect(await deckZoneCounts(page)).toEqual({ draw: 42, hand: 8, played: 2 });
    await page.keyboard.press('Escape');
    await test.expect(page.getByTestId('deck-view')).toHaveCount(0);
    await cardEl(page, '3-spades').click();
    await page.getByTestId('discard-cards').click();
    await test.expect(page.getByTestId('discards-left')).toHaveText('2');
    await page.getByTestId('deck-view-open').click();
    test.expect(await deckZoneCounts(page)).toEqual({ draw: 41, hand: 8, played: 2, discard: 1 });
    await expectReadableText(page, 'deck view');
    await expectTapTargets(page, 'deck view');
  });

  test('the deck viewer marks enhancements, editions and debuffed cards', async ({ page }, testInfo) => {
    // 9 张手牌覆盖 6 种附魔 + 3 种星印；星蚀「焰切」禁用全部红桃（13 张）——角标与禁用都要真实渲染出来
    await enterRound(page, withHand(bossRound('flame-sever'), nineMarkedHand().hand));
    await page.getByTestId('deck-view-open').click();
    await page.getByTestId('deck-view').waitFor();
    const counts = await page.evaluate(() => {
      const chips = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="deck-grid"] .deck-chip'));
      return {
        chips: chips.length,
        enh: chips.filter((c) => c.querySelector('.mod.enh')).length,
        ed: chips.filter((c) => c.querySelector('.mod.ed')).length,
        ante: chips.filter((c) => c.querySelector('.mod.ante')).length,
        debuffed: chips.filter((c) => c.classList.contains('debuffed')).length,
        debuffMarks: chips.filter((c) => c.querySelector('.mod.debuff')).length,
        heartsDebuffed: chips.filter((c) => c.classList.contains('suit-hearts') && c.classList.contains('debuffed')).length,
        othersDebuffed: chips.filter((c) => !c.classList.contains('suit-hearts') && c.classList.contains('debuffed')).length,
        marked: chips
          .filter((c) => c.getAttribute('data-enh') || c.getAttribute('data-ed') || c.getAttribute('data-debuffed') === 'true')
          .map((c) => ({ enh: c.getAttribute('data-enh'), ed: c.getAttribute('data-ed'), debuffed: c.getAttribute('data-debuffed'), aria: c.getAttribute('aria-label') ?? '' })),
      };
    });
    test.expect(counts.chips).toBe(52);
    test.expect(counts.enh, '6 种附魔').toBe(6);
    test.expect(counts.ed, '3 种星印').toBe(3);
    test.expect(counts.ante, '还没出过牌：没有「出过」标记').toBe(0);
    test.expect(counts.heartsDebuffed, '焰切禁用全部红桃').toBe(13);
    test.expect(counts.othersDebuffed).toBe(0);
    test.expect(counts.debuffed).toBe(13);
    test.expect(counts.debuffMarks, '每张禁用牌都有角标').toBe(13);
    // 可访问名称写明附魔 / 星印 / 禁用
    test.expect(counts.marked.filter((m) => m.enh)).toHaveLength(6);
    test.expect(counts.marked.filter((m) => m.ed)).toHaveLength(3);
    for (const m of counts.marked) {
      if (m.enh) test.expect(m.aria, `附魔 ${m.enh}`).toContain(contentLabel('zh-CN', 'enhancement', m.enh));
      if (m.ed) test.expect(m.aria, `星印 ${m.ed}`).toContain(contentLabel('zh-CN', 'edition', m.ed));
      if (m.debuffed === 'true') test.expect(m.aria).toContain('禁用');
    }
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task6-deck-marks-${testInfo.project.name}.png` });
    await page.keyboard.press('Escape');
  });

  test('under Old Scar the deck viewer flags the cards played this ante (data-played-this-ante) as debuffed', async ({ page }) => {
    await enterRound(page, bossRound('old-scar'));
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await test.expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 6000 });
    await page.getByTestId('deck-view-open').click();
    await page.getByTestId('deck-view').waitFor();
    const played = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('[data-testid="deck-grid"] .deck-chip[data-played-this-ante="true"]')).map((el) => ({
        id: el.getAttribute('data-testid'),
        zone: el.getAttribute('data-zone'),
        debuffed: el.getAttribute('data-debuffed'),
        aria: el.getAttribute('aria-label') ?? '',
      })),
    );
    test.expect(played.map((p) => p.id).sort()).toEqual(['deck-card-5-clubs', 'deck-card-5-diamonds']);
    for (const p of played) {
      test.expect(p.zone).toBe('played');
      test.expect(p.debuffed, '旧伤：本底注出过的牌被禁用').toBe('true');
      test.expect(p.aria).toContain('本底注已出');
      test.expect(p.aria).toContain('禁用');
    }
    test.expect(await page.evaluate(() => document.querySelectorAll('[data-testid="deck-grid"] .deck-chip.debuffed').length)).toBe(2);
    await page.keyboard.press('Escape');
  });
});

test.describe('v05-ux-core · hand sort and deck viewer (English)', () => {
  test.use({ locale: 'en-US' });

  test('English labels; deck chips describe themselves in English', async ({ page }, testInfo) => {
    await enterRound(page, freshRound());
    await test.expect(page.getByTestId('hand-sort')).toHaveText('By Rank');
    await test.expect(page.getByTestId('hand-sort')).toHaveAttribute('aria-label', 'Hand is auto-sorted: By Rank. Tap to switch.');
    await test.expect(page.getByTestId('deck-count')).toHaveText('Deck 44 / 52');
    await test.expect(page.getByTestId('deck-view-open')).toHaveText('Deck');
    await page.getByTestId('deck-view-open').click();
    await page.getByTestId('deck-view').waitFor();
    await test.expect(page.locator('[data-testid="deck-view"] h2')).toHaveText('Deck Overview');
    await test.expect(page.getByTestId('deck-summary')).toContainText('52 cards');
    const label = await page.getByTestId('deck-card-A-spades').getAttribute('aria-label');
    test.expect(label).toMatch(/^Ace of Spades, In (draw pile|hand)/);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task6-deck-en-${testInfo.project.name}.png` });
    await expectReadableText(page, 'deck en');
    await expectTapTargets(page, 'deck en');
    await page.keyboard.press('Escape');
    await test.expect(page.getByTestId('deck-view')).toHaveCount(0);
    await test.expect(page.getByTestId('hand-levels-open')).toHaveText('Levels'); // v0.9 按钮文字规范：工具行按钮定稿 Levels（弹层标题仍 Hand Levels）
    await test.expect(page.getByTestId('hand-levels-open')).toHaveAttribute('aria-label', 'Hand Levels');
    await expectNoHorizontalOverflow(page, 'hand tools en');
  });
});

/** 等到对局页的演出阶段变成某个值，返回此刻的时间戳 */
async function waitStage(page: import('./fixtures').Page, stage: string): Promise<number> {
  await test.expect(page.getByTestId('round-screen')).toHaveAttribute('data-stage', stage, { timeout: 6000 });
  return Date.now();
}

/** 直接写入一项界面偏好（模拟设置对话框之外的持久化状态） */
async function seedSettings(page: import('./fixtures').Page, patch: Record<string, unknown>): Promise<void> {
  await page.evaluate((p) => {
    const key = 'starpact:settings:v1';
    const cur = JSON.parse(localStorage.getItem(key) ?? '{}');
    localStorage.setItem(key, JSON.stringify({ ...cur, ...p }));
  }, patch);
}

/** 在页面内记录停留横幅出现 / 消失的时刻（毫秒），避免 Playwright 轮询带来的延迟 */
async function watchHold(page: import('./fixtures').Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __hold: { start: number; end: number } };
    w.__hold = { start: 0, end: 0 };
    const tick = () => {
      const showing = document.querySelector('[data-testid="outcome-banner"]') !== null;
      const h = w.__hold;
      if (showing && !h.start) h.start = performance.now();
      if (!showing && h.start && !h.end) h.end = performance.now();
    };
    new MutationObserver(tick).observe(document.body, { childList: true, subtree: true });
  });
}

const holdMs = (page: import('./fixtures').Page): Promise<number> =>
  page.evaluate(() => {
    const h = (window as unknown as { __hold: { start: number; end: number } }).__hold;
    return h.end - h.start;
  });

test.describe('v05-ux-core · scoring and outcome presentation', () => {
  test('a hand plays out step by step: played cards stay lit, the total rolls up, Last hand settles only at the end (≤3s)', async ({ page }, testInfo) => {
    await enterRound(page, withJokers(freshRound(), ['stardust']));
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    const t0 = Date.now();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('played-row').waitFor();
    const rows = await page.locator('[data-testid="played-row"] .pcard').count();
    test.expect(rows).toBe(2);
    test.expect(await page.getByTestId('round-screen').getAttribute('data-stage')).toBe('animating');
    await test.expect(page.getByTestId('last-score')).toHaveText('');
    await test.expect(page.getByTestId('play-hand')).toBeDisabled();
    // 总分从旧值起步，明细逐条出现
    const early = Number(await page.getByTestId('score-total').innerText());
    test.expect(early).toBeLessThan(120);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task7-animating-${testInfo.project.name}.png` });
    // 结束：快照收起、明细全出、Last hand 与总分同时定格
    await test.expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 6000 });
    const elapsed = Date.now() - t0;
    test.expect(elapsed, '整手演出 ≤3s').toBeLessThanOrEqual(3000);
    await test.expect(page.getByTestId('last-score')).toHaveText('120');
    await test.expect(page.getByTestId('score-total')).toHaveText('120');
    await test.expect(page.locator('[data-testid="breakdown"] .contrib')).toHaveCount(5);
    await test.expect(page.getByTestId('breakdown')).toContainText('星屑');
    test.expect(await page.getByTestId('round-screen').getAttribute('data-stage')).toBe('idle');
    test.expect(await page.getByTestId('last-score').evaluate((el) => el.closest('[aria-live="polite"]') !== null)).toBe(true);
  });

  test('Space or a tap jumps straight to the final result; the result is identical', async ({ page }) => {
    await enterRound(page, withJokers(freshRound(), ['stardust']));
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    const t0 = Date.now();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('played-row').waitFor();
    await page.keyboard.press('Space');
    await test.expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 2000 });
    test.expect(Date.now() - t0).toBeLessThan(1500);
    await test.expect(page.getByTestId('last-score')).toHaveText('120');
    await test.expect(page.getByTestId('score-total')).toHaveText('120');
    // 第二手：点击对局页空白也跳过
    await cardEl(page, '3-spades').click();
    await cardEl(page, '2-hearts').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('played-row').waitFor();
    await page.getByTestId('hand-type').click();
    await test.expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 2000 });
    const second = Number(await page.getByTestId('last-score').innerText());
    test.expect(second).toBeGreaterThan(0);
    await test.expect(page.getByTestId('score-total')).toHaveText(String(120 + second));
  });

  test('clearing the blind holds the last hand on the round screen until the player continues (no timer); Continue enters cash out', async ({ page }, testInfo) => {
    await enterRound(page, { ...freshRound(), roundScore: 299 });
    await watchHold(page);
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    const t0 = Date.now();
    await page.getByTestId('play-hand').click();
    const bannerAt = await waitStage(page, 'outcome');
    test.expect(bannerAt - t0, '默认档演出 ≤3.9s（不含玩家等待）').toBeLessThanOrEqual(3900);
    await test.expect(page.getByTestId('outcome-banner')).toHaveAttribute('data-outcome', 'cashout');
    await test.expect(page.getByTestId('outcome-banner')).toContainText('达标');
    await test.expect(page.getByTestId('outcome-summary')).toContainText('累计 339');
    await test.expect(page.getByTestId('cashout-screen')).toHaveCount(0);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task7-outcome-${testInfo.project.name}.png` });
    // v06：停留不再计时——2.5s 后仍在横幅，出牌 / 弃牌无效，直到点「继续」
    await page.waitForTimeout(2500);
    await test.expect(page.getByTestId('cashout-screen')).toHaveCount(0);
    await test.expect(page.getByTestId('outcome-banner')).toBeVisible();
    // 停留期间操作栏只剩「继续」：出牌 / 弃牌不渲染，重复出牌无效
    await test.expect(page.getByTestId('play-hand')).toHaveCount(0);
    await test.expect(page.getByTestId('discard-cards')).toHaveCount(0);
    await page.getByTestId('outcome-continue').click();
    await page.getByTestId('cashout-screen').waitFor({ timeout: 1500 });
    const held = await holdMs(page);
    test.expect(held, '停留时长 = 玩家等待时间（≥2500ms）').toBeGreaterThanOrEqual(2500);

    // 第二次：点「继续」立即进入结算
    await claimCashoutUi(page);
    await page.getByTestId('shop-screen').waitFor();
    await openWithSave(page, { ...freshRound(), roundScore: 299 });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await waitStage(page, 'outcome');
    await page.getByTestId('outcome-continue').click();
    await page.getByTestId('cashout-screen').waitFor({ timeout: 1500 });
  });

  test('running out of hands holds with the shortfall, then the run ends; Space continues', async ({ page }) => {
    await enterRound(page, nearlyDefeated());
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    const heldAt = await waitStage(page, 'outcome');
    await test.expect(page.getByTestId('outcome-banner')).toHaveAttribute('data-outcome', 'defeat');
    await test.expect(page.getByTestId('outcome-banner')).toContainText('出牌次数用尽');
    await test.expect(page.getByTestId('outcome-summary')).toContainText('差');
    await page.keyboard.press('Space');
    await page.getByTestId('run-end').waitFor({ timeout: 1500 });
    test.expect(Date.now() - heldAt).toBeLessThan(1500);
    // 失败：活动存档已清理
    test.expect(await savedRunText(page)).toBeNull();
  });

  test('reloading during the hold restores the settled phase without paying twice', async ({ page }) => {
    await enterRound(page, { ...freshRound(), roundScore: 299 });
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await waitStage(page, 'outcome');
    await page.reload();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('cashout-screen').waitFor();
    await test.expect(page.getByTestId('outcome-banner')).toHaveCount(0);
    await test.expect(page.getByTestId('cashout-total')).toHaveText('+$6');
    // 结算尚未领取：存档里的星币仍是出牌前的 $4（没有重复发钱）
    const saved = await savedRunText(page);
    test.expect(JSON.parse(saved ?? '{}').run.money).toBe(4);
  });

  test('4× speed shortens the steps; reduce motion skips them; both keep the result', async ({ page }) => {
    await openWithSave(page, withJokers(freshRound(), ['stardust']));
    await seedSettings(page, { scoreSpeed: 4 });
    await page.reload();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('played-row').waitFor();
    await test.expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 2000 });
    await test.expect(page.getByTestId('last-score')).toHaveText('120');

    await enterRound(page, withJokers(freshRound(), ['stardust']));
    await seedSettings(page, { reducedMotion: 'on' });
    await page.reload();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await test.expect(page.getByTestId('last-score')).toHaveText('120', { timeout: 1500 });
    await test.expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 1500 });
    await test.expect(page.getByTestId('score-total')).toHaveText('120');
    // 减少动态仍保留过关停留
    await openWithSave(page, { ...freshRound(), roundScore: 299 });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await waitStage(page, 'outcome');
    // v06：停留等玩家，不按计时进入
    await page.waitForTimeout(1500);
    await test.expect(page.getByTestId('cashout-screen')).toHaveCount(0);
    await page.getByTestId('outcome-continue').click();
    await page.getByTestId('cashout-screen').waitFor({ timeout: 1500 });
  });

  test('settings: Scoring speed and Reduce motion persist and drive the presentation', async ({ page }, testInfo) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-settings').click();
    await page.getByTestId('settings-dialog').waitFor();
    await test.expect(page.getByTestId('score-speed-select')).toHaveValue('1');
    await test.expect(page.getByTestId('reduced-motion-select')).toHaveValue('system');
    // 三个下拉行的标签都单行横排（中文不竖排）、下拉框不被压窄也不出弹层——桌面与手机都要过
    test.expect(await settingsSelectRowIssues(page), '设置面板三个下拉行的几何').toEqual([]);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task7-settings-zh-${testInfo.project.name}.png` });
    await page.getByTestId('score-speed-select').selectOption('2');
    await page.getByTestId('reduced-motion-select').selectOption('on');
    await test.expect(page.getByTestId('reduced-motion-select')).toHaveAttribute('data-effective', 'reduced');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('starpact:settings:v1') ?? '{}'));
    test.expect(stored.scoreSpeed).toBe(2);
    test.expect(stored.reducedMotion).toBe('on');
    test.expect(stored.muted ?? false).toBe(false);
    await page.reload();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-settings').click();
    await page.getByTestId('settings-dialog').waitFor();
    await test.expect(page.getByTestId('score-speed-select')).toHaveValue('2');
    await test.expect(page.getByTestId('reduced-motion-select')).toHaveValue('on');
    await expectTapTargets(page, 'settings motion');
    test.expect(await settingsSelectRowIssues(page), '设置面板三个下拉行的几何（改值后）').toEqual([]);
  });

  test('under Blue Chime the engine re-picks a forced card at once, but Play and Discard stay disabled until the hand has played out; no second settlement', async ({ page }, testInfo) => {
    // 星屑契符 + 三张牌：演出有 5 条贡献（≈1.1s），够在演出中做断言
    await enterRound(page, withJokers(bossRound('blue-chime'), ['stardust']));
    const pressed = page.locator('button[data-testid^="card-"][aria-pressed="true"]');
    await test.expect(pressed).toHaveCount(1);
    const unpressed = page.locator('button[data-testid^="card-"][aria-pressed="false"]');
    await unpressed.nth(0).click();
    await unpressed.nth(1).click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('played-row').waitFor();
    await test.expect(page.getByTestId('hands-left')).toHaveText('3');
    // 演出中：引擎已结算并选好了新的强制牌（selection 非空），但出牌 / 弃牌都禁用
    await test.expect(page.getByTestId('play-hand')).toBeDisabled();
    await test.expect(page.getByTestId('discard-cards')).toBeDisabled();
    test.expect(await page.getByTestId('round-screen').getAttribute('data-stage')).toBe('animating');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task7-blue-chime-locked-${testInfo.project.name}.png` });
    // 连点（绕过可点性检查的强制点击）也不产生第二次结算
    await page.getByTestId('play-hand').click({ force: true, timeout: 1000 }).catch(() => undefined);
    await page.getByTestId('discard-cards').click({ force: true, timeout: 1000 }).catch(() => undefined);
    await test.expect(page.getByTestId('hands-left')).toHaveText('3');
    await test.expect(page.getByTestId('discards-left')).toHaveText('3');
    // 演出结束：新强制牌已在选牌里（1 张 pressed），按钮恢复，第二手照常只结算一次
    await test.expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 6000 });
    await test.expect(pressed).toHaveCount(1);
    await test.expect(page.getByTestId('play-hand')).toBeEnabled();
    await page.getByTestId('play-hand').click();
    await test.expect(page.getByTestId('hands-left')).toHaveText('2');
    await test.expect(page.getByTestId('last-score')).not.toHaveText('', { timeout: 6000 });
    await test.expect(page.getByTestId('discards-left')).toHaveText('3');
    await test.expect(pressed).toHaveCount(1);
  });

  test('abandoning mid-presentation and starting a new run never replays the old hand', async ({ page }) => {
    await enterRound(page, withJokers(freshRound(), ['stardust']));
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('played-row').waitFor();
    // 演出中经局内菜单放弃本局
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-abandon').click();
    await page.getByTestId('abandon-confirm-button').click();
    await page.getByTestId('title-screen').waitFor();
    // 新游戏 → 选盲 → 对局页：没有旧手的牌、旧总分或明细
    // v05-ux-polish：自定义种子默认收起，先展开
    await page.getByTestId('seed-toggle').click();
    await page.getByTestId('seed-input').fill('FRESH1');
    await startNewRun(page);
    await page.getByTestId('blind-select-screen').waitFor();
    await page.getByTestId('blind-start').click();
    await page.getByTestId('round-screen').waitFor();
    await test.expect(page.getByTestId('played-row')).toHaveCount(0);
    test.expect(await page.getByTestId('round-screen').getAttribute('data-stage')).toBe('idle');
    await test.expect(page.getByTestId('score-total')).toHaveText('0');
    await test.expect(page.getByTestId('hands-left')).toHaveText('4');
    await test.expect(page.locator('[data-testid="breakdown"] .contrib')).toHaveCount(0);
    await test.expect(page.getByTestId('play-hand')).toBeDisabled();

    // 演出中「保存并返回标题」→ 继续：续局不带快照（已结算的那一手留在明细里，但不重播）；换回固定手牌的存档
    await enterRound(page, withJokers(freshRound(), ['stardust']));
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('played-row').waitFor();
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-back-title').click();
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await test.expect(page.getByTestId('played-row')).toHaveCount(0);
    test.expect(await page.getByTestId('round-screen').getAttribute('data-stage')).toBe('idle');
    await test.expect(page.getByTestId('hands-left')).toHaveText('3');
    await test.expect(page.getByTestId('play-hand')).toBeDisabled();
  });

  test('Reduce motion "system" follows prefers-reduced-motion; "off" keeps the steps even when the system asks for less', async ({ page }) => {
    await openWithSave(page, withJokers(freshRound(), ['stardust']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-settings').click();
    await page.getByTestId('settings-dialog').waitFor();
    await test.expect(page.getByTestId('reduced-motion-select')).toHaveValue('system');
    await test.expect(page.getByTestId('reduced-motion-select')).toHaveAttribute('data-effective', 'reduced');
    await page.getByTestId('settings-close').click();
    await page.getByTestId('run-menu-resume').click();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    // 跟随系统：不分步，直接定格
    await test.expect(page.getByTestId('last-score')).toHaveText('120', { timeout: 1500 });
    await test.expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 1500 });
    await test.expect(page.getByTestId('score-total')).toHaveText('120');
    // 「关」覆盖系统偏好：恢复分步（总分从旧值起步、Last hand 最后才定格）
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-settings').click();
    await page.getByTestId('settings-dialog').waitFor();
    await page.getByTestId('reduced-motion-select').selectOption('off');
    await test.expect(page.getByTestId('reduced-motion-select')).toHaveAttribute('data-effective', 'full');
    await page.getByTestId('settings-close').click();
    await page.getByTestId('run-menu-resume').click();
    await cardEl(page, '3-spades').click();
    await cardEl(page, '2-hearts').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('played-row').waitFor();
    await test.expect(page.getByTestId('last-score')).toHaveText('');
    await test.expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 6000 });
    const second = Number(await page.getByTestId('last-score').innerText());
    test.expect(second).toBeGreaterThan(0);
    await test.expect(page.getByTestId('score-total')).toHaveText(String(120 + second));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });
});

test.describe('v05-ux-core · scoring and outcome presentation (English)', () => {
  test.use({ locale: 'en-US' });

  test('English hold copy and settings labels', async ({ page }, testInfo) => {
    await enterRound(page, { ...freshRound(), roundScore: 299 });
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await waitStage(page, 'outcome');
    await test.expect(page.getByTestId('outcome-banner')).toContainText('Blind cleared!');
    await test.expect(page.getByTestId('outcome-summary')).toContainText('339 / target 300');
    await test.expect(page.getByTestId('outcome-continue')).toHaveText('Continue');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task7-outcome-en-${testInfo.project.name}.png` });
    await expectReadableText(page, 'outcome en');
    await expectTapTargets(page, 'outcome en');
    await page.getByTestId('outcome-continue').click(); // v06：停留不自动进入
    await page.getByTestId('cashout-screen').waitFor();

    await enterRound(page, nearlyDefeated());
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await waitStage(page, 'outcome');
    await test.expect(page.getByTestId('outcome-banner')).toContainText('No hands left');
    await page.getByTestId('outcome-continue').click();
    await page.getByTestId('run-end').waitFor();

    await page.goto('/');
    await page.getByTestId('settings-open').click();
    await page.getByTestId('settings-dialog').waitFor();
    await test.expect(page.locator('label[for="score-speed-select"]')).toHaveText('Scoring speed');
    await test.expect(page.locator('label[for="reduced-motion-select"]')).toHaveText('Reduce motion');
    await test.expect(page.getByTestId('score-speed-select').locator('option')).toHaveText(['1× (standard)', '2× (fast)', '4× (fastest)']);
    // 英文标签同样单行（AVD 上曾见 "Scoring / speed"、"Reduce / motion" 折行）
    test.expect(await settingsSelectRowIssues(page), 'settings select rows (English)').toEqual([]);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task7-settings-en-${testInfo.project.name}.png` });
  });
});

/** 当前焦点所在控件的 testid */
const focusedTestId = (page: import('./fixtures').Page): Promise<string | null> =>
  page.evaluate(() => document.activeElement?.closest('[data-testid]')?.getAttribute('data-testid') ?? null);

type Rect = { top: number; bottom: number; left: number; right: number };

const overlapArea = (a: Rect, b: Rect): number =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** 每张手牌露出区域（叠放时为左侧 44px）的上 / 中 / 下三点，真正命中的是否都是这张牌自己 */
async function handPointsBlocked(page: import('./fixtures').Page, fractions: number[]): Promise<string[]> {
  return page.evaluate((fys) => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('.hand-row > .pcard'))) {
      const b = el.getBoundingClientRect();
      for (const fy of fys) {
        const hit = document.elementFromPoint(b.left + Math.min(44, b.width) / 2, b.top + b.height * fy);
        const owner = hit?.closest('.pcard');
        if (owner !== el) out.push(`${el.getAttribute('data-face')}@${fy}→${owner?.getAttribute('data-face') ?? 'none'}`);
      }
    }
    return out;
  }, fractions);
}

/**
 * 读心预警 / 确认态（手机）：页面不滚动；条不盖住任何一张牌的点数与选中 ✓；每张牌宽 ≥44px，
 * 露出区域上中下都可点。确认条在流内替换操作栏，不得压到手牌；预警条是操作栏里的一个 flex 项
 * （手机上占用排序按钮的位置，同一行、不占高度），不压牌、不遮按钮，出牌 / 取消按钮仍可点。
 */
async function expectMindReadBarFits(page: import('./fixtures').Page, barTestId: string, buttonTestId: string): Promise<void> {
  const s = await roundFirstScreen(page);
  test.expect(s.scrollHeight, '读心预警 / 确认态不应纵向滚动').toBeLessThanOrEqual(s.innerHeight);
  test.expect(s.scrollWidth, '不应横向滚动').toBeLessThanOrEqual(s.innerWidth);
  const bar = await boxOf(page, barTestId);
  test.expect(bar, `${barTestId} 应存在`).not.toBeNull();
  for (const c of s.cards) {
    test.expect(c.bottom, `${c.testid} 底部应在首屏内`).toBeLessThanOrEqual(s.innerHeight);
    test.expect(overlapArea(bar!, c), `${c.testid} 不应被 ${barTestId} 遮挡`).toBe(0);
  }
  const overRank = await page.evaluate((id) => {
    const bar = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
    return Array.from(document.querySelectorAll('.hand-row > .pcard'))
      .filter((el) => {
        const r = el.querySelector('.rank-row')!.getBoundingClientRect();
        return bar.bottom > r.top && bar.top < r.bottom && bar.right > r.left && bar.left < r.right;
      })
      .map((el) => el.getAttribute('data-face'));
  }, barTestId);
  test.expect(overRank, `${barTestId} 不应盖住点数 / 选中标记`).toEqual([]);
  for (const c of s.cards) test.expect(c.right - c.left, `${c.testid} 宽度`).toBeGreaterThanOrEqual(44);
  test.expect(await handPointsBlocked(page, [0.5]), `${barTestId} 下每张牌露出区域中心应命中自己`).toEqual([]);
  test.expect(await handPointsBlocked(page, [0.2, 0.8]), `${barTestId} 不应拦截点牌`).toEqual([]);
  test.expect(await hitAtCenter(page, buttonTestId), `${buttonTestId} 应可点`).toBe(buttonTestId);
  // 预警是操作栏里与按钮同行的兄弟项：上下与按钮对齐（确认条是容器，按钮在其中垂直居中，不在此限）
  const button = await boxOf(page, buttonTestId);
  if (barTestId === 'mind-read-warning') {
    test.expect(bar!.top, `${barTestId} 顶边应与按钮对齐`).toBeGreaterThanOrEqual(button!.top - 1);
    test.expect(bar!.bottom, `${barTestId} 底边应与按钮对齐`).toBeLessThanOrEqual(button!.bottom + 1);
  }
  for (const id of ['blind-info', 'score-panel', 'boss-panel', 'hand-eval', 'hand']) {
    test.expect(s.items[id]!.top, `${id} 顶部应在首屏内`).toBeGreaterThanOrEqual(0);
  }
}

test.describe('v05-ux-core · mind read prewarning and confirmation', () => {
  test('under Mind Read, 1–4 selected cards warn next to Play, mark the preview as base values and ask before scoring 0', async ({ page, isMobile }, testInfo) => {
    await enterRound(page, bossRound('mind-read'));
    // 没选牌：不预警，出牌照旧
    await test.expect(page.getByTestId('mind-read-warning')).toHaveCount(0);
    await test.expect(page.getByTestId('preview-basic')).toHaveCount(0);
    await test.expect(page.getByTestId('play-hand')).toHaveText('出牌');
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    const warning = page.getByTestId('mind-read-warning');
    await test.expect(warning).toBeVisible();
    await test.expect(warning).toHaveAttribute('role', 'alert');
    await test.expect(warning).toContainText('满 5 张才计分');
    await test.expect(warning).toContainText('消耗 1 次出牌');
    await test.expect(page.getByTestId('play-hand')).toHaveText('出牌 · 0 分'); // v0.9 B-10：按钮文案不以全角标点结尾
    await test.expect(page.getByTestId('preview-basic')).toContainText('基础');
    // 预警紧挨出牌按钮：不压按钮、按钮可点，文字对比度 ≥4.5；桌面在操作栏内占一行，不压手牌
    test.expect(await overlapOf(page, 'mind-read-warning', 'play-hand')).toBe(0);
    test.expect(await overlapOf(page, 'mind-read-warning', 'discard-cards')).toBe(0);
    test.expect(await hitAtCenter(page, 'play-hand')).toBe('play-hand');
    test.expect(await contrastOf(page, 'mind-read-warning')).toBeGreaterThanOrEqual(4.5);
    if (!isMobile) {
      const strip = await boxOf(page, 'mind-read-warning');
      const hand = await page.locator('.hand-row').boundingBox();
      test.expect(hand).not.toBeNull();
      test.expect(overlapArea(strip!, { top: hand!.y, bottom: hand!.y + hand!.height, left: hand!.x, right: hand!.x + hand!.width })).toBe(0);
      await test.expect(page.getByTestId('hand-sort')).toBeVisible();
    } else {
      // 手机：预警占用排序按钮的位置（同一行、44px），读心且选了 1–4 张时排序暂不显示
      const strip = await boxOf(page, 'mind-read-warning');
      const play = await boxOf(page, 'play-hand');
      test.expect(strip!.top).toBeGreaterThanOrEqual(play!.top - 1);
      test.expect(strip!.bottom).toBeLessThanOrEqual(play!.bottom + 1);
      test.expect(strip!.right).toBeLessThanOrEqual(play!.left);
      test.expect(strip!.height).toBeGreaterThanOrEqual(44);
      await test.expect(page.getByTestId('hand-sort')).toBeHidden();
    }
    const before = await savedRunText(page);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task8-warning-${testInfo.project.name}.png` });

    // 第一次点出牌：只进入确认，不结算（存档、次数、分数都不动）
    await page.getByTestId('play-hand').click();
    const confirm = page.getByTestId('mind-read-confirm');
    await test.expect(confirm).toBeVisible();
    await test.expect(confirm).toHaveAttribute('role', 'alert');
    await test.expect(confirm).toContainText('得 0 分');
    await test.expect(page.getByTestId('mind-read-ok')).toHaveText('确认出牌');
    await test.expect(page.getByTestId('hands-left')).toHaveText('4');
    await test.expect(page.getByTestId('score-total')).toHaveText('0');
    test.expect(await savedRunText(page)).toBe(before);
    await test.expect(warning).toHaveCount(0);
    await test.expect(page.getByTestId('play-hand')).toHaveCount(0);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task8-confirm-${testInfo.project.name}.png` });

    // 取消：手牌、次数、分数都不变，选中保持，预警回来
    await page.getByTestId('mind-read-cancel').click();
    await test.expect(confirm).toHaveCount(0);
    await test.expect(cardEl(page, '5-clubs')).toHaveClass(/selected/);
    await test.expect(cardEl(page, '5-diamonds')).toHaveClass(/selected/);
    await test.expect(page.getByTestId('hands-left')).toHaveText('4');
    test.expect(await savedRunText(page)).toBe(before);
    await test.expect(warning).toBeVisible();
    if (isMobile) {
      // 手机：清空选择 → 预警收起、排序按钮回来；重新选牌 → 预警回来、排序再让位
      await cardEl(page, '5-clubs').click();
      await cardEl(page, '5-diamonds').click();
      await test.expect(warning).toHaveCount(0);
      await test.expect(page.getByTestId('hand-sort')).toBeVisible();
      await test.expect(page.getByTestId('play-hand')).toHaveText('出牌');
      await cardEl(page, '5-clubs').click();
      await cardEl(page, '5-diamonds').click();
      await test.expect(warning).toBeVisible();
      await test.expect(page.getByTestId('hand-sort')).toBeHidden();
    }
    // Esc 同样取消
    await page.getByTestId('play-hand').click();
    await confirm.waitFor();
    await page.keyboard.press('Escape');
    await test.expect(confirm).toHaveCount(0);
    await test.expect(page.getByTestId('hands-left')).toHaveText('4');

    // 确认：按原规则 0 分、次数 -1；出牌后选择清空，预警与确认都收起
    await page.getByTestId('play-hand').click();
    await page.getByTestId('mind-read-ok').click();
    await test.expect(page.getByTestId('hands-left')).toHaveText('3');
    await test.expect(page.getByTestId('last-score')).toHaveText('0');
    await test.expect(page.getByTestId('score-total')).toHaveText('0');
    await test.expect(page.locator('[data-testid="breakdown"] .contrib.debuffed')).toHaveCount(1);
    await test.expect(page.getByTestId('round-screen')).toBeVisible();
    await test.expect(confirm).toHaveCount(0);
    await test.expect(warning).toHaveCount(0);
    await expectTapTargets(page, 'mind read');
  });

  test('five cards, or a blind without Mind Read, never warn or ask', async ({ page }) => {
    await enterRound(page, bossRound('mind-read'));
    for (const f of ['5-clubs', '5-diamonds', '3-spades', '2-hearts']) await cardEl(page, f).click();
    await test.expect(page.getByTestId('mind-read-warning')).toBeVisible();
    // 选满第 5 张：预警与确认要求一起消失
    await cardEl(page, '9-clubs').click();
    await test.expect(page.getByTestId('mind-read-warning')).toHaveCount(0);
    await test.expect(page.getByTestId('preview-basic')).toHaveCount(0);
    await test.expect(page.getByTestId('play-hand')).toHaveText('出牌');
    await page.getByTestId('play-hand').click();
    await test.expect(page.getByTestId('mind-read-confirm')).toHaveCount(0);
    await test.expect(page.getByTestId('last-score')).not.toHaveText('', { timeout: 4000 });
    await test.expect(page.getByTestId('last-score')).not.toHaveText('0');

    // 非读心星蚀：选 2 张照常出牌
    await enterRound(page, freshRound());
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await test.expect(page.getByTestId('mind-read-warning')).toHaveCount(0);
    await test.expect(page.getByTestId('preview-basic')).toHaveCount(0);
    await test.expect(page.getByTestId('play-hand')).toHaveText('出牌');
    await page.getByTestId('play-hand').click();
    await test.expect(page.getByTestId('mind-read-confirm')).toHaveCount(0);
    await test.expect(page.getByTestId('last-score')).toHaveText('40', { timeout: 4000 });
  });

  test('adding a fifth card while confirming drops the confirmation; clearing the selection drops the warning', async ({ page }) => {
    await enterRound(page, bossRound('mind-read'));
    await cardEl(page, '5-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('mind-read-confirm').waitFor();
    for (const f of ['5-diamonds', '3-spades', '2-hearts', '9-clubs']) await cardEl(page, f).click();
    await test.expect(page.getByTestId('mind-read-confirm')).toHaveCount(0);
    await test.expect(page.getByTestId('mind-read-warning')).toHaveCount(0);
    await test.expect(page.getByTestId('play-hand')).toHaveText('出牌');
    // 全部点掉：预警收起，出牌禁用
    for (const f of ['5-clubs', '5-diamonds', '3-spades', '2-hearts', '9-clubs']) await cardEl(page, f).click();
    await test.expect(page.getByTestId('mind-read-warning')).toHaveCount(0);
    await test.expect(page.getByTestId('play-hand')).toBeDisabled();
  });

  test('keyboard: the confirmation takes focus, Esc / Cancel return it to Play, Enter confirms', async ({ page }) => {
    await enterRound(page, bossRound('mind-read'));
    await cardEl(page, '5-clubs').click();
    await page.getByTestId('play-hand').focus();
    await page.keyboard.press('Enter');
    await page.getByTestId('mind-read-confirm').waitFor();
    test.expect(await focusedTestId(page)).toBe('mind-read-cancel');
    await page.keyboard.press('Tab');
    test.expect(await focusedTestId(page)).toBe('mind-read-ok');
    await page.keyboard.press('Escape');
    await test.expect(page.getByTestId('mind-read-confirm')).toHaveCount(0);
    test.expect(await focusedTestId(page)).toBe('play-hand');
    // 「取消」按钮上回车：同样回到「出牌」
    await page.keyboard.press('Enter');
    await page.getByTestId('mind-read-confirm').waitFor();
    await page.keyboard.press('Enter');
    await test.expect(page.getByTestId('mind-read-confirm')).toHaveCount(0);
    test.expect(await focusedTestId(page)).toBe('play-hand');
    // 「确认出牌」上回车：按原规则结算
    await page.keyboard.press('Enter');
    await page.getByTestId('mind-read-confirm').waitFor();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await test.expect(page.getByTestId('hands-left')).toHaveText('3');
    await test.expect(page.getByTestId('mind-read-confirm')).toHaveCount(0);
  });

  test('phone: the warning and the confirmation sit in the action bar; the hand stays on one screen, uncovered and tappable', async ({ page, isMobile }, testInfo) => {
    test.skip(!isMobile, '一屏口径只针对手机 390×844');
    await enterRound(page, withInstruments(withJokers(bossRound('mind-read'), [...FULL_JOKERS]), ['lone-star', 'twin-birth']));
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await test.expect(page.getByTestId('mind-read-warning')).toBeVisible();
    await expectMindReadBarFits(page, 'mind-read-warning', 'play-hand');
    await expectTapTargets(page, 'mind read warning');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task8-warning-full-${testInfo.project.name}.png` });
    await page.getByTestId('play-hand').click();
    await test.expect(page.getByTestId('mind-read-confirm')).toBeVisible();
    await expectMindReadBarFits(page, 'mind-read-confirm', 'mind-read-cancel');
    await expectTapTargets(page, 'mind read confirm');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task8-confirm-full-${testInfo.project.name}.png` });
    // 确认态下仍能补牌：补到 5 张，确认收起、出牌恢复常态
    for (const f of ['3-spades', '2-hearts', '9-clubs']) await cardEl(page, f).click();
    await test.expect(page.getByTestId('mind-read-confirm')).toHaveCount(0);
    await test.expect(page.getByTestId('play-hand')).toHaveText('出牌');
  });
});

test.describe('v05-ux-core · mind read prewarning and confirmation (English)', () => {
  test.use({ locale: 'en-US' });

  test('English copy; the warning and the confirmation sit in the action bar without covering the hand', async ({ page }, testInfo) => {
    await enterRound(page, bossRound('mind-read'));
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    const warning = page.getByTestId('mind-read-warning');
    await test.expect(warning).toContainText('under 5 cards scores 0');
    await test.expect(page.getByTestId('play-hand')).toHaveText('Play for 0');
    await test.expect(page.getByTestId('preview-basic')).toContainText('base');
    test.expect(await overlapOf(page, 'mind-read-warning', 'play-hand')).toBe(0);
    test.expect(await hitAtCenter(page, 'play-hand')).toBe('play-hand');
    test.expect(await contrastOf(page, 'mind-read-warning')).toBeGreaterThanOrEqual(4.5);
    await expectNoHorizontalOverflow(page, 'mind read en');
    await expectReadableText(page, 'mind read en');
    await expectTapTargets(page, 'mind read en');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task8-warning-en-${testInfo.project.name}.png` });
    await page.getByTestId('play-hand').click();
    await test.expect(page.getByTestId('mind-read-confirm')).toContainText('Under 5 cards: scores 0, uses a hand');
    await test.expect(page.getByTestId('mind-read-cancel')).toHaveText('Cancel');
    await test.expect(page.getByTestId('mind-read-ok')).toHaveText('Play anyway');
    await expectNoHorizontalOverflow(page, 'mind read confirm en');
    await expectReadableText(page, 'mind read confirm en');
    await expectTapTargets(page, 'mind read confirm en');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task8-confirm-en-${testInfo.project.name}.png` });
    // 取消后英文预警回来
    await page.getByTestId('mind-read-cancel').click();
    await test.expect(warning).toBeVisible();
  });

  test('phone: the English warning and confirmation keep the hand on one screen, uncovered and tappable', async ({ page, isMobile }, testInfo) => {
    test.skip(!isMobile, '一屏口径只针对手机 390×844');
    await enterRound(page, withInstruments(withJokers(bossRound('mind-read'), [...FULL_JOKERS]), ['lone-star', 'twin-birth']));
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await test.expect(page.getByTestId('mind-read-warning')).toBeVisible();
    await expectMindReadBarFits(page, 'mind-read-warning', 'play-hand');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task8-warning-full-en-${testInfo.project.name}.png` });
    await page.getByTestId('play-hand').click();
    await test.expect(page.getByTestId('mind-read-confirm')).toBeVisible();
    await expectMindReadBarFits(page, 'mind-read-confirm', 'mind-read-cancel');
    await expectTapTargets(page, 'mind read confirm en');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task8-confirm-full-en-${testInfo.project.name}.png` });
  });

  test('phone: after a hand, the longer English contribution chips scroll inside one row and the round still fits one screen', async ({ page, isMobile }, testInfo) => {
    test.skip(!isMobile, '一屏口径只针对手机 390×844');
    await enterRound(page, withJokers(freshRound(), ['stardust']));
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('played-row').waitFor();
    await page.getByTestId('played-row').waitFor({ state: 'detached', timeout: 8000 });
    await test.expect(page.getByTestId('last-score')).toHaveText('120');
    const row = await page.evaluate(() => {
      const r = document.querySelector('[data-testid="breakdown"]')!;
      return {
        h: Math.round(r.getBoundingClientRect().height),
        scrollW: r.scrollWidth,
        clientW: r.clientWidth,
        labels: Array.from(r.querySelectorAll('.contrib')).map((c) => c.textContent?.trim()),
      };
    });
    test.expect(row.labels).toEqual(['Pair +10', 'Pair +2', '5 of Clubs +5', '5 of Diamonds +5', 'Stardust +4']);
    test.expect(row.h, '英文标签更长：仍是单行').toBeLessThanOrEqual(20);
    test.expect(row.scrollW, '放不下时在行内横滑，不折行').toBeGreaterThan(row.clientW);
    const s = await roundFirstScreen(page);
    test.expect(s.scrollHeight, '出牌后也不应纵向滚动').toBeLessThanOrEqual(s.innerHeight);
    test.expect(s.scrollWidth, '不应横向滚动').toBeLessThanOrEqual(s.innerWidth);
    test.expect(await hitAtCenter(page, 'play-hand'), '出牌按钮应在首屏内可点').toBe('play-hand');
    await expectNoHorizontalOverflow(page, 'after hand en');
    await expectReadableText(page, 'after hand en');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/task12-after-hand-en-${testInfo.project.name}.png` });
  });
});
