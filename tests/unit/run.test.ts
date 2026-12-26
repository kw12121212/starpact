import { describe, expect, it } from 'vitest';
import { text } from './messageText';
import type { RunState, ShopItem } from '../../src/engine/types';
import {
  buyShopItem,
  claimCashout,
  discardCards,
  leaveShop,
  newRun,
  playCards,
  previewCashout,
  reorderJoker,
  rerollShop,
  selectBlind,
  sellJoker,
} from '../../src/engine/run';
import { targetScore } from '../../src/engine/bosses';
import { jokerDef } from '../../src/content/jokers';
import { cards, faces, ids } from './helpers';
import { clone, must, startRound, withHand, withJokers } from './runHelpers';

const HAND = '5c 5d 3s 2h 9c Jd 2c 3h';
const nearlyWon = (s: RunState) => ({ ...s, roundScore: targetScore(s) - 1 });
const own = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ uid: i + 1, id: 'stardust' as const, disabled: false, faceDown: false }));

/** 用一对 5 击败当前盲注并结算，返回商店状态 */
/** 进店并把两个商品位固定为两张契符（星屑、砾石），保证用例不依赖随机货架 */
const JOKER_ITEMS: ShopItem[] = [
  { kind: 'joker', jokerId: 'stardust', consumableId: null, sold: false },
  { kind: 'joker', jokerId: 'gravel', consumableId: null, sold: false },
];
function toShop(s: RunState, hand = HAND): RunState {
  const won = must(playCards(withHand(nearlyWon(s), hand), ids('5c 5d')));
  expect(won.phase).toBe('cashout');
  const shop = must(claimCashout(won));
  return { ...shop, shop: { ...shop.shop!, items: JOKER_ITEMS.map((it) => ({ ...it })) } };
}

describe('新局与起始值', () => {
  it('$4、52 张牌、底注 1、5 个契符槽；进入盲注后手牌 8、出牌 4、弃牌 3', () => {
    const s = newRun('STAR42');
    expect(s.money).toBe(4);
    expect(s.deck).toHaveLength(52);
    expect([s.ante, s.blindIndex, s.jokers.length, s.jokerLimit, s.phase]).toEqual([1, 0, 0, 5, 'blind-select']);
    const r = must(selectBlind(s));
    expect([r.phase, r.hand.length, r.handsLeft, r.discardsLeft]).toEqual(['round', 8, 4, 3]);
    expect(new Set([...r.hand, ...r.drawPile].map((c) => c.uid)).size).toBe(52);
    expect(() => newRun('   ')).toThrow();
  });

  it('同种子同起手、同抽牌堆、同 Boss', () => {
    const a = must(selectBlind(newRun('STAR42')));
    const b = must(selectBlind(newRun('STAR42')));
    expect(a.hand.map((c) => c.uid)).toEqual(b.hand.map((c) => c.uid));
    expect(a.drawPile.map((c) => c.uid)).toEqual(b.drawPile.map((c) => c.uid));
    expect(a.bossId).toBe(b.bossId);
    const c = must(selectBlind(newRun('STAR43')));
    expect(c.hand.map((x) => x.uid)).not.toEqual(a.hand.map((x) => x.uid));
  });

  it('随机数状态随存档保存并恢复，后续完全一致', () => {
    let direct = startRound('PERSIST');
    let restored = clone(direct);
    for (const op of [ids('5c 5d'), ids('9c'), ids('Jd 2c 3h')]) {
      direct = must(playCards(withHand(direct, HAND), op));
      restored = clone(must(playCards(withHand(restored, HAND), op)));
      expect(restored).toEqual(direct);
    }
    const d2 = toShop(direct);
    const r2 = toShop(restored);
    expect(r2.shop).toEqual(d2.shop);
    expect(r2.money).toBe(d2.money);
  });
});

describe('出牌、弃牌与补牌', () => {
  it('打出 3 张后补回 8 张，扣 1 次出牌', () => {
    const s = startRound();
    const three = s.hand.slice(0, 3).map((c) => c.uid);
    const after = must(playCards(s, three));
    expect([after.hand.length, after.handsLeft]).toEqual([8, 3]);
    expect(after.discardPile.map((c) => c.uid)).toEqual(three);
  });

  it('抽牌堆只剩 1 张时先抽完，再把弃牌堆洗回继续补', () => {
    const hand = cards(HAND);
    const drawPile = cards('Kc');
    const discardPile = cards('2s 3s 4s 5s 6s 7s 8s 9s 10s Js Qs Ks Ah Kh');
    const s: RunState = {
      ...startRound(),
      hand,
      drawPile,
      discardPile,
      deck: [...hand, ...drawPile, ...discardPile],
    };
    const after = must(playCards(s, ids('5c 5d 3s')));
    expect(after.hand).toHaveLength(8);
    expect(faces(after.hand)).toContain('K-clubs');
    // 8 + 1 + 14 = 23 张守恒
    expect([after.drawPile.length + after.discardPile.length, after.hand.length]).toEqual([15, 8]);
  });

  it('非法出牌/弃牌被拒绝且状态不变', () => {
    const s = startRound();
    const five = ids('5c')[0] as number;
    // 空选、超过 5 张、不存在的实例、重复实例
    for (const bad of [[], ids('5c 5d 3s 2h 9c Jd'), [999], [five, five]]) {
      const r = playCards(s, bad);
      expect(r.ok).toBe(false);
      expect(r.state).toBe(s);
    }
    const empty = playCards(s, []);
    expect(empty.ok ? '' : text(empty.reason)).toContain('1–5');
    const noDiscards = { ...s, discardsLeft: 0 };
    const r = discardCards(noDiscards, ids('2c'));
    expect(r.ok).toBe(false);
    expect(r.state).toBe(noDiscards);
    const d = must(discardCards(withHand(s, HAND), ids('2c 3h')));
    expect([d.discardsLeft, d.discardsUsed, d.hand.length]).toEqual([2, 1, 8]);
    expect(playCards({ ...s, phase: 'shop' }, ids('5c')).ok).toBe(false);
    expect(discardCards({ ...s, phase: 'blind-select' }, ids('5c')).ok).toBe(false);
    expect(selectBlind(s).ok).toBe(false);
  });

  it('每轮开始整副重洗', () => {
    const again = must(selectBlind({ ...startRound(), phase: 'blind-select' }));
    expect(new Set([...again.hand, ...again.drawPile].map((c) => c.uid)).size).toBe(52);
  });

  it('出牌用尽未达标判负', () => {
    const s = withHand({ ...startRound(), handsLeft: 1 }, HAND);
    const after = must(playCards(s, ids('2c')));
    expect(after.phase).toBe('defeat');
    expect(after.stats.bestHandScore).toBeGreaterThan(0);
  });
});

describe('阶段流转', () => {
  it('小盲 → 结算 → 商店 → 大盲 → Boss → 底注 2 小盲', () => {
    let s = startRound('FLOW');
    s = toShop(s);
    expect([s.phase, s.shop?.items.length]).toEqual(['shop', 2]);
    s = must(leaveShop(s));
    expect([s.phase, s.blindIndex, s.ante]).toEqual(['blind-select', 1, 1]);
    s = must(selectBlind(s));
    expect(targetScore(s)).toBe(450);
    const bigWon = must(playCards(withHand(nearlyWon(s), HAND), ids('5c 5d')));
    expect(previewCashout(bigWon).blindReward).toBe(4);
    s = must(claimCashout(bigWon));
    s = must(leaveShop(s));
    expect([s.blindIndex, s.ante]).toEqual([2, 1]);
    s = must(selectBlind(s));
    expect(targetScore(s)).toBe(600);
    const boss = s.bossId;
    s = toShop(s);
    s = must(leaveShop(s));
    expect([s.phase, s.blindIndex, s.ante]).toEqual(['blind-select', 0, 2]);
    expect(s.bossId).not.toBe(boss);
    expect(s.bossAppearances[boss]).toBe(1);
    expect(s.playedThisAnte).toEqual([]);
  });

  it('结算确认前不进商店；结算只加一次', () => {
    const won = must(playCards(withHand(nearlyWon(startRound()), HAND), ids('5c 5d')));
    expect([won.phase, won.shop]).toEqual(['cashout', null]);
    const claimed = must(claimCashout(won));
    // $4 + 奖励 $3 + 未用出牌 3×$1
    expect(claimed.money).toBe(10);
    expect(claimCashout(claimed).ok).toBe(false);
    expect(leaveShop(won).ok).toBe(false);
    expect(buyShopItem(won, 0).ok).toBe(false);
    expect(rerollShop(won).ok).toBe(false);
  });
});

describe('契符买卖与调序', () => {
  it('出售：得售价、立即移除；cashout 阶段不可出售', () => {
    const s = withJokers(startRound(), ['gravel', 'corona']);
    const sold = must(sellJoker(s, 2));
    expect(sold.money).toBe(8);
    expect(sold.jokers.map((j) => j.id)).toEqual(['gravel']);
    expect(sellJoker({ ...s, phase: 'cashout' }, 1).ok).toBe(false);
    expect(sellJoker(s, 99).ok).toBe(false);
  });

  it('调序改变计分结果', () => {
    const s = withJokers(withHand(startRound(), HAND), ['stardust', 'corona']);
    expect(must(playCards(s, ids('5c 5d'))).roundScore).toBe(240);
    const moved = must(reorderJoker(s, 1, 1));
    expect(moved.jokers.map((j) => j.id)).toEqual(['corona', 'stardust']);
    expect(must(playCards(moved, ids('5c 5d'))).roundScore).toBe(160);
    expect(reorderJoker(s, 1, -1).ok).toBe(false);
    expect(reorderJoker({ ...s, phase: 'cashout' }, 1, 1).ok).toBe(false);
  });
});

describe('商店', () => {
  it('购买：扣星币、入槽、货架售出；星币不足或槽满拒绝且不变', () => {
    const shop = toShop(startRound('SHOP'));
    const offer = shop.shop?.items[0];
    if (!offer || offer.kind !== 'joker' || !offer.jokerId) throw new Error('货架为空');
    const cost = jokerDef(offer.jokerId).cost;
    const poor = { ...shop, money: cost - 1 };
    const r = buyShopItem(poor, 0);
    expect(r.ok).toBe(false);
    expect(r.ok ? '' : text(r.reason)).toContain('星币不足');
    expect([r.state.money, r.state.jokers.length, r.state.shop?.items[0]?.sold]).toEqual([cost - 1, 0, false]);
    const rich = { ...shop, money: 10 };
    const bought = must(buyShopItem(rich, 0));
    expect([bought.money, bought.jokers.map((j) => j.id), bought.shop?.items[0]?.sold]).toEqual([
      10 - cost,
      [offer.jokerId],
      true,
    ]);
    expect(buyShopItem(bought, 0).ok).toBe(false);
    const full = { ...rich, jokers: own(5) };
    expect(buyShopItem(full, 0).ok).toBe(false);
    expect(buyShopItem({ ...rich, phase: 'round' }, 0).ok).toBe(false);
  });

  it('重摇价格 $5 → $6，离店后重置为 $5；只换两个货架', () => {
    const shop = { ...toShop(startRound('REROLL')), money: 100 };
    const first = must(rerollShop(shop));
    expect([first.money, first.shop?.items.length, first.shop?.items.every((o) => !o.sold)]).toEqual([95, 2, true]);
    const second = must(rerollShop(first));
    expect(second.money).toBe(89);
    const nextShop = toShop(must(selectBlind(must(leaveShop(second)))));
    const again = must(rerollShop({ ...nextShop, money: 100 }));
    expect(again.money).toBe(95);
    expect(rerollShop({ ...shop, money: 4 }).ok).toBe(false);
  });
});
