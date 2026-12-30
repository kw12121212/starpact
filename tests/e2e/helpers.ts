// E2E 辅助：用引擎构造确定性状态，经存档码注入 localStorage；不依赖随机手牌。
import { text } from './messageText';
import { expect, type Page } from '@playwright/test';
import type { BossId, Card, ConsumableId, Edition, Enhancement, JokerId, Rank, RunState, Suit } from '../../src/engine/types';
import type { CardV1, RunStateV1 } from '../../src/engine/saveLegacy';
import { newRun, playCards, selectBlind, claimCashout } from '../../src/engine/run';
import { targetScore } from '../../src/engine/bosses';
import { encodeSaveCode } from '../../src/platform/saveCode';
import { toEnvelope } from '../../src/engine/save';
import { serializeSave } from '../../src/engine/save';
import { cardFace, fullDeck } from '../../src/engine/cards';

export const SEED = 'E2ESEED';
export const HAND = '5-clubs 5-diamonds 3-spades 2-hearts 9-clubs J-diamonds 2-clubs 3-hearts';

// 标准牌组里各牌面的实例 uid（按 fullDeck 固定顺序）
const BASE_UID = new Map(fullDeck().map((c) => [cardFace(c.rank, c.suit), c.uid]));

function card(id: string): Card {
  const [rank, suit] = id.split('-') as [string, string];
  const r = rank === 'A' ? 14 : rank === 'K' ? 13 : rank === 'Q' ? 12 : rank === 'J' ? 11 : Number(rank);
  const uid = BASE_UID.get(id);
  if (uid === undefined) throw new Error(`非法牌面：${id}`);
  return { uid, rank: r, suit: suit as Suit };
}

const cards = (s: string) => s.split(/\s+/).map(card);
const ids = (s: string) => cards(s).map((c) => c.uid);

/** 页面上按牌面定位一张手牌（牌面只用于定位，对局身份是实例 uid） */
export const cardEl = (page: Page, face: string) => page.locator(`[data-face="${face}"]`);

export function withHand(s: RunState, hand: string): RunState {
  const wanted = new Set(ids(hand));
  return {
    ...s,
    hand: cards(hand),
    drawPile: [...s.hand.filter((c) => !wanted.has(c.uid)), ...s.drawPile.filter((c) => !wanted.has(c.uid))],
    discardPile: s.discardPile.filter((c) => !wanted.has(c.uid)),
  };
}

/** 持有的契符（uid 从 1 起） */
export function withJokers(s: RunState, jokers: readonly JokerId[]): RunState {
  return {
    ...s,
    jokers: jokers.map((id, i) => ({ uid: i + 1, id, disabled: false, faceDown: false })),
    uidCounter: jokers.length,
  };
}

/** 持有的星仪（uid 从 1 起） */
export function withInstruments(s: RunState, ids: readonly ConsumableId[]): RunState {
  return { ...s, instruments: ids.map((id, i) => ({ uid: i + 1, id })), instrumentCounter: ids.length };
}

/** 给手牌里某牌面加附魔/星印（手牌与牌组里的同一实例同步） */
export function withMods(s: RunState, face: string, enh: Enhancement | null, ed: Edition | null): RunState {
  const uid = card(face).uid;
  const mark = (c: Card) => (c.uid === uid ? { ...c, ...(enh ? { enh } : {}), ...(ed ? { ed } : {}) } : c);
  return { ...s, hand: s.hand.map(mark), deck: s.deck.map(mark) };
}

/** 固定货架的商店：指定商品位与星匣位 */
export function shopWith(
  items: readonly { kind: 'joker' | 'oracle' | 'orbit'; jokerId?: JokerId | null; consumableId?: ConsumableId | null; sold?: boolean }[],
  caskets: readonly { type: 'orbit' | 'oracle' | 'mutation' | 'joker' | 'standard'; size: 'small' | 'large' | 'mega'; sold?: boolean }[],
  money = 20,
): RunState {
  const base = shopState(money, []);
  const packs: readonly { type: 'orbit' | 'oracle' | 'mutation' | 'joker' | 'standard'; size: 'small' | 'large' | 'mega'; sold?: boolean }[] =
    caskets.length > 0 ? caskets : [{ type: 'orbit', size: 'small' }, { type: 'joker', size: 'small' }];
  return {
    ...base,
    instruments: [],
    shop: {
      ...base.shop!,
      items: items.map((it) => ({ jokerId: null, consumableId: null, ...it, sold: it.sold ?? false })),
      caskets: packs.map((c) => ({ type: c.type, size: c.size, sold: c.sold ?? false })),
    },
  };
}

/** 新局并进入第一轮（固定种子） */
export function freshRound(): RunState {
  const base = newRun(SEED);
  const r = selectBlind(base);
  if (!r.ok) throw new Error(text(r.reason));
  return withHand(r.state, HAND);
}

/** 击败当前盲注后的结算状态 */
export function cashoutState(jokers: readonly JokerId[] = []): RunState {
  let s = withJokers(freshRound(), jokers);
  s = withHand({ ...s, roundScore: targetScore(s) - 1 }, HAND);
  const r = playCards(s, ids('5-clubs 5-diamonds'));
  if (!r.ok) throw new Error(text(r.reason));
  return r.state;
}

/** 商店状态（星币充足、带 2 张契符） */
export function shopState(money = 20, jokers: readonly JokerId[] = ['stardust', 'gravel']): RunState {
  const c = cashoutState(jokers);
  const r = claimCashout(c);
  if (!r.ok) throw new Error(text(r.reason));
  // 商品位固定为两张契符，保证用例不依赖随机货架
  const items = [
    { kind: 'joker' as const, jokerId: 'stardust' as const, consumableId: null, sold: false },
    { kind: 'joker' as const, jokerId: 'gravel' as const, consumableId: null, sold: false },
  ];
  return { ...r.state, money, shop: { ...r.state.shop!, items } };
}

export function saveCodeOf(run: RunState): string {
  return encodeSaveCode(toEnvelope(run));
}

let injectSeq = 0;

/**
 * 把对局写进主存档槽后打开页面。同一页面可多次注入：各注入脚本带递增序号，
 * 无论浏览器按什么顺序执行脚本，序号最大（最新）的那次生效；刷新不会重复注入。
 */
export async function openWithSave(page: Page, run: RunState, url = '/'): Promise<void> {
  const text = serializeSave(run);
  const seq = ++injectSeq;
  await page.addInitScript(({ t, seq }) => {
    const cur = Number(sessionStorage.getItem('sp-save-seq') ?? -1);
    if (seq <= cur) return;
    sessionStorage.setItem('sp-save-seq', String(seq));
    localStorage.setItem('starpact:save:v3', t as string);
    localStorage.removeItem('starpact:save:v3:backup');
  }, { t: text, seq });
  await page.goto(url);
}

/**
 * v0.1.0 形状的自造存档（不读任何用户数据）：牌以「点数-花色」字符串为身份，
 * 没有实例 uid / 牌型等级 / 星仪 / 星匣。用于验证 v1 → v2 自动迁移。
 */
export function v1Run(): RunStateV1 {
  const probe = newRun('V1OLD');
  const v1Card = (rank: number, suit: string): CardV1 => ({ id: cardFace(rank as Rank, suit as Suit), rank, suit });
  const deck: CardV1[] = fullDeck().map((c) => v1Card(c.rank, c.suit));
  return {
    schema: 'starpact-run',
    seed: 'V1OLD',
    rngState: 123456789,
    phase: 'shop',
    ante: 2,
    blindIndex: 0,
    bossId: probe.bossId,
    bossAppearances: probe.bossAppearances,
    money: 9,
    jokers: [{ uid: 1, id: 'stardust', disabled: false, faceDown: false }],
    jokerLimit: 5,
    deck,
    hand: deck.slice(0, 8),
    discardPile: deck.slice(8, 10),
    drawPile: deck.slice(10),
    playedThisAnte: ['5-clubs', '5-diamonds'],
    handTypesThisRound: ['pair'],
    handsLeft: 3,
    discardsLeft: 2,
    discardsUsed: 1,
    handSize: 8,
    roundScore: 120,
    shop: {
      offers: [
        { jokerId: 'gravel', sold: true },
        { jokerId: 'twin-star', sold: false },
      ],
      paidRerolls: 1,
      freeRerollUsed: false,
    },
    lastHand: { handType: 'pair', chips: 30, mult: 2, score: 60 },
    forcedCardId: null,
    shadowFrondActive: false,
    scarletPrevUid: null,
    stats: { handsPlayed: 2, blindsBeaten: 3, bestHandScore: 60 },
    uidCounter: 1,
  };
}

/** 把 v0.1.0 形状的存档写进旧主存档槽（starpact:save:v1）后打开页面（先清掉 v3 槽）；序号规则同 openWithSave */
export async function openWithLegacySave(page: Page, run: RunStateV1, url = '/'): Promise<void> {
  const text = JSON.stringify({ schema: 'starpact-save', version: 1, run });
  const seq = ++injectSeq;
  await page.addInitScript(({ t, seq }) => {
    const cur = Number(sessionStorage.getItem('sp-save-seq') ?? -1);
    if (seq <= cur) return;
    sessionStorage.setItem('sp-save-seq', String(seq));
    localStorage.removeItem('starpact:save:v3');
    localStorage.removeItem('starpact:save:v3:backup');
    localStorage.setItem('starpact:save:v1', t as string);
  }, { t: text, seq });
  await page.goto(url);
}

/** 记录所有非本站（预览服务器）的 http(s) 请求 */
export function watchExternalRequests(page: Page): string[] {
  const external: string[] = [];
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.protocol.startsWith('http') && url.host !== '127.0.0.1:4173') external.push(req.url());
  });
  return external;
}

/** 等到启动后的自动更新检查完成（设置里出现「上次检查时间」） */
export async function waitForAutoCheck(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    try {
      const s = JSON.parse(localStorage.getItem('starpact:settings:v1') ?? 'null') as { lastUpdateCheckAt?: unknown } | null;
      return typeof s?.lastUpdateCheckAt === 'number';
    } catch {
      return false;
    }
  });
}

/** 读出当前页面里的设置对象 */
export function readSettings(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('starpact:settings:v1') ?? 'null') as Record<string, unknown> | null).then((s) => s ?? {});
}

/** 把设置写进 starpact:settings:v1 后打开页面；序号规则同 openWithSave（同一页面只应用最新一次，之后的刷新不重复注入） */
export async function openWithSettings(page: Page, settings: Record<string, unknown>, url = '/'): Promise<void> {
  const text = JSON.stringify(settings);
  const seq = ++injectSeq;
  await page.addInitScript(
    ({ t, seq }) => {
      const cur = Number(sessionStorage.getItem('sp-settings-seq') ?? -1);
      if (seq <= cur) return;
      sessionStorage.setItem('sp-settings-seq', String(seq));
      localStorage.setItem('starpact:settings:v1', t as string);
    },
    { t: text, seq },
  );
  await page.goto(url);
}

/** 页面不应有横向滚动 */
/** 结算页：按钮在逐行出现期间是「快进」（可点），全部显示后才是「确认并进入商店」——先快进再确认，入账只发生一次 */
export async function claimCashoutUi(page: Page): Promise<void> {
  const confirm = page.getByTestId('cashout-confirm');
  await confirm.click();
  // 第一下若只是快进（结算页还在），再点一下才入账；若逐行已走完，第一下就已入账
  if (await page.getByTestId('cashout-screen').isVisible()) await confirm.click();
}

export async function expectNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(m.sw, `${label}: 不应有横向页面滚动`).toBeLessThanOrEqual(m.cw);
}

/** 所有可见的可点控件都 ≥44×44 */
export async function expectTapTargets(page: Page, label: string): Promise<void> {
  const small = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll('button, a, input, select, textarea'))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.width < 44 || r.height < 44) out.push(`${el.getAttribute('data-testid') || el.tagName}:${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return out;
  });
  expect(small, `${label}: 可点控件应 ≥44×44`).toEqual([]);
}

/** 文字不过小、不被截断 */
export async function expectReadableText(page: Page, label: string): Promise<void> {
  const issues = await page.evaluate(() => {
    const out: string[] = [];
    const seen = new Set<Element>();
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent || '').trim());
      if (!own || seen.has(el)) continue;
      seen.add(el);
      const cs = getComputedStyle(el);
      if (parseFloat(cs.fontSize) < 12) out.push(`font<12: ${el.textContent?.trim().slice(0, 10)}`);
      // 文字被截断（单行元素 scrollWidth 超出且不可滚动）
      if (el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll' && cs.whiteSpace === 'nowrap') {
        out.push(`clipped: ${el.textContent?.trim().slice(0, 10)}`);
      }
    }
    return out;
  });
  expect(issues, `${label}: 文字不应过小或被截断`).toEqual([]);
}

/**
 * 列出被固定在右上角的静音开关压住的文字与控件（在未开弹窗的页面上调用）。
 * 控件按盒子算；文字只看文字节点的实际矩形，块级标题的大盒子不算。
 */
/** 顶栏控件是否被别的控件 / 图片 / 文字压住（默认静音开关；v06 起同排还有 help-top、run-menu-open） */
export async function muteToggleCovering(page: Page, testId: 'mute-toggle' | 'help-top' | 'run-menu-open' = 'mute-toggle'): Promise<string[]> {
  return page.evaluate((id) => {
    // 只看页面顶部（滚动时内容从悬浮按钮下经过属正常现象）
    window.scrollTo(0, 0);
    const toggle = document.querySelector(`[data-testid="${id}"]`);
    if (!toggle) return [`${id} 不存在`];
    const t = toggle.getBoundingClientRect();
    const hit = (r: DOMRect) => Math.min(r.right, t.right) - Math.max(r.left, t.left) > 1 && Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top) > 1;
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('h1, h2, h3, p, button, input, label, span, strong, th, td, a, img'))) {
      if (el === toggle || toggle.contains(el) || el.contains(toggle)) continue;
      // inert 子树（弹层退场时的纯视觉残影）不可点、对读屏隐藏，不算遮挡
      if (el.closest('[inert]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (!hit(r)) continue;
      const control = el.closest('button, input, select, textarea, a, [role="button"]') as HTMLElement | null;
      if (control && control !== toggle && !toggle.contains(control)) {
        if (el === control) out.push(`控件 "${el.textContent?.trim().slice(0, 14) ?? ''}" @${Math.round(r.left)},${Math.round(r.top)}`);
        continue;
      }
      if (el.tagName === 'IMG') {
        out.push(`图片 @${Math.round(r.left)},${Math.round(r.top)}`);
        continue;
      }
      // 文字：只看文字节点的实际矩形
      const range = document.createRange();
      for (const node of Array.from(el.childNodes)) {
        if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
        range.selectNodeContents(node);
        for (const tr of Array.from(range.getClientRects())) {
          if (hit(tr)) {
            out.push(`文字 "${node.textContent.trim().slice(0, 14)}" @${Math.round(tr.left)},${Math.round(tr.top)}`);
            break;
          }
        }
      }
    }
    return Array.from(new Set(out));
  }, testId);
}

/** 第一底注第三道（星蚀）的对局页，手牌固定；可指定 Boss 与持有的契符 */
export function bossRound(bossId?: BossId, jokers: readonly JokerId[] = []): RunState {
  const base = withJokers({ ...newRun(SEED), phase: 'blind-select', blindIndex: 2, ...(bossId ? { bossId } : {}) }, jokers);
  const r = selectBlind(base);
  if (!r.ok) throw new Error(text(r.reason));
  return withHand(r.state, HAND);
}

/** 差一手就结束的状态：手里有固定一对，出牌次数为 1 */
export function nearlyDefeated(): RunState {
  return { ...freshRound(), handsLeft: 1 };
}

/** 底注 8 Boss 盲注、差一点分数的状态：出一对即击败，结算后胜利 */
export function nearlyVictorious(): RunState {
  const base = newRun(SEED);
  const at8: RunState = { ...base, ante: 8, phase: 'blind-select', blindIndex: 2, bossId: 'amethyst-colossus' };
  const r = selectBlind(at8);
  if (!r.ok) throw new Error(text(r.reason));
  return withHand({ ...r.state, roundScore: targetScore(r.state) - 1, forcedCardUid: null }, HAND);
}

/**
 * v0.8（V8-14，方案 B）：标题页「新游戏」先打开牌组 / 难度选择面板，点「开始新游戏」才开局。
 * 有活动存档时随后还会弹既有的覆盖确认（confirm-new-game），由调用方按场景处理。
 */
export async function startNewRun(page: Page, options?: { deckId?: string; stakeId?: string }): Promise<void> {
  await page.getByTestId('new-run').click();
  await page.getByTestId('run-options-dialog').waitFor();
  if (options?.deckId) await page.getByTestId(`run-option-deck-${options.deckId}`).click();
  if (options?.stakeId) await page.getByTestId(`run-option-stake-${options.stakeId}`).click();
  await page.getByTestId('run-options-confirm').click();
}
