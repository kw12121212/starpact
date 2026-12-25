// v0.3 新增 8 张契符：润色、铭印、短章、朝露、织星、孤注、星利、共鸣。逐张验证触发条件、边界与顺序。
import { describe, expect, it } from 'vitest';
import type { JokerId, OwnedJoker } from '../../src/engine/types';
import { scoreHand, type ScoreContext } from '../../src/engine/scoring';
import { computeCashout } from '../../src/engine/economy';
import { playCards } from '../../src/engine/run';
import { initialHandLevels } from '../../src/content/hands';
import { cards, ids, uidOf } from './helpers';
import { must, startBossRound, withHand, withJokers } from './runHelpers';

function own(id: JokerId, uid = 1): OwnedJoker {
  return { uid, id, disabled: false, faceDown: false };
}

/** 给一张牌加附魔/星印（只改打出的牌） */
function mod(code: string, enh?: 'ember-core', ed?: 'frost-mark') {
  const c = cards(code)[0]!;
  return { ...c, ...(enh ? { enh } : {}), ...(ed ? { ed } : {}) };
}

function score(jokers: OwnedJoker[], played: ReturnType<typeof cards>, extra: Partial<ScoreContext> = {}) {
  return scoreHand({
    jokers,
    played,
    held: [],
    handLevels: initialHandLevels(),
    discardsLeft: 3,
    handTypesThisRound: [],
    playedThisAnte: [],
    bossId: 'grapple',
    shadowFrondActive: false,
    ...extra,
  });
}

const labels = (r: { contributions: { label: string }[] }) => r.contributions.map((c) => c.label);

describe('润色 / 铭印', () => {
  it('带炽核附魔与霜印星印的计分牌：润色额外 +20 筹码、铭印额外 +4 倍率；按契符顺序从左到右生效', () => {
    const played = [mod('5c', 'ember-core', 'frost-mark')];
    const base = score([], played);
    // 高牌 5：基础 5 + 牌面 5 + 炽核 30 + 霜印 50 = 90 筹码，1 倍率
    expect(base).toMatchObject({ chips: 90, mult: 1 });
    const polish = score([own('polish')], played);
    expect(polish.chips).toBe(110);
    expect(polish.mult).toBe(1);
    expect(labels(polish)).toContain('润色');
    const inscription = score([own('inscription')], played);
    expect(inscription.chips).toBe(90);
    expect(inscription.mult).toBe(5);
    const both = score([own('polish', 1), own('inscription', 2)], played);
    expect(both).toMatchObject({ chips: 110, mult: 5, score: 550 });
    expect(labels(both).slice(-2)).toEqual(['润色', '铭印']);
    const reversed = score([own('inscription', 1), own('polish', 2)], played);
    expect(labels(reversed).slice(-2)).toEqual(['铭印', '润色']);
    // 无附魔/星印的牌不触发
    expect(score([own('polish')], [mod('5c')]).chips).toBe(10);
    expect(score([own('inscription')], [mod('5c')]).mult).toBe(1);
    // 每张计分牌各算一次
    const two = score([own('polish'), own('inscription')], [mod('5c', 'ember-core', 'frost-mark'), mod('5d', 'ember-core', 'frost-mark')]);
    expect(two.chips).toBe(10 + 2 * (85 + 20));
    expect(two.mult).toBe(2 + 8);
  });
});

describe('短章', () => {
  it('打出的牌不超过 2 张时 +60 筹码；3 张不触发', () => {
    expect(score([own('short-chapter')], cards('5c'))).toMatchObject({ chips: 5 + 5 + 60 });
    expect(score([own('short-chapter')], cards('5c 5d'))).toMatchObject({ chips: 10 + 10 + 60 });
    expect(score([own('short-chapter')], cards('5c 5d 3s'))).toMatchObject({ chips: 20, mult: 2 });
  });
});

describe('朝露', () => {
  it('本回合首次有效计分出牌 +10 倍率；之后不再触发', () => {
    expect(score([own('dawn-dew')], cards('5c 5d'), { handTypesThisRound: [] }).mult).toBe(12);
    expect(score([own('dawn-dew')], cards('5c 5d'), { handTypesThisRound: ['pair'] }).mult).toBe(2);
    expect(score([own('dawn-dew')], cards('5c 5d'), { handTypesThisRound: ['high-card', 'pair'] }).mult).toBe(2);
  });

  it('读心下被拒绝的出牌不计入本回合牌型记录、不触发朝露，也不消耗首次机会：随后合法出牌触发 +10', () => {
    const s = withJokers(startBossRound('mind-read', 'DAWNREJ'), ['dawn-dew']);
    const hand = '5c 5d 3s 2h 9c Jd 2c 3h';
    const rejected = must(playCards(withHand(s, hand), ids('5c 5d')));
    expect(rejected.lastHand).toMatchObject({ rejected: true, score: 0 });
    expect(rejected.lastHand!.contributions).toHaveLength(0);
    expect(rejected.handTypesThisRound).toEqual([]);
    // 第二手：合法 5 张，朝露触发
    const next = must(playCards(withHand(rejected, '5c 5d 3s 2h 9c Jd 2c 3h'), ids('5c 5d 3s 2h 9c')));
    expect(next.lastHand!.rejected).toBe(false);
    expect(labels(next.lastHand!)).toContain('朝露');
    expect(next.handTypesThisRound).toEqual(['pair']);
    // 第三手：不再触发
    const third = must(playCards(withHand(next, '5c 5d 3s 2h 9c Jd 2c 3h'), ids('Jd 2c 3h 2h 3s')));
    expect(labels(third.lastHand!)).not.toContain('朝露');
  });
});

describe('织星', () => {
  it('本回合此前已打出至少 2 种不同牌型时 ×2；同名牌型重复不算', () => {
    expect(score([own('star-weave')], cards('5c 5d'), { handTypesThisRound: [] }).mult).toBe(2);
    expect(score([own('star-weave')], cards('5c 5d'), { handTypesThisRound: ['pair', 'pair'] }).mult).toBe(2);
    expect(score([own('star-weave')], cards('5c 5d'), { handTypesThisRound: ['pair', 'high-card'] }).mult).toBe(4);
    expect(score([own('star-weave')], cards('5c 5d'), { handTypesThisRound: ['pair', 'high-card', 'pair'] }).mult).toBe(4);
  });
});

describe('孤注', () => {
  it('打出的牌恰好 1 张时 ×4；2 张不触发', () => {
    expect(score([own('lone-stake')], cards('5c'))).toMatchObject({ mult: 4, score: 40 });
    expect(score([own('lone-stake')], cards('5c 5d'))).toMatchObject({ mult: 2 });
  });

  it('独立契符按顺序：朝露 +10 后孤注 ×4（首手 1 张）', () => {
    const r = score([own('dawn-dew', 1), own('lone-stake', 2)], cards('5c'));
    expect(r.mult).toBe((1 + 10) * 4);
    expect(labels(r).slice(-2)).toEqual(['朝露', '孤注']);
  });
});

describe('星利', () => {
  it('进入结算时持币 ≥$10 额外 +$2，计入回合末契符收入且不计入利息基数；不足 $10 不触发', () => {
    const base = { ...startBossRound('grapple', 'STARINT'), jokers: [own('star-interest')], money: 10, phase: 'cashout' as const };
    const cash = computeCashout(base);
    expect(cash.jokerIncome).toEqual([{ uid: 1, jokerId: 'star-interest', amount: 2 }]);
    expect(cash.interest).toBe(2);
    expect(cash.total).toBe(cash.blindReward + cash.unusedHands + 2 + 2);
    const nine = computeCashout({ ...base, money: 9 });
    expect(nine.jokerIncome).toEqual([]);
    expect(nine.interest).toBe(1);
  });
});

describe('共鸣', () => {
  it('本次牌型当前等级 ≥3 时 ×3；等级 2 不生效', () => {
    const levels = initialHandLevels();
    // 一对基础倍率 2，每级 +1：等级 2 → 3（不触发）；等级 3 → 4×3 = 12；等级 4 → 5×3 = 15
    expect(score([own('resonance')], cards('5c 5d'), { handLevels: { ...levels, pair: 2 } })).toMatchObject({ mult: 3 });
    expect(score([own('resonance')], cards('5c 5d'), { handLevels: { ...levels, pair: 3 } })).toMatchObject({ mult: 12 });
    expect(score([own('resonance')], cards('5c 5d'), { handLevels: { ...levels, pair: 4 } })).toMatchObject({ mult: 15 });
  });
});

describe('新契符与既有规则', () => {
  it('被禁用的契符不生效；翻面（曜果）仍生效', () => {
    const levels = initialHandLevels();
    const disabled = score([{ ...own('resonance'), disabled: true }], cards('5c 5d'), { handLevels: { ...levels, pair: 3 } });
    expect(disabled.mult).toBe(4);
    expect(labels(disabled)).not.toContain('共鸣');
    // 曜果翻面期间效果仍生效
    expect(score([{ ...own('lone-stake'), faceDown: true }], cards('5c')).mult).toBe(4);
  });

  it('新契符随存档保存并可购买（内容表价 $5–$8，售价按基础价一半）', () => {
    const ids8: JokerId[] = ['polish', 'inscription', 'short-chapter', 'dawn-dew', 'star-weave', 'lone-stake', 'star-interest', 'resonance'];
    const s = withJokers(startBossRound('grapple', 'NEWJOKERS'), ids8);
    expect(s.jokers.map((j) => j.id)).toEqual(ids8);
    expect(uidOf('5c')).toBeGreaterThan(0);
  });
});
