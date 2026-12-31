// v06-player-feedback · 任务 6：手机 / 桌面手牌分开、点得准 + 桌面留白与 11 张手牌修复（ADDED v06-hand-layout-and-tap-targets）。
// 手机 390×844：8 张 4+4 两行、两两不相交且有间距、每张 ≥44×44 且在视口内；点中心 / 四角内缩点只选中该牌；快速连点相邻牌精确；
// 选中第 2 行任意牌后所有牌两两不相交（上移 < 行距）；一屏 / 吸底不回归；9–11 张可滚但滚到底不遮手牌。
// 桌面 1280×800：8 张单行；11 张全部在视口内、无横滚、无重叠、中部无大段空白、scrollHeight ≤ 800。
import { expect, test, type Page } from '@playwright/test';
import { HAND, freshRound, openWithSave, withHand, withInstruments, withJokers } from './helpers';
import { nineMarkedHand } from './ux-core-helpers';

type Box = { x: number; y: number; w: number; h: number };
const cards = (page: Page) => page.locator('[data-testid="hand"] > .pcard, [data-testid="hand"] > * > .pcard');
const FULL = ['stardust', 'gravel', 'twin-star', 'tri-glow', 'prism'] as const;
const HAND11 = `${HAND} 7-spades 8-hearts A-spades`;
/** v0.9：守灯 / 辰枢把手牌上限抬到 13——12 张与 13 张（新局 52 张里不重复） */
const HAND12 = `${HAND11} K-hearts`;
const HAND13 = `${HAND12} Q-diamonds`;

async function enter(page: Page, run: ReturnType<typeof freshRound>): Promise<void> {
  await openWithSave(page, run);
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
}

async function boxes(page: Page): Promise<Box[]> {
  return cards(page).evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }));
}

const intersect = (a: Box, b: Box): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

function expectAllDisjoint(bs: Box[], label: string, minGap: number): void {
  for (let i = 0; i < bs.length; i++) {
    for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i]!;
      const b = bs[j]!;
      expect(intersect(a, b), `${label}: 牌 ${i} 与 ${j} 不相交`).toBe(0);
      const sameRow = Math.abs(a.y - b.y) < 4;
      if (sameRow) expect(Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w), `${label}: 同行牌 ${i}/${j} 间距 ≥ ${minGap}`).toBeGreaterThanOrEqual(minGap);
    }
  }
}

function rows(bs: Box[]): Box[][] {
  const byTop = new Map<number, Box[]>();
  for (const b of bs) {
    const key = Math.round(b.y / 4) * 4;
    byTop.set(key, [...(byTop.get(key) ?? []), b]);
  }
  return [...byTop.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v.sort((p, q) => p.x - q.x));
}

async function selectedFaces(page: Page): Promise<string[]> {
  return page.locator('[data-testid="hand"] .pcard[aria-pressed="true"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-face') ?? '').sort());
}

test.describe('v06 · separated hand layout', () => {
  test('phone: 8 cards lay out as two rows of four with visible gaps, each ≥44×44 and inside the viewport', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    await enter(page, withHand(freshRound(), HAND));
    const bs = await boxes(page);
    expect(bs).toHaveLength(8);
    const r = rows(bs);
    expect(r.length, '两行').toBe(2);
    expect(r[0]).toHaveLength(4);
    expect(r[1]).toHaveLength(4);
    expectAllDisjoint(bs, '8 张', 6);
    const rowGap = r[1]![0]!.y - (r[0]![0]!.y + r[0]![0]!.h);
    expect(rowGap, '行间距 ≥ 6').toBeGreaterThanOrEqual(6);
    const vw = await page.evaluate(() => innerWidth);
    const vh = await page.evaluate(() => innerHeight);
    for (const b of bs) {
      expect(Math.min(b.w, b.h), '可点区 ≥44×44').toBeGreaterThanOrEqual(44);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(vw + 0.5);
      expect(b.y + b.h, '首屏可见').toBeLessThanOrEqual(vh + 0.5);
    }
  });

  test('phone: tapping the centre or any inset corner of a card selects only that card; rapid alternating taps on neighbours are exact', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    await enter(page, withHand(freshRound(), HAND));
    const bs = await boxes(page);
    const faces = await cards(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-face') ?? ''));
    for (const [i, b] of bs.entries()) {
      await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
      expect(await selectedFaces(page), `点第 ${i} 张中心只选中它`).toEqual([faces[i]]);
      await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
    }
    expect(await selectedFaces(page)).toEqual([]);
    for (const idx of [0, 3, 4, 7]) {
      const b = bs[idx]!;
      for (const [dx, dy] of [[4, 4], [b.w - 4, 4], [4, b.h - 4], [b.w - 4, b.h - 4]]) {
        await page.mouse.click(b.x + dx!, b.y + dy!);
        expect(await selectedFaces(page), `第 ${idx} 张内缩点 (${dx},${dy}) 只选中它`).toEqual([faces[idx]]);
        // 取消：用元素当前中心（选中后牌上移 5px，原矩形的下缘内缩点已在牌外）
        await cards(page).nth(idx).click();
        expect(await selectedFaces(page)).toEqual([]);
      }
    }
    // 快速交替连点相邻两张（同一行）：结果精确（选 → 选 → 取消 → 取消）
    const a = bs[2]!;
    const b = bs[3]!;
    await page.mouse.click(a.x + a.w / 2, a.y + a.h / 2);
    await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
    await page.mouse.click(a.x + a.w / 2, a.y + a.h / 2);
    await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
    expect(await selectedFaces(page)).toEqual([]);
    await page.mouse.click(a.x + a.w / 2, a.y + a.h / 2);
    await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
    expect(await selectedFaces(page), '连点两张相邻牌：恰好这两张').toEqual([faces[2]!, faces[3]!].sort());
  });

  test('phone: selecting any card of the second row keeps every pair of cards disjoint', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    await enter(page, withHand(freshRound(), HAND));
    const bs = await boxes(page);
    const second = rows(bs)[1]!;
    for (const b of second) {
      await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
      const now = await boxes(page);
      expectAllDisjoint(now, '选中第 2 行', 0);
      await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
    }
  });

  for (const locale of ['zh-CN', 'en-US'] as const) {
    test.describe(`phone marks (${locale})`, () => {
      test.use({ locale });

      test('card marks and names stay inside their cards', async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile');
        await enter(page, nineMarkedHand());
        const bad = await page.evaluate(() => {
          const out: string[] = [];
          for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="hand"] .pcard'))) {
            const c = el.getBoundingClientRect();
            for (const part of Array.from(el.querySelectorAll<HTMLElement>('.rank, .tag, .tag-abbr, .check, svg'))) {
              if (part.offsetParent === null) continue;
              const r = part.getBoundingClientRect();
              if (r.width === 0) continue;
              if (r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.top < c.top - 0.5 || r.bottom > c.bottom + 0.5) out.push(`${el.getAttribute('data-face')}:${part.getAttribute('class') ?? part.tagName}`);
            }
          }
          return out;
        });
        expect(bad, '角标 / 标签不溢出牌面').toEqual([]);
      });
    });
  }

  test('phone: the worst case (5 Sigils + 2 Instruments + 8 cards) still fits one screen with the sticky bar — before, with 5 selected and after playing', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    await enter(page, withHand(withInstruments(withJokers(freshRound(), [...FULL]), ['lone-star', 'twin-birth']), HAND));
    const fits = async (label: string, button: 'play-hand' | 'outcome-continue' = 'play-hand') => {
      const m = await page.evaluate((id) => ({ sh: document.documentElement.scrollHeight, ih: innerHeight, sw: document.documentElement.scrollWidth, iw: innerWidth, btn: document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect().bottom }), button);
      expect(m.sh, `${label}: scrollHeight ≤ 844`).toBeLessThanOrEqual(m.ih);
      expect(m.sw, `${label}: 无横向滚动`).toBeLessThanOrEqual(m.iw);
      expect(m.btn, `${label}: 操作栏按钮首屏可见`).toBeLessThanOrEqual(m.ih + 0.5);
    };
    // 分带上限（design hand-layout-budget-baseline）
    const bands = await page.evaluate(() => {
      const h = (sel: string) => Math.round(document.querySelector(sel)!.getBoundingClientRect().height);
      return { blind: h('[data-testid="blind-info"]'), score: h('[data-testid="score-panel"]'), jokers: h('.panel-jokers'), instruments: h('.panel-instruments'), eval: h('.hand-eval'), tools: h('.hand-levels-row'), bottom: h('.round-bottom'), hand: h('[data-testid="hand"]'), sh: document.documentElement.scrollHeight };
    });
    console.log('BANDS ' + JSON.stringify(bands));
    expect(bands.blind, '盲注 ≤56').toBeLessThanOrEqual(56);
    expect(bands.score, '计分 ≤84').toBeLessThanOrEqual(84);
    // 契符 / 星仪卡保持 64×72（更矮会让名字与图形相交）：这两带压不到 84 的目标，余量从盲注 / 计分 / 牌型区回收，总量仍一屏
    expect(bands.jokers, '契符面板 ≤96（72 卡 + 标题 + 内边距）').toBeLessThanOrEqual(96);
    expect(bands.instruments, '星仪面板 ≤96').toBeLessThanOrEqual(96);
    expect(bands.eval, '牌型区 ≤70（含恒定高度的操作提示 / 明细行）').toBeLessThanOrEqual(70);
    expect(bands.tools, '工具行 ≤44').toBeLessThanOrEqual(44);
    expect(bands.bottom, '底栏 ≤70').toBeLessThanOrEqual(70);
    await fits('初始');
    for (const b of (await boxes(page)).slice(0, 5)) await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
    await expect(page.getByTestId('selected-count')).toContainText('5/5');
    await fits('选中 5 张');
    await page.getByTestId('play-hand').click();
    // 5 张契符 + 星仪加成后这一手直接过关：v06 停留等玩家点「继续」后才收起
    await page.waitForFunction(() => document.querySelector('[data-testid="round-screen"]')?.getAttribute('data-stage') !== 'animating', undefined, { timeout: 15000 });
    const hold = page.getByTestId('outcome-continue');
    if (await hold.isVisible()) {
      await fits('过关停留', 'outcome-continue');
      await hold.click();
      await expect(page.getByTestId('cashout-screen')).toBeVisible();
    } else {
      await expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 6000 });
      await fits('出牌后');
    }
  });

  test('phone: 11 cards wrap into rows without overlap; the page may scroll, the bar sticks and never covers the hand at the end', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    await enter(page, withHand(freshRound(), HAND11));
    const bs = await boxes(page);
    expect(bs).toHaveLength(11);
    const r = rows(bs);
    expect(r.length, '两行或多行').toBeGreaterThanOrEqual(2);
    for (const row of r) expect(row.length, '每行不超过 6 张').toBeLessThanOrEqual(6);
    expectAllDisjoint(bs, '11 张', 4); // 6+5 两行需要 4px 列距，仍是可见间距
    const vw = await page.evaluate(() => innerWidth);
    for (const b of bs) {
      expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(44);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(vw + 0.5);
    }
    const play = await page.locator('[data-testid="play-hand"]').boundingBox();
    const vh = await page.evaluate(() => innerHeight);
    expect(play!.y + play!.height, '不滚动时操作栏吸底可见').toBeLessThanOrEqual(vh + 0.5);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const end = await page.evaluate(() => ({ hand: document.querySelector('[data-testid="hand"]')!.getBoundingClientRect().bottom, bar: document.querySelector('.round-bottom')!.getBoundingClientRect().top }));
    expect(end.hand, '滚到底不遮手牌').toBeLessThanOrEqual(end.bar + 0.5);
  });

  test('desktop: 8 cards in one row; 11 cards all inside the viewport without overlap or a dead zone', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop');
    await enter(page, withHand(freshRound(), HAND));
    let bs = await boxes(page);
    expect(new Set(bs.map((b) => Math.round(b.y))).size, '8 张单行').toBe(1);
    expectAllDisjoint(bs, '8 张桌面', 4);
    await page.goto('/');
    await enter(page, withHand(freshRound(), HAND11));
    bs = await boxes(page);
    expect(bs).toHaveLength(11);
    expectAllDisjoint(bs, '11 张桌面', 4);
    for (const b of bs) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w, '不裁切').toBeLessThanOrEqual(1280 + 0.5);
    }
    const m = await page.evaluate(() => {
      const main = document.querySelector('.round-main')!.getBoundingClientRect();
      const kids = Array.from(document.querySelector('.round-main')!.children).filter((el) => el.getBoundingClientRect().height > 0) as HTMLElement[];
      const gaps: number[] = [kids[0]!.getBoundingClientRect().top - main.top];
      for (let i = 1; i < kids.length; i++) gaps.push(kids[i]!.getBoundingClientRect().top - kids[i - 1]!.getBoundingClientRect().bottom);
      const hand = document.querySelector('[data-testid="hand"]')!.getBoundingClientRect();
      const actions = document.querySelector('.round-bottom')!.getBoundingClientRect();
      return { sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, gaps, handToBar: actions.top - hand.bottom, handBottom: hand.bottom, mainTop: main.top };
    });
    console.log('DESKTOP ' + JSON.stringify(m));
    expect(m.sw, '无横向滚动').toBeLessThanOrEqual(1280);
    expect(m.sh, '1280×800 一屏').toBeLessThanOrEqual(800);
    for (const g of m.gaps) expect(g, '主栏无大段空白：顶部与相邻区块空隙 ≤48').toBeLessThanOrEqual(48);
    expect(m.handBottom, '手牌在视口内').toBeLessThanOrEqual(800);
  });

  // v0.9（change v09-content-expansion · content-v09-hand-limit-13）：12 张显式三行 4+4+4、13 张显式三行 5+4+4，
  // 不得靠自然换行得出 5+5+2 / 5+5+3；每行 4–5 张、无 1–2 张孤行；铁匠 Round 2 特别要求断言「每行 4–5 张」与具体分布
  test('v0.9 phone: 12 cards lay out as 4+4+4 and 13 cards as 5+4+4 — explicit rows, each row 4–5 cards, disjoint, ≥56×82, ≥44 taps, sticky bar never covers the last row (390×844 and 360×800)', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    for (const [w, h] of [
      [390, 844],
      [360, 800],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      for (const [n, spec, want] of [
        [12, HAND12, [4, 4, 4]],
        [13, HAND13, [5, 4, 4]],
      ] as const) {
        const tag = `${w}×${h} ${n} 张`;
        await enter(page, withHand(freshRound(), spec));
        const bs = await boxes(page);
        expect(bs).toHaveLength(n);
        const r = rows(bs);
        expect(r.map((row) => row.length), `${tag}: 行分布`).toEqual(want);
        for (const row of r) {
          expect(row.length, `${tag}: 每行 ≥4 张（无孤行）`).toBeGreaterThanOrEqual(4);
          expect(row.length, `${tag}: 每行 ≤5 张`).toBeLessThanOrEqual(5);
        }
        expectAllDisjoint(bs, tag, 4);
        for (const b of bs) {
          expect(b.w, `${tag}: 牌面宽 ≥56`).toBeGreaterThanOrEqual(56);
          expect(b.h, `${tag}: 牌面高 ≥82`).toBeGreaterThanOrEqual(82);
          expect(b.x).toBeGreaterThanOrEqual(0);
          expect(b.x + b.w, `${tag}: 不超出视口`).toBeLessThanOrEqual(w + 0.5);
        }
        const small = await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-testid="hand"] .pcard *'))
            .filter((el) => Array.from(el.childNodes).some((node) => node.nodeType === 3 && (node.textContent ?? '').trim()))
            .map((el) => parseFloat(getComputedStyle(el).fontSize))
            .filter((f) => f < 12),
        );
        expect(small, `${tag}: 牌面文字 ≥12px`).toEqual([]);
        const play = (await page.locator('[data-testid="play-hand"]').boundingBox())!;
        expect(play.y + play.height, `${tag}: 不滚动时操作栏吸底可见`).toBeLessThanOrEqual(h + 0.5);
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const end = await page.evaluate(() => ({
          hand: document.querySelector('[data-testid="hand"]')!.getBoundingClientRect().bottom,
          bar: document.querySelector('.round-bottom')!.getBoundingClientRect().top,
          sw: document.documentElement.scrollWidth,
          cw: document.documentElement.clientWidth,
        }));
        expect(end.hand, `${tag}: 滚到底不遮最后一行`).toBeLessThanOrEqual(end.bar + 0.5);
        expect(end.sw, `${tag}: 无横向滚动`).toBeLessThanOrEqual(end.cw);
      }
    }
  });

  test('v0.9 desktop: 12 and 13 cards all inside the viewport without overlap or horizontal scroll, still one screen (scrollHeight ≤ 800)', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop');
    for (const [n, spec] of [
      [12, HAND12],
      [13, HAND13],
    ] as const) {
      await enter(page, withHand(freshRound(), spec));
      const bs = await boxes(page);
      expect(bs).toHaveLength(n);
      expectAllDisjoint(bs, `${n} 张桌面`, 4);
      for (const b of bs) {
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w, `${n} 张桌面: 不裁切`).toBeLessThanOrEqual(1280 + 0.5);
      }
      const m = await page.evaluate(() => ({
        sh: document.documentElement.scrollHeight,
        sw: document.documentElement.scrollWidth,
        handBottom: document.querySelector('[data-testid="hand"]')!.getBoundingClientRect().bottom,
      }));
      expect(m.sw, `${n} 张桌面: 无横向滚动`).toBeLessThanOrEqual(1280);
      expect(m.sh, `${n} 张桌面: 1280×800 一屏`).toBeLessThanOrEqual(800);
      expect(m.handBottom, `${n} 张桌面: 手牌在视口内`).toBeLessThanOrEqual(800);
    }
  });
});
