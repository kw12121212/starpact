// fix-v05-ux-verify · 任务 1：M1 英文契符/星仪名完整可读 + P1-1 帮助示例不出弹层 + P1-2 静音图标居中 + P1-6 桌面商店第 5 张契符不裁切
// 全部契符 + 星仪（按内容表遍历：v0.5 时 38 + 32，v0.9 起 60 + 46）按存档上限分批（6 + 3）注入对局页逐张量几何：名字横/纵都不被裁、整在卡内、
// 不与稀有度图形相交（禁用标签在时图形也不压标签）。
import { expect, test, type Page } from '@playwright/test';
import { CONSUMABLES } from '../../src/content/consumables';
import { JOKERS } from '../../src/content/jokers';
import { CONSUMABLE_TEXT_EN, JOKER_TEXT_EN } from '../../src/i18n/content.en';
import type { ConsumableId, JokerId, RunState } from '../../src/engine/types';
import { freshRound, openWithSave, shopState } from './helpers';

type Rect = { l: number; t: number; r: number; b: number };
type CardGeo = {
  id: string;
  text: string;
  name: Rect;
  card: Rect;
  glyph: Rect | null;
  tag: Rect | null;
  clippedW: boolean;
  clippedH: boolean;
};

const inside = (inner: Rect, outer: Rect, tol = 0.5) => inner.l >= outer.l - tol && inner.r <= outer.r + tol && inner.t >= outer.t - tol && inner.b <= outer.b + tol;
const apart = (a: Rect, b: Rect, tol = 0.5) => a.l >= b.r - tol || a.r <= b.l + tol || a.t >= b.b - tol || a.b <= b.t + tol;

async function measureCards(page: Page): Promise<CardGeo[]> {
  return page.evaluate(() => {
    const rect = (e: Element) => {
      const b = e.getBoundingClientRect();
      return { l: b.left, t: b.top, r: b.right, b: b.bottom };
    };
    return Array.from(document.querySelectorAll<HTMLElement>('.jcard:not(.facedown)'))
      .filter((card) => card.querySelector('.jname') !== null)
      .map((card) => {
        const name = card.querySelector<HTMLElement>('.jname')!;
        const glyph = card.querySelector('.rglyph');
        const tag = card.querySelector('.jtag');
        return {
          id: card.dataset.testid ?? '',
          text: name.textContent ?? '',
          name: rect(name),
          card: rect(card),
          glyph: glyph ? rect(glyph) : null,
          tag: tag ? rect(tag) : null,
          // 省略号 / clamp 截断：被裁掉的内容仍占 scroll 尺寸
          clippedW: name.scrollWidth > name.clientWidth + 1,
          clippedH: name.scrollHeight > name.clientHeight + 1,
        };
      });
  });
}

function expectCardsReadInFull(cards: CardGeo[], expected: Record<string, string>): void {
  expect(Object.keys(expected).length).toBeGreaterThan(0);
  expect(cards.length).toBe(Object.keys(expected).length);
  for (const g of cards) {
    const label = `${g.id}「${expected[g.id]}」`;
    // v06：展示层可能带软连字符 U+00AD（窄宽断词用），比对全名时剥离
    expect(g.text.split('\u00AD').join(''), `${label}: DOM 文本必须是全名`).toBe(expected[g.id]);
    expect(g.clippedW, `${label}: 名字横向不得被裁（scrollWidth ≤ clientWidth）`).toBe(false);
    expect(g.clippedH, `${label}: 名字纵向不得被裁 / 不得出现省略号（scrollHeight ≤ clientHeight）`).toBe(false);
    expect(inside(g.name, g.card), `${label}: 名字整在卡内`).toBe(true);
    if (g.glyph) {
      expect(inside(g.glyph, g.card), `${label}: 稀有度图形整在卡内`).toBe(true);
      expect(apart(g.glyph, g.name), `${label}: 稀有度图形不得与名字相交`).toBe(true);
      if (g.tag) expect(apart(g.glyph, g.tag), `${label}: 稀有度图形不得与禁用标签相交`).toBe(true);
    }
  }
}

const JOKER_IDS = JOKERS.map((j) => j.id);
const CONSUMABLE_IDS = CONSUMABLES.map((c) => c.id);
const ZH_JOKER = Object.fromEntries(JOKERS.map((j) => [j.id, j.name])) as Record<JokerId, string>;
const ZH_CONSUMABLE = Object.fromEntries(CONSUMABLES.map((c) => [c.id, c.name])) as Record<ConsumableId, string>;
const EN_JOKER = Object.fromEntries(JOKER_IDS.map((id) => [id, JOKER_TEXT_EN[id].name])) as Record<JokerId, string>;
const EN_CONSUMABLE = Object.fromEntries(CONSUMABLE_IDS.map((id) => [id, CONSUMABLE_TEXT_EN[id].name])) as Record<ConsumableId, string>;

/** 一批：最多 6 张契符（第 1 张禁用，覆盖禁用标签与图形共存）+ 3 张星仪 */
function batchState(jokers: readonly JokerId[], instruments: readonly ConsumableId[]): RunState {
  const s = freshRound();
  return {
    ...s,
    // 槽上限须与星券一致：广契券 → 6 槽，星仪券 → 3 槽（存档校验会核对）
    vouchers: ['broad-pact', 'instrument-voucher'],
    jokers: jokers.map((id, i) => ({ uid: i + 1, id, disabled: i === 0, faceDown: false })),
    uidCounter: jokers.length,
    jokerLimit: 6,
    instruments: instruments.map((id, i) => ({ uid: i + 1, id })),
    instrumentCounter: instruments.length,
    instrumentLimit: 3,
  };
}

async function forEachBatch(page: Page, jokerNames: Record<JokerId, string>, consumableNames: Record<ConsumableId, string>, label: string, run: (cards: CardGeo[], expected: Record<string, string>) => void): Promise<void> {
  const batches = Math.max(Math.ceil(JOKER_IDS.length / 6), Math.ceil(CONSUMABLE_IDS.length / 3));
  for (let b = 0; b < batches; b++) {
    const jokers = JOKER_IDS.slice(b * 6, b * 6 + 6);
    const instruments = CONSUMABLE_IDS.slice(b * 3, b * 3 + 3);
    await openWithSave(page, batchState(jokers, instruments));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await page.locator('.jcard .jname').first().waitFor();
    const expected: Record<string, string> = {};
    jokers.forEach((id, i) => (expected[`joker-${i + 1}`] = jokerNames[id]));
    instruments.forEach((id, i) => (expected[`instrument-${i + 1}`] = consumableNames[id]));
    run(await measureCards(page), expected);
    if (process.env.SP_SHOT_DIR && b === 0) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/fix1-names-${label}-${page.viewportSize()!.width}.png` });
  }
}

test.describe('fix-v05-ux-verify · names read in full (English)', () => {
  test.use({ locale: 'en-US' });

  for (const project of ['desktop', 'mobile'] as const) {
    test(`all ${JOKER_IDS.length} Enchantments and ${CONSUMABLE_IDS.length} Instruments names read in full, no glyph overlap (${project})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== project, `runs only on ${project}`);
      await forEachBatch(page, EN_JOKER, EN_CONSUMABLE, 'en', (cards, expected) => expectCardsReadInFull(cards, expected));
    });
  }
});

test.describe('fix-v05-ux-verify · names read in full (中文)', () => {
  for (const project of ['desktop', 'mobile'] as const) {
    test(`全部 ${JOKER_IDS.length} 契符与 ${CONSUMABLE_IDS.length} 星仪名字完整可读、不与稀有度图形相交（${project}）`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== project, `runs only on ${project}`);
      await forEachBatch(page, ZH_JOKER, ZH_CONSUMABLE, 'zh', (cards, expected) => expectCardsReadInFull(cards, expected));
    });
  }
});

test.describe('fix-v05-ux-verify · help examples stay inside the dialog', () => {
  test.use({ locale: 'en-US' });

  test('every hand example fits its cell and the dialog on 390×844 and 1280×800 (English)', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('help-open').click();
    const dialog = page.getByTestId('help-dialog');
    await expect(dialog).toBeVisible();
    const geo = await page.evaluate(() => {
      const dialog = document.querySelector('[data-testid="help-dialog"]')!;
      const table = document.querySelector('[data-testid="help-hands"]')!;
      const d = dialog.getBoundingClientRect();
      const t = table.getBoundingClientRect();
      const cells = Array.from(table.querySelectorAll<HTMLElement>('.help-example')).map((cell) => {
        const b = cell.getBoundingClientRect();
        return { text: cell.textContent ?? '', right: b.right, left: b.left, clipped: cell.scrollWidth > cell.clientWidth + 1, lines: Math.round(b.height / parseFloat(getComputedStyle(cell).lineHeight)) };
      });
      return { dialogRight: d.right, dialogLeft: d.left, dialogClipped: dialog.scrollWidth > dialog.clientWidth + 1, tableRight: t.right, tableLeft: t.left, cells };
    });
    expect(geo.cells.length).toBe(12);
    expect(geo.dialogClipped, '帮助弹层不得横向溢出').toBe(false);
    expect(geo.tableRight, '牌型表右缘不超出弹层').toBeLessThanOrEqual(geo.dialogRight + 0.5);
    expect(geo.tableLeft, '牌型表左缘不超出弹层').toBeGreaterThanOrEqual(geo.dialogLeft - 0.5);
    for (const c of geo.cells) {
      expect(c.clipped, `示例「${c.text}」单元格不得裁切`).toBe(false);
      expect(c.right, `示例「${c.text}」右缘不超出弹层`).toBeLessThanOrEqual(geo.dialogRight + 0.5);
    }
  });
});

test.describe('fix-v05-ux-verify · help examples stay inside the dialog (中文)', () => {
  test('每种牌型示例都在单元格与弹层内（390×844 / 1280×800）', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('help-open').click();
    const dialog = page.getByTestId('help-dialog');
    await expect(dialog).toBeVisible();
    const geo = await page.evaluate(() => {
      const dialog = document.querySelector('[data-testid="help-dialog"]')!;
      const table = document.querySelector('[data-testid="help-hands"]')!;
      const d = dialog.getBoundingClientRect();
      const t = table.getBoundingClientRect();
      const cells = Array.from(table.querySelectorAll<HTMLElement>('.help-example')).map((cell) => {
        const b = cell.getBoundingClientRect();
        return { text: cell.textContent ?? '', right: b.right, clipped: cell.scrollWidth > cell.clientWidth + 1 };
      });
      return { dialogRight: d.right, dialogLeft: d.left, tableRight: t.right, tableLeft: t.left, cells };
    });
    expect(geo.cells.length).toBe(12);
    expect(geo.tableRight).toBeLessThanOrEqual(geo.dialogRight + 0.5);
    expect(geo.tableLeft).toBeGreaterThanOrEqual(geo.dialogLeft - 0.5);
    for (const c of geo.cells) {
      expect(c.clipped, `示例「${c.text}」单元格不得裁切`).toBe(false);
      expect(c.right).toBeLessThanOrEqual(geo.dialogRight + 0.5);
    }
  });
});

test.describe('fix-v05-ux-verify · mute icon centered', () => {
  test('the speaker icon is centered in the 44px button (≤1px off), both viewports', async ({ page }) => {
    await page.goto('/');
    const button = page.getByTestId('mute-toggle');
    await expect(button).toBeVisible();
    const offset = await page.evaluate(() => {
      const button = document.querySelector('[data-testid="mute-toggle"]')!;
      const icon = button.querySelector('.speaker-icon')!;
      const b = button.getBoundingClientRect();
      const i = icon.getBoundingClientRect();
      return { dx: Math.abs(i.left + i.width / 2 - (b.left + b.width / 2)), dy: Math.abs(i.top + i.height / 2 - (b.top + b.height / 2)) };
    });
    expect(offset.dx, '图标中心与按钮中心水平偏差 ≤1px').toBeLessThanOrEqual(1);
    expect(offset.dy, '图标中心与按钮中心垂直偏差 ≤1px').toBeLessThanOrEqual(1);
  });
});

test.describe('fix-v05-ux-verify · desktop shop shows five owned Enchantments fully', () => {
  test('1280×800: the fifth card is inside the owned panel, no horizontal scroll, standard state still one screen', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'desktop-only layout (right column)');
    const five = JOKER_IDS.slice(0, 5);
    await openWithSave(page, shopState(20, five));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    const geo = await page.evaluate(() => {
      const panel = document.querySelector('[data-testid="owned-jokers"]')!;
      const row = panel.querySelector('.joker-row')!;
      const p = panel.getBoundingClientRect();
      const cards = Array.from(panel.querySelectorAll<HTMLElement>('.jcard')).map((card) => {
        const b = card.getBoundingClientRect();
        return { id: card.dataset.testid ?? '', left: b.left, right: b.right, clipped: card.scrollWidth > card.clientWidth + 1 };
      });
      return {
        panelRight: p.right,
        panelLeft: p.left,
        rowScrolls: row.scrollWidth > row.clientWidth + 1,
        cards,
        pageScrollW: document.documentElement.scrollWidth,
        pageScrollH: document.documentElement.scrollHeight,
      };
    });
    expect(geo.cards.length).toBe(5);
    expect(geo.rowScrolls, '持有契符行不得出现横向滚动').toBe(false);
    for (const c of geo.cards) {
      expect(c.right, `${c.id} 右缘不超出持有面板`).toBeLessThanOrEqual(geo.panelRight + 0.5);
      expect(c.left, `${c.id} 左缘不超出持有面板`).toBeGreaterThanOrEqual(geo.panelLeft - 0.5);
      expect(c.clipped, `${c.id} 卡片自身不得裁切`).toBe(false);
    }
    expect(geo.pageScrollW, '商店页无横向滚动').toBeLessThanOrEqual(1280);
    expect(geo.pageScrollH, '1280×800 常规商店标准态一屏').toBeLessThanOrEqual(800);
  });
});
