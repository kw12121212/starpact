import { describe, expect, it } from 'vitest';
import {
  cardById,
  chipValue,
  fullDeck,
  isCardId,
  isEvenRank,
  isFace,
  isOddRank,
  makeCard,
} from '../../src/engine/cards';
import { Rng } from '../../src/engine/rng';

describe('标准牌组', () => {
  it('52 张：4 花色 × 13 点数，id 唯一且稳定', () => {
    const deck = fullDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((c) => c.id)).size).toBe(52);
    expect(deck[0]).toEqual({ id: '2-spades', rank: 2, suit: 'spades' });
    expect(deck.at(-1)).toEqual({ id: 'A-diamonds', rank: 14, suit: 'diamonds' });
  });

  it('id 解析往返', () => {
    for (const c of fullDeck()) {
      expect(cardById(c.id)).toEqual(c);
      expect(isCardId(c.id)).toBe(true);
    }
    expect(isCardId('1-spades')).toBe(false);
    expect(isCardId('A-stars')).toBe(false);
    expect(cardById('zz-nope')).toBeNull();
    expect(cardById('nodash')).toBeNull();
  });

  it('点数筹码：2–10 面值，J/Q/K=10，A=11', () => {
    expect(chipValue(makeCard(5, 'clubs'))).toBe(5);
    expect(chipValue(makeCard(10, 'hearts'))).toBe(10);
    expect(chipValue(makeCard(11, 'spades'))).toBe(10);
    expect(chipValue(makeCard(12, 'diamonds'))).toBe(10);
    expect(chipValue(makeCard(13, 'clubs'))).toBe(10);
    expect(chipValue(makeCard(14, 'spades'))).toBe(11);
  });

  it('人头/奇偶/黑色判定', () => {
    expect(isFace(makeCard(11, 'hearts'))).toBe(true);
    expect(isFace(makeCard(14, 'hearts'))).toBe(false);
    expect(isEvenRank(makeCard(10, 'hearts'))).toBe(true);
    expect(isEvenRank(makeCard(14, 'hearts'))).toBe(false);
    expect(isOddRank(makeCard(14, 'hearts'))).toBe(true);
    expect(isOddRank(makeCard(12, 'hearts'))).toBe(false);
    expect(isOddRank(makeCard(3, 'hearts'))).toBe(true);
  });

  it('洗牌保持 52 张且可复现', () => {
    const deck = fullDeck();
    const a = new Rng(99).shuffle(deck);
    const b = new Rng(99).shuffle(deck);
    expect(a).toHaveLength(52);
    expect(new Set(a.map((c) => c.id)).size).toBe(52);
    expect(a.map((c) => c.id)).toEqual(b.map((c) => c.id));
  });
});
