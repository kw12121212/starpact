// [req:player-experience#v08-mobile-layout-and-controls]
// [req:player-experience#v05-ux-polish-help-and-onboarding] [req:player-experience#v08-help-onboarding-and-feedback]
// v0.8-player-experience-and-mobile-layout · 任务 1：手机端布局与按钮修复的真实几何验证（铁匠 v0.7.0 试玩报告 V8-01…V8-34）。
// 单测（tests/unit/v08Layout.test.ts）守的是「规则 / 结构存在」；这里在 390×844、360×800、1280×800 与中英下量宽高、溢出、遮挡、对比度。
// V8-01（旧 WebView 91 的 dvh 回退）无法在现代 Chromium 复现：这里只验现代内核下底栏贴底且出牌前后不跳，回退写法由单测守卫。
// fix-v08-reverify：铁匠 v0.8.0 RC 复验（qa/starpact-v08-player-reverify/REVERIFY-REPORT.md）N-01 / N-02 / N-03 / N-04 / N-06 的真实几何。
import { expect, test, type Page } from '@playwright/test';
import { newRun } from '../../src/engine/run';
import { HAND, bossRound, cardEl, expectNoHorizontalOverflow, expectTapTargets, freshRound, nearlyDefeated, openWithSave, openWithSettings, shopState, shopWith, startNewRun, withHand, withJokers } from './helpers';

type Box = { x: number; y: number; w: number; h: number };
const FULL = ['stardust', 'gravel', 'twin-star', 'tri-glow', 'prism'] as const;
/** 铁匠复验用的 5 张契符（含 360 英文放不下的长名 Even Cadence） */
const CADENCE_FIVE = ['short-chapter', 'star-interest', 'eclipse', 'even-cadence', 'ember-heart'] as const;
/** 终局页用的 5 张契符：对「单出一张 2」完全不加筹码 / 倍率（否则差一手就败的局面会被打成过关，进不了终局页），且都是中文短名（N-02 的竖条正是短名被压扁） */
const END_FIVE = ['coffer', 'hoard', 'star-interest', 'byway', 'flower-vase'] as const;
const HAND11 = `${HAND} 7-spades 8-hearts A-spades`;
const FOUR = '5-clubs 5-diamonds 5-spades 5-hearts 9-clubs 2-clubs J-diamonds 3-hearts';
const mobile = (name: string) => name !== 'mobile';
const viewport = (page: Page, width: number, height: number) => page.setViewportSize({ width, height });

async function enter(page: Page, run: ReturnType<typeof freshRound>, screen = 'round-screen'): Promise<void> {
  await openWithSave(page, run);
  await page.getByTestId('continue-run').click();
  await page.getByTestId(screen).waitFor();
}

async function box(page: Page, selector: string): Promise<Box | null> {
  return page.locator(selector).first().evaluate((el): Box | null => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
}

async function boxes(page: Page, selector: string): Promise<Box[]> {
  return page.locator(selector).evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }));
}

const rowTops = (bs: Box[]): number[] => [...new Set(bs.map((b) => Math.round(b.y / 4) * 4))];

test.describe('v0.8 · 对局页按钮与布局', () => {
  test('V8-03：选中后出牌按钮（Play）文字完整居中；底栏恰是出牌 / 弃牌 / 排序三个等宽等高按钮；「×」在手牌工具行紧挨已选计数且 ≥44', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await enter(page, withHand(freshRound(), HAND));
    await page.locator('[data-testid="hand"] [data-face="5-clubs"]').click();
    await page.getByTestId('clear-selection').waitFor();
    const play = await box(page, '[data-testid="play-hand"]');
    const fits = await page.getByTestId('play-hand').evaluate((el) => el.scrollWidth <= el.clientWidth);
    expect(fits, 'Play 文字不溢出（v0.9 定稿 Play）').toBe(true);
    expect(play!.w, '选中后主按钮宽度不被挤窄').toBeGreaterThanOrEqual(100);
    const btns = await boxes(page, '.actions .btn');
    expect(btns, '底栏只有三个按钮').toHaveLength(3);
    for (const b of btns) {
      expect(Math.abs(b.w - btns[0]!.w), '三按钮等宽').toBeLessThanOrEqual(1);
      expect(Math.abs(b.h - btns[0]!.h), '三按钮等高').toBeLessThanOrEqual(1);
      expect(b.w).toBeGreaterThanOrEqual(44);
      expect(b.h).toBeGreaterThanOrEqual(44);
    }
    const clear = await box(page, '[data-testid="clear-selection"]');
    const count = await box(page, '[data-testid="selected-count"]');
    const tools = await box(page, '.hand-tools');
    expect(clear!.w).toBeGreaterThanOrEqual(44);
    expect(clear!.h).toBeGreaterThanOrEqual(44);
    expect(Math.abs(clear!.y + clear!.h / 2 - (count!.y + count!.h / 2)), '「×」与已选计数同一行').toBeLessThanOrEqual(2);
    expect(clear!.x, '「×」在已选计数右侧').toBeGreaterThan(count!.x + count!.w - 1);
    expect(clear!.y, '「×」在手牌工具行内').toBeGreaterThanOrEqual(tools!.y - 1);
    expect(clear!.y + clear!.h, '「×」在手牌工具行内').toBeLessThanOrEqual(tools!.y + tools!.h + 1);
    expect(await page.locator('.actions [data-testid="clear-selection"]').count(), '底栏里不再有「×」').toBe(0);
  });

  test('V8-12：工具行与首排手牌间距 ≥12px；选中上移后仍不压按钮', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await enter(page, withHand(freshRound(), HAND));
    const gapBefore = await page.evaluate(() => {
      const tools = document.querySelector('.hand-tools')!.getBoundingClientRect();
      const first = Math.min(...Array.from(document.querySelectorAll('[data-testid="hand"] .pcard')).map((c) => c.getBoundingClientRect().top));
      return first - tools.bottom;
    });
    expect(gapBefore, '工具按钮离首排手牌 ≥12px').toBeGreaterThanOrEqual(12);
    await page.locator('[data-testid="hand"] [data-face="5-clubs"]').click();
    const gapAfter = await page.evaluate(() => {
      const tools = document.querySelector('.hand-tools')!.getBoundingClientRect();
      const first = Math.min(...Array.from(document.querySelectorAll('[data-testid="hand"] .pcard')).map((c) => c.getBoundingClientRect().top));
      return first - tools.bottom;
    });
    expect(gapAfter, '选中上移 5px 后牌仍不覆盖工具按钮').toBeGreaterThanOrEqual(0);
  });

  test('V8-01（现代内核）：底栏吸底，出牌计分前后位置不跳', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await enter(page, withHand(freshRound(), HAND));
    const before = await box(page, '.round-bottom');
    const vh = page.viewportSize()!.height;
    expect(vh - (before!.y + before!.h), '底栏贴屏底（≤12px）').toBeLessThanOrEqual(12);
    await page.locator('[data-testid="hand"] [data-face="5-clubs"]').click();
    await page.locator('[data-testid="hand"] [data-face="5-diamonds"]').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-banner').or(page.locator('[data-testid="last-score"]')).first().waitFor();
    await page.waitForFunction(() => document.querySelector('[data-testid="round-screen"]')?.getAttribute('data-stage') !== 'animating');
    const after = await box(page, '.round-bottom');
    expect(Math.abs(after!.y - before!.y), '出牌后底栏位移为 0（±1）').toBeLessThanOrEqual(1);
  });

  test('V8-23：Lv 标签不被长牌型名拉宽（英文 Four of a Kind）', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await enter(page, withHand(freshRound(), FOUR));
    for (const f of ['5-clubs', '5-diamonds', '5-spades', '5-hearts']) await page.locator(`[data-testid="hand"] [data-face="${f}"]`).click();
    const lv = await box(page, '[data-testid="hand-level"]');
    const name = await box(page, '[data-testid="hand-type"]');
    expect(lv, '选中后有 Lv 标签').not.toBeNull();
    expect(lv!.w, 'Lv 标签只有自身宽度').toBeLessThanOrEqual(64);
    expect(name!.w, '牌型名比 Lv 标签宽（确实是被拉宽的场景）').toBeGreaterThan(lv!.w);
  });

  test('V8-34：360 英文工具行「Deck 44 / 52」不折行', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await viewport(page, 360, 800);
    await enter(page, withHand(freshRound(), HAND));
    const deck = await box(page, '[data-testid="deck-count"]');
    const handCount = await box(page, '[data-testid="hand-count"]');
    expect(deck!.h, 'Deck 计数一行高').toBeLessThanOrEqual(24);
    expect(handCount!.h, '手牌计数一行高').toBeLessThanOrEqual(24);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '无横向溢出').toBe(true);
  });

  test('V8-17：360 英文 11 张手牌两排放下，全部可见、≥44 可点、无重叠', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await viewport(page, 360, 800);
    await enter(page, withHand(freshRound(), HAND11));
    const bs = await boxes(page, '[data-testid="hand"] .pcard');
    expect(bs).toHaveLength(11);
    expect(rowTops(bs).length, '两排（不再有第三排）').toBeLessThanOrEqual(2);
    const vw = page.viewportSize()!.width;
    for (const b of bs) {
      expect(b.w, '可点宽 ≥44').toBeGreaterThanOrEqual(44);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w, '不超出视口').toBeLessThanOrEqual(vw + 0.5);
    }
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i]!, b = bs[j]!;
      const ov = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      expect(ov, `牌 ${i}/${j} 不相交`).toBe(0);
    }
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const end = await page.evaluate(() => ({ hand: document.querySelector('[data-testid="hand"]')!.getBoundingClientRect().bottom, bar: document.querySelector('.round-bottom')!.getBoundingClientRect().top, vh: innerHeight }));
    expect(end.hand, '滚到底手牌不被底栏遮挡').toBeLessThanOrEqual(end.bar + 0.5);
    expect(end.bar, '底栏可见').toBeLessThan(end.vh);
  });

  test('V8-19 / V8-20：满槽 5 个契符同排等宽（390 与 360 英文都不换行、不被裁）', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    for (const width of [390, 360]) {
      await viewport(page, width, 844);
      await enter(page, withJokers(withHand(freshRound(), HAND), [...FULL]));
      // 只量契符行（星仪行也用 .joker-row 类，另一排）
      const slots = await boxes(page, '.panel-jokers .joker-row .jcard, .panel-jokers .joker-row .jslot');
      expect(slots.length, '5 个契符 + 空槽').toBeGreaterThanOrEqual(5);
      expect(rowTops(slots).length, `${width}: 同一排`).toBe(1);
      for (const s of slots) {
        expect(Math.abs(s.w - slots[0]!.w), `${width}: 等宽`).toBeLessThanOrEqual(1);
        expect(s.x, `${width}: 不出左边界`).toBeGreaterThanOrEqual(0);
        expect(s.x + s.w, `${width}: 右侧不被裁`).toBeLessThanOrEqual(width + 0.5);
      }
    }
  });

  test('V8-18：360 英文 Boss 局底注「1 / 8」不竖折', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await viewport(page, 360, 800);
    await enter(page, bossRound('mind-read'));
    const ante = await box(page, '[data-testid="ante"]');
    expect(ante!.h, '底注一行高').toBeLessThanOrEqual(24);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '无横向溢出').toBe(true);
  });
});

test.describe('v0.8 · 选盲页 / 商店 / 标题页 / 设置', () => {
  test('V8-13 / V8-32：星签说明占满宽度，跳过按钮在说明下方整行；进入确认态时按钮留在原位', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    for (const width of [390, 360]) {
      await viewport(page, width, 844);
      // newRun 的初始状态就是选盲页（当前星签待领取、可跳过）；freshRound 已 selectBlind（星签已失效）
      await enter(page, { ...newRun('E2ESEED'), phase: 'blind-select' }, 'blind-select-screen');
      const desc = await box(page, '[data-testid="skip-tag-0"] .desc');
      const row = await box(page, '[data-testid="skip-tag-0"]');
      const art = await box(page, '[data-testid="tag-art-0"]');
      const btn = await box(page, '[data-testid="skip-blind"]');
      // 说明占满星签图右侧的整段宽度（原先右侧还有一列跳过按钮，把它挤成 6–8 行窄条）
      expect(desc!.w, `${width}: 说明占满星签图右侧的宽度`).toBeGreaterThanOrEqual(row!.w - art!.w - 32);
      expect(desc!.h, `${width}: 说明不再折成窄条（≤3 行）`).toBeLessThanOrEqual(3 * 20);
      expect(btn!.y, `${width}: 跳过按钮在说明下方`).toBeGreaterThanOrEqual(desc!.y + desc!.h);
      expect(btn!.x, `${width}: 按钮独占整行`).toBeLessThanOrEqual(row!.x + 12);
      await page.getByTestId('skip-blind').click();
      await page.getByTestId('skip-cancel').waitFor();
      const btn2 = await box(page, '[data-testid="skip-blind"]');
      expect(Math.abs(btn2!.y - btn!.y), `${width}: 确认态按钮原位（y 不变）`).toBeLessThanOrEqual(1);
      expect(Math.abs(btn2!.x - btn!.x), `${width}: 确认态按钮原位（x 不变）`).toBeLessThanOrEqual(1);
      await page.getByTestId('skip-cancel').click();
      expect(await page.getByTestId('skip-cancel').count(), '取消恢复原状').toBe(0);
    }
  });

  test('V8-31：选盲预览统计（手牌上限 / 出牌 / 弃牌）压成一行', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await enter(page, { ...newRun('E2ESEED'), phase: 'blind-select' }, 'blind-select-screen');
    const dts = await boxes(page, '[data-testid="round-preview"] dt');
    expect(dts).toHaveLength(3);
    expect(new Set(dts.map((d) => Math.round(d.y))).size, '三组同排').toBe(1);
    const panel = await box(page, '[data-testid="round-preview"]');
    expect(panel!.h, '预览面板高度收紧').toBeLessThanOrEqual(90);
  });

  test('V8-05：商店底栏三个按钮等高、不折行（英文 390 / 360）', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    for (const width of [390, 360]) {
      await viewport(page, width, 844);
      await enter(page, shopState(20), 'shop-screen');
      const btns = await boxes(page, '.shop-actions .btn');
      expect(btns.length).toBeGreaterThanOrEqual(3);
      for (const b of btns) {
        expect(Math.abs(b.h - btns[0]!.h), `${width}: 同一行按钮等高`).toBeLessThanOrEqual(1);
        expect(b.h, `${width}: 不折行（≤ 50px 高）`).toBeLessThanOrEqual(50);
        expect(b.h).toBeGreaterThanOrEqual(44);
        expect(b.x + b.w, `${width}: 不出屏`).toBeLessThanOrEqual(width + 0.5);
      }
    }
  });

  test('V8-28：已售商品没有压卡片顶边的浮标，只留按钮状态', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await enter(page, shopWith([{ kind: 'joker', jokerId: 'stardust', sold: true }, { kind: 'joker', jokerId: 'gravel' }], []), 'shop-screen');
    expect(await page.locator('.sold-tag').count(), '没有已售出浮标').toBe(0);
    await expect(page.getByTestId('shop-slot-0')).toHaveAttribute('data-sold', 'true');
    await expect(page.getByTestId('shop-buy-0')).toBeDisabled();
    await expect(page.getByTestId('shop-slot-1')).toHaveAttribute('data-sold', 'false');
  });

  test('V8-11：商店滚到底后离开，选盲页回到顶部、当前盲注标题可见', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await enter(page, shopState(20), 'shop-screen');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    expect(await page.evaluate(() => window.scrollY), '前置：商店已滚动').toBeGreaterThan(0);
    await page.getByTestId('leave-shop').click();
    await page.getByTestId('blind-select-screen').waitFor();
    expect(await page.evaluate(() => window.scrollY), '离开商店后 scrollTop=0').toBe(0);
    const title = await box(page, '[data-testid="blind-name"]');
    expect(title!.y, '当前盲注标题在首屏').toBeGreaterThanOrEqual(0);
    expect(title!.y).toBeLessThanOrEqual(page.viewportSize()!.height);
  });

  test('V8-06：标题页底部四个入口 2×2 等宽等高、不折行、不出屏、文字不截断（中英）', async ({ page }, testInfo) => {
    for (const width of testInfo.project.name === 'desktop' ? [1280] : [390, 360]) {
      await viewport(page, width, testInfo.project.name === 'desktop' ? 800 : 844);
      await page.goto('/');
      await page.getByTestId('title-screen').waitFor();
      const ids = ['export-save', 'import-save', 'help-open', 'settings-open'];
      const bs = [];
      for (const id of ids) bs.push(await box(page, `[data-testid="${id}"]`));
      for (const b of bs) {
        expect(Math.abs(b!.h - bs[0]!.h), `${width}: 等高`).toBeLessThanOrEqual(1);
        expect(b!.h, `${width}: 不折行`).toBeLessThanOrEqual(50);
        expect(b!.h).toBeGreaterThanOrEqual(44);
        expect(b!.x + b!.w, `${width}: 不出屏`).toBeLessThanOrEqual(width + 0.5);
        const clipped = await page.getByTestId(ids[bs.indexOf(b)]!).evaluate((el) => el.scrollWidth > el.clientWidth + 1);
        expect(clipped, `${width}: 文字不截断`).toBe(false);
      }
      // 2×2（标题菜单任何视口都是 360px 宽）：同一列等宽、两行
      expect(Math.abs(bs[0]!.w - bs[2]!.w), `${width}: 同列等宽`).toBeLessThanOrEqual(1);
      expect(Math.abs(bs[1]!.w - bs[3]!.w), `${width}: 同列等宽`).toBeLessThanOrEqual(1);
      expect(Math.abs(bs[0]!.w - bs[1]!.w), `${width}: 两列等宽`).toBeLessThanOrEqual(1);
      expect(new Set(bs.map((b) => Math.round(b!.y))).size, `${width}: 两行`).toBe(2);
    }
  });

  test('V8-04：英文设置弹层 BGM / 音效两条滑杆对齐且都在弹层 / 屏幕内（390 / 360）', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    for (const width of [390, 360]) {
      await viewport(page, width, 844);
      await page.goto('/');
      await page.getByTestId('settings-open').click();
      await page.getByTestId('settings-dialog').waitFor();
      const bgm = await box(page, '[data-testid="bgm-volume"]');
      const sfx = await box(page, '[data-testid="sfx-volume"]');
      const modal = await box(page, '[data-testid="settings-dialog"] .modal');
      expect(Math.abs(bgm!.x - sfx!.x), `${width}: 两条滑杆起点对齐`).toBeLessThanOrEqual(1);
      expect(bgm!.x + bgm!.w, `${width}: 滑杆不出弹层`).toBeLessThanOrEqual(modal!.x + modal!.w);
      expect(bgm!.x + bgm!.w, `${width}: 滑杆不出屏幕`).toBeLessThanOrEqual(width);
      expect(bgm!.w, `${width}: 滑杆仍可拖`).toBeGreaterThanOrEqual(80);
    }
  });
});

test.describe('v0.8 · 帮助示例', () => {
  test('V8-02 / V8-26：花色图标与文字同高（≤20px）、四种花色对比 ≥4.5:1、「示例」标签不竖断', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('help-open').click();
    await page.getByTestId('help-dialog').waitFor();
    await page.evaluate(() => document.querySelectorAll('details.help-ex').forEach((d) => d.setAttribute('open', '')));
    const glyphs = page.locator('.help-ex .suit-glyph, .help-example .suit-glyph');
    const n = await glyphs.count();
    expect(n, '有花色图标').toBeGreaterThan(10);
    const sizes = await glyphs.evaluateAll((els) => els.map((el) => ({ w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height })));
    for (const s of sizes) {
      expect(s.w, '图标宽 ≤20').toBeLessThanOrEqual(20);
      expect(s.w, '图标不是 0').toBeGreaterThanOrEqual(8);
      expect(s.h, '图标高 ≤20').toBeLessThanOrEqual(20);
    }
    // 四种花色的计算色对示例底色的对比度
    const ratios = await page.evaluate(() => {
      const parse = (c: string): [number, number, number] | null => {
        const m = c.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const [r, g, b] = m[1]!.split(',').map((x) => parseFloat(x));
        return [r!, g!, b!];
      };
      const lum = ([r, g, b]: [number, number, number]) => {
        const f = (v: number) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      // 示例底：.help-ex 的 rgba 叠在弹层 --ink-2 上
      const ex = document.querySelector('.help-ex')!;
      const exBg = parse(getComputedStyle(ex).backgroundColor)!;
      const modalBg = parse(getComputedStyle(document.querySelector('[data-testid="help-dialog"] .modal')!).backgroundColor)!;
      const bg: [number, number, number] = [exBg[0], exBg[1], exBg[2]];
      const out: Record<string, number> = {};
      for (const suit of ['spades', 'hearts', 'diamonds', 'clubs']) {
        const el = ex.querySelector(`.suit-glyph.suit-${suit}`) ?? document.querySelector(`.help-ex .suit-glyph.suit-${suit}`);
        if (!el) continue;
        const fg = parse(getComputedStyle(el).color)!;
        const l1 = lum(fg);
        const l2 = lum(bg);
        out[suit] = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }
      void modalBg;
      return out;
    });
    for (const [suit, ratio] of Object.entries(ratios)) expect(ratio, `${suit} 对比度 ≥4.5`).toBeGreaterThanOrEqual(4.5);
    expect(Object.keys(ratios).length, '四种花色都量到').toBe(4);
    const labels = await boxes(page, '.help-example-label');
    expect(labels.length).toBeGreaterThan(0);
    for (const l of labels) {
      expect(l.h, '「示例 / Example」标签不竖断').toBeLessThanOrEqual(24);
      expect(l.w, '「示例」两字至少 24px 宽（竖断时只有 12px）').toBeGreaterThanOrEqual(23);
    }
  });
});

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

test.describe('fix-v08-reverify · 铁匠 v0.8.0 RC 复验（N-01 / N-02 / N-03 / N-04 / N-06）', () => {
  test('N-01：首次引导 4 步，面板始终完整在视口内、不遮挡目标；目标可见且不被吸底操作栏盖住（360 / 390 / 412 × 中英）', async ({ browser }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    const targets = ['blind-info', 'skip-tag-panel', 'owned-jokers', 'blind-start'];
    for (const locale of ['zh-CN', 'en'] as const) {
      for (const [width, height] of [
        [360, 800],
        [390, 844],
        [412, 843],
      ] as const) {
        // 每组都是一个全新玩家：新开上下文（沿用本项目的触控 / 移动端设置），不带上一组的存档与设置
        // （在页面里清 localStorage 不够：上一局会在页面卸载时把存档写回去，「新游戏」就先弹覆盖确认，而有存档时不布置引导）
        const use = testInfo.project.use;
        const context = await browser.newContext({
          viewport: { width, height },
          hasTouch: use.hasTouch ?? false,
          isMobile: use.isMobile ?? false,
          deviceScaleFactor: use.deviceScaleFactor ?? 1,
        });
        const page = await context.newPage();
        try {
          await openWithSettings(page, { locale, onboardingSeen: false });
          await page.getByTestId('title-screen').waitFor();
          await startNewRun(page);
          const guide = page.getByTestId('onboarding');
          await guide.waitFor();
          for (let i = 0; i < 4; i++) {
            await expect(guide).toHaveAttribute('data-step', String(i + 1));
            const label = `${locale} ${width}×${height} 第 ${i + 1} 步`;
            // 面板换位 + 平滑滚动需要一点时间：轮询到「面板在视口内、不遮挡目标、目标可见且不被底栏盖」为止
            await expect
              .poll(
                async () => {
                  const g = await box(page, '.onboarding-panel');
                  const t = await box(page, `[data-testid="${targets[i]!}"]`);
                  if (!g || !t) return 'missing';
                  if (g.y < -0.5) return `面板跑到视口上方（top ${g.y.toFixed(1)}）`;
                  if (g.y + g.h > height + 0.5) return `面板跑到视口下方（bottom ${(g.y + g.h).toFixed(1)}）`;
                  if (overlaps(g, t)) return `面板遮挡 ${targets[i]}`;
                  if (t.y < -0.5) return `目标在视口上方（${t.y.toFixed(1)}）`;
                  if (t.y + t.h > height + 1) return '目标在视口下方';
                  // 「开始对局」自己就在吸底操作栏里；其余目标不得被底栏盖住
                  const bar = await box(page, '.blind-actions');
                  if (bar && targets[i] !== 'blind-start' && overlaps(t, bar)) return `目标被吸底操作栏盖住（${targets[i]}）`;
                  return 'ok';
                },
                { timeout: 5000, message: `${label}：面板在视口内、不遮挡目标、目标可见且不被底栏盖` },
              )
              .toBe('ok');
            if (i < 3) await page.getByTestId('onboarding-next').click();
          }
        } finally {
          await context.close();
        }
      }
    }
  });

  test('N-02：中文手机终局页 5 个契符等分同排、单张 ≥60px、名字横排（390 / 360）', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    for (const width of [390, 360]) {
      await viewport(page, width, 844);
      await openWithSave(page, withJokers(nearlyDefeated(), [...END_FIVE]));
      await page.getByTestId('continue-run').click();
      await page.getByTestId('round-screen').waitFor();
      await cardEl(page, '2-clubs').click();
      await page.getByTestId('play-hand').click();
      await page.getByTestId('outcome-continue').click();
      await page.getByTestId('run-end').waitFor();
      const cards = await boxes(page, '[data-testid="run-end-jokers"] .jcard');
      expect(cards, `${width}: 终局页 5 张契符`).toHaveLength(5);
      expect(rowTops(cards).length, `${width}: 同一排`).toBe(1);
      for (const c of cards) {
        // 390 下 5 张各约 63px；360 下可用宽度小、等分约 57px（竖条时只有 ~30px）
        expect(c.w, `${width}: 单张按可用宽度等分（不再挤成 30px 竖条）`).toBeGreaterThanOrEqual(width === 360 ? 56 : 60);
        expect(Math.abs(c.w - cards[0]!.w), `${width}: 等宽`).toBeLessThanOrEqual(1);
        expect(c.x + c.w, `${width}: 不出屏`).toBeLessThanOrEqual(width + 0.5);
      }
      // 名字横排：名字条至少两个汉字宽（竖条时一行只有一个字）
      const names = await page.locator('[data-testid="run-end-jokers"] .jname').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
      for (const w of names) expect(w, `${width}: 名字横排`).toBeGreaterThanOrEqual(24);
    }
  });

  test('N-03 / N-04：360 英文 11 张手牌两排时，首次对局提示在手牌上方的提示行里、不压任何一张牌', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await viewport(page, 360, 800);
    await openWithSettings(page, { locale: 'en' });
    await enter(page, withHand(freshRound(), HAND11));
    const tip = page.getByTestId('first-hand-tip');
    await expect(tip).toBeVisible();
    const tb = (await box(page, '[data-testid="first-hand-tip"]'))!;
    const cards = await boxes(page, '[data-testid="hand"] .pcard');
    expect(cards.length, '前置：11 张两排').toBe(11);
    expect(rowTops(cards).length, '前置：两排').toBe(2);
    for (const c of cards) expect(overlaps(tb, c), `提示条不压手牌（${c.x.toFixed(0)},${c.y.toFixed(0)}）`).toBe(false);
  });

  test('N-06：360 英文 5 契符（含 Even Cadence）名字不超出卡片、不硬断', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await viewport(page, 360, 800);
    await openWithSettings(page, { locale: 'en' });
    await enter(page, withJokers(newRun('E2ESEED'), [...CADENCE_FIVE]), 'blind-select-screen');
    const geo = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('.panel-jokers .jcard')).map((card) => {
        const name = card.querySelector<HTMLElement>('.jname')!;
        const range = document.createRange();
        range.selectNodeContents(name);
        const text = range.getBoundingClientRect();
        const c = card.getBoundingClientRect();
        return { id: card.dataset.testid ?? '', text: (name.textContent ?? '').replace(/\u00AD/g, '').replace(/\s+/g, ' ').trim(), overRight: text.right - c.right, overLeft: c.left - text.left, clipped: name.scrollWidth > name.clientWidth + 1 };
      }),
    );
    expect(geo.map((g) => g.id)).toContain('joker-4');
    expect(geo.find((g) => g.id === 'joker-4')!.text, 'Even Cadence 在场').toBe('Even Cadence');
    for (const g of geo) {
      expect(g.overRight, `${g.id}: 名字不超出卡片右边`).toBeLessThanOrEqual(0.5);
      expect(g.overLeft, `${g.id}: 名字不超出卡片左边`).toBeLessThanOrEqual(0.5);
      expect(g.clipped, `${g.id}: 名字条自身不横向溢出`).toBe(false);
    }
  });
});

// fix-v08-r01-hand-shift：铁匠 v0.8.0 RC2 复验 R-01（qa/starpact-v08-player-rereverify/REVERIFY-REPORT.md §7）——
// 360 / 375 英文选第一张牌后工具组多出「×」放不下，.hand-levels-row 整组换到下一行（44 → 78px），手牌下移 34px（v0.7.0 为 0，v0.8 回归）；
// 满契符（11 张）时二排再被底栏盖住。中文与 ≥390 英文本就放得下。
type ToolGeo = { rowH: number; toolsTop: number; toolsH: number; toolsMid: number; metaMid: number; handTop: number; restTop: number };
const toolGeo = (page: Page): Promise<ToolGeo> =>
  page.evaluate(() => {
    const b = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, h: r.height, mid: r.top + r.height / 2 };
    };
    const rest = Array.from(document.querySelectorAll('[data-testid="hand"] .pcard:not(.selected)')).map((c) => c.getBoundingClientRect().top);
    const tools = b(document.querySelector('.hand-tools')!);
    return {
      rowH: document.querySelector('.hand-levels-row')!.getBoundingClientRect().height,
      toolsTop: tools.top,
      toolsH: tools.h,
      toolsMid: tools.mid,
      metaMid: b(document.querySelector('.hand-meta')!).mid,
      handTop: document.querySelector('[data-testid="hand"]')!.getBoundingClientRect().top,
      restTop: rest.length ? Math.min(...rest) : Number.NaN,
    };
  });

test.describe('fix-v08-r01-hand-shift · 铁匠 v0.8.0 RC2 复验 R-01（选牌后工具行换行、手牌下移）', () => {
  test('R-01：360 / 375 英文选第一张牌前后工具行都是单行 44px、手牌顶边位移 ≤1px；滚到底手牌（含满契符二排）不被底栏遮挡', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    const scenes = [
      ['8 张', (): ReturnType<typeof freshRound> => withHand(freshRound(), HAND)],
      ['11 张 + 5 契符', (): ReturnType<typeof freshRound> => withJokers(withHand(freshRound(), HAND11), [...FULL])],
    ] as const;
    for (const [w, h] of [
      [360, 800],
      [375, 667],
    ] as const) {
      for (const [scene, make] of scenes) {
        const tag = `${w}×${h} 英文 ${scene}`;
        await viewport(page, w, h);
        await openWithSettings(page, { locale: 'en' });
        await enter(page, make());
        expect(await page.getByTestId('clear-selection').count(), `${tag}：选牌前不渲染「×」`).toBe(0);
        const before = await toolGeo(page);
        expect(before.rowH, `${tag}：选牌前工具行 44px`).toBeLessThanOrEqual(44.5);
        await page.locator('[data-testid="hand"] .pcard').first().click();
        await page.getByTestId('clear-selection').waitFor();
        const after = await toolGeo(page);
        expect(after.rowH, `${tag}：选牌后工具行仍单行（高度不变）`).toBe(before.rowH);
        expect(after.toolsH, `${tag}：工具组仍 44px 高`).toBe(44);
        expect(Math.abs(after.toolsMid - after.metaMid), `${tag}：工具组与手牌 / 牌堆计数同一行`).toBeLessThanOrEqual(1);
        expect(Math.abs(after.toolsTop - before.toolsTop), `${tag}：工具组位置不变`).toBeLessThanOrEqual(1);
        expect(Math.abs(after.handTop - before.handTop), `${tag}：手牌行顶边位移 ≤1px`).toBeLessThanOrEqual(1);
        expect(Math.abs(after.restTop - before.restTop), `${tag}：未选中的牌顶边位移 ≤1px`).toBeLessThanOrEqual(1);
        const clear = await box(page, '[data-testid="clear-selection"]');
        expect(clear!.w, `${tag}：「×」宽 ≥44`).toBeGreaterThanOrEqual(44);
        expect(clear!.h, `${tag}：「×」高 ≥44`).toBeGreaterThanOrEqual(44);
        await expectNoHorizontalOverflow(page, tag);
        await expectTapTargets(page, tag);
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const end = await page.evaluate(() => ({ hand: document.querySelector('[data-testid="hand"]')!.getBoundingClientRect().bottom, bar: document.querySelector('.round-bottom')!.getBoundingClientRect().top }));
        expect(end.hand, `${tag}：滚到底手牌不被底栏遮挡`).toBeLessThanOrEqual(end.bar + 0.5);
      }
    }
  });

  test('R-01 回归面：360 中文、390 / 1280 中英选牌后工具行单行、无横向溢出、无 <44px 命中区；牌型等级按钮文案 Levels（v0.9 定稿，aria 仍 Hand Levels）', async ({ page }, testInfo) => {
    const native = page.viewportSize()!;
    const combos: ReadonlyArray<readonly [number, number, 'en' | 'zh-CN']> =
      testInfo.project.name === 'mobile'
        ? [
            [360, 800, 'zh-CN'],
            [390, 844, 'en'],
            [390, 844, 'zh-CN'],
          ]
        : [
            [native.width, native.height, 'en'],
            [native.width, native.height, 'zh-CN'],
          ];
    for (const [w, h, locale] of combos) {
      const tag = `${w}×${h} ${locale === 'en' ? '英文' : '中文'}`;
      await viewport(page, w, h);
      await openWithSettings(page, { locale });
      await enter(page, withHand(freshRound(), HAND));
      await expect(page.getByTestId('hand-levels-open')).toHaveText(locale === 'en' ? 'Levels' : '牌型等级');
      if (locale === 'en') await expect(page.getByTestId('hand-levels-open')).toHaveAttribute('aria-label', 'Hand Levels');
      await page.locator('[data-testid="hand"] .pcard').first().click();
      await page.getByTestId('clear-selection').waitFor();
      const g = await page.evaluate(() => {
        const b = (el: Element) => {
          const r = el.getBoundingClientRect();
          return { mid: r.top + r.height / 2 };
        };
        return { rowH: document.querySelector('.hand-levels-row')!.getBoundingClientRect().height, tools: b(document.querySelector('.hand-tools')!), meta: b(document.querySelector('.hand-meta')!) };
      });
      expect(g.rowH, `${tag}：工具行单行 44px`).toBeLessThanOrEqual(44.5);
      expect(Math.abs(g.tools.mid - g.meta.mid), `${tag}：工具组与计数同行`).toBeLessThanOrEqual(1);
      await expectNoHorizontalOverflow(page, tag);
      await expectTapTargets(page, tag);
    }
  });
});
