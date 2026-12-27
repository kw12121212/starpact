// v05-ux-core：缺陷清零与布局（真实浏览器几何 / 命中 / 时序；桌面 1280×800 + 手机 390×844，zh-CN + English）。
import { test } from './fixtures';
import { bossRound, cardEl, expectNoHorizontalOverflow, expectReadableText, expectTapTargets, openWithSave, shopState } from './helpers';
import { cardLayoutIssues, enterRound, jokerCardIssues, nineMarkedHand, withDisabledJoker } from './ux-core-helpers';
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
