// v06-player-feedback · 任务 5：提示助手（ADDED v06-hint-assistant）。
// 默认关闭、内存态；打开后列出本手可组成的牌型与基础筹码 × 倍率、推荐（基础分最高）与理由，并在手牌上轻量标出推荐的牌；
// 与引擎 evaluateHand + baseValues 一致；读心只取 5 张子集、青铃含强制牌；已选只读；不改选中 / 存档；面板不占文档流；双语双视口。
import { expect, test, type Page } from '@playwright/test';
import { HAND, bossRound, freshRound, nearlyDefeated, openWithSave, withHand, withJokers } from './helpers';
import { evaluateHand } from '../../src/engine/handEvaluator';
import { cardFace } from '../../src/engine/cards';
import { jokerScoreFlags } from '../../src/engine/jokers';
import { baseValues } from '../../src/engine/scoring';
import { activeBossId } from '../../src/engine/bosses';
import { contentLabel } from '../../src/i18n/content';
import type { Locale } from '../../src/i18n/types';
import type { RunState } from '../../src/engine/types';

const saved = (page: Page) => page.evaluate(() => localStorage.getItem('starpact:save:v3'));
const hinted = (page: Page) => page.locator('[data-testid="hand"] .pcard.hinted');

/** 引擎暴力枚举：基础分最高的牌型与一组牌（牌少者优先） */
function engineBest(run: RunState): { handType: string; chips: number; mult: number; score: number; faces: string[] } {
  const flags = jokerScoreFlags(run.jokers);
  const boss = activeBossId(run);
  let best: { handType: string; chips: number; mult: number; score: number; faces: string[] } | null = null;
  const n = run.hand.length;
  for (let mask = 1; mask < 1 << n; mask++) {
    const cards = run.hand.filter((_, i) => mask & (1 << i));
    if (cards.length > 5) continue;
    const { handType } = evaluateHand(cards, flags);
    const { chips, mult } = baseValues(handType, run.handLevels[handType], boss);
    const score = chips * mult;
    if (!best || score > best.score || (score === best.score && cards.length < best.faces.length)) {
      best = { handType, chips, mult, score, faces: cards.map((c) => cardFace(c.rank, c.suit)) };
    }
  }
  return best!;
}

async function enter(page: Page, run: RunState): Promise<void> {
  await openWithSave(page, run);
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
}

const rect = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => el.getBoundingClientRect().toJSON());

for (const locale of ['zh-CN', 'en'] as const) {
  test.describe(`v06 · hint assistant (${locale})`, () => {
    test.use({ locale: locale === 'en' ? 'en-US' : 'zh-CN' });
    const name = (id: string) => contentLabel(locale as Locale, 'hand', id);

    test('off by default; the toggle opens a panel whose best pick matches the engine and whose cards get a light mark', async ({ page }, testInfo) => {
      const run = withHand(freshRound(), HAND);
      await enter(page, run);
      const toggle = page.getByTestId('hint-toggle');
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      await expect(page.getByTestId('hint-panel')).toHaveCount(0);
      await expect(hinted(page)).toHaveCount(0);
      const box = (await toggle.boundingBox())!;
      expect(Math.min(box.width, box.height), '开关 ≥44×44').toBeGreaterThanOrEqual(44);
      const before = await saved(page);
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByTestId('hint-panel')).toBeVisible();
      // 与引擎一致：第一行 = 基础分最高的牌型与基础值
      const best = engineBest(run);
      const first = page.getByTestId('hint-candidates').locator('li').first();
      await expect(first).toHaveAttribute('data-hand', best.handType);
      const recommend = (await page.getByTestId('hint-recommend').innerText()).replace(/\s+/g, ' ');
      expect(recommend).toContain(name(best.handType));
      expect(recommend).toContain(`${best.chips} `);
      expect(recommend).toContain(` ${best.mult} `);
      expect(recommend).toContain(`= ${best.score}`);
      // 列表按基础分降序
      const scores = await page.getByTestId('hint-candidates').locator('li .num').evaluateAll((els) => els.map((el) => Number((el.textContent ?? '').match(/= (\d+)/)?.[1] ?? 0)));
      expect(scores[0]).toBe(best.score);
      for (let i = 1; i < scores.length; i++) expect(scores[i]!).toBeLessThanOrEqual(scores[i - 1]!);
      // 高亮 = 推荐的那一组牌（只加描边，不改选中）
      await expect(hinted(page)).toHaveCount(best.faces.length);
      const faces = await hinted(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-face')).sort());
      expect(faces).toEqual([...best.faces].sort());
      await expect(page.locator('[data-testid="hand"] .pcard[aria-pressed="true"]'), '打开提示不改选中').toHaveCount(0);
      await expect(page.getByTestId('hint-base-note'), '无契符 / 星蚀 / 附魔：不显示按基础值').toHaveCount(0);
      // 点高亮牌 = 普通选牌；已选另给参考，不改推荐
      await hinted(page).first().click();
      await expect(hinted(page).first()).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByTestId('hint-selected')).toBeVisible();
      expect((await page.getByTestId('hint-recommend').innerText()).replace(/\s+/g, ' ')).toContain(name(best.handType));
      expect(await saved(page), '开关 / 查看 / 选牌不写入存档').toBe(before);
      if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/v06-hint-${locale}-${testInfo.project.name}.png` });
      // 关闭：面板与高亮消失；刷新回关闭
      await page.getByTestId('hint-close').click();
      await expect(page.getByTestId('hint-panel')).toHaveCount(0);
      await expect(hinted(page)).toHaveCount(0);
      await toggle.click();
      await expect(page.getByTestId('hint-panel')).toBeVisible();
      await page.reload();
      await page.getByTestId('continue-run').click();
      await page.getByTestId('round-screen').waitFor();
      await expect(toggle, '内存态：刷新回关闭').toHaveAttribute('aria-pressed', 'false');
    });

    test('with a Sigil owned the panel says the values are base only', async ({ page }) => {
      await enter(page, withJokers(withHand(freshRound(), HAND), ['stardust']));
      await page.getByTestId('hint-toggle').click();
      await expect(page.getByTestId('hint-base-note')).toBeVisible();
    });

    test('boss constraints: Mind Read recommends exactly 5 cards; Blue Chime keeps the forced card in the pick', async ({ page }) => {
      await enter(page, bossRound('mind-read'));
      await page.getByTestId('hint-toggle').click();
      await expect(hinted(page)).toHaveCount(5);
      const list5 = await page.getByTestId('hint-candidates').locator('li').count();
      expect(list5).toBeGreaterThan(0);
      await page.goto('/');
      await enter(page, bossRound('blue-chime'));
      await page.getByTestId('hint-toggle').click();
      await expect(page.locator('[data-testid="hand"] .pcard.forced.hinted')).toHaveCount(1);
      await expect(page.locator('[data-testid="hand"] .pcard.forced')).toHaveAttribute('aria-pressed', 'true');
    });

    test('the panel floats without taking layout space: clear of the top bar, the hand and the action bar; 390×844 stays one screen', async ({ page }) => {
      await enter(page, withHand(freshRound(), HAND));
      const layoutBefore = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, hand: document.querySelector('[data-testid="hand"]')!.getBoundingClientRect().top }));
      await page.getByTestId('hint-toggle').click();
      await expect(page.getByTestId('hint-panel')).toBeVisible();
      const panel = await rect(page, '[data-testid="hint-panel"]');
      const bar = await rect(page, '[data-testid="top-bar"]');
      const hand = await rect(page, '[data-testid="hand"]');
      const bottom = await rect(page, '.round-bottom');
      expect(panel.top, '不压顶栏').toBeGreaterThanOrEqual(bar.bottom - 1);
      expect(panel.bottom, '不盖手牌高亮区').toBeLessThanOrEqual(hand.top + 1);
      expect(panel.bottom, '不盖底部操作栏').toBeLessThanOrEqual(bottom.top + 1);
      expect(panel.left).toBeGreaterThanOrEqual(0);
      expect(panel.right).toBeLessThanOrEqual((await page.evaluate(() => innerWidth)) + 1);
      const layoutAfter = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, hand: document.querySelector('[data-testid="hand"]')!.getBoundingClientRect().top }));
      expect(layoutAfter.h, '不占文档流：页面高度不变').toBe(layoutBefore.h);
      expect(Math.round(layoutAfter.hand)).toBe(Math.round(layoutBefore.hand));
      if (test.info().project.name === 'mobile') {
        const vh = await page.evaluate(() => innerHeight);
        expect(layoutAfter.h, '390×844 一屏不回归').toBeLessThanOrEqual(vh);
        const play = await rect(page, '[data-testid="play-hand"]');
        expect(play.bottom).toBeLessThanOrEqual(vh + 0.5);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
    });

    test('keyboard: Tab reaches the toggle, Enter opens it; its name is localized', async ({ page }) => {
      await enter(page, freshRound());
      const toggle = page.getByTestId('hint-toggle');
      await expect(toggle).toHaveAccessibleName(locale === 'en' ? /Hint assistant/ : /提示助手/);
      await page.getByTestId('deck-view-open').focus();
      await page.keyboard.press('Shift+Tab');
      await expect(toggle).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('hint-panel')).toBeVisible();
      await page.keyboard.press('Escape');
    });

    // v0.9（change v09-content-expansion · content-v09-hand-limit-13）：手牌上限到 13 后，12 / 13 张不能因旧的 11 张上限而列表为空
    test('v0.9: 12 and 13 cards still list candidates and a pick that matches the engine', async ({ page }) => {
      for (const [n, spec] of [
        [12, `${HAND} 7-spades 8-hearts A-spades K-hearts`],
        [13, `${HAND} 7-spades 8-hearts A-spades K-hearts Q-diamonds`],
      ] as const) {
        const run = withHand(freshRound(), spec);
        expect(run.hand).toHaveLength(n);
        await enter(page, run);
        await page.getByTestId('hint-toggle').click();
        await expect(page.getByTestId('hint-panel')).toBeVisible();
        const listed = await page.getByTestId('hint-candidates').locator('li').count();
        expect(listed, `${n} 张：候选非空`).toBeGreaterThan(0);
        const best = engineBest(run);
        const first = page.getByTestId('hint-candidates').locator('li').first();
        await expect(first, `${n} 张：第一行 = 基础分最高`).toHaveAttribute('data-hand', best.handType);
        const recommend = (await page.getByTestId('hint-recommend').innerText()).replace(/\s+/g, ' ');
        expect(recommend).toContain(name(best.handType));
        expect(recommend).toContain(`${best.chips} `);
        expect(recommend).toContain(` ${best.mult} `);
        expect(recommend).toContain(`= ${best.score}`);
        await expect(hinted(page), `${n} 张：高亮 = 推荐牌组`).toHaveCount(best.faces.length);
        const faces = await hinted(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-face')).sort());
        expect(faces).toEqual([...best.faces].sort());
        await page.getByTestId('hint-toggle').click();
      }
    });
  });
}

// —— review1（Gate 2）MUST：手牌为空时提示面板不崩 ——
// 打出最后手牌过关 / 失败：引擎在补牌前返回（run.ts：beatBlind / defeat 都在 refill 之前），run.hand 为空，
// 而 RoundScreen 在演出与无限停留期仍挂载并重算提示；旧代码直接读 hint.recommendation!.handType 会抛 TypeError，
// React 没有错误边界时卸掉整棵树 → 白屏。牌堆抽空后手牌 0 张时打开提示同理。
test.describe('v06 · hint with an empty hand', () => {
  const pageErrors: string[] = [];
  test.beforeEach(async ({ page }) => {
    pageErrors.length = 0;
    page.on('pageerror', (e) => pageErrors.push(e.message));
  });
  test.afterEach(() => {
    expect(pageErrors, '无未捕获异常（不白屏）').toEqual([]);
  });

  test('0 cards in hand: opening the hint shows a calm empty note — no recommendation, no empty list, no crash', async ({ page }, testInfo) => {
    await enter(page, { ...freshRound(), hand: [] });
    await page.getByTestId('hint-toggle').click();
    await expect(page.getByTestId('round-screen'), '页面仍在').toBeVisible();
    await expect(page.getByTestId('hint-panel')).toBeVisible();
    await expect(page.getByTestId('hint-empty')).toBeVisible();
    await expect(page.getByTestId('hint-recommend')).toHaveCount(0);
    await expect(page.getByTestId('hint-candidates'), '没有候选就不渲染列表').toHaveCount(0);
    await expect(page.locator('.hint-panel h4'), '也不渲染空的候选标题').toHaveCount(0);
    await expect(hinted(page)).toHaveCount(0);
    await expect(page.getByTestId('hint-base-note'), '没有数值时不显示「按基础值」').toHaveCount(0);
    await expect(page.getByTestId('play-hand')).toBeVisible();
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/v06-hint-empty-${testInfo.project.name}.png` });
  });

  test('hint on, the last hand clears the blind: the hold renders, nothing crashes, Continue enters cash out', async ({ page }, testInfo) => {
    // 手里只剩这一对并全部打出 → 过关停留时手牌为空
    await enter(page, withHand({ ...freshRound(), roundScore: 299 }, '5-clubs 5-diamonds'));
    await page.getByTestId('hint-toggle').click();
    await expect(page.getByTestId('hint-recommend')).toBeVisible();
    await page.locator('[data-testid="hand"] [data-face="5-clubs"]').click();
    await page.locator('[data-testid="hand"] [data-face="5-diamonds"]').click();
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('outcome-banner')).toHaveAttribute('data-outcome', 'cashout');
    await expect(page.getByTestId('round-screen'), '停留期页面仍在（未白屏）').toBeVisible();
    await expect(page.getByTestId('outcome-continue')).toBeVisible();
    await expect(page.getByTestId('hint-panel'), '开关仍开：面板给出空态').toBeVisible();
    await expect(page.getByTestId('hint-empty')).toBeVisible();
    await expect(page.getByTestId('hint-recommend')).toHaveCount(0);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/v06-hint-empty-hold-${testInfo.project.name}.png` });
    await page.getByTestId('outcome-continue').click();
    await expect(page.getByTestId('cashout-screen')).toHaveCount(1, { timeout: 1500 });
  });

  test('hint on, the last hand loses: the defeat hold renders and Continue enters the run end', async ({ page }) => {
    // 只剩 1 次出牌且手里只剩 1 张：打出即「出牌次数用尽」停留，手牌为空
    await enter(page, withHand(nearlyDefeated(), '2-clubs'));
    await page.getByTestId('hint-toggle').click();
    await page.locator('[data-testid="hand"] [data-face="2-clubs"]').click();
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('outcome-banner')).toHaveAttribute('data-outcome', 'defeat');
    await expect(page.getByTestId('round-screen')).toBeVisible();
    await expect(page.getByTestId('hint-empty')).toBeVisible();
    await page.getByTestId('outcome-continue').click();
    await expect(page.getByTestId('run-end')).toHaveCount(1, { timeout: 1500 });
  });
});
