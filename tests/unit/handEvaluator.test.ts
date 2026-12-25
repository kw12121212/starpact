import { describe, expect, it } from 'vitest';
import { evaluateHand, hasPair, hasThree, rankCounts } from '../../src/engine/handEvaluator';
import type { Card } from '../../src/engine/types';
import { cardFace } from '../../src/engine/cards';
import { cards } from './helpers';

const O = { fourfold: false, byway: false };
const FF = { fourfold: true, byway: false };
const SC = { fourfold: false, byway: true };
const evalType = (cs: Card[], o = O) => evaluateHand(cs, o).handType;
// 计分牌用牌面标签表示，便于断言
const evalIds = (cs: Card[], o = O) => {
  const res = evaluateHand(cs, o);
  return cs.filter((c) => res.scoringCardUids.includes(c.uid)).map((c) => cardFace(c.rank, c.suit));
};

describe('12 种牌型判定', () => {
  it('高牌只计最高一张', () => {
    const cs = cards('Ac 9d 7s 5h 3c');
    expect(evalType(cs)).toBe('high-card');
    expect(evalIds(cs)).toEqual(['A-clubs']);
  });

  it('一对计对子两张', () => {
    const cs = cards('5c 5d 3s 2h');
    expect(evalType(cs)).toBe('pair');
    expect(evalIds(cs)).toEqual(['5-clubs', '5-diamonds']);
  });

  it('两对计四张，踢脚不计', () => {
    const cs = cards('Ks Kh 4c 4d 9s');
    expect(evalType(cs)).toBe('two-pair');
    expect(evalIds(cs)).toEqual(['K-spades', 'K-hearts', '4-clubs', '4-diamonds']);
  });

  it('三条计三张', () => {
    const cs = cards('7s 7h 7c 2d 9s');
    expect(evalType(cs)).toBe('three-of-a-kind');
    expect(evalIds(cs)).toEqual(['7-spades', '7-hearts', '7-clubs']);
  });

  it('顺子含 A 作低牌或高牌', () => {
    expect(evalType(cards('As 2h 3d 4c 5s'))).toBe('straight');
    expect(evalType(cards('10h Js Qh Kd Ac'))).toBe('straight');
    expect(evalType(cards('Jh Qs Kd Ac 2c'))).toBe('high-card');
  });

  it('同花 5 张全计', () => {
    const cs = cards('2h 7h 9h Jh Kh');
    expect(evalType(cs)).toBe('flush');
    expect(evalIds(cs)).toHaveLength(5);
  });

  it('葫芦全计', () => {
    expect(evalType(cards('8s 8h 8d Kc Kd'))).toBe('full-house');
    expect(evalIds(cards('8s 8h 8d Kc Kd'))).toHaveLength(5);
  });

  it('四条计四张，踢脚不计', () => {
    const cs = cards('8s 8h 8d 8c Kd');
    expect(evalType(cs)).toBe('four-of-a-kind');
    expect(evalIds(cs)).toEqual(['8-spades', '8-hearts', '8-diamonds', '8-clubs']);
  });

  it('同花顺优先于同花与顺子', () => {
    const cs = cards('10h Jh Qh Kh Ah');
    expect(evalType(cs)).toBe('straight-flush');
    expect(evalIds(cs)).toHaveLength(5);
  });

  it('五条（含重复牌）', () => {
    const cs = [...cards('9s 9h 9d 9c'), cards('9s')[0] as Card];
    expect(evalType(cs)).toBe('five-of-a-kind');
  });

  it('同花葫芦（含重复牌）', () => {
    const cs = [...cards('Qs Qs Qs'), ...cards('7s 7s')];
    expect(evalType(cs)).toBe('flush-house');
  });

  it('同花五条（含重复牌）', () => {
    const cs = [...cards('4c 4c 4c 4c 4c')];
    expect(evalType(cs)).toBe('flush-five');
  });

  it('少于 5 张可判，0 张或超过 5 张报错', () => {
    expect(() => evaluateHand([], O)).toThrow();
    expect(() => evaluateHand(cards('2s 3s 4s 5s 6s 7s'), O)).toThrow();
    expect(evalType(cards('9s'))).toBe('high-card');
    expect(evalType(cards('9s 9h'))).toBe('pair');
  });
});

describe('四芒与曲径', () => {
  it('四芒：4 张同花成同花，杂花不计', () => {
    const cs = cards('Ks Qs Js 9s 2h');
    expect(evalType(cs, FF)).toBe('flush');
    expect(evalIds(cs, FF)).toEqual(['K-spades', 'Q-spades', 'J-spades', '9-spades']);
  });

  it('四芒：恰好打出 4 张同花也算同花', () => {
    expect(evalType(cards('2c 6c 9c Jc'), FF)).toBe('flush');
    expect(evalType(cards('2c 6c 9c Jc'), O)).toBe('high-card');
  });

  it('四芒：4 张成顺，多余一张不计', () => {
    const cs = cards('5c 6d 7h 8s Kc');
    expect(evalType(cs, FF)).toBe('straight');
    expect(evalIds(cs, FF)).toEqual(['5-clubs', '6-diamonds', '7-hearts', '8-spades']);
  });

  it('四芒：同花色 4 张成顺为同花顺', () => {
    expect(evalType(cards('9s 10s Js Qs 2h'), FF)).toBe('straight-flush');
  });

  it('曲径：允许跳过 1 个点数，但不能跳 2 个', () => {
    const cs = cards('2c 3d 5s 6h 7c');
    expect(evalType(cs, SC)).toBe('straight');
    expect(evalIds(cs, SC)).toHaveLength(5);
    expect(evalType(cs, O)).toBe('high-card');
    expect(evalType(cards('2c 3d 6s 6h 7c'), SC)).toBe('pair');
  });
});

describe('包含判断', () => {
  it('含一对/含三条按出现次数', () => {
    expect(hasPair(rankCounts(cards('5c 5d 3s')))).toBe(true);
    expect(hasPair(rankCounts(cards('5c 6d 3s')))).toBe(false);
    expect(hasThree(rankCounts(cards('7c 7d 7s 2h')))).toBe(true);
    expect(hasThree(rankCounts(cards('7c 7d 6s 2h')))).toBe(false);
    expect(hasPair(rankCounts(cards('7c 7d 7s')))).toBe(true);
  });
});
