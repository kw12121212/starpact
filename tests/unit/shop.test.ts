import { describe, expect, it } from 'vitest';
import { text } from './messageText';
import type { RunState } from '../../src/engine/types';
import { CASKET_CHOICES, CASKET_PRICE, itemCost, rerollPrice, rollCasket, rollItem, rollPackOptions, rollRarity, rollShop } from '../../src/engine/shop';
import { Rng } from '../../src/engine/rng';
import { JOKERS } from '../../src/content/jokers';
import { consumableDef, consumablesOfKind } from '../../src/content/consumables';
import { buyCasket, buyShopItem, pickPackOption, skipPack } from '../../src/engine/run';
import { sellConsumable, useConsumable } from '../../src/engine/consumables';
import { mustValue, withInstruments } from './runHelpers';
import { leaveShop, rerollShop, sellJoker } from '../../src/engine/run';
import { must, startRound, withHand, withJokers } from './runHelpers';
import { ids } from './helpers';
import { playCards, claimCashout } from '../../src/engine/run';
import { parseSave, serializeSave } from '../../src/engine/save';
import { targetScore } from '../../src/engine/bosses';

describe('商店货架', () => {
  it('稀有度权重 70/25/5：2000 个样本偏差不超过 3 个百分点', () => {
    const rng = new Rng(2024);
    const counts = { common: 0, uncommon: 0, rare: 0 };
    const n = 2000;
    for (let i = 0; i < n; i++) counts[rollRarity(rng)] += 1;
    const pct = (v: number) => (v / n) * 100;
    expect(Math.abs(pct(counts.common ?? 0) - 70)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(counts.uncommon ?? 0) - 25)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(counts.rare ?? 0) - 5)).toBeLessThanOrEqual(3);
  });

  it('商品位：先按 20/4/4 选类别；契符按稀有度再等概率；星仪类别内等概率', () => {
    const rng = new Rng(7);
    const counts: Record<string, number> = { joker: 0, oracle: 0, orbit: 0 };
    const seen = new Set<string>();
    const n = 2800;
    for (let i = 0; i < n; i++) {
      const item = rollItem(rng);
      counts[item.kind] = (counts[item.kind] ?? 0) + 1;
      expect(item.sold).toBe(false);
      if (item.kind === 'joker') {
        const def = JOKERS.find((j) => j.id === item.jokerId);
        expect(def).toBeDefined();
        expect(item.consumableId).toBeNull();
        expect(itemCost(item)).toBe(def?.cost);
        seen.add(item.jokerId!);
      } else {
        expect(item.jokerId).toBeNull();
        expect(consumableDef(item.consumableId!).kind).toBe(item.kind);
        expect(itemCost(item)).toBe(consumableDef(item.consumableId!).cost);
      }
    }
    const pct = (v: number) => (v / n) * 100;
    expect(Math.abs(pct(counts.joker ?? 0) - (20 / 28) * 100)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(counts.oracle ?? 0) - (4 / 28) * 100)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(counts.orbit ?? 0) - (4 / 28) * 100)).toBeLessThanOrEqual(3);
    const commons = JOKERS.filter((j) => j.rarity === 'common');
    expect(commons.filter((j) => seen.has(j.id)).length).toBeGreaterThanOrEqual(12);
    // 整店：2 个商品位 + 2 个星匣位
    const shop = rollShop(rng, false);
    expect(shop.items).toHaveLength(2);
    expect(shop.caskets).toHaveLength(2);
  });

  it('星匣类型权重 20/20/15/25/20（v0.3 五类）、尺寸 50/30/20（偏差不超过 3 个百分点）', () => {
    const rng = new Rng(99);
    const types: Record<string, number> = { orbit: 0, oracle: 0, mutation: 0, joker: 0, standard: 0 };
    const sizes: Record<string, number> = { small: 0, large: 0, mega: 0 };
    const n = 3000;
    for (let i = 0; i < n; i++) {
      const c = rollCasket(rng);
      types[c.type] = (types[c.type] ?? 0) + 1;
      sizes[c.size] = (sizes[c.size] ?? 0) + 1;
    }
    const pct = (v: number) => (v / n) * 100;
    expect(Math.abs(pct(types.orbit ?? 0) - 20)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(types.oracle ?? 0) - 20)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(types.mutation ?? 0) - 15)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(types.joker ?? 0) - 25)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(types.standard ?? 0) - 20)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(sizes.small ?? 0) - 50)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(sizes.large ?? 0) - 30)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(sizes.mega ?? 0) - 20)).toBeLessThanOrEqual(3);
    // 首店第 1 个星匣位固定契符匣；尺寸仍随机
    for (let i = 0; i < 50; i++) {
      const shop = rollShop(rng, true);
      expect(shop.caskets[0]!.type).toBe('joker');
    }
    expect([CASKET_PRICE.small, CASKET_PRICE.large, CASKET_PRICE.mega]).toEqual([4, 6, 8]);
    expect([CASKET_CHOICES.small, CASKET_CHOICES.large, CASKET_CHOICES.mega]).toEqual([3, 4, 5]);
  });
});

describe('混沌：每家商店第 1 次重摇免费且不计入涨价', () => {
  it('连续重摇三次：$0、$5、$6', () => {
    let s = startRound('CHAOS', { money: 50 });
    s = withJokers(s, ['mayhem']);
    const won = must(playCards(withHand({ ...s, roundScore: targetScore(s) - 1 }, HAND), ids('5c 5d')));
    let shop = must(claimCashout(won));
    expect(rerollPrice(shop.jokers, shop.shop!)).toBe(0);
    const m0 = shop.money;
    shop = must(rerollShop(shop));
    expect(shop.money).toBe(m0);
    expect(rerollPrice(shop.jokers, shop.shop!)).toBe(5);
    shop = must(rerollShop(shop));
    expect(shop.money).toBe(m0 - 5);
    shop = must(rerollShop(shop));
    expect(shop.money).toBe(m0 - 11);
  });

  it('没有混沌时首摇 $5', () => {
    const s = startRound('NOCHAOS', { money: 50 });
    const won = must(playCards(withHand({ ...s, roundScore: targetScore(s) - 1 }, HAND), ids('5c 5d')));
    const shop = must(claimCashout(won));
    expect(rerollPrice(shop.jokers, shop.shop!)).toBe(5);
  });
});

const HAND = '5c 5d 3s 2h 9c Jd 2c 3h';

/** 进入首店（星币充足） */
function firstShop(seed = 'PACK', money = 30): RunState {
  const s = startRound(seed, { money });
  const won = must(playCards(withHand({ ...s, roundScore: targetScore(s) - 1 }, HAND), ids('5c 5d')));
  return { ...must(claimCashout(won)), money };
}

/** 把指定星匣位设成指定星匣 */
function withCasket(s: RunState, slot: number, type: 'orbit' | 'oracle' | 'mutation' | 'joker', size: 'small' | 'large' | 'mega' = 'small'): RunState {
  const caskets = [...s.shop!.caskets];
  caskets[slot] = { type, size, sold: false };
  return { ...s, shop: { ...s.shop!, caskets } };
}

describe('星匣与开匣', () => {
  it('首店：第 1 个星匣位为契符匣，第 2 个按权重；重摇后 4 个位置全部替换', () => {
    const shop = firstShop();
    expect(shop.shopCount).toBe(1);
    expect(shop.shop!.caskets[0]!.type).toBe('joker');
    const before = JSON.stringify(shop.shop!.items) + JSON.stringify(shop.shop!.caskets[1]);
    const rerolled = must(rerollShop(shop));
    expect(JSON.stringify(rerolled.shop!.items) + JSON.stringify(rerolled.shop!.caskets[1])).not.toBe(before);
    // 重摇不再保证契符匣
    for (let i = 0; i < 20; i++) expect(['orbit', 'oracle', 'mutation', 'joker', 'standard']).toContain(rerolled.shop!.caskets[0]!.type);
  });

  it('购买星轨小匣：扣 $4、标记已售、进入开匣并展示 3 个互不重复的星轨选项', () => {
    const s = withCasket(firstShop('PACK1', 10), 0, 'orbit');
    const r = must(buyCasket(s, 0));
    expect(r.money).toBe(6);
    expect(r.phase).toBe('pack');
    expect(r.shop!.caskets[0]!.sold).toBe(true);
    expect(r.shop!.pack!.options).toHaveLength(3);
    const ids = r.shop!.pack!.options.map((o) => (o.kind === 'consumable' ? o.consumableId : o.kind === 'joker' ? o.jokerId : `${o.rank}-${o.suit}`));
    expect(new Set(ids).size).toBe(3);
    for (const o of r.shop!.pack!.options) {
      if (o.kind === 'consumable') expect(consumableDef(o.consumableId).kind).toBe('orbit');
    }
    expect(consumablesOfKind('orbit')).toHaveLength(12);
  });

  it('大匣 4 选 1、巨匣 5 选 1；星变匣只出星变；契符匣包内不重复', () => {
    const rng = new Rng(5);
    expect(rollPackOptions(rng, { type: 'oracle', size: 'large' })).toHaveLength(4);
    const mega = rollPackOptions(rng, { type: 'mutation', size: 'mega' });
    expect(mega).toHaveLength(5);
    expect(new Set(mega.map((o) => (o.kind === 'consumable' ? o.consumableId : o.kind === 'joker' ? o.jokerId : `${o.rank}-${o.suit}`))).size).toBe(5);
    for (const o of mega) if (o.kind === 'consumable') expect(consumableDef(o.consumableId).kind).toBe('mutation');
    const jokers = rollPackOptions(new Rng(11), { type: 'joker', size: 'mega' });
    expect(new Set(jokers.map((o) => (o.kind === 'joker' ? o.jokerId : o.kind === 'consumable' ? o.consumableId : `${o.rank}-${o.suit}`))).size).toBe(5);
  });

  it('选择：加入第一个空槽并回到商店；跳过：不获得并回到商店', () => {
    const s = withCasket(firstShop('PACK2', 10), 0, 'orbit');
    const opened = must(buyCasket(s, 0));
    const picked = must(pickPackOption(opened, 1));
    expect(picked.phase).toBe('shop');
    expect(picked.shop!.pack).toBeNull();
    expect(picked.instruments.map((i) => i.id)).toEqual([expect.any(String)]);
    expect(consumableDef(picked.instruments[0]!.id).kind).toBe('orbit');
    const again = must(buyCasket(withCasket(picked, 1, 'oracle'), 1));
    expect(again.money).toBe(picked.money - 4);
    const skipped = must(skipPack(again));
    expect([skipped.phase, skipped.shop!.pack, skipped.instruments.length]).toEqual(['shop', null, 1]);
    // 已售星匣不能再买
    expect(buyCasket(skipped, 0).ok).toBe(false);
  });

  it('槽满或星币不足时拒绝购买星匣，不扣星币、星匣仍可买', () => {
    const s = withCasket(withInstruments(firstShop('PACK3', 10), ['bounty', 'lone-star']), 0, 'orbit');
    const r = buyCasket(s, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(text(r.reason)).toContain('星仪槽已满');
    expect(r.state.money).toBe(10);
    expect(r.state.shop!.caskets[0]!.sold).toBe(false);
    const poor = withCasket(firstShop('PACK4', 3), 0, 'orbit', 'small');
    const r2 = buyCasket(poor, 0);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(text(r2.reason)).toContain('星币不足');
    // 契符匣需要空契符槽
    const fullJokers = withJokers(firstShop('PACK5', 10), ['stardust', 'gravel', 'prism', 'guise', 'hoard']);
    const r3 = buyCasket(withCasket(fullJokers, 0, 'joker'), 0);
    expect(r3.ok).toBe(false);
    if (!r3.ok) expect(text(r3.reason)).toContain('契符槽已满');
  });

  it('开匣阶段禁止重摇、离店、再购买、使用与出售；星币与选项不变', () => {
    const s = withInstruments(withCasket(firstShop('PACK6', 10), 0, 'orbit'), ['bounty']);
    const opened = must(buyCasket(s, 0));
    const snapshot = JSON.stringify(opened);
    const uid = opened.instruments[0]!.uid;
    for (const r of [rerollShop(opened), leaveShop(opened), buyCasket(opened, 1), buyShopItem(opened, 0), sellConsumable(opened, uid), useConsumable(opened, uid), sellJokerOr(opened)]) {
      expect(r.ok).toBe(false);
      expect(JSON.stringify(r.state)).toBe(snapshot);
    }
    // 开匣中选不存在的选项被拒
    expect(pickPackOption(opened, 9).ok).toBe(false);
  });

  it('同种子同操作序列结果一致；开匣中途存档往返恢复相同选项与随机数', () => {
    const run = () => {
      const s = withCasket(firstShop('PACK7', 20), 0, 'joker', 'mega');
      const a = must(buyCasket(s, 0));
      const b = must(pickPackOption(a, 2));
      return must(rerollShop(b)).shop;
    };
    expect(JSON.stringify(run())).toBe(JSON.stringify(run()));
    const s = withCasket(firstShop('PACK8', 20), 0, 'joker', 'large');
    const opened = must(buyCasket(s, 0));
    const restored = parseSave(serializeSave(opened));
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.value.run.phase).toBe('pack');
    expect(restored.value.run.shop!.pack).toEqual(opened.shop!.pack);
    expect(restored.value.run.rngState).toBe(opened.rngState);
    // 阶段与开匣状态不一致被拒
    expect(parseSave(serializeSave({ ...opened, phase: 'shop' as const })).ok).toBe(false);
  });

  it('商品位可买星轨/星谕（内容表价格，槽满/星币不足拒绝且不扣款）', () => {
    const base = firstShop('ITEM', 10);
    const withOrbit: RunState = { ...base, shop: { ...base.shop!, items: [{ kind: 'orbit', jokerId: null, consumableId: 'lone-star', sold: false }, base.shop!.items[1]!] } };
    const bought = must(buyShopItem(withOrbit, 0));
    expect(bought.money).toBe(10 - 3);
    expect(bought.instruments.map((i) => i.id)).toEqual(['lone-star']);
    expect(bought.shop!.items[0]!.sold).toBe(true);
    expect(buyShopItem(bought, 0).ok).toBe(false);
    const full = withInstruments(withOrbit, ['bounty', 'guide-star']);
    const r = buyShopItem(full, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(text(r.reason)).toContain('星仪槽已满');
    expect(r.state.money).toBe(10);
    // 对局中使用星仪后等级生效
    const round = withInstruments(startRound('ITEM2'), ['twin-birth']);
    const used = mustValue(useConsumable(round, round.instruments[0]!.uid));
    expect(used.state.handLevels.pair).toBe(2);
  });
});

function sellJokerOr(s: RunState) {
  return sellJoker(s, s.jokers[0]?.uid ?? 0);
}
