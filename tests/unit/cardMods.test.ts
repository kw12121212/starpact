// 牌面改造：附魔与星印的计分、覆盖、重触发、禁用、琉璃碎裂、万华、岁金
import { describe, expect, it } from 'vitest';
import type { Card, Edition, Enhancement, RunState } from '../../src/engine/types';
import { EDITION_NAME, ENHANCEMENT_NAME, isEdition, isEnhancement, sharedSuit, suitsOf, withEdition, withEnhancement } from '../../src/engine/cardMods';
import { evaluateHand } from '../../src/engine/handEvaluator';
import { isCardDebuffed } from '../../src/engine/bosses';
import { scoreHand, type ScoreContext } from '../../src/engine/scoring';
import { claimCashout, discardCards, playCards, previewCashout } from '../../src/engine/run';
import { Rng } from '../../src/engine/rng';
import { initialHandLevels } from '../../src/content/hands';
import { parseSave } from '../../src/engine/save';
import { cards, ids } from './helpers';
import { must, startBossRound, startRound, winBlind, withHand, withJokers } from './runHelpers';

function mod(code: string, enh?: Enhancement | null, ed?: Edition | null): Card {
  const c = cards(code)[0]!;
  return { ...c, ...(enh !== undefined ? { enh } : {}), ...(ed !== undefined ? { ed } : {}) };
}

function scoreCtx(played: Card[], over: Partial<ScoreContext> = {}): ScoreContext {
  return {
    jokers: [], played, held: [], discardsLeft: 3, handTypesThisRound: [], handLevels: initialHandLevels(),
    playedThisAnte: [], bossId: null, shadowFrondActive: false, ...over,
  };
}

const labels = (ctx: ScoreContext) => scoreHand(ctx).contributions.map((c) => `${c.label}:${c.value}`);

/**
 * 找一个让前 N 次琉璃骰得到指定结果的随机数状态（Rng 是确定性的）。
 * 例如 rngStateForRolls([true, true]) 让两张琉璃牌都碎裂。
 */
function rngStateForRolls(wanted: readonly boolean[]): number {
  for (let state = 1; state < 100000; state++) {
    const rng = new Rng(state);
    if (wanted.every((hit) => rng.int(4) === 0 === hit)) return state;
  }
  throw new Error('找不到合适的随机数状态');
}

const rngStateFor = (breaks: boolean) => rngStateForRolls([breaks]);

describe('附魔', () => {
  it('炽核：该牌计分时 +30 筹码', () => {
    const r = scoreHand(scoreCtx([mod('5c', 'ember-core')]));
    // 高牌：基础 5 + 点数 5 + 炽核 30 = 40
    expect([r.chips, r.mult, r.score]).toEqual([40, 1, 40]);
    expect(labels(scoreCtx([mod('5c', 'ember-core')]))).toContain(`梅花5·${ENHANCEMENT_NAME['ember-core']}:30`);
  });

  it('流彩：计分时 +4 倍率', () => {
    const r = scoreHand(scoreCtx([mod('5c', 'flow-tint')]));
    expect([r.chips, r.mult]).toEqual([10, 5]);
  });

  it('铁星：留在手中未被打出且未禁用时 ×1.5；被打出则不计', () => {
    const steelK = mod('Ks', 'iron-star');
    const held = scoreHand(scoreCtx(cards('5c 5d'), { held: [steelK] }));
    expect(held.mult).toBeCloseTo(3, 10);
    expect(held.contributions.map((c) => c.label)).toContain(`黑桃K·${ENHANCEMENT_NAME['iron-star']}`);
    const played = scoreHand(scoreCtx([steelK, ...cards('2c 3d')]));
    expect(played.contributions.map((c) => c.label)).not.toContain(`黑桃K·${ENHANCEMENT_NAME['iron-star']}`);
    // 幽叶禁用全部扑克牌时不触发铁星
    const debuffed = scoreHand(scoreCtx(cards('5c 5d'), { held: [steelK], shadowFrondActive: true }));
    expect(debuffed.mult).toBe(2);
  });

  it('覆盖：后施加的附魔替换先前的', () => {
    const tinted = mod('5c', 'flow-tint');
    const forged = withEnhancement(tinted, 'ember-core');
    const r = scoreHand(scoreCtx([forged]));
    expect([r.chips, r.mult]).toEqual([40, 1]);
    expect(forged.enh).toBe('ember-core');
    expect(tinted.enh).toBe('flow-tint');
  });

  it('被禁用的牌不触发附魔计分效果', () => {
    const c = mod('Ah', 'ember-core', 'frost-mark');
    const r = scoreHand(scoreCtx([c, ...cards('9d 7s')], { bossId: 'flame-sever' }));
    // 高牌 A 被禁用：只有基础 5 筹码，没有点数、炽核、霜印
    expect([r.chips, r.mult, r.score]).toEqual([5, 1, 5]);
    expect(r.contributions.map((x) => x.label)).toContain('红桃A（禁用）');
  });
});

describe('星印', () => {
  it('与附魔叠加：炽核 + 霜印的 5 → 5+30+50=85 筹码', () => {
    const r = scoreHand(scoreCtx([mod('5c', 'ember-core', 'frost-mark')]));
    expect(r.chips).toBe(5 + 85);
    expect(r.contributions.map((c) => `${c.label}:${c.value}`)).toEqual([
      '高牌:5', '高牌:1', `梅花5:5`, `梅花5·${ENHANCEMENT_NAME['ember-core']}:30`, `梅花5·${EDITION_NAME['frost-mark']}:50`,
    ]);
  });

  it('焰印 +10 倍率、虹印 ×1.5；覆盖替换', () => {
    expect(scoreHand(scoreCtx([mod('5c', null, 'flame-mark')])).mult).toBe(11);
    expect(scoreHand(scoreCtx([mod('5c', null, 'rainbow-mark')])).mult).toBeCloseTo(1.5, 10);
    const re = withEdition(mod('5c', null, 'frost-mark'), 'rainbow-mark');
    const r = scoreHand(scoreCtx([re]));
    expect([r.chips, r.mult]).toEqual([10, 1.5]);
    expect(isEdition('rainbow-mark')).toBe(true);
    expect(isEdition('ember-core')).toBe(false);
    expect(isEnhancement('frost-mark')).toBe(false);
  });

  it('重触发：首张计分牌带焰印且持有连章，+10 倍率随之重复 3 次', () => {
    const jokers = withJokers(startRound(), ['reprise']).jokers;
    const r = scoreHand(scoreCtx([mod('As', null, 'flame-mark'), ...cards('9d 7s 5h')], { jokers }));
    expect(r.mult).toBe(31);
    expect(r.contributions.filter((c) => c.label === `黑桃A·${EDITION_NAME['flame-mark']}`)).toHaveLength(3);
  });

  it('存档接受带附魔/星印的牌，拒绝非法 id', () => {
    const s = withHand(startRound(), '5c 5d 3s 2h 9c Jd 2c 3h');
    const good: RunState = { ...s, hand: s.hand.map((c, i) => (i === 0 ? mod('5c', 'glass', 'rainbow-mark') : c)) };
    const r = parseSave(JSON.stringify({ schema: 'starpact-save', version: 1, run: good }));
    expect(r.ok).toBe(true);
    const bad: RunState = { ...s, hand: s.hand.map((c, i) => ({ ...c, enh: i === 0 ? 'laser' : null })) as unknown as Card[] };
    expect(parseSave(JSON.stringify({ schema: 'starpact-save', version: 1, run: bad })).ok).toBe(false);
  });
});

describe('琉璃', () => {
  /** 手牌前两张（两张梅花 2）带琉璃；牌组里同一实例同步标记 */
  const withGlassHand = (rngState: number) => {
    const base = withHand(startRound('GLASS'), '2c 2d 3s 4h 9c Jd 7c 3h');
    const glassUids = new Set(base.hand.slice(0, 2).map((c) => c.uid));
    const mark = (c: Card) => (glassUids.has(c.uid) ? { ...c, enh: 'glass' as const } : c);
    return { ...base, rngState, hand: base.hand.map(mark), deck: base.deck.map(mark) };
  };

  it('计分时 ×2；骰中 1/4 时计分后从牌组与弃牌堆移除', () => {
    const s = withGlassHand(rngStateForRolls([true, true]));
    const r = must(playCards(s, ids('2c 2d')));
    expect(r.lastHand!.mult).toBe(8);
    expect(r.deck.some((c) => c.enh === 'glass')).toBe(false);
    expect(r.discardPile.some((c) => c.enh === 'glass')).toBe(false);
    expect(r.deck).toHaveLength(50);
    // 一碎一留：按计分牌从左到右各掷一次
    const mixed = must(playCards(withGlassHand(rngStateForRolls([true, false])), ids('2c 2d')));
    expect(mixed.deck.filter((c) => c.enh === 'glass')).toHaveLength(1);
  });

  it('骰不中：牌留在弃牌堆与牌组中', () => {
    const s = withGlassHand(rngStateForRolls([false, false]));
    const r = must(playCards(s, ids('2c 2d')));
    expect(r.lastHand!.mult).toBe(8);
    expect(r.deck.filter((c) => c.enh === 'glass')).toHaveLength(2);
    expect(r.discardPile.filter((c) => c.enh === 'glass')).toHaveLength(2);
  });

  it('未参与计分、被禁用或只留在手中的琉璃牌不掷骰', () => {
    // 留在手中：出另一手牌，随机数状态不因琉璃推进
    const s = withGlassHand(12345);
    const before = new Rng(12345);
    const expected = before.state; // 仅比较状态推进：出牌流程里只有补牌等固定消耗
    const r = must(playCards(s, ids('3s 4h')));
    expect(r.deck.filter((c) => c.enh === 'glass')).toHaveLength(2);
    // 用同一随机数状态、同样的非琉璃手牌出牌，两者随机数推进一致（琉璃没有额外掷骰）
    const plain = withHand(startRound('GLASS'), '2c 2d 3s 4h 9c Jd 7c 3h');
    const r2 = must(playCards({ ...plain, rngState: 12345 }, ids('3s 4h')));
    expect(r.rngState).toBe(r2.rngState);
    void expected;
    // 被禁用：黑棘下黑桃琉璃牌不掷骰、不 ×2
    const boss = startBossRound('black-thorn', 'GLASS');
    const base = withHand(boss, '2s 3s 4h 5c 9d Jd 7c 3h');
    const g = { ...base, hand: base.hand.map((c, i) => (i === 0 ? { ...c, enh: 'glass' as const } : c)) };
    const rb = must(playCards(g, ids('2s 4h 5c 9d')));
    // 黑桃琉璃牌被禁用：不 ×2，高牌 9 → 倍率 1；弃牌堆里的琉璃牌不掷骰、不碎裂
    expect(rb.lastHand!.mult).toBe(1);
    expect(rb.discardPile.filter((c) => c.enh === 'glass')).toHaveLength(1);
    expect(rb.discardPile.filter((c) => c.enh === 'glass')).toHaveLength(1);
  });

  it('同一张牌因连章重触发多次也只掷 1 次', () => {
    const jokers = withJokers(startRound('GLASSRE'), ['reprise']).jokers;
    const base = withHand(startRound('GLASSRE'), 'Kc 2d 3s 4h 5c 6d 7s 8c');
    // 只打出高牌 K（带琉璃），避免其他计分牌
    const g = { ...base, jokers, rngState: rngStateFor(true), hand: base.hand.map((c, i) => (i === 0 ? { ...c, enh: 'glass' as const } : c)), deck: base.deck.map((c) => (c.uid === base.hand[0]!.uid ? { ...c, enh: 'glass' as const } : c)) };
    const r = must(playCards(g, ids('Kc 2d')));
    // 高牌基础 1，K 触发 3 次、每次 ×2 → 8
    expect(r.lastHand!.mult).toBe(8);
    expect(r.deck.filter((c) => c.enh === 'glass')).toHaveLength(0);
    // 同样的出牌若骰不中：×8 且琉璃仍在牌组
    const keep = must(playCards({ ...g, rngState: rngStateFor(false) }, ids('Kc 2d')));
    expect(keep.lastHand!.mult).toBe(8);
    expect(keep.deck.filter((c) => c.enh === 'glass')).toHaveLength(1);
  });
});

describe('万华', () => {
  const wild = mod('6s', 'myriad');

  it('与四张同花色牌组成同花', () => {
    const r = evaluateHand([wild, ...cards('2h 3h 10h Jh')], { fourfold: false, byway: false });
    expect(r.handType).toBe('flush');
    expect(r.scoringCardUids).toHaveLength(5);
  });

  it('可组成同花顺、同花葫芦、同花五条', () => {
    const O = { fourfold: false, byway: false };
    expect(evaluateHand([wild, ...cards('2h 3h 4h 5h')], O).handType).toBe('straight-flush');
    // 同花五条：四张红桃 2 + 万华（点数 2）
    const wildTwo = mod('2s', 'myriad');
    const hearts = (code: string, uids: number[]) => uids.map((uid) => ({ ...cards(code)[0]!, uid }));
    expect(evaluateHand([wildTwo, ...hearts('2h', [2, 3, 4, 5])], O).handType).toBe('flush-five');
    // 五条：四张不同花色的 2 + 万华（点数 2）
    expect(evaluateHand([wildTwo, ...cards('2h 2c 2d 2s')], O).handType).toBe('five-of-a-kind');
    // 同花葫芦：三张红桃 2 + 一张红桃 3 + 万华（点数 3，算红桃）
    const wildThree = mod('3s', 'myriad');
    expect(evaluateHand([wildThree, ...hearts('2h', [2, 3, 4]), ...hearts('3h', [5])], O).handType).toBe('flush-house');
    // 葫芦：2h 2d 2c 3h + 万华（点数 3）
    expect(evaluateHand([wildThree, ...cards('2h 2d 2c 3h')], O).handType).toBe('full-house');
  });

  it('按花色触发的契符对万华牌全部生效', () => {
    const jokers = withJokers(startRound(), ['ember-heart', 'dusk-blade', 'gilt', 'root-cudgel']).jokers;
    const r = scoreHand(scoreCtx([wild, ...cards('2c 3d')], { jokers }));
    // 高牌：基础 1 + 4×3 = 13
    expect(r.mult).toBe(13);
  });

  it('任一花色禁用的星蚀都禁用万华牌；仍按印刷牌面参与牌型判定', () => {
    for (const boss of ['flame-sever', 'dim-gold', 'withered-vine', 'black-thorn'] as const) {
      expect(isCardDebuffed(wild, boss, [], false)).toBe(true);
    }
    expect(isCardDebuffed(wild, 'grapple', [], false)).toBe(false);
    const r = scoreHand(scoreCtx([wild, ...cards('2h 3h')], { bossId: 'withered-vine' }));
    expect([r.chips, r.mult, r.score]).toEqual([5, 1, 5]);
    expect(suitsOf(wild)).toHaveLength(4);
    expect(sharedSuit([wild, cards('2h')[0]!])).toBe('hearts');
  });

  it('花器与夜帷把万华算作所需花色', () => {
    const vase = withJokers(startRound(), ['flower-vase']).jokers;
    const r = scoreHand(scoreCtx([wild, ...cards('2c 3d 4h')], { jokers: vase }));
    // 高牌基础 1 × 3
    expect(r.mult).toBe(3);
    const veil = withJokers(startRound(), ['night-veil']).jokers;
    const held = scoreHand(scoreCtx(cards('5c 5d'), { jokers: veil, held: [wild, cards('Ks')[0]!] }));
    expect(held.mult).toBe(6);
  });
});

describe('岁金', () => {
  it('回合结束时仍留在手中的岁金牌每张 +$3，计入合计但不计利息基数', () => {
    const base = withHand(startRound('GOLD'), '5c 5d 3s 2h 9c Jd 2c 3h');
    const goldHand = base.hand.map((c, i) => (i >= 6 ? { ...c, enh: 'gold-year' as const } : c));
    const s = { ...base, hand: goldHand, money: 10 };
    const ready = { ...s, roundScore: 0 };
    // 用固定手牌击败盲注：打出 5 张后留 3 张（其中 2 张岁金）
    const won = must(playCards({ ...ready, roundScore: 295 }, ids('5c 5d 3s 2h 9c')));
    expect(won.phase).toBe('cashout');
    // 剩余手牌 Jd、2c、3h：后两张带岁金
    expect(won.hand.map((c) => c.enh)).toEqual([undefined, 'gold-year', 'gold-year']);
    const cash = previewCashout(won);
    expect([cash.goldCards, cash.goldCardIncome, cash.interest]).toEqual([2, 6, 2]);
    expect(cash.total).toBe(cash.blindReward + cash.unusedHands + cash.interest + cash.goldCardIncome);
    const before = won.money;
    expect(before).toBe(10);
    const claimed = must(claimCashout(won));
    expect(claimed.money).toBe(10 + cash.total);
    // 无岁金时为 0
    expect(previewCashout(winBlind(startRound('GOLD2'))).goldCardIncome).toBe(0);
  });

  it('被禁用的岁金牌仍计入', () => {
    const base = withHand(startBossRound('black-thorn', 'GOLD3'), '5c 5d 3s 2h 9c Jd 2c 3h');
    const gold = { ...base.hand[6]!, enh: 'gold-year' as const };
    const s = { ...base, hand: base.hand.map((c, i) => (i === 6 ? gold : c)), roundScore: 0 };
    const won = must(playCards({ ...s, roundScore: 295 }, ids('5c 5d 3s 2h 9c')));
    expect(previewCashout(won).goldCardIncome).toBe(3);
  });
});

describe('弃牌', () => {
  it('弃牌后补牌，状态可继续', () => {
    const s = withHand(startRound(), '5c 5d 3s 2h 9c Jd 2c 3h');
    const r = must(discardCards(s, ids('5c 5d')));
    expect([r.discardsLeft, r.hand.length]).toEqual([2, 8]);
  });
});
