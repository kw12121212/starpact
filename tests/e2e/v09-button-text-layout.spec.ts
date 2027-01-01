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
  saveCodeOf,
  shopWith,
  startNewRun,
  withHand,
  withInstruments,
  withJokers,
} from './helpers';
import { newRun, selectBlind } from '../../src/engine/run';

/** 规格写死的四个手机视口 */
const VIEWPORTS: ReadonlyArray<{ w: number; h: number }> = [
  { w: 360, h: 737 },
  { w: 360, h: 800 },
  { w: 390, h: 844 },
  { w: 412, h: 843 },
];
const DESKTOP = { width: 1280, height: 800 };
/** 满配契符 5 张 */
const FULL = ['stardust', 'gravel', 'twin-star', 'tri-glow', 'prism'] as const;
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
  /** Gate 2 SHOULD-2：文字实际矩形到按钮边框盒外缘（可见边）的距离——flex 居中的按钮文字挤进 padding 时，CSS padding 看不出来 */
  gapL: number;
  gapR: number;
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
      gapL: +(textLeft - r.left).toFixed(2), gapR: +(r.right - textRight).toFixed(2),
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

/** 通用按钮契约：单行、不冲出、居中、内边距 ≥8（CSS padding 与「文字实际矩形到按钮边」都量——Gate 2 SHOULD-2：flex 居中按钮文字挤进 padding 时 CSS padding 不变）、命中 ≥44 */
function expectContract(m: BtnMetrics, label: string, opts: { padMin?: number; skipCenter?: boolean } = {}): void {
  const padMin = opts.padMin ?? 8;
  expect(m.lines, `${label}: 单行（「${m.text}」lines=${m.lines}）`).toBe(1);
  expect(m.overflow, `${label}: 文字不冲出按钮（「${m.text}」scrollWidth ${m.sw} ≤ clientWidth ${m.cw}）`).toBeLessThanOrEqual(0);
  expect(m.to, `${label}: 不用省略号`).not.toBe('ellipsis');
  expect(m.text.endsWith('…'), `${label}: 文案不以省略号结尾`).toBe(false);
  expect(m.padL, `${label}: 左内边距 ≥${padMin}`).toBeGreaterThanOrEqual(padMin);
  expect(m.padR, `${label}: 右内边距 ≥${padMin}`).toBeGreaterThanOrEqual(padMin);
  expect(m.gapL, `${label}: 文字到按钮左边 ≥${padMin}（gapL ${m.gapL}）`).toBeGreaterThanOrEqual(padMin);
  expect(m.gapR, `${label}: 文字到按钮右边 ≥${padMin}（gapR ${m.gapR}）`).toBeGreaterThanOrEqual(padMin);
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
      // 先读全部基准再写：子元素多继承父级字号，边读边写会把已放大的父级值当基准（叠乘成 1.69×）
      const bases: [HTMLElement, number][] = [];
      for (const el of els) {
        if (!(el instanceof HTMLElement || el instanceof SVGElement)) continue;
        const h = el as HTMLElement;
        const base = h.dataset.fsBase !== undefined ? parseFloat(h.dataset.fsBase) : parseFloat(getComputedStyle(el).fontSize);
        if (!Number.isFinite(base) || base <= 0) continue;
        h.dataset.fsBase = String(base);
        bases.push([h, base]);
      }
      for (const [h, base] of bases) h.style.fontSize = `${+(base * factor).toFixed(3)}px`;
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
      test(`B-11 ${vp.w}×${vp.h} ${locale}：手牌工具行（牌型等级 / 提示 / 牌组）1.0 / 1.3 单行、内边距 ≥8、≥44；英文按钮定稿 Levels（弹层标题与 aria 仍 Hand Levels）；默认字体（1.0）下 360 英文选牌后手牌位移 0`, async ({ page }, testInfo) => {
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
        // R-01：默认字体（1.0）下 360 英文选牌后手牌位移 0（内边距 ≥8 与 Levels 不能把工具行挤成两行）。
        // Gate 2 SHOULD-1 定口径：放大字体 1.15 / 1.3 不要求位移 0、不劣于基线（1.3 倍一行放不下，工具行允许增到两行；上面已 reload 回默认字体再量）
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

// ── 任务②：B-03 桌面跳过确认 / B-04 更新按钮 / B-05 目录按钮 / B-06 目录项 ───────────
test.describe('v09 按钮文字 · 桌面跳过确认（B-03）/ 更新按钮（B-04）/ 帮助目录（B-05 / B-06）', () => {
  /** 进入选盲页（newRun 初始即选盲，当前星签待领取、可跳过） */
  async function enterBlindSelect(page: Page): Promise<void> {
    await openWithSave(page, { ...newRun('E2ESEED'), phase: 'blind-select' });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
  }

  test('B-03 桌面 1024 / 1280 / 1440 / 1920 中英：点「跳过盲注」进入确认态后星签说明不塌缩不竖排、确认组单行居中 ≥44 不压说明；原坐标再点一次命中确认', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop');
    for (const locale of LOCALES) {
      await page.goto('/');
      await page.evaluate((loc) => {
        if (loc === 'en') localStorage.setItem('starpact:settings:v1', JSON.stringify({ locale: 'en' }));
        else localStorage.removeItem('starpact:settings:v1');
      }, locale);
      await page.reload();
      for (const width of [1024, 1280, 1440, 1920]) {
        const tag = `${locale} ${width}`;
        await page.setViewportSize({ width, height: 800 });
        await enterBlindSelect(page);
        const before = await page.evaluate(() => {
          const d = document.querySelector('[data-testid="tag-desc-0"]')!.getBoundingClientRect();
          const g = document.querySelector('[data-testid="skip-group"]')!;
          const b = document.querySelector('[data-testid="skip-blind"]')!.getBoundingClientRect();
          return { descW: d.width, descH: d.height, descTop: d.top, descBottom: d.bottom, pending: g.getAttribute('data-pending'), btn: { x: b.left, y: b.top, w: b.width, h: b.height } };
        });
        expect(before.pending, `${tag}: 初始非确认态`).toBe('false');
        // 点一次：进入确认态
        const cx = before.btn.x + before.btn.w / 2;
        const cy = before.btn.y + before.btn.h / 2;
        await page.mouse.click(cx, cy);
        await expect(page.getByTestId('skip-group')).toHaveAttribute('data-pending', 'true');
        await expect(page.getByTestId('skip-cancel')).toBeVisible();
        const after = await page.evaluate(() => {
          const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
          const d = r('[data-testid="tag-desc-0"]');
          const b = r('[data-testid="skip-blind"]');
          const c = r('[data-testid="skip-cancel"]');
          const h = document.querySelector('#skip-confirm-hint')!.getBoundingClientRect();
          return { descW: d.width, descH: d.height, descTop: d.top, btn: { x: b.left, y: b.top, w: b.width, h: b.height, right: b.right, bottom: b.bottom }, cancel: { x: c.left, y: c.top, w: c.width, h: c.height }, hint: { x: h.left, y: h.top, w: h.width, h: h.height } };
        });
        expect(after.descW, `${tag}: 确认态说明宽度不塌缩（≥ 确认前一半且 ≥200）`).toBeGreaterThanOrEqual(Math.min(200, before.descW * 0.5));
        expect(after.descH, `${tag}: 确认态说明高度正常（≤ 确认前 +1 行 24px，不竖排）`).toBeLessThanOrEqual(before.descH + 24);
        for (const m of await metricsAll(page, '[data-testid="skip-blind"], [data-testid="skip-cancel"]')) expectContract(m, `${tag} ${m.id}`);
        const sb = await metrics(page, '[data-testid="skip-blind"]');
        const sc = await metrics(page, '[data-testid="skip-cancel"]');
        expect(Math.abs(sb.h - sc.h), `${tag}: 确认与取消等高`).toBeLessThanOrEqual(1);
        // 确认 / 取消同一行；提示在下一行；确认组不压说明
        expect(Math.abs(after.cancel.y - after.btn.y), `${tag}: 取消与确认同一行`).toBeLessThanOrEqual(1);
        expect(after.hint.y, `${tag}: 提示在确认 / 取消下一行`).toBeGreaterThanOrEqual(after.btn.bottom - 1);
        expect(after.btn.y, `${tag}: 确认组在说明下方`).toBeGreaterThanOrEqual(after.descTop + after.descH - 1);
        // 原坐标再点一次必须命中确认（同一个元素、x / y 不变；宽度从内容宽变为 2/3 行，原中心点仍在按钮内）
        expect(after.btn.x, `${tag}: 确认态按钮 x 不变`).toBe(before.btn.x);
        expect(after.btn.y, `${tag}: 确认态按钮 y 不变`).toBe(before.btn.y);
        expect(cx, `${tag}: 原坐标仍在确认按钮内（x）`).toBeGreaterThanOrEqual(after.btn.x);
        expect(cx, `${tag}: 原坐标仍在确认按钮内（右）`).toBeLessThanOrEqual(after.btn.right);
        expect(cy, `${tag}: 原坐标仍在确认按钮内（y）`).toBeGreaterThanOrEqual(after.btn.y);
        expect(cy, `${tag}: 原坐标仍在确认按钮内（下）`).toBeLessThanOrEqual(after.btn.bottom);
        await page.mouse.click(cx, cy);
        await expect(page.getByTestId('skip-group')).toHaveAttribute('data-pending', 'false');
        await expect(page.getByTestId('tag-status-0'), `${tag}: 第二次点击已执行跳过（跳过 = 领取星签）`).toHaveClass(/claimed/);
        await page.evaluate(() => localStorage.clear());
        await page.reload();
        await page.getByTestId('title-screen').waitFor();
      }
    }
  });

  for (const locale of LOCALES) {
    test(`B-04 ${locale}：设置「自动检查更新」按钮文字居中（≤1.5px）、单行、内边距 ≥8、≥44、宽 100%、aria-pressed 保留；手机 360×737 1.0 / 1.3，桌面 1280 1.0`, async ({ page }, testInfo) => {
      await setLocale(page, locale);
      const combos: ReadonlyArray<readonly [number, number, number]> = testInfo.project.name === 'mobile' ? [[360, 737, 1], [360, 737, 1.3]] : [[1280, 800, 1]];
      await openWithSave(page, freshRound());
      for (const [w, h, scale] of combos) {
        const tag = `${locale} ${w}×${h} ×${scale}`;
        await page.setViewportSize({ width: w, height: h });
        await page.goto('/');
        await page.getByTestId('title-screen').waitFor();
        await page.getByTestId('settings-open').click();
        await page.getByTestId('settings-dialog').waitFor();
        if (scale !== 1) await scaleFont(page, scale, '.modal');
        const m = await metrics(page, '[data-testid="update-auto-toggle"]');
        expectContract(m, `${tag} update-auto-toggle`);
        const full = await page.getByTestId('update-auto-toggle').evaluate((el) => { const p = el.parentElement!; const cs = getComputedStyle(p); return { w: el.getBoundingClientRect().width, pw: p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) }; });
        expect(full.w, `${tag}: 按钮宽 100%（可点区不缩）`).toBeGreaterThanOrEqual(full.pw - 1);
        expect(await page.getByTestId('update-auto-toggle').getAttribute('aria-pressed'), `${tag}: aria-pressed 保留`).toMatch(/^(true|false)$/);
        await page.getByTestId('modal-close').click();
        await page.getByTestId('settings-dialog').waitFor({ state: 'detached' });
      }
    });

    test(`B-05 / B-06 360×737 ${locale} 1.0 / 1.15 / 1.3：帮助「目录」按钮居中、带展开 / 收起指示（箭头绝对定位不推偏文字）、aria-expanded 正确、≥44；目录项左对齐不词内断行不裁切；牌型目录项用新 key（分区标题不变）`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile', '目录按钮与目录列表只在手机显示');
      await setLocale(page, locale);
      await page.setViewportSize({ width: 360, height: 737 });
      await openWithSave(page, freshRound());
      await page.goto('/');
      await page.getByTestId('title-screen').waitFor();
      for (const scale of SCALES) {
        const tag = `${locale} 360×737 ×${scale}`;
        await page.getByTestId('help-open').click();
        await page.getByTestId('help-dialog').waitFor();
        if (scale !== 1) await scaleFont(page, scale, '.help-nav');
        // B-05
        const tg = await metrics(page, '[data-testid="help-nav-toggle"]');
        expectContract(tg, `${tag} help-nav-toggle`);
        const arrow = await page.getByTestId('help-nav-toggle').evaluate((el) => ({ after: getComputedStyle(el, '::after').content, pos: getComputedStyle(el, '::after').position, expanded: el.getAttribute('aria-expanded') }));
        expect(arrow.after, `${tag}: 有可见指示`).not.toMatch(/^(none|""|'')$/);
        expect(arrow.pos, `${tag}: 指示绝对定位不推偏文字`).toBe('absolute');
        expect(arrow.expanded, `${tag}: 初始收起`).toBe('false');
        // B-06：展开目录
        await page.getByTestId('help-nav-toggle').click();
        await expect(page.getByTestId('help-nav-toggle')).toHaveAttribute('aria-expanded', 'true');
        await page.getByTestId('help-nav-list').waitFor();
        if (scale !== 1) await scaleFont(page, scale, '.help-nav');
        const arrowOpen = await page.getByTestId('help-nav-toggle').evaluate((el) => getComputedStyle(el, '::after').content);
        expect(arrowOpen, `${tag}: 展开后指示变化`).not.toBe(arrow.after);
        await expect(page.getByTestId('help-nav-hands'), `${tag}: 牌型目录项用新 key`).toHaveText(locale === 'en' ? 'The 12 hand types' : '12 种牌型');
        await expect(page.locator('#help-sec-hands h3'), `${tag}: 分区标题不变`).toHaveText(locale === 'en' ? 'The 12 hand types (level 1 base Chips × Mult)' : '12 种牌型（Lv.1 基础 筹码 × 倍率）');
        const items = await page.evaluate(() =>
          Array.from(document.querySelectorAll('.help-nav-link')).map((el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            const range = document.createRange();
            range.selectNodeContents(el);
            const tops = [...new Set(Array.from(range.getClientRects()).map((x) => Math.round(x.top)))];
            return { id: el.getAttribute('data-testid'), text: (el.textContent ?? '').trim(), w: r.width, h: r.height, ta: cs.textAlign, clipped: el.scrollWidth > el.clientWidth, lines: tops.length };
          }),
        );
        expect(items.length, `${tag}: 目录项`).toBeGreaterThanOrEqual(7);
        for (const it of items) {
          expect(it.ta, `${tag} ${it.id}: 左对齐例外`).toBe('left');
          expect(it.clipped, `${tag} ${it.id}「${it.text}」不裁切`).toBe(false);
          expect(Math.min(it.w, it.h), `${tag} ${it.id} ≥44`).toBeGreaterThanOrEqual(44);
          if (locale === 'zh-CN') expect(it.lines, `${tag} ${it.id}「${it.text}」单行（不词内断行）`).toBe(1);
          else expect(it.lines, `${tag} ${it.id}「${it.text}」≤2 行（只在词边界换行）`).toBeLessThanOrEqual(2);
        }
        // 收起
        await page.getByTestId('help-nav-toggle').click();
        await expect(page.getByTestId('help-nav-toggle')).toHaveAttribute('aria-expanded', 'false');
        await page.getByTestId('modal-close').click();
        await page.getByTestId('help-dialog').waitFor({ state: 'detached' });
      }
    });
  }
});

// ── 任务③：B-07 进度胶囊 / B-08 空槽 / B-09 读心提示条 ──────────────────────────
test.describe('v09 按钮文字 · 非按钮标签与提示条（B-07 / B-08 / B-09）', () => {
  /** 文本块：行数、文字矩形相对容器是否被裁切 */
  const TEXT_BLOCK = `((sel) => {
    const els = Array.from(document.querySelectorAll(sel));
    return els.map((el) => {
      const r = el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = Array.from(range.getClientRects()).filter((x) => x.width > 0 && x.height > 0);
      const tops = [...new Set(rects.map((x) => x.top).map((t) => Math.round(t)))].sort((a, b) => a - b);
      let lines = 0; let last = -1e9;
      for (const t of tops) { if (t - last >= 6) { lines += 1; last = t; } }
      const cs = getComputedStyle(el);
      return { id: el.getAttribute('data-testid') ?? el.className, text: (el.textContent ?? '').trim(), x: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height, lines, textTop: Math.min(...rects.map((q) => q.top)), textBottom: Math.max(...rects.map((q) => q.bottom)), overflowY: cs.overflowY, maxH: cs.maxHeight, sw: el.scrollWidth, cw: el.clientWidth };
    });
  })(%s)`;
  const blocks = (page: Page, sel: string): Promise<Array<{ id: string; text: string; x: number; right: number; top: number; bottom: number; w: number; h: number; lines: number; textTop: number; textBottom: number; overflowY: string; maxH: string; sw: number; cw: number }>> =>
    page.evaluate((src) => (0, eval)(src), TEXT_BLOCK.replace('%s', JSON.stringify(sel)));

  for (const locale of LOCALES) {
    test(`B-07 360×737 ${locale} 1.0 / 1.15 / 1.3：选盲进度胶囊（小盲注 / 大盲注 / 星蚀 · 名称 + 星签）不断词、不变形——名称与星签各自单行、胶囊只在边界换行、不出屏`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile');
      await setLocale(page, locale);
      await page.setViewportSize({ width: 360, height: 737 });
      await openWithSave(page, { ...newRun('E2ESEED'), phase: 'blind-select' });
      await page.getByTestId('continue-run').click();
      await page.getByTestId('blind-select-screen').waitFor();
      const base = await page.evaluate(() => Array.from(document.querySelectorAll('.blind-progress > li')).map((li) => li.getBoundingClientRect().height));
      for (const scale of SCALES) {
        const tag = `${locale} ×${scale}`;
        if (scale !== 1) await scaleFont(page, scale, '.blind-progress');
        const pills = await blocks(page, '.blind-progress > li');
        expect(pills.length, `${tag}: 三个胶囊`).toBe(3);
        for (const [i, p] of pills.entries()) {
          expect(p.x, `${tag}: 胶囊 ${i} 左不出屏`).toBeGreaterThanOrEqual(-0.5);
          expect(p.right, `${tag}: 胶囊 ${i} 右不出屏`).toBeLessThanOrEqual(360.5);
          expect(p.h, `${tag}: 胶囊 ${i} 不变形（高度随字体 ≤ 基准 ×${scale} + 6）`).toBeLessThanOrEqual(base[i]! * scale + 6);
          expect(p.sw, `${tag}: 胶囊 ${i} 不横向裁切`).toBeLessThanOrEqual(p.cw);
        }
        for (const t of await blocks(page, '.bp-name, .bp-tag')) expect(t.lines, `${tag}: 「${t.text}」单行（不断词）`).toBe(1);
        const s = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
        expect(s.sw, `${tag}: 页面无横向滚动`).toBeLessThanOrEqual(s.iw);
        if (scale !== 1) await scaleFont(page, 1, '.blind-progress');
      }
    });

    test(`B-08 360×737 ${locale} 1.0 / 1.3：空契符 / 星仪槽（不可点）最小高 36、随字体增高、不顶部裁切、不词内断行；360×737 空槽首屏完整`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile');
      await setLocale(page, locale);
      await page.setViewportSize({ width: 360, height: 737 });
      await enter(page, withHand(freshRound(), HAND));
      for (const scale of [1, 1.3] as const) {
        const tag = `${locale} ×${scale}`;
        if (scale !== 1) await scaleFont(page, scale, '.panel-jokers, .panel-instruments');
        const slots = await blocks(page, '.joker-row .jslot');
        const inst = await blocks(page, '.instrument-row .jslot');
        expect(slots.length, `${tag}: 空契符槽`).toBeGreaterThanOrEqual(5);
        expect(inst.length, `${tag}: 空星仪槽`).toBe(2);
        for (const p of [...slots, ...inst]) {
          expect(p.h, `${tag}: ${p.id}「${p.text}」最小高 ≥36`).toBeGreaterThanOrEqual(36);
          expect(p.textTop, `${tag}: ${p.id}「${p.text}」不顶部裁切`).toBeGreaterThanOrEqual(p.top - 0.5);
          expect(p.textBottom, `${tag}: ${p.id}「${p.text}」不底部裁切`).toBeLessThanOrEqual(p.bottom + 0.5);
          expect(p.lines, `${tag}: ${p.id}「${p.text}」${locale === 'zh-CN' ? '单行（不词内断行）' : '≤2 行（只在词边界换行）'}`).toBeLessThanOrEqual(locale === 'zh-CN' ? 1 : 2);
        }
        if (scale === 1) {
          const s = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: innerHeight }));
          expect(s.sh, `${tag}: 空槽首屏完整（v09-mobile-polish 契约）`).toBeLessThanOrEqual(s.ih);
        }
        await page.evaluate(() => localStorage.clear());
        await page.reload();
        await enter(page, withHand(freshRound(), HAND));
      }
    });

    test(`B-09 ${locale} 1.0 / 1.3：读心预警提示条（选 1 张）默认与大字体都完整可读、不上下裁字（可多行）；390×844 满配默认字体预警 / 确认态仍一屏`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile');
      await setLocale(page, locale);
      // 读心 Boss 局（选 1 张进入预警）
      const mind = { ...freshRound(), phase: 'blind-select' as const, blindIndex: 2 as const, bossId: 'mind-read' as const };
      const sel = selectBlind({ ...mind, jokers: withJokers(mind, [...FULL]).jokers, instruments: withInstruments(mind, ['lone-star', 'twin-birth']).instruments });
      expect(sel.ok).toBe(true);
      if (!sel.ok) return;
      for (const [w, h] of [[360, 737], [390, 844]] as const) {
        await page.setViewportSize({ width: w, height: h });
        for (const scale of [1, 1.3] as const) {
          const tag = `${locale} ${w}×${h} ×${scale}`;
          await enter(page, withHand(sel.state, HAND));
          await cardEl(page, '5-clubs').click();
          await expect(page.getByTestId('mind-read-warning')).toBeVisible();
          if (scale !== 1) await scaleFont(page, scale, '.round-bottom');
          const [hint] = await blocks(page, '.mind-read-warning');
          expect(hint, `${tag}: 提示条存在`).toBeDefined();
          expect(hint!.overflowY, `${tag}: 不再 overflow hidden`).not.toBe('hidden');
          expect(hint!.maxH, `${tag}: 不再写死 max-height 44px`).not.toBe('44px');
          expect(hint!.textTop, `${tag}: 首行不顶部裁字`).toBeGreaterThanOrEqual(hint!.top - 0.5);
          expect(hint!.textBottom, `${tag}: 末行不底部裁字`).toBeLessThanOrEqual(hint!.bottom + 0.5);
          // 文案仍是两段确认口径（ux-core 断言的短语不变）
          expect(hint!.text).toContain(locale === 'en' ? 'under 5 cards' : '满 5 张才计分');
          if (w === 390 && scale === 1) {
            // 390×844 满配默认字体：预警 / 确认态一屏
            let s = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: innerHeight }));
            expect(s.sh, `${tag}: 读心预警一屏`).toBeLessThanOrEqual(s.ih);
            await page.getByTestId('play-hand').click();
            await expect(page.getByTestId('mind-read-confirm')).toBeVisible();
            s = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: innerHeight }));
            expect(s.sh, `${tag}: 读心确认态一屏`).toBeLessThanOrEqual(s.ih);
          }
          await page.evaluate(() => localStorage.clear());
          await page.reload();
          await page.getByTestId('title-screen').waitFor();
        }
      }
    });
  }
});

// ── 任务④：B-12 终局 / B-13 确认组 / B-14 焦点环 / B-15 声音开关 / B-16 跳过确认 ─────
test.describe('v09 按钮文字 · 终局 / 确认组 / 焦点环 / 声音开关 / 跳过确认（B-12 ~ B-16）', () => {
  /** 相对亮度与对比度（WCAG）；输入 rgb(r, g, b) */
  const LUM = `
(() => {
  const lum = (c) => { const [r, g, b] = c.match(/[\\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  return { contrast };
})()`;
  const contrastOf = (page: Page, a: string, b: string): Promise<number> => page.evaluate(([src, x, y]) => (0, eval)(src).contrast(x, y), [LUM, a, b] as const);
  /** 解析 box-shadow 焦点环：取最外层的扩散半径与颜色 */
  const RING = `(el) => {
    const cs = getComputedStyle(el);
    const layers = cs.boxShadow === 'none' ? [] : cs.boxShadow.split(/,(?![^()]*\\))/).map((s) => s.trim());
    const parsed = layers.map((s) => { const m = s.match(/^(rgba?\\([^)]*\\)|#[0-9a-f]+)\\s+([-\\d.]+px)\\s+([-\\d.]+px)\\s+([-\\d.]+px)\\s+([-\\d.]+px)$/); return m ? { color: m[1], spread: parseFloat(m[5]) } : null; }).filter(Boolean);
    const outer = parsed.sort((p, q) => q.spread - p.spread)[0] || null;
    return { visible: el.matches(':focus-visible'), outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor, shadow: cs.boxShadow, outer };
  }`;
  /** Gate 2 NIT-1：.btn / .icon-btn 的 outline 不再是 none，而是 3px 透明兜底——Windows 高对比度（forced-colors）模式会去掉 box-shadow，透明 outline 被换成系统色后键盘焦点仍可见；常规模式可见的焦点环仍是 box-shadow */
  const expectTransparentOutline = (ring: { outlineStyle: string; outlineWidth: string; outlineColor: string }, label: string): void => {
    expect(ring.outlineStyle, `${label}: outline 透明兜底为 solid`).toBe('solid');
    expect(parseFloat(ring.outlineWidth), `${label}: outline 兜底宽 ≥3px`).toBeGreaterThanOrEqual(3);
    expect(ring.outlineColor, `${label}: outline 透明（常规模式可见焦点环仍是 box-shadow）`).toMatch(/^rgba\(\d+, \d+, \d+, 0\)$/);
  };

  for (const locale of LOCALES) {
    test(`B-12 360×737 ${locale} 1.0 / 1.3：终局（胜 / 负）次级按钮成两列、每行两个不落单、同排等高、单行居中 ≥8 ≥44；英文 Restart with this seed 定稿 Same Seed；V8-33 主次分组保留`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile');
      await setLocale(page, locale);
      await page.setViewportSize({ width: 360, height: 737 });
      for (const scale of [1, 1.3] as const) {
        for (const outcome of ['defeat', 'victory'] as const) {
          const tag = `${locale} ${outcome} ×${scale}`;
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
          const sec = page.getByTestId('run-end-secondary');
          const btns = await sec.locator('.btn').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { id: el.getAttribute('data-testid'), x: r.left, right: r.right, y: r.top, h: r.height }; }));
          expect(btns.length, `${tag}: 次级按钮`).toBe(4);
          const rows = new Map<number, typeof btns>();
          for (const b of btns) { const k = Math.round(b.y / 4) * 4; rows.set(k, [...(rows.get(k) ?? []), b]); }
          expect(rows.size, `${tag}: 两行（不落单）`).toBe(2);
          for (const [, row] of rows) expect(row.length, `${tag}: 每行两个`).toBe(2);
          const xs = new Set(btns.map((b) => Math.round(b.x)));
          expect(xs.size, `${tag}: 成两列（两个 x）`).toBe(2);
          for (const [, row] of rows) expect(Math.abs(row[0]!.h - row[1]!.h), `${tag}: 同排等高`).toBeLessThanOrEqual(1);
          for (const m of await metricsAll(page, '[data-testid="run-end-secondary"] .btn')) expectContract(m, `${tag} ${m.id}`);
          expect((await metrics(page, '[data-testid="run-end-restart-seed"]')).text, `${tag}: Same Seed 定稿`).toBe(locale === 'en' ? 'Same Seed' : '同种子重开');
          // V8-33：胜利局主操作「继续无尽」在次级组之上（败局的「再来一局」本身就在次级组里，没有独立主操作组）
          if (outcome === 'victory') {
            const primaryY = await page.getByTestId('run-end-continue-endless').evaluate((el) => el.getBoundingClientRect().bottom);
            expect(btns[0]!.y, `${tag}: 主次分组保留（次级在主操作之下）`).toBeGreaterThanOrEqual(primaryY);
          }
          await page.getByTestId('back-title').click();
          await page.getByTestId('title-screen').waitFor();
        }
      }
    });

    test(`B-13 360×737 ${locale} 1.0 / 1.3：导入覆盖确认与星仪选目标的按钮组——与上方内容间距 ≥8、组内间距 ≥8、两按钮撑满一行不左挤、≥44 等高单行居中`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile');
      await setLocale(page, locale);
      await page.setViewportSize({ width: 360, height: 737 });
      for (const scale of [1, 1.3] as const) {
        const tag = `${locale} ×${scale}`;
        // ① 导入覆盖确认：有活动存档时导入另一份存档码
        await openWithSave(page, withHand(freshRound(), HAND));
        await page.goto('/');
        await page.getByTestId('title-screen').waitFor();
        await page.getByTestId('import-save').click();
        await page.getByTestId('import-code-text').fill(saveCodeOf({ ...newRun('OTHERSEED'), phase: 'blind-select' }));
        await page.getByTestId('do-import').click();
        await page.getByTestId('import-overwrite-confirm').waitFor();
        if (scale !== 1) await scaleFont(page, scale, '.modal');
        let g = await groupGeometry(page, '[data-testid="import-overwrite-confirm"] .row.wrap', '.import-compare');
        expectGroup(g, tag, '导入覆盖确认');
        await page.getByTestId('import-overwrite-cancel').click();
        // ② 星仪选目标：铸星 → 使用 → 选牌
        await enter(page, withInstruments(freshRound(), ['forge-star']));
        await page.getByTestId('instrument-1').click();
        await page.getByTestId('instrument-use').click();
        await page.getByTestId('target-picker').waitFor();
        if (scale !== 1) await scaleFont(page, scale, '.modal');
        g = await groupGeometry(page, '[data-testid="target-picker"] > .row.wrap', '[data-testid="target-picker"] > *:nth-last-child(2)');
        expectGroup(g, tag, '星仪选目标');
        await page.getByTestId('target-cancel').click();
        await page.evaluate(() => localStorage.clear());
        await page.reload();
        await page.getByTestId('title-screen').waitFor();
      }
    });

    type Group = { gapAbove: number; rowX: number; rowRight: number; btns: BtnMetrics[]; innerGap: number; fills: boolean };
    async function groupGeometry(page: Page, rowSel: string, aboveSel: string): Promise<Group> {
      const r = await page.evaluate(
        ([rowS, aboveS]) => {
          const row = document.querySelector(rowS)!;
          const rr = row.getBoundingClientRect();
          const above = document.querySelector(aboveS)?.getBoundingClientRect();
          const btns = Array.from(row.querySelectorAll('.btn')).map((el) => el.getBoundingClientRect());
          return { rowX: rr.left, rowRight: rr.right, rowTop: rr.top, aboveBottom: above?.bottom ?? rr.top, btns: btns.map((b) => ({ x: b.left, right: b.right, y: b.top, h: b.height, w: b.width })) };
        },
        [rowSel, aboveSel] as const,
      );
      const ms = await metricsAll(page, `${rowSel} .btn`);
      const sorted = [...r.btns].sort((a, b) => a.x - b.x);
      return {
        gapAbove: r.rowTop - r.aboveBottom,
        rowX: r.rowX,
        rowRight: r.rowRight,
        btns: ms,
        innerGap: sorted.length > 1 ? sorted[1]!.x - sorted[0]!.right : 0,
        fills: sorted.length > 1 && Math.abs(sorted[0]!.x - r.rowX) <= 1 && Math.abs(sorted[sorted.length - 1]!.right - r.rowRight) <= 1,
      };
    }
    function expectGroup(g: Group, tag: string, label: string): void {
      expect(g.gapAbove, `${tag} ${label}: 按钮组与上方内容间距 ≥8`).toBeGreaterThanOrEqual(8);
      expect(g.innerGap, `${tag} ${label}: 组内间距 ≥8`).toBeGreaterThanOrEqual(8);
      expect(g.fills, `${tag} ${label}: 两按钮撑满一行、不左挤`).toBe(true);
      expect(g.btns.length, `${tag} ${label}: 两个按钮`).toBe(2);
      for (const m of g.btns) expectContract(m, `${tag} ${label} ${m.id}`);
      expect(Math.abs(g.btns[0]!.h - g.btns[1]!.h), `${tag} ${label}: 等高`).toBeLessThanOrEqual(1);
    }

    test(`B-14 ${locale}：按钮键盘焦点环随圆角（box-shadow）、宽 ≥3px、与页面底色对比 ≥4.5:1；.confirm-active 确认态焦点环同样 ≥3px（不只 2px）；outline 改为 3px 透明兜底（高对比度模式可见、常规模式不再是直角框）；.pcard 焦点环不在本项（仍 outline）`, async ({ page }) => {
      await setLocale(page, locale);
      await enter(page, withInstruments(withJokers(freshRound(), ['stardust']), []));
      await page.keyboard.press('Tab');
      // 走到 hand-sort：循环 Tab 直到焦点落在目标上
      const focusRing = async (sel: string): Promise<{ visible: boolean; outlineStyle: string; outlineWidth: string; outlineColor: string; shadow: string; outer: { color: string; spread: number } | null }> => {
        for (let i = 0; i < 40; i++) {
          const onTarget = await page.evaluate((s) => document.activeElement === document.querySelector(s), sel);
          if (onTarget) break;
          await page.keyboard.press('Tab');
        }
        return page.locator(sel).first().evaluate((el, src) => (0, eval)(`(${src})`)(el), RING);
      };
      const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.app')!).backgroundColor);
      // 焦点环有过渡动画：poll 到外层扩散稳定（≥3px）
      const settleRing = async (sel: string) => {
        await expect.poll(async () => (await page.locator(sel).first().evaluate((el, src) => (0, eval)(`(${src})`)(el).outer?.spread ?? 0, RING)), { timeout: 1500 }).toBeGreaterThanOrEqual(3);
        return page.locator(sel).first().evaluate((el, src) => (0, eval)(`(${src})`)(el), RING);
      };
      const sort = await focusRing('[data-testid="hand-sort"]');
      expect(sort.visible, `${locale}: 排序按钮拿到键盘焦点`).toBe(true);
      expectTransparentOutline(sort, `${locale}: 排序按钮`);
      const sortSettled = await settleRing('[data-testid="hand-sort"]');
      expect(sortSettled.outer, `${locale}: 焦点环来自 box-shadow`).not.toBeNull();
      expect(sortSettled.outer!.spread, `${locale}: 焦点环宽 ≥3px`).toBeGreaterThanOrEqual(3);
      expect(await contrastOf(page, sortSettled.outer!.color, bg), `${locale}: 焦点环与页面底色对比 ≥4.5`).toBeGreaterThanOrEqual(4.5);
      // 确认态：出售契符两段确认 → 从组内的「取消」Shift+Tab 到确认按钮（不能离开确认组，否则自动复位）
      await page.getByTestId('joker-1').click();
      await page.getByTestId('joker-sell-1').click();
      await expect(page.getByTestId('joker-sell-1')).toHaveClass(/confirm-active/);
      await page.getByTestId('joker-sell-cancel-1').focus();
      await page.keyboard.press('Shift+Tab');
      const active = await settleRing('[data-testid="joker-sell-1"]');
      expect(active.visible, `${locale}: 确认按钮拿到键盘焦点`).toBe(true);
      expectTransparentOutline(active, `${locale}: 确认态`);
      expect(active.outer!.spread, `${locale}: 确认态焦点环宽 ≥3px（不只 2px）`).toBeGreaterThanOrEqual(3);
      expect(await contrastOf(page, active.outer!.color, bg), `${locale}: 确认态焦点环对比 ≥4.5`).toBeGreaterThanOrEqual(4.5);
      await page.keyboard.press('Escape');
      // .pcard 焦点环不在本项：仍是 outline
      await page.locator('[data-testid="hand"] .pcard').first().focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      const card = await page.locator('[data-testid="hand"] .pcard').first().evaluate((el, src) => (0, eval)(`(${src})`)(el), RING);
      expect(card.outlineStyle, `${locale}: 手牌焦点环仍是 outline（不在本项）`).toBe('solid');
    });

    test(`B-15 360×737 ${locale} 1.0 / 1.3：设置声音区三个开关（总静音 / 音乐 / 音效）尺寸统一、相邻间距 ≥8px、≥44、aria-pressed 保留、单行居中`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile');
      await setLocale(page, locale);
      await page.setViewportSize({ width: 360, height: 737 });
      await openWithSave(page, freshRound());
      await page.goto('/');
      await page.getByTestId('title-screen').waitFor();
      for (const scale of [1, 1.3] as const) {
        const tag = `${locale} ×${scale}`;
        await page.getByTestId('settings-open').click();
        await page.getByTestId('settings-dialog').waitFor();
        if (scale !== 1) await scaleFont(page, scale, '.audio-settings');
        const ids = ['mute-all-toggle', 'bgm-toggle', 'sfx-toggle'];
        const bs = await page.evaluate((list) => list.map((id) => { const el = document.querySelector(`[data-testid="${id}"]`)!; const r = el.getBoundingClientRect(); return { id, x: r.left, y: r.top, w: r.width, h: r.height, pressed: el.getAttribute('aria-pressed') }; }), ids);
        for (const b of bs) {
          expect(Math.min(b.w, b.h), `${tag} ${b.id} ≥44`).toBeGreaterThanOrEqual(44);
          expect(b.pressed, `${tag} ${b.id} aria-pressed 保留`).toMatch(/^(true|false)$/);
        }
        for (const b of bs.slice(1)) {
          expect(Math.abs(b.w - bs[0]!.w), `${tag} ${b.id} 与总静音开关同宽`).toBeLessThanOrEqual(1);
          expect(Math.abs(b.h - bs[0]!.h), `${tag} ${b.id} 同高`).toBeLessThanOrEqual(1);
        }
        for (let i = 1; i < bs.length; i++) expect(bs[i]!.y - (bs[i - 1]!.y + bs[i - 1]!.h), `${tag} ${bs[i]!.id} 与上一行间距 ≥8`).toBeGreaterThanOrEqual(8);
        for (const m of await metricsAll(page, '[data-testid="mute-all-toggle"], [data-testid="bgm-toggle"], [data-testid="sfx-toggle"]')) expectContract(m, `${tag} ${m.id}`);
        await page.getByTestId('modal-close').click();
        await page.getByTestId('settings-dialog').waitFor({ state: 'detached' });
      }
    });

    for (const vp of VIEWPORTS) {
      test(`B-16 ${vp.w}×${vp.h} ${locale} 1.0 / 1.3 × 小盲 / 大盲：从「跳过盲注」可点的位置点一次后不再滚动，取消与确认都可点（不被吸底栏遮）；原坐标再点一次命中确认`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        // 外层按字号：每档重新载入存档（跳过小盲后页面进入大盲选盲，内层顺序 小盲 → 大盲）
        for (const scale of [1, 1.3] as const) {
          await openWithSave(page, { ...newRun('E2ESEED'), phase: 'blind-select' });
          await page.getByTestId('continue-run').click();
          await page.getByTestId('blind-select-screen').waitFor();
          for (const blind of ['小盲', '大盲'] as const) {
            const tag = `${locale} ${vp.w}×${vp.h} ×${scale} ${blind}`;
            if (scale !== 1) await scaleFont(page, scale, '.tag-row');
            // 滚到「跳过盲注」刚好在吸底栏之上完整可点（最坏情况：按钮紧贴吸底栏顶）
            await page.getByTestId('skip-blind').evaluate((el) => { const r = el.getBoundingClientRect(); const barTop = document.querySelector('.blind-actions')!.getBoundingClientRect().top; scrollTo(0, scrollY + r.bottom - barTop + 4); });
            await page.waitForTimeout(120);
            const sy = await page.evaluate(() => scrollY);
            const b = (await page.getByTestId('skip-blind').boundingBox())!;
            const cx = b.x + b.width / 2;
            const cy = b.y + b.height / 2;
            await page.mouse.click(cx, cy);
            await expect(page.getByTestId('skip-group')).toHaveAttribute('data-pending', 'true');
            // 不再滚动：scrollY 不变；取消与确认都在视口内、不被吸底栏遮、中心点可点
            expect(Math.abs((await page.evaluate(() => scrollY)) - sy), `${tag}: 点一次后页面不滚动`).toBeLessThanOrEqual(1);
            // 确认态新渲染的取消 / 提示带显式 .btn 字号规则，不吃父级的放大——重新应用一次（Gate 2：与 AVD 全局字号放大一致）
            if (scale !== 1) await scaleFont(page, scale, '.tag-row');
            const geo = await page.evaluate(() => {
              const q = (id: string) => document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
              const bar = document.querySelector('.blind-actions')!.getBoundingClientRect();
              const hit = (r: DOMRect) => { const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && !!e.closest('[data-testid="skip-group"]'); };
              const s = q('skip-blind');
              const c = q('skip-cancel');
              return { s: { top: s.top, bottom: s.bottom, x: s.left }, c: { top: c.top, bottom: c.bottom, x: c.left }, barTop: bar.top, vh: innerHeight, hitS: hit(s), hitC: hit(c) };
            });
            for (const [name, r] of [['确认', geo.s], ['取消', geo.c]] as const) {
              expect(r.top, `${tag}: ${name}顶部在视口内`).toBeGreaterThanOrEqual(0);
              expect(r.bottom, `${tag}: ${name}不被吸底栏遮`).toBeLessThanOrEqual(geo.barTop + 0.5);
              expect(r.bottom, `${tag}: ${name}在视口内`).toBeLessThanOrEqual(geo.vh + 0.5);
            }
            expect(geo.hitS, `${tag}: 确认中心点可点`).toBe(true);
            expect(geo.hitC, `${tag}: 取消中心点可点`).toBe(true);
            // 取消可点：先取消再重新进入确认态
            await page.getByTestId('skip-cancel').click();
            await expect(page.getByTestId('skip-group')).toHaveAttribute('data-pending', 'false');
            await page.mouse.click(cx, cy);
            await expect(page.getByTestId('skip-group')).toHaveAttribute('data-pending', 'true');
            // 原坐标再点一次命中确认 → 执行跳过（跳过 = 领取星签）
            await page.mouse.click(cx, cy);
            if (blind === '小盲') await expect(page.getByTestId('skip-group')).toHaveAttribute('data-pending', 'false');
            else await expect(page.getByTestId('skip-group'), `${tag}: 大盲跳过后 Boss 盲无跳过按钮`).toHaveCount(0);
            await expect(page.getByTestId('tag-status-' + (blind === '小盲' ? '0' : '1')), `${tag}: 原坐标再点已执行跳过`).toHaveClass(/claimed/);
            if (scale !== 1) await scaleFont(page, 1, '.tag-row');
            if (blind === '小盲') {
              // 跳过小盲 → 进入大盲选盲页
              await expect(page.getByTestId('blind-name')).toHaveText(locale === 'en' ? 'Big Blind' : '大盲注');
              await page.getByTestId('skip-blind').waitFor();
            }
          }
          await page.evaluate(() => localStorage.clear());
          await page.reload();
          await page.getByTestId('title-screen').waitFor();
        }
      });
    }

    // ── Gate 2 MUST-1（B-16 偏心点击回归）：手机两态跳过 / 确认按钮固定占行宽约 2/3、取消 1/3、左右内边距 ≥8——
    //    点之前按钮右侧空出 1/3，进入确认态按钮原位（x / 宽度不变）；在按钮宽度约 5% / 50% / 95% 处各连点两次都命中确认并跳过（不得命中取消）。
    //    回归背景：点前按钮占满整行、确认态只剩左侧 2/3 时，在按钮右侧 65%+ 再点会落到「取消」（铁匠 Web / AVD 实测）。
    /** 跳过确认组几何：跳过 / 确认按钮与取消的 x / 宽，以及确认组行宽 */
    type SkipGeo = { s: { x: number; w: number }; c: { x: number; w: number } | null; rowW: number };
    async function skipGeometry(page: Page): Promise<SkipGeo> {
      return page.evaluate(() => {
        const g = document.querySelector('[data-testid="skip-group"]')!.getBoundingClientRect();
        const s = document.querySelector('[data-testid="skip-blind"]')!.getBoundingClientRect();
        const c = document.querySelector('[data-testid="skip-cancel"]')?.getBoundingClientRect() ?? null;
        return { s: { x: s.left, w: s.width }, c: c ? { x: c.left, w: c.width } : null, rowW: g.width };
      });
    }
    /** 手机两态：跳过 / 确认按钮 = (行宽 − 8px 组内间距) × 2/3；确认态取消 = 余下 1/3（容差 1px） */
    function expectRatio(g: SkipGeo, tag: string): void {
      const inner = g.rowW - 8;
      expect(Math.abs(g.s.w - (inner * 2) / 3), `${tag}: 跳过 / 确认按钮占行宽约 2/3（${g.s.w.toFixed(1)} vs ${((inner * 2) / 3).toFixed(1)}）`).toBeLessThanOrEqual(1);
      if (g.c) expect(Math.abs(g.c.w - inner / 3), `${tag}: 取消占行宽约 1/3（${g.c.w.toFixed(1)} vs ${(inner / 3).toFixed(1)}）`).toBeLessThanOrEqual(1);
    }
    for (const vp of VIEWPORTS) {
      test(`B-16 偏心点击 ${vp.w}×${vp.h} ${locale} 1.0 / 1.3 × 小盲 / 大盲：两态跳过 / 确认按钮占行宽约 2/3、取消 1/3、内边距 ≥8、确认态按钮原位；按钮宽度 5% / 50% / 95% 处各连点两次命中确认并跳过（不得命中取消）`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        const POINTS = [0.05, 0.5, 0.95] as const;
        /** 载入存档回到选盲页（每个点位都从干净状态开始）；大盲先用中心连点跳过小盲进入；再放大字号 */
        const toBlind = async (blind: '小盲' | '大盲', scale: number): Promise<void> => {
          await openWithSave(page, { ...newRun('E2ESEED'), phase: 'blind-select' });
          await page.getByTestId('continue-run').click();
          await page.getByTestId('blind-select-screen').waitFor();
          if (blind === '大盲') {
            await page.getByTestId('skip-blind').click();
            await expect(page.getByTestId('skip-group')).toHaveAttribute('data-pending', 'true');
            await page.getByTestId('skip-blind').click();
            await expect(page.getByTestId('blind-name')).toHaveText(locale === 'en' ? 'Big Blind' : '大盲注');
            await page.getByTestId('skip-blind').waitFor();
          }
          if (scale !== 1) await scaleFont(page, scale, '.tag-row');
        };
        for (const scale of [1, 1.3] as const) {
          for (const blind of ['小盲', '大盲'] as const) {
            for (const pct of POINTS) {
              const tag = `${locale} ${vp.w}×${vp.h} ×${scale} ${blind} @${Math.round(pct * 100)}%`;
              await toBlind(blind, scale);
              // 滚到「跳过盲注」刚好在吸底栏之上完整可点（最坏情况：按钮紧贴吸底栏顶）
              await page.getByTestId('skip-blind').evaluate((el) => { const r = el.getBoundingClientRect(); const barTop = document.querySelector('.blind-actions')!.getBoundingClientRect().top; scrollTo(0, scrollY + r.bottom - barTop + 4); });
              await page.waitForTimeout(120);
              // 点之前：跳过按钮就占行宽约 2/3（右侧空出 1/3）、单行居中、内边距 ≥8、≥44
              const before = await skipGeometry(page);
              expectRatio(before, `${tag} 点前`);
              for (const m of await metricsAll(page, '[data-testid="skip-blind"]')) expectContract(m, `${tag} 点前 ${m.id}`);
              const b = (await page.getByTestId('skip-blind').boundingBox())!;
              const x = b.x + b.width * pct;
              const y = b.y + b.height / 2;
              const sy = await page.evaluate(() => scrollY);
              await page.mouse.click(x, y);
              await expect(page.getByTestId('skip-group')).toHaveAttribute('data-pending', 'true');
              // 点一次后页面不滚动；确认态按钮原位（x / 宽度不变）；取消在右侧占 1/3、内边距 ≥8
              expect(Math.abs((await page.evaluate(() => scrollY)) - sy), `${tag}: 点一次后页面不滚动`).toBeLessThanOrEqual(1);
              // 确认态新渲染的取消 / 提示带显式 .btn 字号规则，不吃父级的放大——重新应用一次（AVD 真机字号是全局放大，取消在 1.3× 也是 20.8px）
              if (scale !== 1) await scaleFont(page, scale, '.tag-row');
              const after = await skipGeometry(page);
              expectRatio(after, `${tag} 确认态`);
              expect(Math.abs(after.s.x - before.s.x), `${tag}: 确认态按钮原位（x 不变：${after.s.x.toFixed(1)} vs ${before.s.x.toFixed(1)}）`).toBeLessThanOrEqual(1);
              expect(Math.abs(after.s.w - before.s.w), `${tag}: 确认态按钮原位（宽不变：${after.s.w.toFixed(1)} vs ${before.s.w.toFixed(1)}）`).toBeLessThanOrEqual(1);
              expect(after.c, `${tag}: 确认态出现取消`).not.toBeNull();
              expect(after.c!.x, `${tag}: 取消排在确认按钮右侧`).toBeGreaterThanOrEqual(after.s.x + after.s.w);
              for (const m of await metricsAll(page, '[data-testid="skip-blind"], [data-testid="skip-cancel"]')) expectContract(m, `${tag} 确认态 ${m.id}`);
              // 原坐标再点一次：必须命中确认（不得命中取消）→ 执行跳过（跳过 = 领取星签）
              await page.mouse.click(x, y);
              if (blind === '小盲') await expect(page.getByTestId('skip-group')).toHaveAttribute('data-pending', 'false');
              else await expect(page.getByTestId('skip-group'), `${tag}: 大盲跳过后 Boss 盲无跳过按钮`).toHaveCount(0);
              await expect(page.getByTestId('tag-status-' + (blind === '小盲' ? '0' : '1')), `${tag}: 偏心连点两次已执行跳过（不得命中取消）`).toHaveClass(/claimed/);
            }
          }
          if (scale !== 1) await scaleFont(page, 1, '.tag-row');
          await page.evaluate(() => localStorage.clear());
          await page.reload();
          await page.getByTestId('title-screen').waitFor();
        }
      });
    }
  }
});

// ── 任务⑤：交叉场景——例外清单核对、卡片内动作按钮、全站 .btn 扫描、B-17 / N-08 回归 ───────
test.describe('v09 按钮文字 · 交叉场景（例外清单 / 卡片内按钮 / 全站扫描 / B-17 / N-08）', () => {
  /** 例外清单（规格固定）：新局选项卡两层、continue-run 两层、示例折叠条 summary、帮助目录项左对齐、下拉框、图卡 / 星蚀面板、手牌焦点环 */
  test('例外清单：新局选项卡片名称单行 + 说明可换行；继续按钮两层各自单行；示例折叠条 summary 左对齐可换行；下拉框左对齐；手牌 .pcard 焦点环仍 outline——例外不扩大', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    await setLocale(page, 'en');
    await page.setViewportSize({ width: 360, height: 737 });
    await openWithSave(page, freshRound());
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    // continue-run：两层各自单行
    await scaleFont(page, 1.3, '.title-menu');
    const cont = await page.getByTestId('continue-run').evaluate((el) => {
      const kids = Array.from(el.children).map((c) => { const r = document.createRange(); r.selectNodeContents(c); const tops = [...new Set(Array.from(r.getClientRects()).map((x) => Math.round(x.top)))]; return { text: (c.textContent ?? '').trim(), lines: tops.length }; });
      return { kids, ws: getComputedStyle(el).whiteSpace };
    });
    expect(cont.kids.length, '继续按钮两层').toBe(2);
    for (const k of cont.kids) expect(k.lines, `继续按钮「${k.text}」单行`).toBe(1);
    // 新局选项卡片：名称单行、说明可换行、≥44
    await page.getByTestId('new-run').click();
    await page.getByTestId('run-options-dialog').waitFor();
    await scaleFont(page, 1.3, '.modal');
    const opts = await page.locator('[data-testid^="run-option-"]').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        const name = el.querySelector('.option-name')!;
        const desc = el.querySelector('.option-desc')!;
        const lines = (n: Element) => { const rg = document.createRange(); rg.selectNodeContents(n); return [...new Set(Array.from(rg.getClientRects()).map((x) => Math.round(x.top)))].length; };
        return { id: el.getAttribute('data-testid'), h: r.height, nameLines: lines(name), descLines: lines(desc), ws: getComputedStyle(el).whiteSpace, ta: getComputedStyle(el).textAlign };
      }),
    );
    expect(opts.length).toBeGreaterThanOrEqual(7);
    for (const o of opts) {
      expect(Math.min(o.h, 44), `${o.id} ≥44`).toBeGreaterThanOrEqual(44);
      expect(o.nameLines, `${o.id}: 名称单行`).toBe(1);
      expect(o.descLines, `${o.id}: 说明可换行（≥1）`).toBeGreaterThanOrEqual(1);
      expect(o.ws, `${o.id}: 例外——white-space normal`).toBe('normal');
      expect(o.ta, `${o.id}: 例外——左对齐`).toBe('left');
    }
    await page.keyboard.press('Escape');
    // 帮助示例折叠条 summary：左对齐、可换行（不是 .btn）
    await page.getByTestId('help-open').click();
    await page.getByTestId('help-dialog').waitFor();
    const summary = await page.evaluate(() => {
      const el = document.querySelector('.help-section details summary, .help-example summary, summary');
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { ta: cs.textAlign, ws: cs.whiteSpace, isBtn: el.classList.contains('btn') };
    });
    expect(summary, '示例折叠条存在').not.toBeNull();
    expect(summary!.isBtn, '示例折叠条不是按钮').toBe(false);
    expect(summary!.ta, '示例折叠条左对齐例外').toBe('left');
    await page.keyboard.press('Escape');
    // 设置下拉框：左对齐系统控件（不是 .btn）
    await page.getByTestId('settings-open').click();
    await page.getByTestId('settings-dialog').waitFor();
    const selects = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="settings-dialog"] select')).map((el) => ({ ta: getComputedStyle(el).textAlign, isBtn: el.classList.contains('btn') })));
    expect(selects.length, '设置里有下拉框').toBeGreaterThanOrEqual(2);
    for (const s of selects) expect(s.isBtn, '下拉框不是按钮').toBe(false);
    await page.getByTestId('modal-close').click();
  });

  for (const locale of LOCALES) {
    test(`卡片内动作按钮与商店吸底栏（B-17 / N-08）390×844 / 412×843 ${locale} 1.3：商品 / 星匣 / 星券卡内按钮单行居中 ≥8 ≥44；重摇 / 离店 / 牌型等级同一行等高、星币独占一行`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile');
      await setLocale(page, locale);
      for (const vp of [VIEWPORTS[2]!, VIEWPORTS[3]!] as const) {
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'oracle', consumableId: 'forge-star' }], [{ type: 'joker', size: 'small' }, { type: 'oracle', size: 'small' }]));
        await page.getByTestId('continue-run').click();
        await page.getByTestId('shop-screen').waitFor();
        await scaleFont(page, 1.3, '.shop-screen');
        for (const id of ['shop-buy-0', 'shop-buy-1', 'casket-buy-0', 'casket-buy-1', 'voucher-buy']) expectContract(await metrics(page, `[data-testid="${id}"]`), `${locale} ${vp.w} ×1.3 ${id}`);
        const bar = await metricsAll(page, '.shop-actions .btn');
        expect(bar.length, `${locale} ${vp.w}: 底栏三个按钮`).toBe(3);
        for (const m of bar) expectContract(m, `${locale} ${vp.w} ×1.3 ${m.id}`);
        expect(new Set(bar.map((b) => Math.round(b.h))).size, `${locale} ${vp.w}: 等高`).toBe(1);
        const tops = await page.evaluate(() => [...new Set(Array.from(document.querySelectorAll('.shop-actions .btn')).map((el) => Math.round(el.getBoundingClientRect().top)))]);
        expect(tops.length, `${locale} ${vp.w}: 同一行`).toBe(1);
        await expect(page.getByTestId('shop-bar-money'), `${locale} ${vp.w}: 底栏星币（N-08）`).toBeVisible();
        await page.evaluate(() => localStorage.clear());
        await page.reload();
        await page.getByTestId('title-screen').waitFor();
      }
    });
  }

  /** 全站 .btn 扫描：所有可见常规按钮满足契约（例外：.icon-btn、.option-btn）；桌面只 1.0 */
  const SWEEP_SCREENS: ReadonlyArray<{ name: string; run: (page: Page) => Promise<void> }> = [
    { name: '标题页', run: async (page) => { await openWithSave(page, freshRound()); await page.goto('/'); await page.getByTestId('title-screen').waitFor(); } },
    { name: '对局', run: async (page) => { await page.getByTestId('continue-run').click(); await page.getByTestId('round-screen').waitFor(); } },
    { name: '局内菜单', run: async (page) => { await page.getByTestId('run-menu-open').click(); await page.getByTestId('run-menu').waitFor(); } },
    { name: '选盲', run: async (page) => { await page.keyboard.press('Escape'); await openWithSave(page, { ...newRun('E2ESEED'), phase: 'blind-select' }); await page.getByTestId('continue-run').click(); await page.getByTestId('blind-select-screen').waitFor(); } },
    { name: '商店', run: async (page) => { await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'oracle', consumableId: 'forge-star' }], [{ type: 'joker', size: 'small' }, { type: 'oracle', size: 'small' }])); await page.getByTestId('continue-run').click(); await page.getByTestId('shop-screen').waitFor(); } },
    { name: '结算', run: async (page) => { await openWithSave(page, cashoutState(['stardust'])); await page.getByTestId('continue-run').click(); await page.getByTestId('cashout-screen').waitFor(); } },
    { name: '设置', run: async (page) => { await page.goto('/'); await page.getByTestId('title-screen').waitFor(); await page.getByTestId('settings-open').click(); await page.getByTestId('settings-dialog').waitFor(); } },
    { name: '帮助', run: async (page) => { await page.getByTestId('modal-close').click(); await page.getByTestId('help-open').click(); await page.getByTestId('help-dialog').waitFor(); } },
  ];
  const SWEEP_VPS: ReadonlyArray<{ w: number; h: number; desktop: boolean }> = [...VIEWPORTS.map((v) => ({ w: v.w, h: v.h, desktop: false })), { w: DESKTOP.width, h: DESKTOP.height, desktop: true }];
  for (const locale of LOCALES) {
    for (const vp of SWEEP_VPS) {
      test(`全站 .btn 扫描 ${vp.w}×${vp.h} ${locale}${vp.desktop ? ' 1.0' : ' 1.0 / 1.3'}：各屏可见常规按钮单行、不冲出、居中、内边距 ≥8、≥44（例外 .icon-btn / .option-btn）`, async ({ page }, testInfo) => {
        const isDesktop = vp.desktop;
        test.skip(isDesktop ? testInfo.project.name !== 'desktop' : testInfo.project.name !== 'mobile');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        const scales = isDesktop ? ([1] as const) : ([1, 1.3] as const);
        for (const scale of scales) {
          for (const screen of SWEEP_SCREENS) {
            await screen.run(page);
            if (scale !== 1) await scaleFont(page, scale, '.app');
            const bad = await page.evaluate((src) => {
              const measure = (0, eval)(src);
              return Array.from(document.querySelectorAll('.btn'))
                .filter((el) => !el.classList.contains('icon-btn') && !el.classList.contains('option-btn') && el.getAttribute('data-testid') !== 'continue-run' && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0)
                .map((el) => measure(el))
                .filter((m) => !(m.lines === 1 && m.overflow <= 0 && m.padL >= 8 && m.padR >= 8 && Math.min(m.w, m.h) >= 44 && Math.abs(m.offX) <= 1.5 && Math.abs(m.offY) <= 2.5 && m.to !== 'ellipsis'))
                .map((m) => `${m.id}「${m.text.slice(0, 24)}」lines=${m.lines} overflow=${m.overflow} pad=${m.padL}/${m.padR} size=${m.w.toFixed(0)}×${m.h.toFixed(0)} off=${m.offX}/${m.offY}`);
            }, MEASURE_FN);
            expect(bad, `${locale} ${vp.w} ×${scale} ${screen.name}: 不达标的按钮`).toEqual([]);
            if (scale !== 1) await scaleFont(page, 1, '.app');
          }
        }
      });
    }
  }
});
