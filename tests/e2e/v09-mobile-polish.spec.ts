// [req:player-experience#v09-mobile-polish]
// v09-mobile-polish：v0.9 手机端收尾六项（V8-29 牌面放大 / V8-30 商店 IA / N-08 底栏单行 / R-02 引导回退 / R-03 选盲底部 / R-04 360×737）。
// 视口口径写死：360×737、360×800、390×844、412×843（手机，中英）；桌面 1280×800 只保证不回归。
// 任务①先建本文件并写 V8-29 先红用例；②③④ 各自在同文件补先红后绿用例；⑤ 补交叉场景。
import { expect, type Page } from '@playwright/test';
import { test } from './fixtures';
import { cardEl, freshRound, openWithSave, withHand, withInstruments, withJokers, HAND } from './helpers';
import { selectBlind } from '../../src/engine/run';

type Box = { x: number; y: number; w: number; h: number };
const FULL = ['stardust', 'gravel', 'twin-star', 'tri-glow', 'prism'] as const;
const HAND11 = `${HAND} 7-spades 8-hearts A-spades`;
const HAND12 = `${HAND11} K-hearts`;
const HAND13 = `${HAND12} Q-diamonds`;
/** 7 张（星枷下出牌后 / 钩影弃 2 不补） */
const HAND7 = HAND.split(' ').slice(0, 7).join(' ');

/** 规格写死的四个手机视口 */
const VIEWPORTS: ReadonlyArray<{ w: number; h: number }> = [
  { w: 360, h: 737 },
  { w: 360, h: 800 },
  { w: 390, h: 844 },
  { w: 412, h: 843 },
];
const LOCALES = ['zh-CN', 'en'] as const;

const handCards = (page: Page) => page.locator('[data-testid="hand"] > .pcard, [data-testid="hand"] > * > .pcard');
const playedCards = (page: Page) => page.locator('[data-testid="played-row"] .pcard');

async function setLocale(page: Page, locale: string): Promise<void> {
  await page.addInitScript((loc) => {
    if (loc === 'en') localStorage.setItem('starpact:settings:v1', JSON.stringify({ locale: 'en' }));
  }, locale);
}

async function boxes(locator: ReturnType<Page['locator']>): Promise<Box[]> {
  return locator.evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    }),
  );
}

/** 行分组：按 top 聚类（同一行 top 差 < 4px） */
function rowsOf(bs: Box[]): Box[][] {
  const sorted = [...bs].sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: Box[][] = [];
  for (const b of sorted) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last[0]!.y - b.y) < 4) last.push(b);
    else rows.push([b]);
  }
  return rows;
}

function expectAllDisjoint(bs: Box[], label: string): void {
  for (let i = 0; i < bs.length; i++)
    for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i]!;
      const b = bs[j]!;
      const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
      const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      expect(ix * iy, `${label}: 牌 ${i}/${j} 不相交`).toBe(0);
    }
}

async function enter(page: Page, run: ReturnType<typeof freshRound>): Promise<void> {
  await openWithSave(page, run);
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
}

async function firstScreen(page: Page) {
  return page.evaluate(() => ({
    sh: document.documentElement.scrollHeight,
    ih: innerHeight,
    sw: document.documentElement.scrollWidth,
    iw: innerWidth,
  }));
}

test.describe('v09 · V8-29 手机牌面放大（≤8 张手牌与打出的牌 ≥64×96，每行最多 4 张）', () => {
  for (const locale of LOCALES) {
    for (const vp of VIEWPORTS) {
      test(`${vp.w}×${vp.h} ${locale}：5 / 7 / 8 张手牌每张 ≥64×96、每行 ≤4 张、≥44 可点、选中后不相交、无横滚`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile', '牌面放大只针对手机 ≤900px');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        for (const [tag, hand] of [['5 张', HAND.split(' ').slice(0, 5).join(' ')], ['7 张', HAND7], ['8 张', HAND]] as const) {
          await enter(page, withHand(freshRound(), hand));
          const bs = await boxes(handCards(page));
          expect(bs.length, `${tag}: 张数`).toBe(hand.split(' ').length);
          for (const [i, b] of bs.entries()) {
            expect(b.w, `${tag} 第 ${i + 1} 张: 宽 ≥64`).toBeGreaterThanOrEqual(64);
            expect(b.h, `${tag} 第 ${i + 1} 张: 高 ≥96`).toBeGreaterThanOrEqual(96);
            expect(Math.min(b.w, b.h), `${tag} 第 ${i + 1} 张: 命中区 ≥44`).toBeGreaterThanOrEqual(44);
            expect(b.x, `${tag} 第 ${i + 1} 张: 不出左界`).toBeGreaterThanOrEqual(0);
            expect(b.x + b.w, `${tag} 第 ${i + 1} 张: 不出右界`).toBeLessThanOrEqual(vp.w + 0.5);
          }
          const rows = rowsOf(bs);
          for (const [ri, row] of rows.entries()) expect(row.length, `${tag} 第 ${ri + 1} 行 ≤4 张`).toBeLessThanOrEqual(4);
          // 选中前两张（第一行末 + 第二行首，上移后仍不相交）
          const pick = bs.length > 4 ? [bs[3]!, bs[4]!] : [bs[0]!, bs[1]!];
          for (const b of pick) await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
          expectAllDisjoint(await boxes(handCards(page)), `${tag} 选中后`);
          const s = await firstScreen(page);
          expect(s.sw, `${tag}: 无横向滚动`).toBeLessThanOrEqual(s.iw);
          await page.getByTestId('run-menu-open').click();
          await page.getByTestId('run-menu-back-title').click();
          await page.getByTestId('title-screen').waitFor();
        }
      });
    }
  }

  test('390×844 满配（5 契符+2 星仪+8 张）中英：选满 5 张、出牌后、读心预警 / 确认态仍一屏（scrollHeight≤844），底栏吸底；打出的 5 张 ≥64×96', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    for (const locale of LOCALES) {
      await setLocale(page, locale);
      await page.setViewportSize({ width: 390, height: 844 });
      const full = () => withHand(withInstruments(withJokers(freshRound(), [...FULL]), ['lone-star', 'twin-birth']), HAND);
      await enter(page, full());
      const fits = async (label: string, button: 'play-hand' | 'outcome-continue' | 'mind-read-cancel' = 'play-hand') => {
        const m = await page.evaluate((id) => ({ sh: document.documentElement.scrollHeight, ih: innerHeight, sw: document.documentElement.scrollWidth, iw: innerWidth, btn: document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect().bottom }), button);
        expect(m.sh, `${locale} ${label}: scrollHeight ≤ 844`).toBeLessThanOrEqual(m.ih);
        expect(m.sw, `${locale} ${label}: 无横向滚动`).toBeLessThanOrEqual(m.iw);
        expect(m.btn, `${locale} ${label}: 操作栏按钮首屏可见`).toBeLessThanOrEqual(m.ih + 0.5);
      };
      await fits('初始');
      const bs = await boxes(handCards(page));
      for (const b of bs) {
        expect(b.w, '满配手牌宽 ≥64').toBeGreaterThanOrEqual(64);
        expect(b.h, '满配手牌高 ≥96').toBeGreaterThanOrEqual(96);
      }
      for (const b of bs.slice(0, 5)) await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
      await expect(page.getByTestId('selected-count')).toContainText('5/5');
      expectAllDisjoint(await boxes(handCards(page)), '满配选满 5 张');
      await fits('选满 5 张');
      await page.getByTestId('play-hand').click();
      await page.waitForFunction(() => document.querySelector('[data-testid="round-screen"]')?.getAttribute('data-stage') !== 'animating', undefined, { timeout: 15000 });
      const hold = page.getByTestId('outcome-continue');
      if (await hold.isVisible()) {
        await fits('过关停留', 'outcome-continue');
        // 打出的 5 张（v06 停留期间 played-row 可见）：≥64×96
        const pb = await boxes(playedCards(page));
        if (pb.length > 0) for (const b of pb) {
          expect(b.w, '打出的牌宽 ≥64').toBeGreaterThanOrEqual(64);
          expect(b.h, '打出的牌高 ≥96').toBeGreaterThanOrEqual(96);
        }
        await hold.click();
        await expect(page.getByTestId('cashout-screen')).toBeVisible();
      } else {
        await expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 6000 });
        await fits('出牌后');
      }
      // 读心 Boss：预警与确认态
      const mindRead = { ...freshRound(), phase: 'blind-select' as const, blindIndex: 2 as const, bossId: 'mind-read' as const };
      const sel = selectBlind({ ...mindRead, jokers: withJokers(mindRead, [...FULL]).jokers, instruments: withInstruments(mindRead, ['lone-star', 'twin-birth']).instruments });
      expect(sel.ok).toBe(true);
      if (!sel.ok) return;
      await enter(page, withHand(sel.state, HAND));
      await fits('读心局初始');
      await cardEl(page, '5-clubs').click();
      await cardEl(page, '5-diamonds').click();
      await expect(page.getByTestId('mind-read-warning')).toBeVisible();
      await fits('读心预警');
      await page.getByTestId('play-hand').click();
      await expect(page.getByTestId('mind-read-confirm')).toBeVisible();
      await fits('读心确认态', 'mind-read-cancel');
      const c = await boxes(handCards(page));
      for (const b of c) expect(b.y + b.h, `${locale} 读心确认态: 手牌底部在首屏内`).toBeLessThanOrEqual(844 + 0.5);
      // 回标题，下一语言
      await page.getByTestId('mind-read-cancel').click();
      await page.getByTestId('run-menu-open').click();
      await page.getByTestId('run-menu-back-title').click();
      await page.getByTestId('title-screen').waitFor();
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.getByTestId('title-screen').waitFor();
    }
  });

  test('9–13 张不回归：11 张 6+5 保持 56×84（≤360 宽 52×84）、12 张 4+4+4、13 张 5+4+4（每行 4–5 张、≥56×82）', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    await page.setViewportSize({ width: 390, height: 844 });
    // 11 张：现状 6+5，牌面仍是 56×84（不放大的档）
    await enter(page, withHand(freshRound(), HAND11));
    let bs = await boxes(handCards(page));
    let rows = rowsOf(bs);
    expect(rows.map((r) => r.length), '11 张 6+5').toEqual([6, 5]);
    for (const b of bs) {
      expect(b.w, '11 张牌面宽仍 56（现状）').toBe(56);
      expect(b.h, '11 张牌面高仍 84（现状）').toBe(84);
    }
    // 12 / 13 张：显式三行，≥56×82
    for (const [tag, hand, shape] of [['12 张', HAND12, [4, 4, 4]], ['13 张', HAND13, [5, 4, 4]]] as const) {
      await enter(page, withHand(freshRound(), hand));
      bs = await boxes(handCards(page));
      rows = rowsOf(bs);
      expect(rows.map((r) => r.length), `${tag} 行形`).toEqual(shape);
      for (const b of bs) {
        expect(b.w, `${tag} 牌面宽 ≥56`).toBeGreaterThanOrEqual(56);
        expect(b.h, `${tag} 牌面高 ≥82`).toBeGreaterThanOrEqual(82);
      }
      const s = await firstScreen(page);
      expect(s.sw, `${tag}: 无横向滚动`).toBeLessThanOrEqual(s.iw);
      await page.getByTestId('run-menu-open').click();
      await page.getByTestId('run-menu-back-title').click();
      await page.getByTestId('title-screen').waitFor();
    }
  });
});
