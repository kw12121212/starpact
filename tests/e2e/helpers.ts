// E2E 辅助：用引擎构造确定性状态，经存档码注入 localStorage；不依赖随机手牌。
import type { Page } from '@playwright/test';
import type { BossId, Card, ConsumableId, Edition, Enhancement, JokerId, RunState, Suit } from '../../src/engine/types';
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

function withHand(s: RunState, hand: string): RunState {
  const wanted = new Set(ids(hand));
  return {
    ...s,
    hand: cards(hand),
    drawPile: [...s.hand.filter((c) => !wanted.has(c.uid)), ...s.drawPile.filter((c) => !wanted.has(c.uid))],
    discardPile: s.discardPile.filter((c) => !wanted.has(c.uid)),
  };
}

function withJokers(s: RunState, jokers: readonly JokerId[]): RunState {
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
  caskets: readonly { type: 'orbit' | 'oracle' | 'mutation' | 'joker'; size: 'small' | 'large' | 'mega'; sold?: boolean }[],
  money = 20,
): RunState {
  const base = shopState(money, []);
  const packs: readonly { type: 'orbit' | 'oracle' | 'mutation' | 'joker'; size: 'small' | 'large' | 'mega'; sold?: boolean }[] =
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
  if (!r.ok) throw new Error(r.reason);
  return withHand(r.state, HAND);
}

/** 击败当前盲注后的结算状态 */
export function cashoutState(jokers: readonly JokerId[] = []): RunState {
  let s = withJokers(freshRound(), jokers);
  s = withHand({ ...s, roundScore: targetScore(s) - 1 }, HAND);
  const r = playCards(s, ids('5-clubs 5-diamonds'));
  if (!r.ok) throw new Error(r.reason);
  return r.state;
}

/** 商店状态（星币充足、带 2 张契符） */
export function shopState(money = 20, jokers: readonly JokerId[] = ['stardust', 'gravel']): RunState {
  const c = cashoutState(jokers);
  const r = claimCashout(c);
  if (!r.ok) throw new Error(r.reason);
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
    localStorage.setItem('starpact:save:v2', t as string);
    localStorage.removeItem('starpact:save:v2:backup');
  }, { t: text, seq });
  await page.goto(url);
}

/** 第一底注第三道（星蚀）的对局页，手牌固定；可指定 Boss 与持有的契符 */
export function bossRound(bossId?: BossId, jokers: readonly JokerId[] = []): RunState {
  const base = withJokers({ ...newRun(SEED), phase: 'blind-select', blindIndex: 2, ...(bossId ? { bossId } : {}) }, jokers);
  const r = selectBlind(base);
  if (!r.ok) throw new Error(r.reason);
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
  if (!r.ok) throw new Error(r.reason);
  return withHand({ ...r.state, roundScore: targetScore(r.state) - 1, forcedCardUid: null }, HAND);
}
