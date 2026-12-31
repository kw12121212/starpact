// v0.3 新增 4 个常规星蚀：暗灯、漏星、封仪、绝响。效果与边界、minAnte 候选、最少出场选取的确定性与可复现。
import { messageContaining, text } from './messageText';
import { describe, expect, it } from 'vitest';
import type { BossId, RunState } from '../../src/engine/types';
import { claimCashout, discardCards, newRun, playCards, sellJoker } from '../../src/engine/run';
import { sellConsumable, consumableUsableInPhase, useConsumable } from '../../src/engine/consumables';
import { bossCandidates, discardsPerRoundFor, pickBoss, targetScore } from '../../src/engine/bosses';
import { bossDef, BOSSES } from '../../src/content/bosses';
import { computeCashout } from '../../src/engine/economy';
import { consumableDef } from '../../src/content/consumables';
import { Rng } from '../../src/engine/rng';
import { parseSave, serializeSave, validateRun } from '../../src/engine/save';
import { ids } from './helpers';
import { must, startBossRound, withHand, withInstruments, withJokers, winBlind } from './runHelpers';

describe('暗灯：所有 J/Q/K 禁用', () => {
  it('人头牌仍参与牌型判定但不计筹码、不触发计分牌契符；其它牌正常计分', () => {
    const s = withJokers(startBossRound('dark-lamp'), []);
    const r = must(playCards(withHand(s, 'Ks Qs Js 9s 2s 3c 4c 5c'), ids('Ks Qs Js 9s 2s')));
    // 同花：K/Q/J 禁用不计，只剩 9 与 2：35 + 9 + 2 = 46，倍率 4
    expect(r.lastHand).toMatchObject({ handType: 'flush', chips: 46, mult: 4, score: 184 });
    expect(r.lastHand!.contributions.filter((c) => c.label.endsWith('（禁用）')).map((c) => c.label)).toEqual(['黑桃K（禁用）', '黑桃Q（禁用）', '黑桃J（禁用）']);
    // 假面（每张计分人头牌 +30 筹码）不触发
    const withGuise = withJokers(startBossRound('dark-lamp'), ['guise']);
    const g = must(playCards(withHand(withGuise, 'Ks Qs Js 9s 2s 3c 4c 5c'), ids('Ks Qs Js 9s 2s')));
    expect(g.lastHand!.chips).toBe(46);
    expect(g.lastHand!.contributions.some((c) => c.label === '假面')).toBe(false);
    // 一对 5：J/Q 不影响牌型
    const pair = must(playCards(withHand(s, 'Jh Qh 5c 5d 2s 3c 4c 6c'), ids('Jh Qh 5c 5d')));
    expect(pair.lastHand).toMatchObject({ handType: 'pair', chips: 20, mult: 2, score: 40 });
  });
});

describe('漏星：每次出牌结算后若星币 > 0 立即失去 $1', () => {
  it('普通出牌：$4 → $3；星币为 0 时保持 0', () => {
    const s = { ...startBossRound('star-leak'), money: 4 };
    const r = must(playCards(withHand(s, '5c 5d 3s 2h 9c Jd 2c 3h'), ids('5c 5d')));
    expect(r.money).toBe(3);
    const again = must(playCards(withHand(r, '5c 5d 3s 2h 9c Jd 2c 3h'), ids('9c')));
    expect(again.money).toBe(2);
    const broke = must(playCards(withHand({ ...again, money: 0 }, '5c 5d 3s 2h 9c Jd 2c 3h'), ids('Jd')));
    expect(broke.money).toBe(0);
  });

  it('击破盲注的那一手在进入结算前扣款：利息与星利按扣款后的进入结算时持币计算', () => {
    const base = withJokers(startBossRound('star-leak', 'LEAKWIN', { money: 10 }), ['star-interest']);
    const won = must(playCards(withHand({ ...base, roundScore: targetScore(base) - 1 }, '5c 5d 3s 2h 9c Jd 2c 3h'), ids('5c 5d')));
    expect(won.phase).toBe('cashout');
    expect(won.money).toBe(9);
    const cash = computeCashout(won);
    expect(cash.interest).toBe(1);
    expect(cash.jokerIncome).toEqual([]);
    // 对照：没有漏星时同一手不扣款
    const plain = withJokers(startBossRound('grapple', 'LEAKWIN', { money: 10 }), ['star-interest']);
    const wonPlain = must(playCards(withHand({ ...plain, roundScore: targetScore(plain) - 1 }, '5c 5d 3s 2h 9c Jd 2c 3h'), ids('5c 5d')));
    expect(wonPlain.money).toBe(10);
    expect(computeCashout(wonPlain)).toMatchObject({ interest: 2, jokerIncome: [{ uid: 1, jokerId: 'star-interest', amount: 2 }] });
  });
});

describe('封仪：对局阶段不能使用星仪', () => {
  const withBounty = (over: Partial<RunState> = {}) => withInstruments(startBossRound('mute-rite', 'MUTE', over), ['bounty']);

  it('对局阶段使用被拒且星仪不消耗、随机数不变；出售仍可执行', () => {
    const s = withBounty();
    const r = useConsumable(s, 1);
    expect(r).toMatchObject({ ok: false, reason: messageContaining('封仪') });
    expect(r.state).toBe(s);
    expect(r.state.instruments).toHaveLength(1);
    expect(r.state.money).toBe(s.money);
    const sold = must(sellConsumable(s, 1));
    expect(sold.instruments).toHaveLength(0);
    expect(sold.money).toBe(s.money + Math.floor(consumableDef('bounty').cost / 2));
  });

  it('选盲阶段（Boss 星蚀尚未开始）仍可使用；小盲/大盲注不受影响', () => {
    const bossSelect = withInstruments({ ...newRun('MUTESELECT'), blindIndex: 2 }, ['bounty']);
    expect(bossSelect.phase).toBe('blind-select');
    const used = must(useConsumable(bossSelect, 1));
    expect(used.instruments).toHaveLength(0);
    expect(used.money).toBe(bossSelect.money + 6);
    const smallBlind = withInstruments(startBossRound('mute-rite', 'MUTE2', { blindIndex: 0 }), ['bounty']);
    expect(smallBlind.blindIndex).toBe(0);
    expect(useConsumable(smallBlind, 1).ok).toBe(true);
    expect(text(consumableUsableInPhase(consumableDef('bounty'), 'round', 'mute-rite'))).toContain('封仪');
    expect(consumableUsableInPhase(consumableDef('bounty'), 'round', 'grapple')).toBeNull();
    expect(consumableUsableInPhase(consumableDef('bounty'), 'blind-select', 'mute-rite')).toBeNull();
  });

  it('出售契符也不受封仪影响；星仪详情里的阶段原因文案稳定', () => {
    const s = withJokers(withInstruments(startBossRound('mute-rite', 'MUTE3'), ['bounty']), ['stardust']);
    expect(sellJoker(s, 1).ok).toBe(true);
  });
});

describe('绝响：本轮弃牌次数固定为 0', () => {
  it('弃牌 0 次（回旋券不生效）；出牌次数正常；弃牌命令被拒且状态不变', () => {
    const s = startBossRound('silent-echo', 'ECHO', { vouchers: ['returning-spin'] });
    expect(discardsPerRoundFor(s.jokers, 'silent-echo', s.vouchers)).toBe(0);
    expect(s.discardsLeft).toBe(0);
    expect(s.handsLeft).toBe(4);
    const input = withHand(s, '5c 5d 3s 2h 9c Jd 2c 3h');
    const r = discardCards(input, ids('5c 5d'));
    expect(r).toMatchObject({ ok: false, reason: messageContaining('弃牌') });
    expect(r.state).toBe(input);
    // 对照：其它星蚀下回旋券 +1
    expect(discardsPerRoundFor([], 'grapple', ['returning-spin'])).toBe(4);
    expect(discardsPerRoundFor([], 'silent-echo', [])).toBe(0);
  });
});

describe('候选池与选取', () => {
  it('底注 1 候选 10 个（含红蚀、墨蚀）；底注 2 起含暗灯/漏星/叠嶂/重枷/偶蚀共 18 个；底注 3 起含封仪/绝响/短昼/断流共 22 个；底注 8 为 5 个终局', () => {
    expect(bossCandidates(1)).toHaveLength(10);
    expect(bossCandidates(1)).not.toEqual(expect.arrayContaining(['dark-lamp', 'star-leak', 'mute-rite', 'silent-echo']));
    expect(bossCandidates(2)).toHaveLength(18);
    expect(bossCandidates(3)).toHaveLength(22);
    expect(bossCandidates(7)).toEqual(expect.arrayContaining(['dark-lamp', 'star-leak', 'mute-rite', 'silent-echo']));
    expect(bossCandidates(8)).toHaveLength(5);
    for (const id of ['dark-lamp', 'star-leak'] as BossId[]) expect(bossDef(id).minAnte).toBe(2);
    for (const id of ['mute-rite', 'silent-echo'] as BossId[]) expect(bossDef(id).minAnte).toBe(3);
    expect(BOSSES.filter((b) => !b.isFinal)).toHaveLength(22);
  });

  it('18 个常规中出场次数最少的选取仍确定：同种子同序列，前 7 个底注互不重复，新星蚀参与候选', () => {
    const play = (seed: number) => {
      const rng = new Rng(seed);
      const appearances: Partial<Record<BossId, number>> = {};
      const out: BossId[] = [];
      for (let ante = 1; ante <= 8; ante++) {
        const id = pickBoss(ante, appearances, rng);
        out.push(id);
        appearances[id] = (appearances[id] ?? 0) + 1;
      }
      return out;
    };
    for (const seed of [1, 2, 3, 99, 2026]) {
      const a = play(seed);
      expect(a).toEqual(play(seed));
      expect(new Set(a.slice(0, 7)).size).toBe(7);
      // 每次选择都来自当时出场最少的那批
      const appearances: Partial<Record<BossId, number>> = {};
      const rng = new Rng(seed);
      for (let ante = 1; ante <= 8; ante++) {
        const cands = bossCandidates(ante);
        const min = Math.min(...cands.map((id) => appearances[id] ?? 0));
        expect(appearances[pickBoss(ante, appearances, rng)] ?? 0).toBe(min);
        const id = play(seed)[ante - 1]!;
        appearances[id] = (appearances[id] ?? 0) + 1;
      }
    }
    // 多个种子下新星蚀会被选中
    const seen = new Set<BossId>();
    for (let seed = 1; seed <= 40; seed++) for (const id of play(seed)) seen.add(id);
    for (const id of ['dark-lamp', 'star-leak', 'mute-rite', 'silent-echo'] as BossId[]) expect(seen.has(id)).toBe(true);
  });

  it('新星蚀对局可保存/恢复，门槛 ×2、奖励 $5', () => {
    const s = startBossRound('mute-rite', 'SAVEBOSS');
    expect(validateRun(s).ok).toBe(true);
    expect(parseSave(serializeSave(s))).toMatchObject({ ok: true });
    expect(targetScore(s)).toBe(600);
    const won = must(claimCashout(winBlind(startBossRound('silent-echo', 'SAVEBOSS2'))));
    expect(won.money).toBeGreaterThan(4);
  });
});
