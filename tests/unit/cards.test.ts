import { describe, expect, it } from 'vitest';
import {
  cardFace,
  cardName,
  cardsByUids,
  chipValue,
  DECK_SIZE,
  fullDeck,
  isCardUid,
  isEvenRank,
  isFace,
  isOddRank,
  isValidFace,
  makeCard,
} from '../../src/engine/cards';
import { Rng } from '../../src/engine/rng';

describe('标准牌组', () => {
  it('52 张：4 花色 × 13 点数，实例 uid 按固定顺序 1–52 且唯一', () => {
    const deck = fullDeck();
    expect(deck).toHaveLength(DECK_SIZE);
    expect(new Set(deck.map((c) => c.uid)).size).toBe(52);
    expect(deck[0]).toEqual({ uid: 1, rank: 2, suit: 'spades' });
    expect(deck.at(-1)).toEqual({ uid: 52, rank: 14, suit: 'diamonds' });
    // 同一花色内点数递增、uid 连续；不同花色各占 13 个
    expect(deck.filter((c) => c.suit === 'hearts').map((c) => c.uid)).toEqual(
      Array.from({ length: 13 }, (_, i) => 14 + i),
    );
  });

  it('牌面标签只表示点数与花色，不承担身份', () => {
    expect(cardFace(14, 'spades')).toBe('A-spades');
    expect(cardFace(10, 'hearts')).toBe('10-hearts');
    expect(cardName(makeCard(1, 6, 'spades'))).toBe('黑桃6');
    // 两张同牌面的实例：标签相同、身份不同
    const copy = makeCard(53, 14, 'spades');
    const original = fullDeck().find((c) => c.uid === 13)!; // A-spades
    expect(cardFace(copy.rank, copy.suit)).toBe(cardFace(original.rank, original.suit));
    expect(copy.uid).not.toBe(original.uid);
  });

  it('实例 uid 与牌面校验', () => {
    expect(isCardUid(1)).toBe(true);
    expect(isCardUid(0)).toBe(false);
    expect(isCardUid(1.5)).toBe(false);
    expect(isCardUid('7')).toBe(false);
    expect(isValidFace({ rank: 2, suit: 'spades' })).toBe(true);
    expect(isValidFace({ rank: 1, suit: 'spades' })).toBe(false);
    expect(isValidFace({ rank: 15, suit: 'spades' })).toBe(false);
    expect(isValidFace({ rank: 5, suit: 'stars' })).toBe(false);
  });

  it('按实例 uid 取牌：保持给定顺序，同牌面副本互不混淆', () => {
    const deck = fullDeck();
    const as = deck.find((c) => c.uid === 13)!;
    const copy = makeCard(53, as.rank, as.suit);
    const pile = [copy, ...deck.slice(0, 3), as];
    expect(cardsByUids(pile, [as.uid, copy.uid]).map((c) => c.uid)).toEqual([13, 53]);
    expect(() => cardsByUids(pile, [999])).toThrow('没有 uid 为 999 的牌');
  });

  it('点数筹码：2–10 面值，J/Q/K=10，A=11', () => {
    expect(chipValue(makeCard(1, 5, 'clubs'))).toBe(5);
    expect(chipValue(makeCard(1, 10, 'hearts'))).toBe(10);
    expect(chipValue(makeCard(1, 11, 'spades'))).toBe(10);
    expect(chipValue(makeCard(1, 12, 'diamonds'))).toBe(10);
    expect(chipValue(makeCard(1, 13, 'clubs'))).toBe(10);
    expect(chipValue(makeCard(1, 14, 'spades'))).toBe(11);
  });

  it('人头/奇偶/黑色判定', () => {
    expect(isFace(makeCard(1, 11, 'hearts'))).toBe(true);
    expect(isFace(makeCard(1, 14, 'hearts'))).toBe(false);
    expect(isEvenRank(makeCard(1, 10, 'hearts'))).toBe(true);
    expect(isEvenRank(makeCard(1, 14, 'hearts'))).toBe(false);
    expect(isOddRank(makeCard(1, 14, 'hearts'))).toBe(true);
    expect(isOddRank(makeCard(1, 12, 'hearts'))).toBe(false);
    expect(isOddRank(makeCard(1, 3, 'hearts'))).toBe(true);
  });

  it('洗牌保持 52 张且可复现', () => {
    const deck = fullDeck();
    const a = new Rng(99).shuffle(deck);
    const b = new Rng(99).shuffle(deck);
    expect(a).toHaveLength(52);
    expect(new Set(a.map((c) => c.uid)).size).toBe(52);
    expect(a.map((c) => c.uid)).toEqual(b.map((c) => c.uid));
  });
});
