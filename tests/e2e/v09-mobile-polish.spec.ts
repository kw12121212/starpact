// [req:player-experience#v09-mobile-polish]
// v09-mobile-polish：v0.9 手机端收尾六项（V8-29 牌面放大 / V8-30 商店 IA / N-08 底栏单行 / R-02 引导回退 / R-03 选盲底部 / R-04 360×737）。
// 视口口径写死：360×737、360×800、390×844、412×843（手机，中英）；桌面 1280×800 只保证不回归。
// 任务①先建本文件并写 V8-29 先红用例；②③④ 各自在同文件补先红后绿用例；⑤ 补交叉场景。
import { expect, type Page } from '@playwright/test';
import { test } from './fixtures';
import { bossRound, cardEl, expectNoHorizontalOverflow, expectReadableText, expectTapTargets, freshRound, openWithSave, shopState, shopWith, startNewRun, withHand, withInstruments, withJokers, HAND } from './helpers';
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

test.describe('v09 · 交叉场景：无横滚 / 无 <44 / 文字不截断（360 / 390 / 412 中英 + 1280 桌面），读心态 390×844 满配一屏', () => {
  const DESKTOP = { w: 1280, h: 800 };
  const CROSS: ReadonlyArray<{ w: number; h: number }> = [...VIEWPORTS, DESKTOP];

  for (const locale of LOCALES) {
    for (const vp of CROSS) {
      test(`${vp.w}×${vp.h} ${locale}：对局（满配）/ 选盲 / 商店 无横滚、可点控件 ≥44、文字不截断不重叠；390×844 满配读心预警 / 确认态一屏`, async ({ page }, testInfo) => {
        const isDesktop = vp.w === 1280;
        if (isDesktop) test.skip(testInfo.project.name !== 'desktop');
        else test.skip(testInfo.project.name !== 'mobile');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        const all = async (label: string): Promise<void> => {
          await expectNoHorizontalOverflow(page, label);
          await expectTapTargets(page, label);
          await expectReadableText(page, label);
        };
        // ① 对局：满配 5 契符 + 2 星仪 + 8 张
        await enter(page, withHand(withInstruments(withJokers(freshRound(), [...FULL]), ['lone-star', 'twin-birth']), HAND));
        await all(`${locale} ${vp.w} 对局满配`);
        // 选中两张（上移后）再量一次：不重叠
        const bs = await boxes(handCards(page));
        for (const b of bs.slice(0, 2)) await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
        expectAllDisjoint(await boxes(handCards(page)), `${locale} ${vp.w} 选中两张`);
        await all(`${locale} ${vp.w} 对局选中`);
        // ② 选盲
        await page.getByTestId('run-menu-open').click();
        await page.getByTestId('run-menu-back-title').click();
        await openWithSave(page, { ...freshRound(), phase: 'blind-select' });
        await page.getByTestId('continue-run').click();
        await page.getByTestId('blind-select-screen').waitFor();
        await all(`${locale} ${vp.w} 选盲`);
        // ③ 商店
        await openWithSave(page, shopState(20, ['stardust']));
        await page.getByTestId('continue-run').click();
        await page.getByTestId('shop-screen').waitFor();
        await all(`${locale} ${vp.w} 商店`);
        // ④ 读心预警 / 确认态 390×844 满配一屏（只在 390×844；桌面不做）
        if (vp.w === 390 && vp.h === 844) {
          await openWithSave(page, fullMindRead());
          await page.getByTestId('continue-run').click();
          await page.getByTestId('round-screen').waitFor();
          await cardEl(page, '5-clubs').click();
          await cardEl(page, '5-diamonds').click();
          await expect(page.getByTestId('mind-read-warning')).toBeVisible();
          let s = await firstScreen(page);
          expect(s.sh, `${locale}: 读心预警一屏`).toBeLessThanOrEqual(s.ih);
          await all(`${locale} 读心预警`);
          await page.getByTestId('play-hand').click();
          await expect(page.getByTestId('mind-read-confirm')).toBeVisible();
          s = await firstScreen(page);
          expect(s.sh, `${locale}: 读心确认态一屏`).toBeLessThanOrEqual(s.ih);
          await all(`${locale} 读心确认态`);
          // 预警 / 确认条不压手牌
          const bar = (await page.getByTestId('mind-read-confirm').boundingBox())!;
          for (const c of await boxes(handCards(page))) expect(Math.max(0, Math.min(bar.y + bar.height, c.y + c.h) - Math.max(bar.y, c.y)), `${locale}: 确认条不压手牌`).toBe(0);
        }
      });
    }
  }

  /** 满配读心 Boss 局（第 8 底注星蚀 mind-read，5 契符 + 2 星仪 + 8 张） */
  function fullMindRead(): ReturnType<typeof freshRound> {
    const base = freshRound();
    const mind = { ...base, phase: 'blind-select' as const, blindIndex: 2 as const, bossId: 'mind-read' as const };
    const sel = selectBlind({ ...mind, jokers: withJokers(mind, [...FULL]).jokers, instruments: withInstruments(mind, ['lone-star', 'twin-birth']).instruments });
    if (!sel.ok) throw new Error('mind-read selectBlind failed');
    return withHand(sel.state, HAND);
  }

  test('既有修复不回归：V8-28 商店无已售浮标；V8-05/06 商店底栏等高；桌面 1280×800 对局 ≤8 张单行、手牌 78×108 不受手机放大影响', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop');
    await page.setViewportSize({ width: 1280, height: 800 });
    // 桌面对局：8 张单行、牌面 78×108（手机放大规则不外溢）
    await enter(page, withHand(freshRound(), HAND));
    const bs = await boxes(handCards(page));
    expect(bs.length).toBe(8);
    expect(new Set(bs.map((b) => Math.round(b.y))).size, '桌面 8 张单行').toBe(1);
    for (const b of bs) {
      expect(b.w, '桌面牌面宽 78').toBe(78);
      expect(b.h, '桌面牌面高 108').toBe(108);
    }
    const s = await firstScreen(page);
    expect(s.sh, '桌面对局一屏').toBeLessThanOrEqual(s.ih);
    expect(s.sw, '桌面对局无横滚').toBeLessThanOrEqual(s.iw);
    // 桌面商店：V8-28 无已售浮标（sold-tag 不存在）、底栏按钮等高
    await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust', sold: true }, { kind: 'joker', jokerId: 'gravel' }], [{ type: 'joker', size: 'small' }, { type: 'oracle', size: 'small' }]));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.locator('.sold-tag'), 'V8-28 无已售浮标').toHaveCount(0);
    await expect(page.getByTestId('shop-slot-0'), '已售位 data-sold').toHaveAttribute('data-sold', 'true');
    const btns = await page.evaluate(() => Array.from(document.querySelectorAll('.shop-actions .btn')).map((e) => Math.round(e.getBoundingClientRect().height)));
    expect(new Set(btns).size, 'V8-05 桌面底栏等高').toBe(1);
    await expect(page.getByTestId('shop-bar-money'), '桌面不显示底栏星币').toBeHidden();
  });
});

test.describe('v09 · V8-30 / N-08 商店信息架构与底栏单行', () => {
  /** 手机主区顺序：按 DOM 顺序取各区块的 y（display:contents 的 aside 不算），应与 DOM 顺序一致 */
  const SHOP_BLOCKS = ['shop-offers', 'shop-caskets', 'voucher-panel', 'owned-jokers', 'instruments-panel'] as const;

  async function shopDomOrder(page: Page): Promise<string[]> {
    return page.evaluate(() => {
      const screen = document.querySelector('[data-testid="shop-screen"]')!;
      const pick = (el: Element): string | null =>
        el.getAttribute('data-testid') === 'shop-offers' ? 'shop-offers'
          : el.getAttribute('data-testid') === 'shop-caskets' ? 'shop-caskets'
          : el.classList.contains('voucher-panel') ? 'voucher-panel'
          : el.getAttribute('data-testid') === 'owned-jokers' ? 'owned-jokers'
          : el.classList.contains('panel-instruments') && !!el.closest('.shop-owned') ? 'instruments-panel'
          : el.classList.contains('shop-actions') ? 'shop-actions'
          : el.classList.contains('shop-footer') ? 'shop-footer'
          : null;
      // 深度优先遍历，遇到 .shop-owned（手机 display:contents）继续深入，其它命中即记
      const out: string[] = [];
      const walk = (el: Element): void => {
        for (const c of Array.from(el.children)) {
          const k = pick(c);
          if (k) out.push(k);
          else if (c.classList.contains('shop-owned')) walk(c);
        }
      };
      walk(screen);
      return out;
    });
  }

  for (const locale of LOCALES) {
    for (const vp of VIEWPORTS) {
      test(`${vp.w}×${vp.h} ${locale}：DOM 与主区顺序 商品→星匣→星券→持有→页脚；价格只在价格行、按钮只写购买、aria 含价格；底栏星币常显；底栏单行 ≥44 等高；Leave 文案`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        // 带 1 张契符 + 1 个星仪商品位、2 个星匣；星币 20（够买）；另用 money=1 的档测「买不起」
        await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'oracle', consumableId: 'forge-star' }], [{ type: 'joker', size: 'small' }, { type: 'oracle', size: 'small' }]));
        await page.getByTestId('continue-run').click();
        await page.getByTestId('shop-screen').waitFor();
        // ① DOM 顺序
        const dom = await shopDomOrder(page);
        expect(dom.slice(0, 5), `${locale}: DOM 顺序`).toEqual([...SHOP_BLOCKS]);
        expect(dom.indexOf('shop-footer'), '页脚在最后').toBe(dom.length - 1);
        expect(dom.indexOf('shop-actions'), '操作栏在页脚之前').toBeLessThan(dom.indexOf('shop-footer'));
        // ② 主区（视觉）顺序：各块 top 单调不减
        const tops = await page.evaluate((ids) => ids.map((id) => {
          const sel = id === 'voucher-panel' ? '.voucher-panel' : id === 'instruments-panel' ? '.shop-owned .panel-instruments' : `[data-testid="${id}"]`;
          return Math.round(document.querySelector(sel)!.getBoundingClientRect().top + scrollY);
        }), [...SHOP_BLOCKS]);
        for (let i = 1; i < tops.length; i++) expect(tops[i]!, `${locale}: 主区顺序 ${SHOP_BLOCKS[i]}`).toBeGreaterThanOrEqual(tops[i - 1]!);
        // ③ 价格只在价格行、按钮只写「购买 / Buy」、aria 含价格
        const buy = locale === 'en' ? 'Buy' : '购买';
        const aria = async (testId: string): Promise<string> => (await page.getByTestId(testId).getAttribute('aria-label')) ?? '';
        for (const slot of [0, 1]) {
          const card = page.getByTestId(`shop-slot-${slot}`);
          const priceText = (await page.getByTestId(`shop-price-${slot}`).innerText()).trim();
          expect(priceText, `${locale}: 商品 ${slot} 价格行`).toMatch(/^\$\d+$/);
          const btn = page.getByTestId(`shop-buy-${slot}`);
          await expect(btn, `${locale}: 商品 ${slot} 按钮只写购买`).toHaveText(buy);
          expect(await aria(`shop-buy-${slot}`), `${locale}: 商品 ${slot} aria 含价格`).toContain(priceText);
          // 卡内价格只出现一次（按钮里不再重复）
          const cardText = await card.innerText();
          expect(cardText.split(priceText).length - 1, `${locale}: 商品 ${slot} 价格只出现一处`).toBe(1);
        }
        for (const slot of [0, 1]) {
          const btn = page.getByTestId(`casket-buy-${slot}`);
          await expect(btn, `${locale}: 星匣 ${slot} 按钮只写购买`).toHaveText(buy);
          const priceText = (await page.getByTestId(`casket-price-${slot}`).innerText()).trim();
          expect(await aria(`casket-buy-${slot}`), `${locale}: 星匣 ${slot} aria 含价格`).toContain(priceText);
        }
        // ④ 底栏星币：新 testid、与页头一致；滚到任意位置可见
        const barMoney = page.getByTestId('shop-bar-money');
        await expect(barMoney, `${locale}: 底栏星币存在`).toBeVisible();
        await expect(barMoney, `${locale}: 底栏星币与页头一致`).toHaveText((await page.getByTestId('money').innerText()).trim());
        await page.getByTestId('leave-shop').scrollIntoViewIfNeeded();
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        const bm = await barMoney.boundingBox();
        expect(bm!.y + bm!.height, `${locale}: 滚到底底栏星币仍在视口`).toBeLessThanOrEqual(vp.h + 0.5);
        // 买一张契符 → 星币即时更新
        const moneyBefore = (await barMoney.innerText()).trim();
        await page.getByTestId('shop-buy-0').click();
        await expect(barMoney, `${locale}: 购买后底栏星币更新`).not.toHaveText(moneyBefore);
        await expect(barMoney, `${locale}: 底栏星币与页头同步`).toHaveText((await page.getByTestId('money').innerText()).trim());
        // ⑤ 底栏单行、≥44×44、等高、不换行
        const btns = await page.evaluate(() => Array.from(document.querySelectorAll('.shop-actions .btn')).map((el) => {
          const r = el.getBoundingClientRect();
          return { id: el.getAttribute('data-testid') ?? el.className, x: r.left, y: r.top, w: r.width, h: r.height, text: (el.textContent ?? '').trim() };
        }));
        expect(btns.length, `${locale}: 底栏按钮数`).toBeGreaterThanOrEqual(3);
        const ys = new Set(btns.map((b) => Math.round(b.y)));
        expect(ys.size, `${locale}: 底栏按钮同一行（${JSON.stringify(btns)}）`).toBe(1);
        const hs = new Set(btns.map((b) => Math.round(b.h)));
        expect(hs.size, `${locale}: 底栏按钮等高`).toBe(1);
        for (const b of btns) {
          expect(Math.min(b.w, b.h), `${locale}: ${b.id} ≥44`).toBeGreaterThanOrEqual(44);
          expect(b.x + b.w, `${locale}: ${b.id} 不出右界`).toBeLessThanOrEqual(vp.w + 0.5);
        }
        // ⑥ Leave 文案定稿
        const leave = btns.find((b) => b.id === 'leave-shop')!;
        expect(leave.text, `${locale}: 离店文案`).toBe(locale === 'en' ? 'Leave' : '离开商店');
        // ⑦ 无横向滚动
        const s = await firstScreen(page);
        expect(s.sw, `${locale}: 商店无横向滚动`).toBeLessThanOrEqual(s.iw);
        // ⑧ 买不起 / 已售：按钮显示原因，价格行仍在
        await page.evaluate(() => scrollTo(0, 0));
        await openWithSave(page, { ...shopWith([{ kind: 'joker', jokerId: 'stardust', sold: true }, { kind: 'oracle', consumableId: 'forge-star' }], [{ type: 'joker', size: 'small' }, { type: 'oracle', size: 'small' }], 1) });
        await page.getByTestId('continue-run').click();
        await page.getByTestId('shop-screen').waitFor();
        await expect(page.getByTestId('shop-buy-0'), `${locale}: 已售按钮显示原因`).toHaveText(locale === 'en' ? 'Sold' : '已售出');
        await expect(page.getByTestId('shop-price-0'), `${locale}: 已售价格行仍在`).toHaveText(/^\$\d+$/);
        await expect(page.getByTestId('shop-buy-1'), `${locale}: 买不起按钮显示原因`).toHaveText(locale === 'en' ? 'Need more coins' : '星币不足'); // v0.9 按钮文字规范定稿
        await expect(page.getByTestId('shop-price-1'), `${locale}: 买不起价格行仍在`).toHaveText(/^\$\d+$/);
        expect(await aria('shop-buy-1'), `${locale}: 买不起 aria 含价格`).toMatch(/\(\$\d+\)|（\$\d+）/);
      });
    }
  }

  test('桌面 1280×800：DOM 顺序已变但 grid-area 保持画面——左栏星券在上、货架 / 星匣在下，右栏持有，2 商品 + 2 星匣 + 1 待售星券 + 持有槽同屏', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop');
    await page.setViewportSize({ width: 1280, height: 800 });
    await openWithSave(page, shopState(20, ['stardust']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    const dom = await shopDomOrder(page);
    expect(dom.slice(0, 5), '桌面 DOM 顺序同样为商品→星匣→星券→持有').toEqual([...SHOP_BLOCKS]);
    const r = await page.evaluate(() => {
      const b = (sel: string) => { const x = document.querySelector(sel)!.getBoundingClientRect(); return { x: x.left, y: x.top, w: x.width, h: x.height, bottom: x.bottom }; };
      return { voucher: b('.voucher-panel'), offers: b('[data-testid="shop-offers"]'), caskets: b('[data-testid="shop-caskets"]'), owned: b('.shop-owned'), s: { sh: document.documentElement.scrollHeight, ih: innerHeight, sw: document.documentElement.scrollWidth, iw: innerWidth } };
    });
    // 画面：星券在货架上方（左栏），货架在星匣上方，持有在右栏
    expect(r.voucher.y, '星券仍在货架上方').toBeLessThan(r.offers.y);
    expect(r.offers.y, '货架在星匣上方').toBeLessThan(r.caskets.y);
    expect(r.owned.x, '持有在右栏').toBeGreaterThan(r.voucher.x + r.voucher.w - 1);
    expect(r.s.sh, '桌面商店一屏').toBeLessThanOrEqual(r.s.ih);
    expect(r.s.sw, '桌面商店无横滚').toBeLessThanOrEqual(r.s.iw);
    // 价格行 + 按钮文案在桌面同样处理
    await expect(page.getByTestId('shop-buy-0'), '桌面按钮只写购买').toHaveText('购买');
    await expect(page.getByTestId('shop-price-0')).toHaveText(/^\$\d+$/);
  });
});

test.describe('v09 · R-02 首局引导前进 / 回退不压目标（滚动停稳后重测）', () => {
  const RECTS = `(() => {
    const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; };
    const targets = ['blind-info', 'skip-tag-panel', 'owned-jokers', 'instruments-panel', 'blind-start'];
    const panel = document.querySelector('.onboarding-panel');
    const topBar = document.querySelector('.top-bar');
    const bar = document.querySelector('.blind-actions');
    return {
      panel: panel ? rect(panel) : null,
      topBar: topBar ? rect(topBar) : null,
      bar: bar ? rect(bar) : null,
      vh: innerHeight,
      targets: Object.fromEntries(targets.map((id) => { const el = document.querySelector('[data-testid="' + id + '"]'); return [id, el ? rect(el) : null]; })),
    };
  })()`;
  type Rect = { x: number; y: number; w: number; h: number; right: number; bottom: number };
  type Snapshot = { panel: Rect | null; topBar: Rect | null; bar: Rect | null; vh: number; targets: Record<string, Rect | null> };
  const STEP_TARGETS: ReadonlyArray<readonly string[]> = [['blind-info'], ['skip-tag-panel'], ['owned-jokers', 'instruments-panel'], ['blind-start']];
  const intersects = (a: Rect, b: Rect): boolean => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;

  /** 等滚动停稳：scrollY 连续 6 帧（约 100ms）不变；再给面板 placement 的 effect 两帧 */
  async function waitScrollSettled(page: Page): Promise<void> {
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          let last = scrollY;
          let stable = 0;
          const tick = (): void => {
            if (Math.abs(scrollY - last) < 0.5) stable++;
            else stable = 0;
            last = scrollY;
            if (stable >= 6) resolve();
            else requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
    );
    await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  }

  async function checkStep(page: Page, step: number, locale: string, label: string): Promise<void> {
    await waitScrollSettled(page);
    const s = (await page.evaluate(RECTS)) as Snapshot;
    const tag = `${locale} ${label}（第 ${step + 1} 步）`;
    expect(s.panel, `${tag}: 面板存在`).not.toBeNull();
    const inBar = step === 3; // 第 4 步目标就是吸底栏里的按钮：豁免「不被底栏遮挡」，面板仍不得相交
    for (const id of STEP_TARGETS[step]!) {
      const t = s.targets[id];
      expect(t, `${tag}: 目标 ${id} 存在`).not.toBeNull();
      expect(intersects(s.panel!, t!), `${tag}: 面板与目标 ${id} 不相交`).toBe(false);
      expect(t!.y, `${tag}: 目标 ${id} 顶部在视口内`).toBeGreaterThanOrEqual(0);
      expect(t!.bottom, `${tag}: 目标 ${id} 底部在视口内`).toBeLessThanOrEqual(s.vh + 0.5);
      if (s.topBar && s.topBar.bottom > 0) expect(t!.y, `${tag}: 目标 ${id} 不被顶栏遮`).toBeGreaterThanOrEqual(s.topBar.bottom - 0.5);
      if (!inBar && s.bar) expect(t!.bottom, `${tag}: 目标 ${id} 不被底栏遮`).toBeLessThanOrEqual(s.bar.y + 0.5);
    }
    expect(s.panel!.y, `${tag}: 面板顶部在视口内`).toBeGreaterThanOrEqual(0);
    expect(s.panel!.bottom, `${tag}: 面板底部在视口内`).toBeLessThanOrEqual(s.vh + 0.5);
    if (s.bar) expect(s.panel!.bottom, `${tag}: 面板不压底栏`).toBeLessThanOrEqual(s.bar.y + 0.5);
  }

  for (const locale of LOCALES) {
    for (const vp of VIEWPORTS) {
      test(`${vp.w}×${vp.h} ${locale}：前进 1→4 再逐步退回 4→1，每步滚动停稳后面板与目标不相交、目标不被顶栏 / 底栏遮（第 4 步豁免底栏）`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await page.goto('/');
        await page.getByTestId('title-screen').waitFor();
        await startNewRun(page);
        await page.getByTestId('onboarding').waitFor();
        await checkStep(page, 0, locale, '初始');
        for (let i = 1; i < 4; i++) {
          await page.getByTestId('onboarding-next').click();
          await expect(page.getByTestId('onboarding')).toHaveAttribute('data-step', String(i + 1));
          await checkStep(page, i, locale, `前进到第 ${i + 1} 步`);
        }
        for (let i = 2; i >= 0; i--) {
          await page.getByTestId('onboarding-back').click();
          await expect(page.getByTestId('onboarding')).toHaveAttribute('data-step', String(i + 1));
          await checkStep(page, i, locale, `退回到第 ${i + 1} 步`);
        }
        // 退回后再前进同样要避让
        await page.getByTestId('onboarding-next').click();
        await expect(page.getByTestId('onboarding')).toHaveAttribute('data-step', '2');
        await checkStep(page, 1, locale, '退回后再前进到第 2 步');
        // 步骤内容 / 焦点 / 跳过行为不变：焦点在「下一步」
        await expect(page.getByTestId('onboarding-next')).toBeFocused();
        await page.getByTestId('onboarding-skip').click();
        await expect(page.getByTestId('onboarding')).toHaveCount(0);
      });

      test(`${vp.w}×${vp.h} ${locale}：无 scrollend（WebView 91 口径：页面加载前删掉 Document.prototype.onscrollend）时靠定长 + rAF 兜底，前进 / 退回每步同样不压目标`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile');
        await page.addInitScript(() => { Reflect.deleteProperty(Document.prototype, 'onscrollend'); });
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await page.goto('/');
        expect(await page.evaluate(() => 'onscrollend' in document), 'init 脚本已删 onscrollend（旧内核口径）').toBe(false);
        await page.getByTestId('title-screen').waitFor();
        await startNewRun(page);
        await page.getByTestId('onboarding').waitFor();
        // 兜底是 SCROLL_SETTLE_MS（≤800）定长 + rAF：每步至少等 1.3s（含最多 3 轮兜底）再等滚动停稳才量；删掉兜底定时器时英文四视口会压目标（铁匠探针最多 105px）
        const step = async (i: number, label: string, act: () => Promise<void>): Promise<void> => {
          const t0 = Date.now();
          await act();
          await page.waitForTimeout(Math.max(0, 1300 - (Date.now() - t0)));
          await checkStep(page, i, locale, `${label}·无 scrollend`);
        };
        await step(0, '初始', async () => undefined);
        for (let i = 1; i < 4; i++) await step(i, `前进到第 ${i + 1} 步`, async () => {
          await page.getByTestId('onboarding-next').click();
          await expect(page.getByTestId('onboarding')).toHaveAttribute('data-step', String(i + 1));
        });
        for (let i = 2; i >= 0; i--) await step(i, `退回到第 ${i + 1} 步`, async () => {
          await page.getByTestId('onboarding-back').click();
          await expect(page.getByTestId('onboarding')).toHaveAttribute('data-step', String(i + 1));
        });
        await step(1, '退回后再前进到第 2 步', async () => {
          await page.getByTestId('onboarding-next').click();
          await expect(page.getByTestId('onboarding')).toHaveAttribute('data-step', '2');
        });
      });
    }
  }
});

test.describe('v09 · R-03 选盲底部 / R-04 360×737 矮屏', () => {
  /** 手牌与吸底操作栏：cover = 最底手牌 bottom − 底栏 top（正 = 被遮像素） */
  const HAND_METRICS = `(() => {
    const b = (s) => document.querySelector(s)?.getBoundingClientRect();
    const c = [...document.querySelectorAll('[data-testid="hand"] .pcard')].map((e) => e.getBoundingClientRect());
    const tops = [...new Set(c.map((x) => Math.round(x.top)))];
    const bar = b('.round-bottom');
    const bot = Math.max(...c.map((x) => x.bottom));
    return { sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight, card: c[0] ? c[0].width + 'x' + c[0].height : '-', rows: tops.map((t) => c.filter((x) => Math.abs(x.top - t) < 2).length).join('+'), bar: Math.round(bar.top), barBottom: Math.round(bar.bottom), cover: +(bot - bar.top).toFixed(1), minHit: Math.min(...c.map((x) => Math.min(x.width, x.height))), sy: Math.round(scrollY) };
  })()`;
  type HandMetrics = { sh: number; sw: number; iw: number; ih: number; card: string; rows: string; bar: number; barBottom: number; cover: number; minHit: number; sy: number };
  const handMetrics = async (page: Page): Promise<HandMetrics> => (await page.evaluate(HAND_METRICS)) as HandMetrics;
  const fullRound = () => withHand(withInstruments(withJokers(freshRound(), [...FULL]), ['lone-star', 'twin-birth']), HAND);
  const partialRound = () => withHand(withInstruments(withJokers(freshRound(), FULL.slice(0, 3)), ['lone-star']), HAND);
  const bossFullRound = () => withInstruments(bossRound(undefined, [...FULL]), ['lone-star', 'twin-birth']);

  for (const locale of LOCALES) {
    for (const vp of VIEWPORTS) {
      test(`R-03 ${vp.w}×${vp.h} ${locale}：选盲页滚到底，星仪面板标题 / 卡片 / 名称完整在吸底「开始对局」栏上方；无横滚；底栏可操作`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await openWithSave(page, { ...freshRound(), phase: 'blind-select' });
        await page.getByTestId('continue-run').click();
        await page.getByTestId('blind-select-screen').waitFor();
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        await page.waitForTimeout(150);
        const m = await page.evaluate(() => {
          const r = (s: string) => { const el = document.querySelector(s); if (!el) return null; const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; };
          const inst = document.querySelector('[data-testid="instruments-panel"]')!;
          const heading = inst.querySelector('.small')!.getBoundingClientRect();
          const cards = Array.from(inst.querySelectorAll('.jcard, [data-testid^="instrument-"]')).map((e) => e.getBoundingClientRect());
          const names = Array.from(inst.querySelectorAll('strong, .jname')).map((e) => e.getBoundingClientRect());
          const bar = document.querySelector('.blind-actions')!.getBoundingClientRect();
          const start = document.querySelector('[data-testid="blind-start"]')!.getBoundingClientRect();
          return { panel: r('[data-testid="instruments-panel"]'), heading: { top: heading.top, bottom: heading.bottom }, cards: cards.map((c) => ({ top: c.top, bottom: c.bottom })), names: names.map((c) => ({ top: c.top, bottom: c.bottom })), barTop: bar.top, start: { top: start.top, bottom: start.bottom, h: start.height }, vh: innerHeight, sw: document.documentElement.scrollWidth, iw: innerWidth };
        });
        expect(m.sw, `${locale}: 无横向滚动`).toBeLessThanOrEqual(m.iw);
        expect(m.panel!.bottom, `${locale}: 星仪面板底边 ≤ 底栏顶`).toBeLessThanOrEqual(m.barTop + 0.5);
        expect(m.heading.bottom, `${locale}: 面板标题不被遮`).toBeLessThanOrEqual(m.barTop + 0.5);
        for (const [i, c] of m.cards.entries()) expect(c.bottom, `${locale}: 星仪卡 ${i} 不被遮`).toBeLessThanOrEqual(m.barTop + 0.5);
        for (const [i, n] of m.names.entries()) expect(n.bottom, `${locale}: 星仪名称 ${i} 不被遮`).toBeLessThanOrEqual(m.barTop + 0.5);
        // 底栏可操作、吸底、不跳动
        expect(m.start.bottom, `${locale}: 开始对局在视口内`).toBeLessThanOrEqual(m.vh + 0.5);
        expect(m.start.h, `${locale}: 开始对局 ≥44`).toBeGreaterThanOrEqual(44);
        await expect(page.getByTestId('blind-start')).toBeEnabled();
      });
    }
  }

  test('R-04 360×737 满配：可纵向滚动；初始至少第一排完整、第二排点数可见；滚到底两排完整在底栏上方、≥44、64×96；初始遮挡 ≤52px（基线 51.3）', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    for (const locale of LOCALES) {
      await setLocale(page, locale);
      await page.setViewportSize({ width: 360, height: 737 });
      await enter(page, fullRound());
      const a = await handMetrics(page);
      expect(a.sh, `${locale}: 页面可纵向滚动`).toBeGreaterThan(a.ih);
      expect(a.rows, `${locale}: 8 张 4+4`).toBe('4+4');
      expect(a.card, `${locale}: 牌面 64×96`).toBe('64x96');
      expect(a.sw, `${locale}: 无横滚`).toBeLessThanOrEqual(a.iw);
      // 初始：第一排完整（在底栏上方），第二排被底栏遮 ≤52
      const init = await page.evaluate(() => {
        const c = [...document.querySelectorAll('[data-testid="hand"] .pcard')].map((e) => e.getBoundingClientRect());
        const tops = [...new Set(c.map((x) => Math.round(x.top)))].sort((p, q) => p - q);
        const bar = document.querySelector('.round-bottom')!.getBoundingClientRect().top;
        const row1 = c.filter((x) => Math.abs(x.top - tops[0]!) < 2);
        const row2 = c.filter((x) => Math.abs(x.top - tops[1]!) < 2);
        // 第二排「点数 / 花色可见可操作」：牌的上半部分（rank 行 + 小花色，约 40px）在底栏之上
        const row2RankVisible = row2.every((x) => x.top + 40 <= bar);
        return { row1Clear: row1.every((x) => x.bottom <= bar + 0.5), row2RankVisible, bar, row2Top: Math.min(...row2.map((x) => x.top)), row2Bottom: Math.max(...row2.map((x) => x.bottom)) };
      });
      expect(init.row1Clear, `${locale}: 初始第一排完整`).toBe(true);
      expect(init.row2RankVisible, `${locale}: 初始第二排点数 / 花色可见`).toBe(true);
      expect(a.cover, `${locale}: 初始第二排被底栏遮挡 ≤52（基线 51.3）`).toBeLessThanOrEqual(52);
      expect(a.cover, `${locale}: 初始第二排确实部分在底栏下（页面可滚）`).toBeGreaterThan(0);
      // 矮屏把星仪面板标题与卡片并排（Gate 2 MUST-1：契符面板不并排、不缩卡）：卡片行可伸展、不得被压到 <44（铁匠原型初版压到 29px 被 ≥44 断言抓到）
      const cards = await page.evaluate(() => ({
        jokers: Array.from(document.querySelectorAll('.panel-jokers .jcard, .panel-jokers .jslot')).map((e) => e.getBoundingClientRect().height),
        instruments: Array.from(document.querySelectorAll('.panel-instruments .jcard, .panel-instruments .jslot')).map((e) => e.getBoundingClientRect().height),
        jokersVisible: Array.from(document.querySelectorAll('.panel-jokers .jname')).filter((e) => e.getBoundingClientRect().width > 0).length,
      }));
      expect(cards.jokers.length, `${locale}: 满配契符卡 5 张`).toBe(5);
      for (const [i, h] of cards.jokers.entries()) expect(h, `${locale}: 契符卡 ${i} 高 ≥44`).toBeGreaterThanOrEqual(44);
      for (const [i, h] of cards.instruments.entries()) expect(h, `${locale}: 星仪卡 ${i} 高 ≥44`).toBeGreaterThanOrEqual(44);
      expect(cards.jokersVisible, `${locale}: 契符名称仍显示`).toBe(5);
      // 滚到底：两排完整在底栏上方、命中区 ≥44
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(150);
      const z = await handMetrics(page);
      expect(z.cover, `${locale}: 滚到底无遮挡`).toBeLessThanOrEqual(0);
      expect(z.minHit, `${locale}: 命中区 ≥44`).toBeGreaterThanOrEqual(44);
      expect(z.card, `${locale}: 滚到底牌面仍 64×96`).toBe('64x96');
      await page.getByTestId('run-menu-open').click();
      await page.getByTestId('run-menu-back-title').click();
      await page.getByTestId('title-screen').waitFor();
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.getByTestId('title-screen').waitFor();
    }
  });

  test('R-04 360×737 空槽首屏完整（0 契符 0 星仪）；有契符或星仪（3+1）初始遮挡 ≤52px', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    await page.setViewportSize({ width: 360, height: 737 });
    await enter(page, withHand(freshRound(), HAND));
    let m = await handMetrics(page);
    expect(m.sh, '空槽：首屏完整 scrollHeight ≤ 737').toBeLessThanOrEqual(m.ih);
    expect(m.cover, '空槽：无遮挡').toBeLessThanOrEqual(0);
    expect(m.card, '空槽：牌面 64×96').toBe('64x96');
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-back-title').click();
    await page.getByTestId('title-screen').waitFor();
    await enter(page, partialRound());
    m = await handMetrics(page);
    expect(m.sh, '3+1：可滚动').toBeGreaterThan(m.ih);
    expect(m.cover, '3+1：初始遮挡 ≤52（基线 51.3）').toBeLessThanOrEqual(52);
    expect(m.sw, '3+1：无横滚').toBeLessThanOrEqual(m.iw);
  });

  test('R-04 360×800 满配（非 Boss）仍一屏；英文 Boss 局初始遮挡不高于基线（360×737 ≤74.5、360×800 ≤11.5）', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    // 360×800 满配（非 Boss）一屏，中英
    for (const locale of LOCALES) {
      await setLocale(page, locale);
      await page.setViewportSize({ width: 360, height: 800 });
      await enter(page, fullRound());
      const m = await handMetrics(page);
      expect(m.sh, `${locale} 360×800 满配：一屏 scrollHeight ≤ 800`).toBeLessThanOrEqual(m.ih);
      expect(m.cover, `${locale} 360×800 满配：无遮挡`).toBeLessThanOrEqual(0);
      await page.getByTestId('run-menu-open').click();
      await page.getByTestId('run-menu-back-title').click();
      await page.getByTestId('title-screen').waitFor();
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.getByTestId('title-screen').waitFor();
    }
    // 英文 Boss 局（标题折两行）：不高于基线
    await setLocale(page, 'en');
    for (const [w, h, base] of [[360, 737, 74.5], [360, 800, 11.5]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await enter(page, bossFullRound());
      const m = await handMetrics(page);
      expect(m.cover, `en Boss ${w}×${h}: 初始遮挡 ≤ 基线 ${base}`).toBeLessThanOrEqual(base);
      expect(m.card, `en Boss ${w}×${h}: 牌面 64×96`).toBe('64x96');
      expect(m.sw, `en Boss ${w}×${h}: 无横滚`).toBeLessThanOrEqual(m.iw);
      await page.getByTestId('run-menu-open').click();
      await page.getByTestId('run-menu-back-title').click();
      await page.getByTestId('title-screen').waitFor();
    }
  });
});

// ── Gate 2 修复（mobile-gate2-fixes）：铁匠评审发现的两处布局回归 + 五条没有断言的验收（MUST 3 / SHOULD 2）──
test.describe('v09 · Gate 2 修复：契符卡宽不缩 / 吸底栏位移 0 / 页脚不遮 / 按钮内边距 / 星券价格 / 无 scrollend 兜底', () => {
  /** 满配对局（5 契符 + 2 星仪 + 8 张） */
  const fullRound = () => withHand(withInstruments(withJokers(freshRound(), [...FULL]), ['lone-star', 'twin-birth']), HAND);
  /** 5 张契符时单卡宽的基线（铁匠 Gate 2 实测 63d85eb）：360 宽 60、390 宽 66、412 宽 68 */
  const JOKER_MIN_W: Record<number, number> = { 360: 60, 390: 66, 412: 68 };

  /** 吸底栏在滚动前 / 中 / 底三处的 top：sticky 底栏 bottom 应等于 .app 的 8px 内边距，滚到底自然停在流内位置时才不上跳 */
  async function barTopsAt(page: Page, sel: string): Promise<{ tops: number[]; bottoms: number[]; scrollable: boolean }> {
    const read = (): Promise<number> => page.evaluate((s) => Math.round(document.querySelector(s)!.getBoundingClientRect().top * 10) / 10, sel);
    const readB = (): Promise<number> => page.evaluate((s) => Math.round(document.querySelector(s)!.getBoundingClientRect().bottom * 10) / 10, sel);
    const scrollable = await page.evaluate(() => document.documentElement.scrollHeight > innerHeight);
    const tops: number[] = [];
    const bottoms: number[] = [];
    for (const pos of ['top', 'mid', 'bottom'] as const) {
      await page.evaluate((p) => {
        const max = document.documentElement.scrollHeight - innerHeight;
        scrollTo(0, p === 'top' ? 0 : p === 'mid' ? Math.floor(max / 2) : max);
      }, pos);
      await page.waitForTimeout(120);
      tops.push(await read());
      bottoms.push(await readB());
    }
    return { tops, bottoms, scrollable };
  }

  for (const locale of LOCALES) {
    for (const vp of VIEWPORTS) {
      test(`MUST-1 ${vp.w}×${vp.h} ${locale}：满配 5 张契符单卡宽 ≥${JOKER_MIN_W[vp.w]}（基线；矮屏只并排星仪面板、契符面板不并排不缩卡）；契符名称 ≤2 行；星仪卡高 ≥44`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await enter(page, fullRound());
        const m = await page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll('.panel-jokers .jcard'));
          const names = cards.map((c) => c.querySelector('.jname')).filter((n): n is Element => !!n);
          const lh = (el: Element): number => parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.2;
          return {
            jw: cards.map((c) => c.getBoundingClientRect().width),
            nameLines: names.map((n) => Math.round(n.getBoundingClientRect().height / lh(n))),
            nameText: names.map((n) => (n.textContent ?? '').replace(/\u00ad/g, '')),
            ih: Array.from(document.querySelectorAll('.panel-instruments .jcard')).map((c) => c.getBoundingClientRect().height),
            jokersPanelFlex: getComputedStyle(document.querySelector('.panel-jokers')!).display,
            instPanelFlex: getComputedStyle(document.querySelector('.panel-instruments')!).display,
          };
        });
        expect(m.jw.length, `${locale}: 满配契符卡 5 张`).toBe(5);
        for (const [i, w] of m.jw.entries()) expect(w, `${locale}: 契符卡 ${i}（${m.nameText[i]}）宽 ≥ ${JOKER_MIN_W[vp.w]}（基线）`).toBeGreaterThanOrEqual(JOKER_MIN_W[vp.w]!);
        for (const [i, n] of m.nameLines.entries()) expect(n, `${locale}: 契符 ${i}（${m.nameText[i]}）名称行数 ≤2`).toBeLessThanOrEqual(2);
        // 矮屏只并排星仪：星仪面板 flex 横排，契符面板保持纵向
        expect(m.instPanelFlex, `${locale}: 矮屏星仪面板并排（flex）`).toBe('flex');
        expect(m.jokersPanelFlex, `${locale}: 矮屏契符面板不并排（非 flex）`).not.toBe('flex');
        for (const [i, h] of m.ih.entries()) expect(h, `${locale}: 星仪卡 ${i} 高 ≥44`).toBeGreaterThanOrEqual(44);
      });

      test(`MUST-2 ${vp.w}×${vp.h} ${locale}：选盲 / 商店吸底栏在滚动前 / 中 / 底位置相同（位移 0），贴 .app 8px 内边距`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        // 选盲：满配（5 契符 + 2 星仪）让页面可滚；阶段停在选盲（与 R-03 用例同口径）
        const blindFull = { ...withInstruments(withJokers(freshRound(), [...FULL]), ['lone-star', 'twin-birth']), phase: 'blind-select' as const };
        await openWithSave(page, blindFull);
        await page.getByTestId('continue-run').click();
        await page.getByTestId('blind-select-screen').waitFor();
        const blind = await barTopsAt(page, '.blind-actions');
        expect(blind.scrollable, `${locale}: 选盲满配页面可滚（位移可测）`).toBe(true);
        // 位移 0：容差 1px（滚到底 scrollY 取整带来的亚像素差；bottom:0 时会差 8px）
        for (const [i, t] of blind.tops.entries()) expect(Math.abs(t - blind.tops[0]!), `${locale}: 选盲底栏 top 在滚动${['前', '中', '底'][i]}位移 ≤1px（${JSON.stringify(blind.tops)}）`).toBeLessThanOrEqual(1);
        for (const [i, b] of blind.bottoms.entries()) expect(Math.abs(b - (vp.h - 8)), `${locale}: 选盲底栏 bottom 在滚动${['前', '中', '底'][i]}= 视口高 − 8（.app 内边距）`).toBeLessThanOrEqual(1);
        // 商店：2 商品 + 2 星匣 + 星券
        await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'oracle', consumableId: 'forge-star' }], [{ type: 'joker', size: 'small' }, { type: 'oracle', size: 'small' }]));
        await page.getByTestId('continue-run').click();
        await page.getByTestId('shop-screen').waitFor();
        const shop = await barTopsAt(page, '.shop-actions');
        expect(shop.scrollable, `${locale}: 商店页面可滚（位移可测）`).toBe(true);
        for (const [i, t] of shop.tops.entries()) expect(Math.abs(t - shop.tops[0]!), `${locale}: 商店底栏 top 在滚动${['前', '中', '底'][i]}位移 ≤1px（${JSON.stringify(shop.tops)}）`).toBeLessThanOrEqual(1);
        for (const [i, b] of shop.bottoms.entries()) expect(Math.abs(b - (vp.h - 8)), `${locale}: 商店底栏 bottom 在滚动${['前', '中', '底'][i]}= 视口高 − 8（.app 内边距）`).toBeLessThanOrEqual(1);
      });
    }
  }

  for (const locale of LOCALES) {
    for (const vp of VIEWPORTS) {
      test(`MUST-3 ${vp.w}×${vp.h} ${locale}：商店滚到底页脚 / 最后一项底边 ≤ 底栏顶；底栏按钮左右内边距 ≥8；星券卡价格只一处、按钮只写购买、aria 含价格`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile');
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'oracle', consumableId: 'forge-star' }], [{ type: 'joker', size: 'small' }, { type: 'oracle', size: 'small' }]));
        await page.getByTestId('continue-run').click();
        await page.getByTestId('shop-screen').waitFor();
        // ① 滚到底：页脚与主区最后一块（持有星仪）的底边都在吸底栏顶之上（底栏改回 fixed 会盖住页脚 74px）
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        await page.waitForTimeout(150);
        const z = await page.evaluate(() => {
          const b = (s: string) => { const r = document.querySelector(s)!.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; };
          return { bar: b('.shop-actions'), footer: b('.shop-footer'), ownedJokers: b('[data-testid="owned-jokers"]'), instruments: b('.shop-owned .panel-instruments'), barPos: getComputedStyle(document.querySelector('.shop-actions')!).position, atBottom: Math.abs(scrollY - (document.documentElement.scrollHeight - innerHeight)) < 2 };
        });
        expect(z.atBottom, `${locale}: 已滚到底`).toBe(true);
        expect(z.footer.bottom, `${locale}: 滚到底页脚底边 ≤ 底栏顶`).toBeLessThanOrEqual(z.bar.top + 0.5);
        expect(z.instruments.bottom, `${locale}: 滚到底最后一项（持有星仪）底边 ≤ 底栏顶`).toBeLessThanOrEqual(z.bar.top + 0.5);
        expect(z.ownedJokers.bottom, `${locale}: 滚到底持有契符底边 ≤ 底栏顶`).toBeLessThanOrEqual(z.bar.top + 0.5);
        expect(z.footer.top, `${locale}: 滚到底页脚完整在视口内`).toBeGreaterThanOrEqual(0);
        expect(z.barPos, `${locale}: 底栏 sticky 占真实高度`).toBe('sticky');
        // ② 底栏按钮左右内边距 ≥8（压到 4px 会红）；对局选盲底栏同样
        const pads = await page.evaluate(() => Array.from(document.querySelectorAll('.shop-actions .btn')).map((el) => { const cs = getComputedStyle(el); return { id: el.getAttribute('data-testid') ?? el.className, l: parseFloat(cs.paddingLeft), r: parseFloat(cs.paddingRight) }; }));
        expect(pads.length).toBeGreaterThanOrEqual(3);
        for (const p of pads) {
          expect(p.l, `${locale}: ${p.id} 左内边距 ≥8`).toBeGreaterThanOrEqual(8);
          expect(p.r, `${locale}: ${p.id} 右内边距 ≥8`).toBeGreaterThanOrEqual(8);
        }
        await openWithSave(page, { ...freshRound(), phase: 'blind-select' });
        await page.getByTestId('continue-run').click();
        await page.getByTestId('blind-select-screen').waitFor();
        const bpads = await page.evaluate(() => Array.from(document.querySelectorAll('.blind-actions .btn')).map((el) => { const cs = getComputedStyle(el); return { id: el.getAttribute('data-testid') ?? el.className, l: parseFloat(cs.paddingLeft), r: parseFloat(cs.paddingRight) }; }));
        expect(bpads.length).toBeGreaterThanOrEqual(1);
        for (const p of bpads) {
          expect(p.l, `${locale}: 选盲 ${p.id} 左内边距 ≥8`).toBeGreaterThanOrEqual(8);
          expect(p.r, `${locale}: 选盲 ${p.id} 右内边距 ≥8`).toBeGreaterThanOrEqual(8);
        }
        // ③ 星券卡：价格只出现一处（价格行）、按钮只写「购买 / Buy」、aria 含价格
        await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'oracle', consumableId: 'forge-star' }], [{ type: 'joker', size: 'small' }, { type: 'oracle', size: 'small' }]));
        await page.getByTestId('continue-run').click();
        await page.getByTestId('shop-screen').waitFor();
        const buy = locale === 'en' ? 'Buy' : '购买';
        await expect(page.getByTestId('voucher-offer'), `${locale}: 有待售星券`).toBeVisible();
        const vPrice = (await page.getByTestId('voucher-price').innerText()).trim();
        expect(vPrice, `${locale}: 星券价格行`).toMatch(/^\$\d+$/);
        await expect(page.getByTestId('voucher-buy'), `${locale}: 星券按钮只写购买`).toHaveText(buy);
        expect(await page.getByTestId('voucher-buy').getAttribute('aria-label'), `${locale}: 星券 aria 含价格`).toContain(vPrice);
        const vCardText = await page.getByTestId('voucher-offer').innerText();
        expect(vCardText.split(vPrice).length - 1, `${locale}: 星券卡内价格只出现一处`).toBe(1);
        expect(vCardText, `${locale}: 星券卡内按钮文案不带价格`).not.toMatch(new RegExp(`${buy}\\s*\\$\\d+`));
      });
    }
  }
});
