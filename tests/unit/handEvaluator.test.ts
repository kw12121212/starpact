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

  it('顺子必须由互不重复的点数组成：含重复点数的 5 张不是顺子', () => {
    const cs = cards('2c 3d 4h 5s 5c');
    expect(evalType(cs)).toBe('pair');
    expect(evalIds(cs)).toEqual(['5-spades', '5-clubs']);
    // 重复点数在顺子的任意位置都一样
    expect(evalType(cards('2c 2d 3h 4s 5c'))).toBe('pair');
    expect(evalType(cards('9c 10d Jh Js Qc'))).toBe('pair');
    expect(evalType(cards('10c Jd Jh Qs Kc'))).toBe('pair');
    // A 作低牌时同理
    expect(evalType(cards('Ac 2d 3h 4s 4c'))).toBe('pair');
  });

  it('四芒：重复点数每个点数只取一张，只计取出的 4 张；去重后不足 4 个点数不算顺子', () => {
    const cs = cards('2c 3d 4h 5s 5c');
    expect(evalType(cs, FF)).toBe('straight');
    expect(evalIds(cs, FF)).toEqual(['2-clubs', '3-diamonds', '4-hearts', '5-spades']);
    const cs2 = cards('2c 2d 3h 4s 5c');
    expect(evalType(cs2, FF)).toBe('straight');
    expect(evalIds(cs2, FF)).toEqual(['2-clubs', '3-hearts', '4-spades', '5-clubs']);
    expect(evalType(cards('2c 2d 2h 3s 4c'), FF)).toBe('three-of-a-kind');
    // 只打出 4 张且含重复点数：去重后只剩 3 个点数
    expect(evalType(cards('2c 3d 4h 4s'), FF)).toBe('pair');
    expect(evalType(cards('2c 3d 4h 4s'), O)).toBe('pair');
  });

  it('四芒：重复点数里有与其余牌同花的一张时判为同花顺，且不随打出顺序变化', () => {
    expect(evalType(cards('5s 2h 3h 4h 5h'), FF)).toBe('straight-flush');
    expect(evalIds(cards('5s 2h 3h 4h 5h'), FF)).toEqual(['2-hearts', '3-hearts', '4-hearts', '5-hearts']);
    expect(evalType(cards('2h 3h 4h 5h 5s'), FF)).toBe('straight-flush');
    expect(evalIds(cards('2h 3h 4h 5h 5s'), FF)).toEqual(['2-hearts', '3-hearts', '4-hearts', '5-hearts']);
    expect(evalIds(cards('2h 5s 3h 4h 5h'), FF)).toEqual(['2-hearts', '3-hearts', '4-hearts', '5-hearts']);
    // 其余牌不同花：仍是顺子，只计 4 张
    expect(evalType(cards('2c 3d 4h 5s 5c'), FF)).toBe('straight');
  });

  it('曲径：跳点规则不变，重复点数同样不算顺子', () => {
    expect(evalType(cards('2c 3d 5s 6h 6c'), SC)).toBe('pair');
    // 四芒 + 曲径：去重后 4 个点数，允许跳 1 个
    expect(evalType(cards('2c 3d 5s 6h 6c'), { fourfold: true, byway: true })).toBe('straight');
    expect(evalIds(cards('2c 3d 5s 6h 6c'), { fourfold: true, byway: true })).toEqual(['2-clubs', '3-diamonds', '5-spades', '6-hearts']);
  });

  it('四芒：5 张成顺但只有 4 张同花时判为同花顺，只计这 4 张；非四芒仍是顺子', () => {
    expect(evalType(cards('2h 3h 4h 5h 6s'), FF)).toBe('straight-flush');
    expect(evalIds(cards('2h 3h 4h 5h 6s'), FF)).toEqual(['2-hearts', '3-hearts', '4-hearts', '5-hearts']);
    // 杂花的那张排在最前也一样
    expect(evalIds(cards('6s 2h 3h 4h 5h'), FF)).toEqual(['2-hearts', '3-hearts', '4-hearts', '5-hearts']);
    expect(evalType(cards('2h 3h 4h 5h 6s'), O)).toBe('straight');
    expect(evalIds(cards('2h 3h 4h 5h 6s'), O)).toHaveLength(5);
    // 没有同花的 4 张：仍是普通顺子，5 张全计
    expect(evalType(cards('2h 3h 4s 5c 6d'), FF)).toBe('straight');
    expect(evalIds(cards('2h 3h 4s 5c 6d'), FF)).toHaveLength(5);
  });

  it('四芒 + 曲径：4 张同花且允许跳 1 个点数时判为同花顺，只计这 4 张', () => {
    const FB = { fourfold: true, byway: true };
    expect(evalType(cards('2h 3h 5h 6h 7c'), FB)).toBe('straight-flush');
    expect(evalIds(cards('2h 3h 5h 6h 7c'), FB)).toEqual(['2-hearts', '3-hearts', '5-hearts', '6-hearts']);
    // 整手 5 张同花成顺（跳点）：仍计 5 张
    expect(evalType(cards('2h 3h 5h 6h 7h'), FB)).toBe('straight-flush');
    expect(evalIds(cards('2h 3h 5h 6h 7h'), FB)).toHaveLength(5);
    // 只有曲径：5 张不同花，仍是顺子
    expect(evalType(cards('2h 3h 5h 6h 7c'), SC)).toBe('straight');
    // 曲径下有好几种去 1 张的组合：只要有一种 4 张同花成顺就算
    expect(evalIds(cards('5h 6s 7h 8h 10h'), FB)).toEqual(['5-hearts', '7-hearts', '8-hearts', '10-hearts']);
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
