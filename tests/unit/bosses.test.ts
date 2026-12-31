import { describe, expect, it } from 'vitest';
import { text } from './messageText';
import type { BossId, RunState } from '../../src/engine/types';
import {
  activeBossId,
  blindReward,
  bossCandidates,
  handSizeFor,
  handsPerRoundFor,
  isCardDebuffed,
  pickBoss,
  targetScore,
} from '../../src/engine/bosses';
import { discardCards, leaveShop, playCards, reorderJoker, sellJoker, selectBlind } from '../../src/engine/run';
import { claimCashout } from '../../src/engine/run';
import { Rng } from '../../src/engine/rng';
import { previewCashout } from '../../src/engine/run';
import { cards, faces, ids } from './helpers';
import { HAND, must, startBossRound, startRound, winBlind, withHand, withJokers } from './runHelpers';

const jokers = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ uid: i + 1, id: 'stardust' as const, disabled: false, faceDown: false }));

describe('Boss 候选与选取', () => {
  it('底注 1 有 10 个候选（含红蚀/墨蚀），底注 2 起 18 个（追加暗灯/漏星/叠嶂/重枷/偶蚀），底注 3 起 22 个（追加封仪/绝响/短昼/断流），底注 8 为 5 个终局', () => {
    expect(bossCandidates(1)).toHaveLength(10);
    expect(bossCandidates(2)).toHaveLength(18);
    expect(bossCandidates(2)).toEqual(expect.arrayContaining(['dark-lamp', 'star-leak']));
    expect(bossCandidates(2)).not.toEqual(expect.arrayContaining(['mute-rite', 'silent-echo']));
    expect(bossCandidates(3)).toHaveLength(22);
    expect(bossCandidates(7)).toHaveLength(22);
    expect(bossCandidates(7)).toEqual(expect.arrayContaining(['mute-rite', 'silent-echo']));
    expect(bossCandidates(7)).toEqual(expect.arrayContaining(['brief-day', 'severed-flow']));
    expect(bossCandidates(8)).toHaveLength(5);
    expect(bossCandidates(8)).toEqual(['sun-fruit', 'shadow-frond', 'amethyst-colossus', 'scarlet-core', 'blue-chime']);
  });

  it('只从出场次数最少的那批里选，选后出场 +1', () => {
    const rng = new Rng(7);
    const first = pickBoss(1, {}, rng);
    expect(bossCandidates(1)).toContain(first);
    // 再次选取时不会重复已出场的那个（还有 7 个 0 次候选）
    const appearances = { [first]: 1 } as Partial<Record<BossId, number>>;
    for (let i = 0; i < 20; i++) {
      expect(pickBoss(1, appearances, rng)).not.toBe(first);
    }
    // 全部出场 1 次后，允许任一候选
    const all = Object.fromEntries(bossCandidates(1).map((id) => [id, 1])) as Partial<Record<BossId, number>>;
    expect(bossCandidates(1)).toContain(pickBoss(1, all, rng));
  });

  it('同状态同序列', () => {
    const seq = (state: number) => {
      const rng = new Rng(state);
      return [pickBoss(1, {}, rng), pickBoss(2, {}, rng), pickBoss(8, {}, rng)];
    };
    expect(seq(99)).toEqual(seq(99));
  });

  it('推进 7 个底注的常规 Boss 互不重复，底注 8 为终局', () => {
    const seen: BossId[] = [];
    const base = startRound('BOSSSEQ');
    let cur: RunState = { ...base, phase: 'blind-select', hand: [] };
    seen.push(cur.bossId);
    for (let ante = 1; ante <= 7; ante++) {
      cur = must(selectBlind({ ...cur, blindIndex: 2 }));
      cur = winBlind(cur);
      cur = must(claimCashout(cur));
      cur = must(leaveShop(cur));
      seen.push(cur.bossId);
    }
    expect(cur.ante).toBe(8);
    // 索引 0–6 是底注 1–7 的 7 个常规 Boss，互不重复；索引 7 是底注 8 的终局 Boss
    expect(new Set(seen.slice(0, 7)).size).toBe(7);
    expect(bossCandidates(8)).toContain(seen[7]);
  });
});

describe('门槛、奖励与手牌/出牌次数修正', () => {
  const at = (ante: number, blindIndex: 0 | 1 | 2, bossId: BossId): RunState =>
    ({ ...startRound(), ante, blindIndex, bossId });

  it('底注门槛表：底注 2 为 800/1200/1600，底注 8 为 50000/75000/100000', () => {
    expect([0, 1, 2].map((b) => targetScore(at(2, b as 0 | 1 | 2, 'mind-read')))).toEqual([800, 1200, 1600]);
    expect([0, 1, 2].map((b) => targetScore(at(8, b as 0 | 1 | 2, 'mind-read')))).toEqual([50000, 75000, 100000]);
    expect(targetScore(at(1, 0, 'mind-read'))).toBe(300);
  });

  it('壁垒 ×4、银针 ×1、紫晶巨像 ×6', () => {
    expect(targetScore(at(2, 2, 'rampart'))).toBe(3200);
    expect(targetScore(at(2, 2, 'silver-pin'))).toBe(800);
    expect(targetScore(at(8, 2, 'amethyst-colossus'))).toBe(300000);
  });

  it('奖励：小 $3、大 $4、常规 Boss $5、终局 $8', () => {
    expect(blindReward(at(1, 0, 'mind-read'))).toBe(3);
    expect(blindReward(at(1, 1, 'mind-read'))).toBe(4);
    expect(blindReward(at(1, 2, 'mind-read'))).toBe(5);
    expect(blindReward(at(8, 2, 'sun-fruit'))).toBe(8);
  });

  it('星枷手牌上限 -1 → 初始 7 张，补牌也到 7', () => {
    expect(handSizeFor([], 'shackle')).toBe(7);
    const s = startBossRound('shackle');
    expect(s.hand).toHaveLength(7);
    const after = must(playCards(withHand(s, '5c 5d 3s 2h 9c Jd 2c'), ids('5c 5d')));
    expect(after.hand).toHaveLength(7);
  });

  it('银针：只能出 1 次牌，门槛 ×1，仍有 3 次弃牌', () => {
    const s = startBossRound('silver-pin');
    expect(s.handsLeft).toBe(1);
    expect(targetScore(s)).toBe(300);
    expect(s.discardsLeft).toBe(3);
    const after = must(discardCards(withHand(s, '5c 5d 3s 2h 9c Jd 2c 3h'), ids('2c')));
    expect(after.discardsLeft).toBe(2);
    const lost = must(playCards(withHand(after, '5c 5d 3s 2h 9c Jd 2c 3h'), ids('5c 5d')));
    expect(lost.phase).toBe('defeat');
  });

  it('行吟：手牌上限 +2、出牌次数 -1；最低 1', () => {
    expect(handSizeFor(jokers(1), null)).toBe(8);
    const minstrel = withJokers(startRound(), ['minstrel']);
    expect(handSizeFor(minstrel.jokers, null)).toBe(10);
    expect(handsPerRoundFor(minstrel.jokers, null)).toBe(3);
    expect(handsPerRoundFor(withJokers(startRound(), ['minstrel', 'minstrel', 'minstrel', 'minstrel']).jokers, null)).toBe(1);
  });
});

describe('常规 Boss 效果', () => {
  it('花色禁用只在 Boss 盲注生效', () => {
    expect(isCardDebuffed(cards('Ah')[0]!, 'flame-sever', [], false)).toBe(true);
    expect(isCardDebuffed(cards('Ac')[0]!, 'flame-sever', [], false)).toBe(false);
    expect(isCardDebuffed(cards('Ah')[0]!, null, [], false)).toBe(false);
    const small = startRound();
    expect(activeBossId(small)).toBeNull();
    const boss = startBossRound('flame-sever');
    expect(activeBossId(boss)).toBe('flame-sever');
  });

  it('读心：少于 5 张的出牌得 0 分、不记牌型、不触发契符、消耗 1 次出牌并补牌', () => {
    const s = withJokers(withHand(startBossRound('mind-read'), '5c 5d 3s 2h 9c Jd 2c 3h'), ['stardust']);
    const after = must(playCards(s, ids('5c 5d')));
    expect(after.roundScore).toBe(0);
    expect(after.handsLeft).toBe(3);
    expect(after.handTypesThisRound).toEqual([]);
    expect(after.hand).toHaveLength(8);
    expect(after.lastHand?.rejected).toBe(true);
    expect(faces(after.discardPile)).toContain('5-clubs');
    // 恰好 5 张正常计分
    const ok = must(playCards(withHand(after, '5c 5d 3s 2h 9c Jd 2c 3h'), ids('5c 5d 3s 2h 9c')));
    expect(ok.roundScore).toBe(120); // 一对 20 × (2+4)
    expect(ok.lastHand?.rejected).toBe(false);
  });

  it('钩影：出牌补牌后随机弃 2 张且不补', () => {
    const s = withHand(startBossRound('grapple'), '5c 5d 3s 2h 9c Jd 2c 3h');
    const after = must(playCards(s, ids('5c 5d')));
    expect(after.hand).toHaveLength(6);
    expect(after.discardPile).toHaveLength(4);
    // 弃牌不触发钩影
    const d = must(discardCards(withHand(startBossRound('grapple'), '5c 5d 3s 2h 9c Jd 2c 3h'), ids('2c')));
    expect(d.hand).toHaveLength(8);
  });

  it('旧痕：本底注此前打出过的牌在 Boss 盲注被禁用', () => {
    const s = startRound('OLDCARD');
    const playedOnce = must(playCards(withHand(s, 'As 9d 7s 5h 3c 2c 3c 4c'), ids('As')));
    expect(playedOnce.playedThisAnte).toEqual(ids('As'));
    // 小盲/大盲期间旧痕不生效
    expect(playedOnce.lastHand?.score).toBe(16);
    const boss = withHand(startBossRound('old-scar', 'OLDCARD', { playedThisAnte: ids('As') }), 'As 9d 7s 5h 3c 2c 3c 4c');
    const played = must(playCards(boss, ids('As 9d 7s 5h 3c')));
    expect(played.lastHand?.score).toBe(5);
  });

  it('晶蚀：基础值减半（在 scoring 测试中覆盖）', () => {
    expect(targetScore(startBossRound('crystal-etch'))).toBeGreaterThan(0);
  });
});

describe('终局 Boss 效果', () => {
  const atAnte8 = (bossId: BossId, over: Partial<RunState> = {}) => {
    const base = startRound('FINAL');
    return { ...base, ante: 8, phase: 'blind-select' as const, hand: [], ...over, blindIndex: 2 as const, bossId };
  };

  it('紫晶巨像 ×6，奖励 $8', () => {
    const s = must(selectBlind(atAnte8('amethyst-colossus')));
    expect(targetScore(s)).toBe(300000);
    expect(blindReward(s)).toBe(8);
  });

  it('曜果：进入时打乱并翻面，不可调序/出售；效果仍生效；击败后翻回', () => {
    const base = atAnte8('sun-fruit');
    const jok = ['stardust', 'corona', 'gravel'] as const;
    const owned = () => jok.map((id, i) => ({ uid: i + 1, id, disabled: false, faceDown: false }));
    const s = must(selectBlind({ ...base, jokers: owned() }));
    expect(s.jokers.every((j) => j.faceDown)).toBe(true);
    expect(s.jokers.map((j) => j.uid).sort()).toEqual([1, 2, 3]);
    const shuffledOnce = must(selectBlind({ ...base, jokers: owned() }));
    expect(shuffledOnce.jokers.map((j) => j.uid)).toEqual(s.jokers.map((j) => j.uid)); // 同状态同打乱
    expect(reorderJoker(s, 1, 1).ok).toBe(false);
    expect(sellJoker(s, 1).ok).toBe(false);
    const played = must(playCards(withHand(s, HAND), ids('5c 5d')));
    // 无论顺序，砾石(+50 筹码)、星屑(+4) 与 日冕(×2) 都生效：70×((2+4)×2)=840 或 70×(2×2+4)=560
    expect([560, 840]).toContain(played.roundScore);
    const won = winBlind(played);
    expect(won.phase).toBe('cashout');
    expect(won.jokers.every((j) => !j.faceDown)).toBe(true);
  });

  it('幽叶：全部扑克牌禁用，卖出 1 张契符后解除', () => {
    const s = must(selectBlind({ ...atAnte8('shadow-frond'), jokers: [{ uid: 1, id: 'stardust', disabled: false, faceDown: false }] }));
    expect(s.shadowFrondActive).toBe(true);
    const debuffedPlay = must(playCards(withHand(s, HAND), ids('5c 5d')));
    // 扑克牌禁用只剩基础 10×2；独立契符星屑仍 +4 → 10×6
    expect(debuffedPlay.lastHand?.score).toBe(60);
    const sold = must(sellJoker(debuffedPlay, 1));
    expect(sold.shadowFrondActive).toBe(false);
    const free = must(playCards(withHand(sold, HAND), ids('5c 5d')));
    expect(free.lastHand?.score).toBe(40);
    // 无契符：整轮保持
    const none = must(selectBlind(atAnte8('shadow-frond')));
    expect(none.shadowFrondActive).toBe(true);
  });

  it('绯心：每手随机禁用 1 张，两手不同；弃牌不重选；被禁用者卖出后立即重选', () => {
    const jok = ['stardust', 'gravel', 'corona'] as const;
    const owned = () => jok.map((id, i) => ({ uid: i + 1, id, disabled: false, faceDown: false }));
    const s = must(selectBlind({ ...atAnte8('scarlet-core'), jokers: owned() }));
    const disabledUids = s.jokers.filter((j) => j.disabled).map((j) => j.uid);
    expect(disabledUids).toHaveLength(1);
    const hand2 = withHand(s, '5c 5d 3s 2h 9c Jd 2c 3h');
    const d = must(discardCards(hand2, ids('2c')));
    expect(d.jokers.filter((j) => j.disabled).map((j) => j.uid)).toEqual(disabledUids);
    const p = must(playCards(hand2, ids('5c 5d')));
    const nextDisabled = p.jokers.filter((j) => j.disabled).map((j) => j.uid);
    expect(nextDisabled).toHaveLength(1);
    expect(nextDisabled).not.toEqual(disabledUids);
    const sold = must(sellJoker(p, nextDisabled[0]!));
    expect(sold.jokers).toHaveLength(2);
    expect(sold.jokers.filter((j) => j.disabled)).toHaveLength(1);
    // 只剩 1 张时可以连续同一张
    const single = { ...p, jokers: [{ uid: 9, id: 'stardust' as const, disabled: false, faceDown: false }] };
    const p2 = must(playCards(withHand(single, HAND), ids('5c 5d')));
    expect(p2.jokers[0]?.disabled).toBe(true);
  });

  it('青铃：强制选中 1 张，出牌/弃牌必须含它；离手后重选', () => {
    const raw = startBossRound('blue-chime');
    expect(raw.forcedCardUid).not.toBeNull();
    expect(raw.hand.map((c) => c.uid)).toContain(raw.forcedCardUid ?? -1);
    const s: RunState = { ...withHand(raw, HAND), forcedCardUid: ids('5c')[0] as number };
    const without = ids('3s 2h');
    const bad = playCards(s, without);
    expect(bad.ok).toBe(false);
    expect(bad.ok ? '' : text(bad.reason)).toContain('青铃');
    const good = must(playCards(s, [...without, ids('5c')[0] as number]));
    expect(good.forcedCardUid).not.toBeNull();
    expect(good.hand.map((c) => c.uid)).toContain(good.forcedCardUid ?? -1);
    // 弃牌同样必须包含强制牌
    const raw2 = startBossRound('blue-chime');
    const s2: RunState = { ...withHand(raw2, HAND), forcedCardUid: ids('5c')[0] as number };
    const badDiscard = discardCards(s2, without);
    expect(badDiscard.ok).toBe(false);
    expect(must(discardCards(s2, [...without, ids('5c')[0] as number])).discardsLeft).toBe(2);
  });

  it('底注 8 Boss 击败并结算后进入胜利，不进商店', () => {
    const s = must(selectBlind({ ...atAnte8('sun-fruit'), jokers: [{ uid: 1, id: 'stardust', disabled: false, faceDown: false }] }));
    const won = winBlind(s);
    expect(won.phase).toBe('cashout');
    expect(previewCashout(won).blindReward).toBe(8);
    const done = must(claimCashout(won));
    expect(done.phase).toBe('victory');
    expect(done.shop).toBeNull();
  });
});
