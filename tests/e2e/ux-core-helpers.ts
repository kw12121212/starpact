// v05-ux-core E2E 辅助：用真实浏览器几何做缺陷与布局断言（交集、出卡、首屏、命中）。不含用例。
import { expect, type Page } from './fixtures';
import type { Card, Edition, Enhancement, Rank, RunState, Suit } from '../../src/engine/types';
import { cardFace, fullDeck } from '../../src/engine/cards';
import { freshRound, openWithSave } from './helpers';

const BASE_UID = new Map(fullDeck().map((c) => [cardFace(c.rank, c.suit), c.uid]));

/** 标准牌组里某牌面的实例 uid */
export function uidOf(face: string): number {
  const uid = BASE_UID.get(face);
  if (uid === undefined) throw new Error(`非法牌面：${face}`);
  return uid;
}

export interface TestCard {
  uid: number;
  rank: Rank;
  suit: Suit;
  enh?: Enhancement | null;
  ed?: Edition | null;
}

/** 一张手牌（按牌面），可带附魔 / 星印 */
export function card(face: string, enh: Enhancement | null = null, ed: Edition | null = null): TestCard {
  const [rank, suit] = face.split('-') as [string, string];
  const r = rank === 'A' ? 14 : rank === 'K' ? 13 : rank === 'Q' ? 12 : rank === 'J' ? 11 : Number(rank);
  const c: TestCard = { uid: uidOf(face), rank: r, suit: suit as Suit };
  if (enh) c.enh = enh;
  if (ed) c.ed = ed;
  return c;
}

/** 把对局的手牌换成给定的一组牌（原手牌回到抽牌堆，牌组里的同一实例同步角标） */
export function withHand(s: RunState, cards: readonly TestCard[]): RunState {
  const wanted = new Set(cards.map((c) => c.uid));
  const enriched = new Map(cards.map((c) => [c.uid, c]));
  const mark = (c: Card): Card => {
    const e = enriched.get(c.uid);
    if (!e) return c;
    return { ...c, ...(e.enh ? { enh: e.enh } : {}), ...(e.ed ? { ed: e.ed } : {}) };
  };
  return {
    ...s,
    hand: cards.map((c) => mark({ uid: c.uid, rank: c.rank, suit: c.suit })),
    deck: s.deck.map(mark),
    drawPile: [...s.hand.filter((c) => !wanted.has(c.uid)), ...s.drawPile.filter((c) => !wanted.has(c.uid))].map(mark),
    discardPile: s.discardPile.filter((c) => !wanted.has(c.uid)).map(mark),
  };
}

/** 9 张手牌：覆盖 6 种附魔、3 种星印与最宽的点数 10 */
export function nineMarkedHand(): RunState {
  return withHand(freshRound(), [
    card('10-clubs', 'ember-core'),
    card('9-diamonds', 'flow-tint'),
    card('8-hearts', 'myriad'),
    card('7-spades', 'iron-star'),
    card('6-clubs', 'gold-year'),
    card('5-diamonds', 'glass'),
    card('4-hearts', null, 'frost-mark'),
    card('3-spades', null, 'flame-mark'),
    card('2-clubs', null, 'rainbow-mark'),
  ]);
}

/** 把指定契符设为禁用（绯心效果的直接呈现，不依赖出牌顺序） */
export function withDisabledJoker(s: RunState, index = 0): RunState {
  return { ...s, jokers: s.jokers.map((j, i) => (i === index ? { ...j, disabled: true } : j)) };
}

export async function enterRound(page: Page, run: RunState): Promise<void> {
  await openWithSave(page, run);
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
}

type Box = { left: number; top: number; right: number; bottom: number; width: number; height: number };

function area(a: Box, b: Box): number {
  return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
}

/** 每张手牌内部各元素的两两交集、是否完整在卡内、文字是否截断、可点宽是否 ≥44 */
export async function cardLayoutIssues(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const area = (a: DOMRect, b: DOMRect): number =>
      Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const label = (el: Element) => (el.getAttribute('class') || el.tagName).split(' ')[0];
    for (const pcard of Array.from(document.querySelectorAll('.pcard'))) {
      const id = pcard.getAttribute('data-testid') ?? '?';
      const card = pcard.getBoundingClientRect();
      const leaves: Element[] = [];
      for (const el of Array.from(pcard.children)) {
        if (el.classList.contains('rank-row')) leaves.push(...Array.from(el.children));
        else leaves.push(el);
      }
      const visible: Element[] = [];
      for (const el of leaves) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const name = `${id}.${label(el)}`;
        if (r.left < card.left - 0.6 || r.right > card.right + 0.6 || r.top < card.top - 0.6 || r.bottom > card.bottom + 0.6) {
          out.push(`${name} 出卡 [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}] / 卡 [${Math.round(card.left)},${Math.round(card.top)},${Math.round(card.right)},${Math.round(card.bottom)}]`);
        }
        if (el.scrollWidth > el.clientWidth + 1) out.push(`${name} 文字截断 ${el.scrollWidth}>${el.clientWidth}`);
        // 角标：短标识 / 全名互斥显示，只比可见的那个
        if (el.classList.contains('mod')) {
          for (const child of Array.from(el.children)) if (child.getBoundingClientRect().width > 0) visible.push(child);
        } else visible.push(el);
      }
      for (let i = 0; i < visible.length; i++) {
        for (let j = i + 1; j < visible.length; j++) {
          const ov = area(visible[i]!.getBoundingClientRect(), visible[j]!.getBoundingClientRect());
          if (ov > 0.25) out.push(`${id}: ${label(visible[i]!)} ∩ ${label(visible[j]!)} = ${ov.toFixed(1)}px²`);
        }
      }
      if (card.width < 44) out.push(`${id} 可点宽 ${card.width.toFixed(1)} < 44`);
    }
    return out;
  });
}

/** 契符 / 星仪卡：名字条只占卡内底边（顶边在卡高 55% 以下）、不出卡、不截成多行；状态标签在卡内且不与名字条相交 */
export async function jokerCardIssues(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const area = (a: DOMRect, b: DOMRect): number =>
      Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('.jcard'))) {
      const id = el.getAttribute('data-testid') ?? '?';
      const card = el.getBoundingClientRect();
      const labelEl = el.querySelector<HTMLElement>('.jlabel');
      const tagEl = el.querySelector<HTMLElement>('.jtag');
      const jlabel = labelEl?.getBoundingClientRect();
      const jtag = tagEl?.getBoundingClientRect();
      if (jlabel && jlabel.height > 0) {
        if (jlabel.top < card.top + card.height * 0.55) out.push(`${id}: 名字条顶边在卡高 ${(((jlabel.top - card.top) / card.height) * 100).toFixed(0)}%，遮住画面中央`);
        if (jlabel.bottom > card.bottom + 0.6 || jlabel.left < card.left - 0.6 || jlabel.right > card.right + 0.6) out.push(`${id}: 名字条出卡`);
      }
      if (jtag && jtag.height > 0) {
        if (jtag.top < card.top - 0.6 || jtag.bottom > card.bottom + 0.6 || jtag.left < card.left - 0.6 || jtag.right > card.right + 0.6) out.push(`${id}: 状态标签出卡（被裁）`);
        if (tagEl && tagEl.scrollWidth > tagEl.clientWidth + 1) out.push(`${id}: 状态标签文字溢出`);
        if (jlabel && area(jtag, jlabel) > 0.25) out.push(`${id}: 状态标签与名字条相交`);
      }
      if (card.width < 44 || card.height < 44) out.push(`${id}: ${Math.round(card.width)}×${Math.round(card.height)} < 44`);
    }
    return out;
  });
}

/** 页面上可见的元素矩形（按 testid） */
export async function boxOf(page: Page, testId: string): Promise<Box | null> {
  return page.evaluate((id): Box | null => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
  }, testId);
}

/** 两个 testid 元素的矩形交集面积 */
export async function overlapOf(page: Page, a: string, b: string): Promise<number> {
  const [ra, rb] = [await boxOf(page, a), await boxOf(page, b)];
  if (!ra || !rb) return 0;
  return area(ra, rb);
}

/** 点击一个元素的中心，返回真正命中的 testid（判断是否被别的控件盖住） */
export async function hitAtCenter(page: Page, testId: string): Promise<string | null> {
  return page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!hit) return null;
    const owner = hit.closest('[data-testid]');
    return owner?.getAttribute('data-testid') ?? null;
  }, testId);
}

/** 某个 testid 元素的文字与自身背景的对比度（背景透明时向上找最近的不透明背景） */
export async function contrastOf(page: Page, testId: string): Promise<number | null> {
  return page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return null;
    const parse = (c: string): [number, number, number, number] | null => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const [r, g, b, a = 1] = m[1]!.split(',').map((x) => parseFloat(x));
      return [r!, g!, b!, a!];
    };
    const bgOf = (node: Element | null): [number, number, number] => {
      for (let cur: Element | null = node; cur; cur = cur.parentElement) {
        const c = parse(getComputedStyle(cur).backgroundColor);
        if (c && c[3] >= 0.99) return [c[0], c[1], c[2]];
      }
      return [18, 18, 58];
    };
    const lum = ([r, g, b]: [number, number, number]) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const fg = parse(getComputedStyle(el).color);
    if (!fg) return null;
    const l1 = lum([fg[0], fg[1], fg[2]]);
    const l2 = lum(bgOf(el));
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }, testId);
}

/** 当前可见的 金色主按钮（.btn-primary）文字；弹层打开时只数弹层里的 */
export async function visiblePrimaryButtons(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const overlay = document.querySelector('.overlay');
    const scope: ParentNode = overlay ?? document;
    const underOverlay = (el: Element) => !!overlay && !overlay.contains(el) && !el.closest('.overlay');
    return Array.from(scope.querySelectorAll<HTMLElement>('.btn-primary'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        return !underOverlay(el);
      })
      .map((el) => (el.textContent ?? '').trim());
  });
}

/** 若干 testid 元素按在页面上的上下位置排序后的顺序（top 相同按 left） */
export async function verticalOrder(page: Page, ids: string[]): Promise<string[]> {
  const boxes = await Promise.all(
    ids.map(async (id) => {
      const b = await boxOf(page, id);
      return { id, b };
    }),
  );
  const missing = boxes.filter((x) => !x.b).map((x) => x.id);
  if (missing.length) throw new Error(`页面上找不到：${missing.join(', ')}`);
  return boxes
    .map((x) => ({ id: x.id, top: x.b!.top, left: x.b!.left }))
    .sort((a, b) => a.top - b.top || a.left - b.left)
    .map((x) => x.id);
}

/** 页面上所有可见图片是否都已解码出尺寸（首帧空框检查） */
export async function blankVisibleImages(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('img'))
      .filter((img) => {
        const r = img.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      })
      .filter((img) => !(img.complete && img.naturalWidth > 0))
      .map((img) => img.getAttribute('src') ?? img.outerHTML.slice(0, 40)),
  );
}

/**
 * 设置面板三个下拉行（语言 / 计分速度 / 减少动态效果）的几何问题：标签必须单行横排（不按单字竖排）、
 * 不被下拉框挤压；下拉框 ≥160px 且不出所在行与弹层。返回问题描述（空 = 全部正常）。
 */
export async function settingsSelectRowIssues(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const issues: string[] = [];
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.settings-row'));
    if (rows.length !== 3) issues.push(`expected 3 settings rows, found ${rows.length}`);
    for (const row of rows) {
      const label = row.querySelector<HTMLElement>('label');
      const select = row.querySelector<HTMLSelectElement>('select');
      if (!label || !select) {
        issues.push('settings row without label/select');
        continue;
      }
      const id = select.id;
      const range = document.createRange();
      range.selectNodeContents(label);
      const lines = new Set(Array.from(range.getClientRects()).map((r) => Math.round(r.top))).size;
      if (lines !== 1) issues.push(`${id}: label wraps into ${lines} lines ("${label.textContent}")`);
      if (getComputedStyle(label).whiteSpace !== 'nowrap') issues.push(`${id}: label is not nowrap`);
      const sb = select.getBoundingClientRect();
      const lb = label.getBoundingClientRect();
      const rb = row.getBoundingClientRect();
      if (sb.width < 160) issues.push(`${id}: select narrower than 160px (${Math.round(sb.width)})`);
      if (lb.right > sb.left + 0.5) issues.push(`${id}: label overlaps the select`);
      if (sb.right > rb.right + 0.5 || lb.left < rb.left - 0.5) issues.push(`${id}: row overflows its box`);
      if (row.scrollWidth > row.clientWidth + 1) issues.push(`${id}: row scrolls horizontally (${row.scrollWidth} > ${row.clientWidth})`);
      const dialog = row.closest<HTMLElement>('.modal, [role="dialog"]');
      if (dialog && sb.right > dialog.getBoundingClientRect().right + 0.5) issues.push(`${id}: select overflows the dialog`);
    }
    return issues;
  });
}

export { expect, area };
