// v05-ux-polish · 牌面可读性：手机牌面 ≥56×82、文字 ≥12px、9 类标识图标 + 颜色 + 边框/底纹唯一且不出牌面，
// 长按（触屏）/ 悬停或聚焦（桌面）可看效果说明且不阻挡选牌；双视口 + 英文。
import { expect, test, type Page } from './fixtures';
import { ALL_MARKS } from '../../src/ui/cardMarkVisuals';
import { cardEl, freshRound, openWithSave, withMods } from './helpers';
import type { RunState } from '../../src/engine/types';

const FACES = ['5-clubs', '5-diamonds', '3-spades', '2-hearts', '9-clubs', 'J-diamonds', '2-clubs', '3-hearts'];
/** 8 张牌承载全部 9 类标识：6 附魔各一张，前两张再叠星印，第三张星印放第一张 */
const ENH = ['ember-core', 'flow-tint', 'myriad', 'iron-star', 'gold-year', 'glass'] as const;
const ED = ['frost-mark', 'flame-mark', 'rainbow-mark'] as const;
function allMarksRun(): RunState {
  let s = freshRound();
  ENH.forEach((enh, i) => {
    s = withMods(s, FACES[i]!, enh, null);
  });
  s = withMods(s, FACES[0]!, 'ember-core', ED[0]);
  s = withMods(s, FACES[1]!, 'flow-tint', ED[1]);
  s = withMods(s, FACES[7]!, null, ED[2]);
  return s;
}
async function enter(page: Page, run: RunState): Promise<void> {
  await openWithSave(page, run);
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
}
const peekIdOf = async (page: Page, face: string) => `peek-card-${(await cardEl(page, face).getAttribute('data-testid'))!.replace('card-', '')}`;

test.describe('v05-ux-polish · card readability', () => {
  test('every hand card is ≥56×82 with ≥44px exposed strips and ≥12px text', async ({ page }) => {
    await enter(page, allMarksRun());
    const cards = page.getByTestId('hand').locator('.pcard');
    const n = await cards.count();
    expect(n).toBe(8);
    const boxes = await cards.evaluateAll((els) => els.map((el) => ({ r: el.getBoundingClientRect(), fs: [el.querySelector('.rank'), el.querySelector('.mod')].filter(Boolean).map((x) => parseFloat(getComputedStyle(x as HTMLElement).fontSize)) })));
    for (let i = 0; i < n; i++) {
      const { r, fs } = boxes[i]!;
      expect(r.width, `card ${i} width`).toBeGreaterThanOrEqual(56);
      expect(r.height, `card ${i} height`).toBeGreaterThanOrEqual(82);
      // 叠放：露出的可点条 = 到下一张左边缘的距离（最后一张到自己的右边缘）；v06 两行平铺：下一张不在同一行即整张可点
      const next = i < n - 1 ? boxes[i + 1]!.r : null;
      const exposed = next && Math.abs(next.top - r.top) < 4 ? next.left - r.left : r.right - r.left;
      expect(exposed, `card ${i} exposed strip`).toBeGreaterThanOrEqual(44);
      for (const size of fs) expect(size, `card ${i} text`).toBeGreaterThanOrEqual(12);
    }
  });

  test('all 9 marks are visually unique (glyph + colour + border/texture) and stay inside the card face', async ({ page }, testInfo) => {
    await enter(page, allMarksRun());
    const marks = await page.getByTestId('hand').locator('.pcard .mod').evaluateAll((els) =>
      els.map((el) => {
        const cs = getComputedStyle(el);
        const card = el.closest('.pcard')!.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        return {
          mark: el.getAttribute('data-mark'),
          glyph: el.querySelector('.mark-glyph')?.getAttribute('data-glyph'),
          color: cs.color,
          border: cs.borderTopStyle,
          texture: cs.backgroundImage,
          inside: r.left >= card.left - 0.5 && r.right <= card.right + 0.5 && r.top >= card.top - 0.5 && r.bottom <= card.bottom + 0.5,
        };
      }),
    );
    expect(new Set(marks.map((m) => m.mark)).size).toBe(9);
    for (const mark of ALL_MARKS) expect(marks.some((m) => m.mark === mark), mark).toBe(true);
    expect(new Set(marks.map((m) => m.glyph)).size).toBe(9);
    expect(new Set(marks.map((m) => m.color)).size).toBe(9);
    expect(new Set(marks.map((m) => `${m.border}|${m.texture}`)).size).toBe(9);
    for (const m of marks) expect(m.inside, `${m.mark} inside card`).toBe(true);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t9-marks-${testInfo.project.name}.png` });
  });

  test('hover or focus on a marked card shows its enhancement and edition effects', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'hover-only: mobile uses long-press');
    await enter(page, allMarksRun());
    const id = await peekIdOf(page, '5-clubs');
    await cardEl(page, '5-clubs').hover();
    const peek = page.getByTestId(id);
    await expect(peek).toBeVisible();
    await expect(peek).toContainText('+30');
    await expect(peek).toContainText('+50');
    await page.mouse.move(5, page.viewportSize()!.height - 5);
    await expect(peek).toHaveCount(0);
    await cardEl(page, '3-hearts').hover();
    await expect(page.getByTestId(await peekIdOf(page, '3-hearts'))).toContainText('×1.5');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t9-peek-card-${testInfo.project.name}.png` });
    await page.mouse.move(5, page.viewportSize()!.height - 5);
    // 键盘仍可选牌（快览不阻挡）
    await cardEl(page, '3-hearts').focus();
    await cardEl(page, '3-hearts').press('Enter');
    await expect(cardEl(page, '3-hearts')).toHaveAttribute('aria-pressed', 'true');
  });

  test('a long press on a marked card shows the effects and a tap still selects it', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'touch-only');
    await enter(page, allMarksRun());
    const card = cardEl(page, '5-diamonds');
    const box = (await card.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await page.waitForTimeout(650);
    const peek = page.getByTestId(await peekIdOf(page, '5-diamonds'));
    await expect(peek).toBeVisible();
    await expect(peek).toContainText('+4');
    await expect(peek).toContainText('+10');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    // 长按松手不算选牌；松手后一段时间内仍可读，然后自动收起
    await expect(card).toHaveAttribute('aria-pressed', 'false');
    await expect(peek).toHaveCount(0, { timeout: 5000 });
    // 普通点按仍是选牌
    await card.tap();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    // 无标识的牌没有快览
    await cardEl(page, 'J-diamonds').tap();
    await expect(page.getByTestId('hand').locator('.pcard.selected')).toHaveCount(2);
    await expect(page.locator('[data-testid^="peek-card-"]')).toHaveCount(0);
  });
});

test.describe('v05-ux-polish · card readability (English)', () => {
  test.use({ locale: 'en-US' });
  test('the effect text is in English', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'hover-only');
    await enter(page, allMarksRun());
    await cardEl(page, '9-clubs').hover();
    const peek = page.getByTestId(await peekIdOf(page, '9-clubs'));
    await expect(peek).toBeVisible();
    // 岁金：击破盲注时仍留在手中 +$3（与引擎 GOLD_CARD_INCOME 一致）
    await expect(peek).toContainText('+$3');
    await expect(peek).toContainText(/in hand/i);
    expect(/[\u4e00-\u9fff]/.test(await peek.innerText())).toBe(false);
  });
});
