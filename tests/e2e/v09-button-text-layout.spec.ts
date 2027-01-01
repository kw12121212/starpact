// [req:player-experience#v09-button-text-layout]
// v09-button-text-layout：v0.9 按钮文字与文字布局专项（B-01~B-16；B-17 已由 v09-mobile-polish 修复）。
// 口径：常规按钮 / 动作控件在 360×737、360×800、390×844、412×843 中英与 1280×800 桌面（仅默认字体 1.0）下
// 单行不换行、scrollWidth ≤ clientWidth、水平偏心 ≤1.5px、竖直行框偏心 ≤2.5px、左右内边距 ≥8px、命中区 ≥44、同排等高；
// 手机系统字体 1.0/1.15/1.3 三档用「字号放大模拟」：先进入目标状态，再对元素树写 inline font-size = 计算值 × 倍数（只放大字号、不改固定行高）。
// 任务①建本文件并写通用几何 / 弃牌用完 / B-10 / B-11 / 英文 M1 清单先红用例；②③④ 各自补；⑤ 补交叉场景。
import { expect, type Page } from '@playwright/test';
import { test } from './fixtures';
import {
  HAND,
  cardEl,
  cashoutState,
  claimCashoutUi,
  freshRound,
  nearlyDefeated,
  nearlyVictorious,
  openWithSave,
  shopWith,
  startNewRun,
  withHand,
  withInstruments,
  withJokers,
} from './helpers';
import { selectBlind } from '../../src/engine/run';

/** 规格写死的四个手机视口 */
const VIEWPORTS: ReadonlyArray<{ w: number; h: number }> = [
  { w: 360, h: 737 },
  { w: 360, h: 800 },
  { w: 390, h: 844 },
  { w: 412, h: 843 },
];
const DESKTOP = { width: 1280, height: 800 };
const LOCALES = ['zh-CN', 'en'] as const;
/** 手机系统字体三档（AVD font_scale）；桌面只测 1.0 */
const SCALES = [1, 1.15, 1.3] as const;
/** 全角标点（CJK 标点与全角形式）——按钮文案不得以其结尾（B-10） */
const FULLWIDTH_PUNCT_TAIL = /[\u3000-\u303f\uff00-\uffef]$/;

async function setLocale(page: Page, locale: string): Promise<void> {
  await page.addInitScript((loc) => {
    if (loc === 'en') localStorage.setItem('starpact:settings:v1', JSON.stringify({ locale: 'en' }));
  }, locale);
}

// ── 度量 helper ──────────────────────────────────────────────────────────────
type BtnMetrics = {
  id: string;
  text: string;
  /** 文字行数（按文字矩形 top 聚类） */
  lines: number;
  sw: number;
  cw: number;
  /** scrollWidth − clientWidth；> 0 即内容冲出按钮 */
  overflow: number;
  padL: number;
  padR: number;
  w: number;
  h: number;
  /** 文字中心相对内容框中心的水平偏移（+ 偏右） */
  offX: number;
  /** 文字行框中心相对内容框中心的竖直偏移（+ 偏下） */
  offY: number;
  ws: string;
  to: string;
  fs: number;
  lh: string;
  display: string;
};

const MEASURE_FN = `
(() => {
  const clusterLines = (rects) => {
    const tops = rects.map((x) => x.top).sort((a, b) => a - b);
    let lines = 0; let last = -1e9;
    for (const t of tops) { if (t - last >= 6) { lines += 1; last = t; } }
    return lines;
  };
  const measure = (el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(el);
    let rects = Array.from(range.getClientRects()).filter((x) => x.width > 0 && x.height > 0);
    if (rects.length === 0) {
      // 无文字内容（如图标按钮）：用子元素矩形
      rects = Array.from(el.children).map((c) => c.getBoundingClientRect()).filter((x) => x.width > 0 && x.height > 0);
    }
    const textLeft = Math.min(...rects.map((x) => x.left));
    const textRight = Math.max(...rects.map((x) => x.right));
    const textTop = Math.min(...rects.map((x) => x.top));
    const textBottom = Math.max(...rects.map((x) => x.bottom));
    const padL = parseFloat(cs.paddingLeft); const padR = parseFloat(cs.paddingRight);
    const padT = parseFloat(cs.paddingTop); const padB = parseFloat(cs.paddingBottom);
    const bL = parseFloat(cs.borderLeftWidth); const bT = parseFloat(cs.borderTopWidth);
    const contentLeft = r.left + bL + padL; const contentW = el.clientWidth - padL - padR;
    const contentTop = r.top + bT + padT; const contentH = el.clientHeight - padT - padB;
    return {
      id: el.getAttribute('data-testid') ?? el.className, text: (el.textContent ?? '').trim(),
      lines: clusterLines(rects), sw: el.scrollWidth, cw: el.clientWidth, overflow: el.scrollWidth - el.clientWidth,
      padL, padR, w: r.width, h: r.height,
      offX: +((textLeft + textRight) / 2 - (contentLeft + contentW / 2)).toFixed(2),
      offY: +((textTop + textBottom) / 2 - (contentTop + contentH / 2)).toFixed(2),
      ws: cs.whiteSpace, to: cs.textOverflow, fs: parseFloat(cs.fontSize), lh: cs.lineHeight, display: cs.display,
    };
  };
  return measure;
})()`;

async function metrics(page: Page, selector: string): Promise<BtnMetrics> {
  return page.locator(selector).first().evaluate((el, src) => {
    const measure = (0, eval)(src);
    return measure(el);
  }, MEASURE_FN);
}

async function metricsAll(page: Page, selector: string): Promise<BtnMetrics[]> {
  return page.locator(selector).evaluateAll((els, src) => {
    const measure = (0, eval)(src);
    return els.map((el) => measure(el));
  }, MEASURE_FN);
}

/** 通用按钮契约：单行、不冲出、居中、内边距 ≥8、命中 ≥44 */
function expectContract(m: BtnMetrics, label: string, opts: { padMin?: number; skipCenter?: boolean } = {}): void {
  const padMin = opts.padMin ?? 8;
  expect(m.lines, `${label}: 单行（「${m.text}」lines=${m.lines}）`).toBe(1);
  expect(m.overflow, `${label}: 文字不冲出按钮（「${m.text}」scrollWidth ${m.sw} ≤ clientWidth ${m.cw}）`).toBeLessThanOrEqual(0);
  expect(m.to, `${label}: 不用省略号`).not.toBe('ellipsis');
  expect(m.text.endsWith('…'), `${label}: 文案不以省略号结尾`).toBe(false);
  expect(m.padL, `${label}: 左内边距 ≥${padMin}`).toBeGreaterThanOrEqual(padMin);
  expect(m.padR, `${label}: 右内边距 ≥${padMin}`).toBeGreaterThanOrEqual(padMin);
  expect(Math.min(m.w, m.h), `${label}: 命中区 ≥44（${m.w.toFixed(1)}×${m.h.toFixed(1)}）`).toBeGreaterThanOrEqual(44);
  if (!opts.skipCenter) {
    expect(Math.abs(m.offX), `${label}: 水平居中偏差 ≤1.5（offX ${m.offX}）`).toBeLessThanOrEqual(1.5);
    expect(Math.abs(m.offY), `${label}: 竖直行框偏差 ≤2.5（offY ${m.offY}）`).toBeLessThanOrEqual(2.5);
  }
}

/** 字号放大模拟：先进入目标状态再调用；对根及其所有后代写 inline font-size = 计算值 × 倍数（记基准，重复调用不叠乘；不改行高） */
async function scaleFont(page: Page, factor: number, rootSel = 'body'): Promise<void> {
  await page.evaluate(
    ({ rootSel, factor }) => {
      const roots = Array.from(document.querySelectorAll(rootSel));
      const els = new Set<Element>();
      for (const root of roots) {
        els.add(root);
        for (const d of root.querySelectorAll('*')) els.add(d);
      }
      for (const el of els) {
        if (!(el instanceof HTMLElement || el instanceof SVGElement)) continue;
        const key = 'fsBase';
        const dataset = el as HTMLElement;
        const base = dataset.dataset[key] !== undefined ? parseFloat(dataset.dataset[key]!) : parseFloat(getComputedStyle(el).fontSize);
        if (!Number.isFinite(base) || base <= 0) continue;
        dataset.dataset[key] = String(base);
        (el as HTMLElement).style.fontSize = `${+(base * factor).toFixed(3)}px`;
      }
    },
    { rootSel, factor },
  );
  // 等布局稳定
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
}

async function enter(page: Page, run: ReturnType<typeof freshRound>): Promise<void> {
  await openWithSave(page, run);
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
}

async function backToTitle(page: Page): Promise<void> {
  await page.getByTestId('run-menu-open').click();
  await page.getByTestId('run-menu-back-title').click();
  await page.getByTestId('title-screen').waitFor();
}

/** 对局底栏三个按钮（出牌 / 弃牌 / 排序） */
const BAR_BTNS = '[data-testid="play-hand"], [data-testid="discard-cards"], [data-testid="hand-sort"]';

// ── 任务①：通用契约 · 对局底栏（B-01 / B-02）────────────────────────────────
test.describe('v09 按钮文字 · 通用契约与对局底栏（B-01 / B-02 弃牌用尽 / None left）', () => {
  for (const locale of LOCALES) {
    for (const vp of VIEWPORTS) {
      test(`${vp.w}×${vp.h} ${locale}：对局底栏三按钮在 1.0 / 1.15 / 1.3 下单行、不冲出、居中、内边距 ≥8、≥44、等高；1.0 等宽；弃牌用完（弃牌用尽 / None left）同样达标`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        for (const scale of SCALES) {
          const tag = `${locale} ${vp.w}×${vp.h} ×${scale}`;
          // 常规：8 张手牌，弃牌次数仍有
          await enter(page, withHand(freshRound(), HAND));
          if (scale !== 1) await scaleFont(page, scale);
          let ms = await metricsAll(page, BAR_BTNS);
          expect(ms.length, `${tag}: 底栏三个按钮`).toBe(3);
          for (const m of ms) expectContract(m, `${tag} ${m.id}`);
          for (const m of ms) expect(Math.abs(m.h - ms[0]!.h), `${tag}: 同排等高`).toBeLessThanOrEqual(1);
          if (scale === 1) for (const m of ms) expect(Math.abs(m.w - ms[0]!.w), `${tag}: 默认字体三按钮等宽`).toBeLessThanOrEqual(1);
          // 弃牌用完
          await page.evaluate(() => localStorage.clear());
          await page.reload();
          await enter(page, withHand({ ...freshRound(), discardsLeft: 0 }, HAND));
          if (scale !== 1) await scaleFont(page, scale);
          const d = await metrics(page, '[data-testid="discard-cards"]');
          expect(d.text, `${tag}: 弃牌用完文案定稿`).toBe(locale === 'en' ? 'None left' : '弃牌用尽');
          expectContract(d, `${tag} 弃牌用完`);
          ms = await metricsAll(page, '[data-testid="play-hand"], [data-testid="discard-cards"]');
          for (const m of ms) expect(Math.abs(m.h - ms[0]!.h), `${tag}: 弃牌用完同排等高`).toBeLessThanOrEqual(1);
          await backToTitle(page);
          // 清掉 inline 放大，下一档从干净页面开始
          await page.evaluate(() => localStorage.clear());
          await page.reload();
          await page.getByTestId('title-screen').waitFor();
        }
      });
    }
  }

  test('1280×800 桌面中英 1.0：底栏三按钮单行、不冲出、居中、内边距 ≥8、≥44、等高等宽；弃牌用完同样达标', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop');
    await page.setViewportSize(DESKTOP);
    for (const locale of LOCALES) {
      await openWithSettingsAndLocale(page, locale);
      await page.setViewportSize(DESKTOP);
      await enter(page, withHand({ ...freshRound(), discardsLeft: 0 }, HAND));
      const ms = await metricsAll(page, BAR_BTNS);
      expect(ms.length).toBe(3);
      for (const m of ms) expectContract(m, `桌面 ${locale} ${m.id}`);
      for (const m of ms) {
        expect(Math.abs(m.h - ms[0]!.h), `桌面 ${locale}: 等高`).toBeLessThanOrEqual(1);
        expect(Math.abs(m.w - ms[0]!.w), `桌面 ${locale}: 等宽`).toBeLessThanOrEqual(1);
      }
      expect((await metrics(page, '[data-testid="discard-cards"]')).text, `桌面 ${locale}: 弃牌用完文案`).toBe(locale === 'en' ? 'None left' : '弃牌用尽');
      await backToTitle(page);
    }
  });
});

async function openWithSettingsAndLocale(page: Page, locale: string): Promise<void> {
  await page.goto('/');
  await page.evaluate((loc) => {
    if (loc === 'en') localStorage.setItem('starpact:settings:v1', JSON.stringify({ locale: 'en' }));
    else localStorage.removeItem('starpact:settings:v1');
  }, locale);
  await page.reload();
  await page.getByTestId('title-screen').waitFor();
}

// ── 任务①：B-10 全角括号 + B-11 手牌工具行 ───────────────────────────────────
test.describe('v09 按钮文字 · B-10 全角括号文案 / B-11 手牌工具行（Levels）', () => {
  test('B-10 中文：出牌 0 分、出售 / 确认出售（价格）、导出存档码（本局已结束）不以全角标点结尾且视觉居中；360×737 / 390×844 × 1.0 / 1.3 单行不冲出 ≥44', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    for (const vp of [VIEWPORTS[0]!, VIEWPORTS[2]!] as const) {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      for (const scale of [1, 1.3] as const) {
        const tag = `zh ${vp.w}×${vp.h} ×${scale}`;
        // ① 读心选 1 张：出牌 0 分
        const mind = { ...freshRound(), phase: 'blind-select' as const, blindIndex: 2 as const, bossId: 'mind-read' as const };
        const sel = selectBlind({ ...mind, jokers: withJokers(mind, ['stardust']).jokers });
        expect(sel.ok).toBe(true);
        if (!sel.ok) return;
        await enter(page, withHand(sel.state, HAND));
        await cardEl(page, '5-clubs').click();
        if (scale !== 1) await scaleFont(page, scale, '.round-bottom');
        const p = await metrics(page, '[data-testid="play-hand"]');
        expect(p.text, `${tag}: 出牌 0 分文案不以全角标点结尾`).not.toMatch(FULLWIDTH_PUNCT_TAIL);
        expect(p.text, `${tag}: 出牌 0 分文案含 0 分`).toContain('0');
        expectContract(p, `${tag} 出牌 0 分`);
        // ② 出售 / 确认出售
        if (scale !== 1) await scaleFont(page, 1 / scale, '.round-bottom');
        await page.getByTestId('joker-1').click();
        const sell = page.getByTestId('joker-sell-1');
        await expect(sell).toBeVisible();
        if (scale !== 1) await scaleFont(page, scale, '.modal');
        let s = await metrics(page, '[data-testid="joker-sell-1"]');
        expect(s.text, `${tag}: 出售文案不以全角标点结尾`).not.toMatch(FULLWIDTH_PUNCT_TAIL);
        expect(s.text, `${tag}: 出售文案含价格`).toMatch(/\$\s?\d/);
        expectContract(s, `${tag} 出售`);
        await sell.click();
        s = await metrics(page, '[data-testid="joker-sell-1"]');
        expect(s.text, `${tag}: 确认出售文案不以全角标点结尾`).not.toMatch(FULLWIDTH_PUNCT_TAIL);
        expect(s.text).toContain('确认出售');
        expectContract(s, `${tag} 确认出售`);
        await page.keyboard.press('Escape');
        // ③ 导出存档码（本局已结束）：差一手打完 → 失败停留 → 局内菜单
        await page.evaluate(() => localStorage.clear());
        await page.reload();
        await enter(page, nearlyDefeated());
        await cardEl(page, '2-clubs').click();
        await page.getByTestId('play-hand').click();
        await page.getByTestId('outcome-continue').waitFor({ timeout: 15000 });
        await page.getByTestId('run-menu-open').click();
        await page.getByTestId('run-menu').waitFor();
        if (scale !== 1) await scaleFont(page, scale, '.modal');
        const e = await metrics(page, '[data-testid="run-menu-export"]');
        expect(e.text, `${tag}: 导出存档码（已结束）不以全角标点结尾`).not.toMatch(FULLWIDTH_PUNCT_TAIL);
        expect(e.text).toContain('导出存档码');
        expectContract(e, `${tag} 导出存档码`);
        await page.keyboard.press('Escape');
        await page.evaluate(() => localStorage.clear());
        await page.reload();
        await page.getByTestId('title-screen').waitFor();
      }
    }
  });

  for (const locale of LOCALES) {
    for (const vp of VIEWPORTS) {
      test(`B-11 ${vp.w}×${vp.h} ${locale}：手牌工具行（牌型等级 / 提示 / 牌组）1.0 / 1.3 单行、内边距 ≥8、≥44；英文按钮定稿 Levels（弹层标题与 aria 仍 Hand Levels）；360 英文选牌后手牌位移 0`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        const TOOLS = '.hand-tools .btn:not(.icon-btn)';
        for (const scale of SCALES) {
          const tag = `${locale} ${vp.w}×${vp.h} ×${scale}`;
          await enter(page, withHand(freshRound(), HAND));
          if (scale !== 1) await scaleFont(page, scale, '.hand-tools');
          const ms = await metricsAll(page, TOOLS);
          expect(ms.length, `${tag}: 工具行三个文字按钮`).toBe(3);
          for (const m of ms) expectContract(m, `${tag} ${m.id}`);
          const lv = await metrics(page, '[data-testid="hand-levels-open"]');
          expect(lv.text, `${tag}: 牌型等级按钮文案`).toBe(locale === 'en' ? 'Levels' : '牌型等级');
          if (locale === 'en') {
            expect(await page.getByTestId('hand-levels-open').getAttribute('aria-label'), `${tag}: aria 仍含 Hand Levels`).toContain('Hand Levels');
          }
          await backToTitle(page);
          await page.evaluate(() => localStorage.clear());
          await page.reload();
          await page.getByTestId('title-screen').waitFor();
        }
        // 弹层标题仍 Hand Levels / 牌型等级
        await enter(page, withHand(freshRound(), HAND));
        await page.getByTestId('hand-levels-open').click();
        await page.getByTestId('hand-levels').waitFor();
        await expect(page.getByTestId('hand-levels'), `${locale}: 弹层标题保留 Hand Levels / 牌型等级`).toContainText(locale === 'en' ? 'Hand Levels' : '牌型等级');
        await page.keyboard.press('Escape');
        // R-01：360 英文选牌后手牌位移 0（内边距 ≥8 与 Levels 不能把工具行挤成两行）
        if (vp.w === 360 && locale === 'en') {
          const before = await page.evaluate(() => document.querySelector('[data-testid="hand"]')!.getBoundingClientRect().top);
          const rowBefore = await page.evaluate(() => document.querySelector('.hand-levels-row')!.getBoundingClientRect().height);
          await page.locator('[data-testid="hand"] .pcard').first().click();
          await page.getByTestId('clear-selection').waitFor();
          const after = await page.evaluate(() => ({ top: document.querySelector('[data-testid="hand"]')!.getBoundingClientRect().top, rowH: document.querySelector('.hand-levels-row')!.getBoundingClientRect().height }));
          expect(Math.abs(after.top - before), `${locale} ${vp.w}: 选牌后手牌位移 ≤1px`).toBeLessThanOrEqual(1);
          expect(after.rowH, `${locale} ${vp.w}: 工具行仍单行 44px`).toBeLessThanOrEqual(rowBefore + 1);
          expect(after.rowH, `${locale} ${vp.w}: 工具行 44px`).toBeLessThanOrEqual(45);
        }
      });
    }
  }
});

// ── 任务①：英文 360×737 大字体点名清单（M1）─────────────────────────────────
test.describe('v09 按钮文字 · 英文 360×737 点名清单（1.0 / 1.15 / 1.3）', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    await setLocale(page, 'en');
    await page.setViewportSize({ width: 360, height: 737 });
  });

  test('标题页：export-save / import-save（Start New Game→Start New 等短文案）与覆盖确认 confirm-new-game / cancel-new-game / modal-close 单行不冲出居中内边距 ≥8 ≥44', async ({ page }) => {
    for (const scale of SCALES) {
      const tag = `en 360×737 ×${scale}`;
      await openWithSave(page, freshRound());
      await page.getByTestId('title-screen').waitFor();
      if (scale !== 1) await scaleFont(page, scale, '.title-links');
      let ms = await metricsAll(page, '[data-testid="export-save"], [data-testid="import-save"]');
      for (const m of ms) expectContract(m, `${tag} ${m.id}`);
      expect((await metrics(page, '[data-testid="export-save"]')).text, `${tag}: Export Save 定稿`).toBe('Export Save');
      expect((await metrics(page, '[data-testid="import-save"]')).text, `${tag}: Import Save 定稿`).toBe('Import Save');
      // 新游戏 → 选项面板 → 开始（有活动存档 → 覆盖确认）
      if (scale !== 1) await scaleFont(page, scale);
      await page.getByTestId('new-run').click();
      await page.getByTestId('run-options-dialog').waitFor();
      if (scale !== 1) await scaleFont(page, scale, '.modal');
      const rc = await metrics(page, '[data-testid="run-options-confirm"]');
      expect(rc.text, `${tag}: Start New 定稿`).toBe('Start New');
      expectContract(rc, `${tag} run-options-confirm`);
      await page.getByTestId('run-options-confirm').click();
      await page.getByTestId('confirm-new-game').waitFor();
      if (scale !== 1) await scaleFont(page, scale, '.modal');
      ms = await metricsAll(page, '[data-testid="confirm-new-game"], [data-testid="cancel-new-game"]');
      for (const m of ms) expectContract(m, `${tag} ${m.id}`);
      for (const m of ms) expect(Math.abs(m.h - ms[0]!.h), `${tag}: 确认组等高`).toBeLessThanOrEqual(1);
      const close = await metrics(page, '[data-testid="modal-close"]');
      expectContract(close, `${tag} modal-close`, { padMin: 0 });
      await page.getByTestId('cancel-new-game').click();
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.getByTestId('title-screen').waitFor();
    }
  });

  test('对局菜单 / 结算：run-menu-export（Export Save / Export Save (run over)）、cashout-confirm（Go to the Shop）单行不冲出居中 ≥8 ≥44', async ({ page }) => {
    for (const scale of SCALES) {
      const tag = `en 360×737 ×${scale}`;
      await enter(page, withHand(freshRound(), HAND));
      await page.getByTestId('run-menu-open').click();
      await page.getByTestId('run-menu').waitFor();
      if (scale !== 1) await scaleFont(page, scale, '.modal');
      let e = await metrics(page, '[data-testid="run-menu-export"]');
      expect(e.text, `${tag}: Export Save`).toBe('Export Save');
      expectContract(e, `${tag} run-menu-export`);
      await page.keyboard.press('Escape');
      // 本局已结束（失败停留）
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await enter(page, nearlyDefeated());
      await cardEl(page, '2-clubs').click();
      await page.getByTestId('play-hand').click();
      await page.getByTestId('outcome-continue').waitFor({ timeout: 15000 });
      await page.getByTestId('run-menu-open').click();
      await page.getByTestId('run-menu').waitFor();
      if (scale !== 1) await scaleFont(page, scale, '.modal');
      e = await metrics(page, '[data-testid="run-menu-export"]');
      expect(e.text, `${tag}: Export Save (run over) 定稿`).toBe('Export Save (run over)');
      expectContract(e, `${tag} run-menu-export（run over）`);
      await page.keyboard.press('Escape');
      // 结算
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await openWithSave(page, { ...cashoutState(['stardust']), money: 12 });
      await page.getByTestId('continue-run').click();
      await page.getByTestId('cashout-screen').waitFor();
      if (scale !== 1) await scaleFont(page, scale, '.center-page');
      const c = await metrics(page, '[data-testid="cashout-confirm"]');
      expect(c.text, `${tag}: Go to the Shop 定稿`).toBe('Go to the Shop');
      expectContract(c, `${tag} cashout-confirm`);
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.getByTestId('title-screen').waitFor();
    }
  });

  test('商店不可买原因：shop-buy-* / casket-buy-* / voucher-buy（Need more coins / Slots full / Sigil slots full）单行不冲出居中 ≥8 ≥44', async ({ page }) => {
    for (const scale of SCALES) {
      const tag = `en 360×737 ×${scale}`;
      // 星币 1 → Need more coins
      await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'oracle', consumableId: 'forge-star' }], [{ type: 'joker', size: 'small' }, { type: 'oracle', size: 'small' }], 1));
      await page.getByTestId('continue-run').click();
      await page.getByTestId('shop-screen').waitFor();
      if (scale !== 1) await scaleFont(page, scale, '.shop-screen');
      for (const id of ['shop-buy-0', 'shop-buy-1', 'casket-buy-0', 'casket-buy-1', 'voucher-buy']) {
        const m = await metrics(page, `[data-testid="${id}"]`);
        expect(m.text, `${tag} ${id}: Need more coins`).toBe('Need more coins');
        expectContract(m, `${tag} ${id}`);
      }
      // 槽满：5 契符（上限 5）+ 2 星仪（上限 2）→ Sigil slots full / Slots full（存档校验只接受 instrumentLimit 2 / 3）
      const full = withInstruments(
        { ...shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'oracle', consumableId: 'forge-star' }], [{ type: 'joker', size: 'small' }, { type: 'oracle', size: 'small' }], 50), jokers: [1, 2, 3, 4, 5].map((uid) => ({ uid, id: 'stardust' as const, disabled: false, faceDown: false })), uidCounter: 5 },
        ['lone-star', 'twin-birth'],
      );
      await openWithSave(page, full);
      await page.getByTestId('continue-run').click();
      await page.getByTestId('shop-screen').waitFor();
      if (scale !== 1) await scaleFont(page, scale, '.shop-screen');
      expect((await metrics(page, '[data-testid="shop-buy-0"]')).text, `${tag} 契符槽满`).toBe('Sigil slots full');
      expect((await metrics(page, '[data-testid="shop-buy-1"]')).text, `${tag} 星仪槽满`).toBe('Slots full');
      for (const id of ['shop-buy-0', 'shop-buy-1']) expectContract(await metrics(page, `[data-testid="${id}"]`), `${tag} ${id}（槽满）`);
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.getByTestId('title-screen').waitFor();
    }
  });

  test('终局（胜 / 负）：run-end-* / play-again / back-title / run-end-copy-seed（Same Seed 等）单行不冲出居中 ≥8 ≥44', async ({ page }) => {
    for (const scale of SCALES) {
      const tag = `en 360×737 ×${scale}`;
      for (const outcome of ['defeat', 'victory'] as const) {
        await openWithSave(page, outcome === 'defeat' ? nearlyDefeated() : nearlyVictorious());
        await page.getByTestId('continue-run').click();
        await page.getByTestId('round-screen').waitFor();
        if (outcome === 'defeat') await cardEl(page, '2-clubs').click();
        else {
          await cardEl(page, '5-clubs').click();
          await cardEl(page, '5-diamonds').click();
        }
        await page.getByTestId('play-hand').click();
        await page.getByTestId('outcome-continue').click();
        if (outcome === 'victory') {
          await page.getByTestId('cashout-screen').waitFor();
          await claimCashoutUi(page);
        }
        await page.getByTestId('run-end').waitFor();
        if (scale !== 1) await scaleFont(page, scale, '.center-page');
        const ms = await metricsAll(page, '.center-page .btn');
        expect(ms.length, `${tag} ${outcome}: 终局按钮`).toBeGreaterThanOrEqual(4);
        for (const m of ms) expectContract(m, `${tag} ${outcome} ${m.id}`);
        expect((await metrics(page, '[data-testid="run-end-restart-seed"]')).text, `${tag}: Same Seed 定稿`).toBe('Same Seed');
        await page.getByTestId('back-title').click();
        await page.getByTestId('title-screen').waitFor();
      }
    }
  });

  test('设置弹层：update-auto-toggle（Auto update check）单行不冲出居中 ≥8 ≥44、文字不冲出底边；modal-close ≥44', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('title-screen').waitFor();
    for (const scale of SCALES) {
      const tag = `en 360×737 ×${scale}`;
      await page.getByTestId('settings-open').click();
      await page.getByTestId('settings-dialog').waitFor();
      if (scale !== 1) await scaleFont(page, scale, '.modal');
      // B-04（居中）在任务②修：这里只验 M1 清单口径——单行、不冲出、内边距 ≥8、≥44、文字不冲出底边
      const u = await metrics(page, '[data-testid="update-auto-toggle"]');
      expect(u.text, `${tag}: Auto update check 定稿`).toMatch(/^Auto update check: (on|off)$/);
      expectContract(u, `${tag} update-auto-toggle`, { skipCenter: true });
      // 文字不冲出按钮底边（M1：基线 1.3× 冲出 13px）
      const overflowBottom = await page.getByTestId('update-auto-toggle').evaluate((el) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        const rects = Array.from(r.getClientRects());
        return Math.max(...rects.map((x) => x.bottom)) - el.getBoundingClientRect().bottom;
      });
      expect(overflowBottom, `${tag}: 文字底边不冲出按钮`).toBeLessThanOrEqual(0.5);
      expectContract(await metrics(page, '[data-testid="modal-close"]'), `${tag} modal-close`, { padMin: 0 });
      await page.getByTestId('modal-close').click();
      await page.getByTestId('settings-dialog').waitFor({ state: 'detached' });
    }
  });

  test('引导第 4 步：onboarding-back 不出屏、单行、≥44', async ({ page }) => {
    for (const scale of SCALES) {
      const tag = `en 360×737 ×${scale}`;
      await page.goto('/');
      // 上一轮开的局会被自动保存：先清存档再刷新，避免 startNewRun 撞上覆盖确认
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.getByTestId('title-screen').waitFor();
      await startNewRun(page);
      if (await page.getByTestId('confirm-new-game').isVisible()) await page.getByTestId('confirm-new-game').click();
      await page.getByTestId('onboarding').waitFor();
      for (let i = 1; i < 4; i++) {
        await page.getByTestId('onboarding-next').click();
        await expect(page.getByTestId('onboarding')).toHaveAttribute('data-step', String(i + 1));
      }
      if (scale !== 1) await scaleFont(page, scale, '.onboarding-panel');
      const b = await metrics(page, '[data-testid="onboarding-back"]');
      expectContract(b, `${tag} onboarding-back`);
      const r = await page.getByTestId('onboarding-back').boundingBox();
      expect(r!.x, `${tag}: 左侧不出屏`).toBeGreaterThanOrEqual(-0.5);
      expect(r!.x + r!.width, `${tag}: 右侧不出屏`).toBeLessThanOrEqual(360.5);
      await page.getByTestId('onboarding-skip').click();
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.getByTestId('title-screen').waitFor();
    }
  });
});
