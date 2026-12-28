// fix-v05-ux-verify · 任务 2：M2 手机对局页底部操作栏吸底。
// html/body 的 overflow-x: hidden 曾让 body 成为滚动容器，.round-bottom 的 sticky 相对视口失效：
// 360×800 拿 8 张、390×844 拿 9–10 张手牌时出牌键落到首屏之外。
import { expect, test, type Page } from '@playwright/test';
import { HAND, freshRound, openWithSave, withHand } from './helpers';

const HAND10 = `${HAND} 7-spades 8-hearts`;
const VIEWPORTS: readonly (readonly [number, number])[] = [
  [360, 640],
  [360, 800],
  [390, 844],
];

type Box = { top: number; bottom: number; cx: number; cy: number };
type Geo = {
  innerWidth: number;
  innerHeight: number;
  scrollWidth: number;
  scrollHeight: number;
  scrollTop: number;
  play: Box;
  discard: Box;
  sort: Box;
  hitPlay: string | null;
  hitDiscard: string | null;
  hitSort: string | null;
  handBottom: number;
  barTop: number;
  barBottom: number;
};

async function measure(page: Page): Promise<Geo> {
  return page.evaluate(() => {
    const box = (id: string) => {
      const b = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
      return { top: b.top, bottom: b.bottom, cx: b.left + b.width / 2, cy: b.top + b.height / 2 };
    };
    const hit = (b: { cx: number; cy: number }) => {
      const el = document.elementFromPoint(b.cx, b.cy);
      return el ? ((el.closest('[data-testid]') as HTMLElement | null)?.dataset.testid ?? el.tagName) : null;
    };
    const play = box('play-hand');
    const discard = box('discard-cards');
    const sort = box('hand-sort');
    const hand = document.querySelector('[data-testid="hand"]')!.getBoundingClientRect();
    const bar = document.querySelector('.round-bottom')!.getBoundingClientRect();
    return {
      innerWidth,
      innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      scrollTop: document.scrollingElement?.scrollTop ?? 0,
      play,
      discard,
      sort,
      hitPlay: hit(play),
      hitDiscard: hit(discard),
      hitSort: hit(sort),
      handBottom: hand.bottom,
      barTop: bar.top,
      barBottom: bar.bottom,
    };
  });
}

async function scrollToBottom(page: Page): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(150);
}

for (const [w, h] of VIEWPORTS) {
  for (const [label, hand] of [
    ['8 cards', HAND],
    ['10 cards', HAND10],
  ] as const) {
    test(`${w}×${h} · ${label}: the action bar stays on screen, clickable, and never covers the hand`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile', 'phone layout only');
      await page.setViewportSize({ width: w, height: h });
      await openWithSave(page, withHand(freshRound(), hand));
      await page.getByTestId('continue-run').click();
      await page.getByTestId('round-screen').waitFor();
      await expect(page.getByTestId('hand').locator('.pcard')).toHaveCount(label.startsWith('8') ? 8 : 10);

      // 不滚动：三个按钮都在视口内，中心点可命中（没被别的东西盖住）
      const g = await measure(page);
      expect(g.scrollTop, '初始不在滚动位置').toBe(0);
      expect(g.scrollWidth, '无横向滚动').toBeLessThanOrEqual(g.innerWidth);
      for (const [name, b, actual, expected] of [
        ['出牌', g.play, g.hitPlay, 'play-hand'],
        ['弃牌', g.discard, g.hitDiscard, 'discard-cards'],
        ['排序', g.sort, g.hitSort, 'hand-sort'],
      ] as const) {
        expect(b.top, `${name}按钮上缘在视口内`).toBeGreaterThanOrEqual(0);
        expect(b.bottom, `${name}按钮下缘在视口内（${w}×${h}，${label}）`).toBeLessThanOrEqual(g.innerHeight + 0.5);
        expect(actual, `${name}按钮中心可命中`).toBe(expected);
      }

      // 滚到底：操作栏在其文档流位置（手牌之后），不遮住手牌
      await scrollToBottom(page);
      const s = await measure(page);
      expect(s.barBottom, '操作栏仍贴在视口内').toBeLessThanOrEqual(s.innerHeight + 0.5);
      expect(s.handBottom, '滚到底后手牌不被操作栏遮住').toBeLessThanOrEqual(s.barTop + 0.5);
      expect(s.hitPlay, '滚到底后出牌按钮仍可命中').toBe('play-hand');
    });
  }
}

test('390×844 · 8 cards: the round still fits one screen (regression)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'phone layout only');
  await page.setViewportSize({ width: 390, height: 844 });
  await openWithSave(page, freshRound());
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
  const g = await measure(page);
  expect(g.scrollHeight, '390×844 八张手牌一屏不滚动').toBeLessThanOrEqual(g.innerHeight);
  expect(g.scrollWidth).toBeLessThanOrEqual(g.innerWidth);
});
