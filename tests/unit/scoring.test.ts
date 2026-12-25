import { initialHandLevels } from '../../src/content/hands';
import { describe, expect, it } from 'vitest';
import type { BossId, JokerId, OwnedJoker } from '../../src/engine/types';
import { baseValues, scoreHand, type ScoreContext } from '../../src/engine/scoring';
import { cards, ids } from './helpers';

let uid = 0;
const joker = (id: JokerId, disabled = false): OwnedJoker => {
  uid += 1;
  return { uid, id, disabled, faceDown: false };
};

interface Opts {
  jokers?: JokerId[];
  held?: string;
  discardsLeft?: number;
  handTypesThisRound?: ScoreContext['handTypesThisRound'];
  playedThisAnte?: number[];
  /** 牌型等级，默认全 1 */
  handLevels?: ScoreContext['handLevels'];
  bossId?: BossId;
  shadowFrondActive?: boolean;
}

function score(played: string, o: Opts = {}) {
  return scoreHand({
    jokers: (o.jokers ?? []).map((id) => joker(id)),
    played: cards(played),
    held: cards(o.held ?? ''),
    discardsLeft: o.discardsLeft ?? 3,
    handTypesThisRound: o.handTypesThisRound ?? [],
    handLevels: o.handLevels ?? initialHandLevels(),
    playedThisAnte: o.playedThisAnte ?? [],
    bossId: o.bossId ?? 'grapple',
    shadowFrondActive: o.shadowFrondActive ?? false,
  });
}

const lines = (r: ReturnType<typeof score>) => r.contributions.map((c) => `${c.kind}:${c.label}:${c.value}`);

describe('基础牌型计分', () => {
  it('一对：筹码 10+5+5=20，倍率 2，得分 40', () => {
    const r = score('5c 5d 3s 2h');
    expect([r.handType, r.chips, r.mult, r.score]).toEqual(['pair', 20, 2, 40]);
    expect(r.scoringCardUids).toEqual(ids('5c 5d'));
  });

  it('A 低顺子：30+11+2+3+4+5=55，倍率 4，得分 220', () => {
    expect(score('As 2h 3d 4c 5s')).toMatchObject({ handType: 'straight', chips: 55, mult: 4, score: 220 });
  });

  it('同花顺优先于同花与顺子：151×8=1208', () => {
    expect(score('10h Jh Qh Kh Ah')).toMatchObject({
      handType: 'straight-flush',
      chips: 151,
      mult: 8,
      score: 1208,
    });
  });

  it('高牌只有 A 计分：16×1', () => {
    expect(score('Ac 9d 7s 5h 3c')).toMatchObject({ handType: 'high-card', chips: 16, mult: 1, score: 16 });
  });

  it('四条的踢脚不计：60+32=92×7=644', () => {
    const r = score('8s 8h 8d 8c Kd');
    expect([r.chips, r.mult, r.score]).toEqual([92, 7, 644]);
    expect(r.scoringCardUids).toEqual(ids('8s 8h 8d 8c'));
  });

  it('贡献明细按阶段顺序记录', () => {
    expect(lines(score('5c 5d 3s 2h'))).toEqual([
      'chips:一对:10',
      'mult:一对:2',
      'chips:梅花5:5',
      'chips:方片5:5',
    ]);
  });
});

describe('契符效果', () => {
  it('星屑：+4 倍率 → 20×6=120', () => {
    expect(score('5c 5d 3s 2h', { jokers: ['stardust'] })).toMatchObject({ chips: 20, mult: 6, score: 120 });
  });

  it('砾石：+50 筹码 → 70×2=140', () => {
    expect(score('5c 5d 3s 2h', { jokers: ['gravel'] })).toMatchObject({ chips: 70, mult: 2, score: 140 });
  });

  it('双星：含一对 +8 倍率 → 20×10=200', () => {
    expect(score('5c 5d 3s 2h', { jokers: ['twin-star'] })).toMatchObject({ mult: 10, score: 200 });
    expect(score('Ac 9d 7s 5h 3c', { jokers: ['twin-star'] })).toMatchObject({ mult: 1 });
  });

  it('三辉：含三条 +12 倍率，两对不触发', () => {
    expect(score('7s 7h 7c 2d 9s', { jokers: ['tri-glow'] })).toMatchObject({ mult: 15 });
    expect(score('Ks Kh 4c 4d 9s', { jokers: ['tri-glow'] })).toMatchObject({ mult: 2 });
  });

  it('棱镜：打出的牌 ≤3 张 +15 倍率', () => {
    expect(score('5c 5d 3s', { jokers: ['prism'] })).toMatchObject({ mult: 17 });
    expect(score('5c 5d 3s 2h', { jokers: ['prism'] })).toMatchObject({ mult: 2 });
  });

  it('余晖：剩余弃牌为 0 时 +15 倍率', () => {
    expect(score('5c 5d', { jokers: ['afterglow'], discardsLeft: 0 })).toMatchObject({ mult: 17 });
    expect(score('5c 5d', { jokers: ['afterglow'], discardsLeft: 1 })).toMatchObject({ mult: 2 });
  });

  it('蓄势：每剩余 1 次弃牌 +30 筹码', () => {
    expect(score('5c 5d', { jokers: ['stockpile'], discardsLeft: 2 })).toMatchObject({ chips: 80 });
    expect(score('5c 5d', { jokers: ['stockpile'], discardsLeft: 0 })).toMatchObject({ chips: 20 });
  });

  it('溅射：高牌但 5 张都计分 → 40×1', () => {
    const r = score('As 9d 7c 5h 3c', { jokers: ['spatter'] });
    expect([r.handType, r.chips, r.mult, r.score]).toEqual(['high-card', 40, 1, 40]);
    expect(r.scoringCardUids).toHaveLength(5);
  });

  it('炽心：高牌只计 A♥ → 16×4=64', () => {
    expect(score('Ah 9d 7s 5h 3c', { jokers: ['ember-heart'] })).toMatchObject({ chips: 16, mult: 4, score: 64 });
  });

  it('暮刃/鎏金/蔓杖：每张对应花色计分牌 +3 倍率（4 张同花顺全计分 → 8+12）', () => {
    expect(score('2s 3s 4s 5s', { jokers: ['fourfold', 'dusk-blade'] })).toMatchObject({ mult: 20 });
    expect(score('2h 3h 4h 5h', { jokers: ['fourfold', 'ember-heart'] })).toMatchObject({ mult: 20 });
    expect(score('2d 3d 4d 5d', { jokers: ['fourfold', 'gilt'] })).toMatchObject({ mult: 20 });
    expect(score('2c 3c 4c 5c', { jokers: ['fourfold', 'root-cudgel'] })).toMatchObject({ mult: 20 });
    // 花色不符不触发
    expect(score('2c 3c 4c 5c', { jokers: ['fourfold', 'dusk-blade'] })).toMatchObject({ mult: 8 });
  });

  it('偶律：每张偶数计分牌 +4 倍率（J/Q/K 与 A 不算）', () => {
    // 曲径下 2-4-6-8-10 成顺，5 张全计分：4 + 5×4
    expect(score('2c 4d 6s 8h 10c', { jokers: ['byway', 'even-cadence'] })).toMatchObject({ mult: 24 });
    // 同花顺里只有 10 是偶数：8 + 4
    expect(score('10h Jh Qh Kh Ah', { jokers: ['even-cadence'] })).toMatchObject({ mult: 12 });
  });

  it('奇律：每张奇数计分牌（A/3/5/7/9）+31 筹码', () => {
    // A 低顺：A/3/5 三张奇数 → 55 + 3×31
    expect(score('Ac 2d 3s 4h 5c', { jokers: ['odd-cadence'] })).toMatchObject({ chips: 148 });
    expect(score('10h Jh Qh Kh Ah', { jokers: ['odd-cadence'] })).toMatchObject({ chips: 151 + 31 });
  });

  it('假面/笑颜：每张人头牌 +30 筹码 / +5 倍率', () => {
    // 皇家同花顺：J/Q/K 三张人头 → 151 + 3×30；倍率 8 + 3×5
    expect(score('10h Jh Qh Kh Ah', { jokers: ['guise'] })).toMatchObject({ chips: 241 });
    expect(score('10h Jh Qh Kh Ah', { jokers: ['grin'] })).toMatchObject({ mult: 23 });
  });

  it('回响：本回合此前已打出同名牌型 → ×3', () => {
    expect(score('5c 5d 3s 2h', { jokers: ['echo'], handTypesThisRound: ['pair'] })).toMatchObject({
      mult: 6,
      score: 120,
    });
    expect(score('5c 5d 3s 2h', { jokers: ['echo'], handTypesThisRound: ['high-card'] })).toMatchObject({
      mult: 2,
    });
  });

  it('夜帷：留牌全为黑桃或梅花且至少 1 张 → ×3', () => {
    expect(score('5c 5d', { jokers: ['night-veil'], held: '2s 3c' })).toMatchObject({ chips: 20, mult: 6, score: 120 });
    expect(score('5c 5d', { jokers: ['night-veil'], held: '2s 3h' })).toMatchObject({ mult: 2 });
    expect(score('5c 5d 3s 2h Kc', { jokers: ['night-veil'], held: '' })).toMatchObject({ mult: 2 });
  });

  it('四芒：4 张黑桃计分（2♥ 不计）→ 74×4=296', () => {
    expect(score('Ks Qs Js 9s 2h', { jokers: ['fourfold'] })).toMatchObject({
      handType: 'flush',
      chips: 74,
      mult: 4,
      score: 296,
    });
  });

  it('四芒：5 张成顺但只有 4 张同花 → 同花顺，只计这 4 张（100+14）×8=912；非四芒仍是顺子', () => {
    expect(score('2h 3h 4h 5h 6s', { jokers: ['fourfold'] })).toMatchObject({
      handType: 'straight-flush',
      chips: 114,
      mult: 8,
      score: 912,
    });
    expect(score('2h 3h 4h 5h 6s', { jokers: ['fourfold'] }).scoringCardUids).toEqual(ids('2h 3h 4h 5h'));
    expect(score('2h 3h 4h 5h 6s')).toMatchObject({ handType: 'straight', chips: 50, mult: 4, score: 200 });
    // 6♠ 带炽核（+30 筹码）：同花顺下它不计分，筹码不变
    const played = cards('2h 3h 4h 5h 6s').map((c) => (c.rank === 6 ? { ...c, enh: 'ember-core' as const } : c));
    const r = scoreHand({
      jokers: [joker('fourfold')],
      played,
      held: [],
      discardsLeft: 3,
      handTypesThisRound: [],
      handLevels: initialHandLevels(),
      playedThisAnte: [],
      bossId: 'grapple',
      shadowFrondActive: false,
    });
    expect(r).toMatchObject({ handType: 'straight-flush', chips: 114, mult: 8, score: 912 });
  });

  it('曲径：2-3-5-6-7 成顺 → 53×4=212', () => {
    expect(score('2c 3d 5s 6h 7c', { jokers: ['byway'] })).toMatchObject({
      handType: 'straight',
      chips: 53,
      score: 212,
    });
  });

  it('花器：打出含四种花色 → ×3', () => {
    expect(score('2c 3d 5s 6h 9c', { jokers: ['flower-vase'] })).toMatchObject({ mult: 3 });
    expect(score('2c 3c 5c 6h 9c', { jokers: ['flower-vase'] })).toMatchObject({ mult: 1 });
  });

  it('日冕：含一对 → ×2；蚀：含三条 → ×3', () => {
    expect(score('5c 5d', { jokers: ['corona'] })).toMatchObject({ mult: 4, score: 80 });
    // 三条：筹码 30+21=51，倍率 3×3=9
    expect(score('7s 7h 7c', { jokers: ['eclipse'] })).toMatchObject({ chips: 51, mult: 9, score: 459 });
  });

  it('王冠：留牌 K → ×1.5；多个王冠各乘一次；禁用留牌不触发', () => {
    expect(score('5c 5d', { jokers: ['crown'], held: '3s 2h Ks' })).toMatchObject({ chips: 20, mult: 3, score: 60 });
    // 2 个王冠 × 2 张 K → 2 × 1.5^4 = 10.125
    expect(score('5c 5d', { jokers: ['crown', 'crown'], held: 'Kc Kd' })).toMatchObject({ mult: 10.125 });
    expect(score('5c 5d', { jokers: ['crown'], held: 'Ks', bossId: 'black-thorn' })).toMatchObject({ mult: 2 });
  });

  it('连章：第一张计分牌额外触发 2 次 → 5+11×3=38', () => {
    const r = score('As 9d 7s 5h 3c', { jokers: ['reprise'] });
    expect([r.chips, r.mult, r.score]).toEqual([38, 1, 38]);
    // 与炽心叠加：A♥ 触发 3 次 → 倍率 1+9
    expect(score('Ah 9d 7s 5h 3c', { jokers: ['reprise', 'ember-heart'] })).toMatchObject({ mult: 10 });
  });

  it('禁用契符完全不生效', () => {
    const r = scoreHand({
      jokers: [joker('stardust', true)],
      played: cards('5c 5d 3s 2h'),
      held: [],
      discardsLeft: 3,
      handTypesThisRound: [],
      handLevels: initialHandLevels(),
      playedThisAnte: [],
      bossId: 'grapple',
      shadowFrondActive: false,
    });
    expect([r.chips, r.mult, r.score]).toEqual([20, 2, 40]);
  });
});

describe('契符顺序', () => {
  const played = '5c 5d 3s 2h';
  const run = (order: JokerId[]) => score(played, { jokers: order });

  it('星屑在左：20×((2+4)×2)=240', () => {
    expect(run(['stardust', 'corona']).score).toBe(240);
  });

  it('日冕在左：20×(2×2+4)=160', () => {
    expect(run(['corona', 'stardust']).score).toBe(160);
  });
});

describe('Boss 禁用与基础值修正', () => {
  it('断焰：红桃禁用但仍参与牌型；不计筹码、不进贡献明细', () => {
    const r = score('Ah Kh 5c 5d 2s', { bossId: 'flame-sever' });
    expect([r.handType, r.chips, r.mult, r.score]).toEqual(['pair', 20, 2, 40]);
    expect(lines(r)).toEqual(['chips:一对:10', 'mult:一对:2', 'chips:梅花5:5', 'chips:方片5:5']);
    // 禁用牌是唯一计分牌时记为 +0
    const r2 = score('Ah 9d', { bossId: 'flame-sever' });
    expect([r2.chips, r2.mult, r2.score]).toEqual([5, 1, 5]);
    expect(lines(r2)).toContain('chips:红桃A（禁用）:0');
  });

  it('旧痕：本底注打出过的牌禁用 → 只剩基础筹码 5', () => {
    expect(score('As 9d 7s 5h 3c', { bossId: 'old-scar', playedThisAnte: ids('As') })).toMatchObject({
      handType: 'high-card',
      chips: 5,
      mult: 1,
      score: 5,
    });
  });

  it('禁用牌不触发计分牌契符', () => {
    const r = score('Ah Kh 5c 5d 2s', { bossId: 'flame-sever', jokers: ['ember-heart'] });
    expect(r.mult).toBe(2);
  });

  it('晶蚀：基础筹码与倍率各自 ceil 减半，牌面筹码不变', () => {
    expect(score('8s 8h 8d Kc Kd', { bossId: 'crystal-etch' })).toMatchObject({ chips: 64, mult: 2, score: 128 });
    expect(baseValues('high-card', 1, 'crystal-etch')).toEqual({ chips: 3, mult: 1 });
    expect(baseValues('pair', 1, 'crystal-etch')).toEqual({ chips: 5, mult: 1 });
    expect(baseValues('straight-flush', 1, 'crystal-etch')).toEqual({ chips: 50, mult: 4 });
    expect(baseValues('pair', 1, 'grapple')).toEqual({ chips: 10, mult: 2 });
  });

  it('幽叶：全部扑克牌禁用 → 只剩基础值', () => {
    expect(score('5c 5d', { bossId: 'shadow-frond', shadowFrondActive: true })).toMatchObject({ chips: 10, mult: 2, score: 20 });
  });

  it('得分向下取整：15×1.5=22.5 → 22', () => {
    expect(score('Js', { jokers: ['crown'], held: 'Ks' })).toMatchObject({ chips: 15, mult: 1.5, score: 22 });
  });
});
