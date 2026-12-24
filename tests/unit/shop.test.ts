import { describe, expect, it } from 'vitest';
import { offerCost, rerollPrice, rollOffer, rollRarity, rollShop } from '../../src/engine/shop';
import { Rng } from '../../src/engine/rng';
import { JOKERS } from '../../src/content/jokers';
import { rerollShop } from '../../src/engine/run';
import { must, startRound, withHand, withJokers } from './runHelpers';
import { ids } from './helpers';
import { playCards, claimCashout } from '../../src/engine/run';
import { targetScore } from '../../src/engine/bosses';

describe('商店货架', () => {
  it('稀有度权重 70/25/5：2000 个样本偏差不超过 3 个百分点', () => {
    const rng = new Rng(2024);
    const counts = { common: 0, uncommon: 0, rare: 0 };
    const n = 2000;
    for (let i = 0; i < n; i++) counts[rollRarity(rng)] += 1;
    const pct = (v: number) => (v / n) * 100;
    expect(Math.abs(pct(counts.common) - 70)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(counts.uncommon) - 25)).toBeLessThanOrEqual(3);
    expect(Math.abs(pct(counts.rare) - 5)).toBeLessThanOrEqual(3);
  });

  it('每个货架先选稀有度再等概率选契符；每次 2 个货架，允许重复', () => {
    const rng = new Rng(7);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const offer = rollOffer(rng);
      const def = JOKERS.find((j) => j.id === offer.jokerId);
      expect(def).toBeDefined();
      expect(offer.sold).toBe(false);
      expect(offerCost(offer)).toBe(def?.cost);
      seen.add(offer.jokerId);
    }
    // 200 次应覆盖大多数普通契符（普通共 17 张）
    const commons = JOKERS.filter((j) => j.rarity === 'common');
    expect(commons.filter((j) => seen.has(j.id)).length).toBeGreaterThanOrEqual(12);
    expect(rollShop(rng)).toHaveLength(2);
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
