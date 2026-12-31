import { initialHandLevels } from '../../src/content/hands';
import { describe, expect, it } from 'vitest';
import type { Card, JokerId, OwnedJoker } from '../../src/engine/types';
import { JOKERS, jokerDef, sellPrice } from '../../src/content/jokers';
import { JOKER_HOOKS, hasJoker, jokerModifiers, jokerScoreFlags } from '../../src/engine/jokers';
import { scoreHand, type ScoreContext } from '../../src/engine/scoring';
import { cards, ids } from './helpers';

const own = (id: JokerId, over: Partial<OwnedJoker> = {}): OwnedJoker => ({
  uid: 1,
  id,
  disabled: false,
  faceDown: false,
  ...over,
});

function scoreWith(id: JokerId, played: string, extra: Partial<ScoreContext> = {}) {
  return scoreHand({
    jokers: [own(id)],
    played: cards(played),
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

/** 给第 i 张牌加附魔 / 星印（v0.9 的星纹 / 流光 / 星冕等按带标记的计分牌触发） */
const marked = (played: string, i: number, extra: Partial<Card>): Card[] => cards(played).map((c, k) => (k === i ? { ...c, ...extra } : c));

describe('契符内容表', () => {
  it('60 张：普通 31 / 少见 20 / 稀有 9，id 唯一（v0.9 新增 16 张）', () => {
    expect(JOKERS).toHaveLength(60);
    const byRarity = { common: 0, uncommon: 0, rare: 0 };
    for (const j of JOKERS) byRarity[j.rarity] += 1;
    expect(byRarity).toEqual({ common: 31, uncommon: 20, rare: 9 });
    expect(new Set(JOKERS.map((j) => j.id)).size).toBe(60);
  });

  it('买价与售价', () => {
    const price = Object.fromEntries(JOKERS.map((j) => [j.id, j.cost]));
    expect(price).toEqual({
      stardust: 2, gravel: 3, 'twin-star': 4, 'tri-glow': 5, prism: 4, afterglow: 4, 'stockpile': 4,
      spatter: 3, 'ember-heart': 5, 'dusk-blade': 5, gilt: 5, 'root-cudgel': 5, 'even-cadence': 4,
      'odd-cadence': 4, guise: 4, grin: 4, coffer: 5,
      polish: 5, inscription: 5, 'short-chapter': 5, 'dawn-dew': 6,
      echo: 7, 'night-veil': 7, fourfold: 5, byway: 5, mayhem: 6, hoard: 6, 'nine-sky': 6,
      'flower-vase': 7, minstrel: 6, 'star-weave': 7, 'lone-stake': 7, 'star-interest': 6,
      corona: 8, eclipse: 8, crown: 8, reprise: 8, resonance: 8,
      'first-light': 4, 'seven-star': 4, 'star-keeper': 5, 'twin-flow': 6, 'many-hues': 6, 'star-vault': 8,
      'ebb-tide': 5, 'cinder-keep': 4, 'star-etch': 5, shimmer: 5, 'one-hue': 5, zenith: 4, afternote: 5,
      lampkeeper: 6, 'twin-reflection': 6, 'linked-pearls': 6, 'abiding-light': 6, nurture: 6, 'all-adorned': 7,
      'celestial-pivot': 8, starcrown: 8, nightfall: 8,
    });
    expect(sellPrice(jokerDef('gravel'))).toBe(1);
    expect(sellPrice(jokerDef('corona'))).toBe(4);
    expect(sellPrice(jokerDef('stardust'))).toBe(1);
    for (const j of JOKERS) expect(sellPrice(j)).toBe(Math.max(1, Math.floor(j.cost / 2)));
  });

  it('名称与说明均非空', () => {
    for (const j of JOKERS) {
      expect(j.name.length).toBeGreaterThan(0);
      expect(j.desc.length).toBeGreaterThan(0);
    }
  });
});

describe('60 张契符逐张生效', () => {
  const cases: Record<JokerId, () => void> = {
    stardust: () => expect(scoreWith('stardust', '5c 5d 3s 2h')).toMatchObject({ mult: 6 }),
    gravel: () => expect(scoreWith('gravel', '5c 5d 3s 2h')).toMatchObject({ chips: 70 }),
    'twin-star': () => expect(scoreWith('twin-star', '5c 5d 3s 2h')).toMatchObject({ mult: 10 }),
    'tri-glow': () => expect(scoreWith('tri-glow', '7s 7h 7c 2d 9s')).toMatchObject({ mult: 15 }),
    prism: () => expect(scoreWith('prism', '5c 5d 3s')).toMatchObject({ mult: 17 }),
    afterglow: () =>
      expect(scoreWith('afterglow', '5c 5d', { discardsLeft: 0 })).toMatchObject({ mult: 17 }),
    stockpile: () =>
      expect(scoreWith('stockpile', '5c 5d', { discardsLeft: 3 })).toMatchObject({ chips: 110 }),
    spatter: () =>
      expect(scoreWith('spatter', 'Ac 9d 7s 5h 3c')).toMatchObject({ chips: 40, scoringCardUids: ids('Ac 9d 7s 5h 3c') }),
    'ember-heart': () => expect(scoreWith('ember-heart', 'Ah 9d 7s 5h 3c')).toMatchObject({ mult: 4 }),
    // 同花顺 5 张同花：8 + 5×3
    'dusk-blade': () =>
      expect(scoreWith('dusk-blade', '2s 3s 4s 5s 6s')).toMatchObject({ mult: 23 }),
    gilt: () => expect(scoreWith('gilt', '2d 3d 4d 5d 6d')).toMatchObject({ mult: 23 }),
    'root-cudgel': () => expect(scoreWith('root-cudgel', '2c 3c 4c 5c 6c')).toMatchObject({ mult: 23 }),
    'even-cadence': () => expect(scoreWith('even-cadence', '10c 4d 2s')).toMatchObject({ mult: 5 }),
    'odd-cadence': () => expect(scoreWith('odd-cadence', 'Ac 2d 3s 4h 5c')).toMatchObject({ chips: 148 }),
    // 皇家同花顺：J/Q/K 三张人头 → 151 + 90；倍率 8 + 15
    guise: () => expect(scoreWith('guise', '10h Jh Qh Kh Ah')).toMatchObject({ chips: 241 }),
    grin: () => expect(scoreWith('grin', '10h Jh Qh Kh Ah')).toMatchObject({ mult: 23 }),
    coffer: () => expect(JOKER_HOOKS.coffer).toEqual({}),
    echo: () =>
      expect(scoreWith('echo', '5c 5d 3s 2h', { handTypesThisRound: ['pair'] })).toMatchObject({ mult: 6 }),
    'night-veil': () =>
      expect(scoreWith('night-veil', '5c 5d', { held: cards('2s 3c') })).toMatchObject({ mult: 6 }),
    fourfold: () => expect(scoreWith('fourfold', 'Ks Qs Js 9s 2h')).toMatchObject({ handType: 'flush', score: 296 }),
    byway: () => expect(scoreWith('byway', '2c 3d 5s 6h 7c')).toMatchObject({ handType: 'straight', score: 212 }),
    mayhem: () => expect(jokerModifiers([own('mayhem')]).firstRerollFree).toBe(true),
    hoard: () => expect(JOKER_HOOKS.hoard).toEqual({}),
    'nine-sky': () => expect(JOKER_HOOKS['nine-sky']).toEqual({}),
    'flower-vase': () => expect(scoreWith('flower-vase', '2c 3d 5s 6h 9c')).toMatchObject({ mult: 3 }),
    minstrel: () =>
      expect(jokerModifiers([own('minstrel')])).toMatchObject({ handSizeBonus: 2, handsPerRoundBonus: -1 }),
    corona: () => expect(scoreWith('corona', '5c 5d 3s 2h')).toMatchObject({ mult: 4, score: 80 }),
    eclipse: () => expect(scoreWith('eclipse', '7s 7h 7c 2d 9s')).toMatchObject({ mult: 9, score: 459 }),
    crown: () => expect(scoreWith('crown', '5c 5d', { held: cards('Ks 2h') })).toMatchObject({ mult: 3 }),
    reprise: () => expect(scoreWith('reprise', 'Ac 9d 7s 5h 3c')).toMatchObject({ chips: 38 }),
    // v0.3 新增 8 张（详细用例见 newJokers.test.ts）
    polish: () => expect(scoreWith('polish', '5c 5d 3s 2h')).toMatchObject({ chips: 20 }),
    inscription: () => expect(scoreWith('inscription', '5c 5d 3s 2h')).toMatchObject({ mult: 2 }),
    'short-chapter': () => expect(scoreWith('short-chapter', '5c 5d')).toMatchObject({ chips: 80 }),
    'dawn-dew': () => expect(scoreWith('dawn-dew', '5c 5d')).toMatchObject({ mult: 12 }),
    'star-weave': () => expect(scoreWith('star-weave', '5c 5d')).toMatchObject({ mult: 2 }),
    'lone-stake': () => expect(scoreWith('lone-stake', '5c')).toMatchObject({ mult: 4 }),
    'star-interest': () => expect(JOKER_HOOKS['star-interest']).toEqual({}),
    resonance: () => expect(scoreWith('resonance', '5c 5d')).toMatchObject({ mult: 2 }),
    // v0.7 新增 6 张
    'first-light': () => expect(scoreWith('first-light', '5c 5d')).toMatchObject({ chips: 50 }),
    'seven-star': () => expect(scoreWith('seven-star', '7c 7h 3s')).toMatchObject({ chips: 104 }), // 一对基础 10，只计两张 7：(7+40)×2
    'star-keeper': () =>
      expect(scoreWith('star-keeper', '5c 5d', { held: [{ uid: 9, rank: 9, suit: 'clubs', ed: 'frost-mark' }] })).toMatchObject({ mult: 7 }),
    'twin-flow': () => expect(scoreWith('twin-flow', '5h 5d')).toMatchObject({ mult: 4 }),
    'many-hues': () => expect(scoreWith('many-hues', '5c 5d', { handTypesThisRound: ['high-card', 'flush'] })).toMatchObject({ chips: 60 }),
    'star-vault': () => expect(scoreWith('star-vault', '5c 5d', { handLevels: { ...initialHandLevels(), pair: 3 } })).toMatchObject({ mult: 54 }), // Lv3 一对 ×4，+50
    // v0.9
    'ebb-tide': () => expect(scoreWith('ebb-tide', '5c 5d', { discardsLeft: 0 })).toMatchObject({ chips: 110 }),
    'cinder-keep': () => expect(jokerModifiers([own('cinder-keep')])).toEqual({ handSizeBonus: 0, handsPerRoundBonus: 0, firstRerollFree: false }), // 回合末收入见 economy.test / contentV09.test
    'star-etch': () => expect(scoreWith('star-etch', '5c 5d', { played: marked('5c 5d', 0, { ed: 'frost-mark' }) })).toMatchObject({ chips: 95 }), // 10 + (5+50 霜印+25) + 5
    shimmer: () => expect(scoreWith('shimmer', '5c 5d', { played: marked('5c 5d', 0, { enh: 'ember-core' }) })).toMatchObject({ mult: 4 }), // 2 + 2
    'one-hue': () => expect(scoreWith('one-hue', '5c')).toMatchObject({ chips: 80 }), // 单张视为满足：高牌 5 + 5 + 70
    zenith: () => expect(scoreWith('zenith', 'As 9d 7c 5h 3c')).toMatchObject({ chips: 51 }),
    afternote: () => expect(scoreWith('afternote', '5c 5d', { handTypesThisRound: ['pair'] })).toMatchObject({ chips: 80 }),
    lampkeeper: () => expect(jokerModifiers([own('lampkeeper')])).toMatchObject({ handSizeBonus: 1 }),
    'twin-reflection': () => expect(scoreWith('twin-reflection', '5c 5d 9s 9h 2c')).toMatchObject({ mult: 4 }),
    'linked-pearls': () => expect(scoreWith('linked-pearls', '2c 3d 4s 5h 6c')).toMatchObject({ mult: 8 }),
    'abiding-light': () => expect(scoreWith('abiding-light', '5c 5d')).toMatchObject({ mult: 8 }), // 剩余 3 次弃牌 ×2
    nurture: () => expect(scoreWith('nurture', '5c 5d', { held: [{ uid: 9, rank: 9, suit: 'clubs', enh: 'ember-core' }] })).toMatchObject({ chips: 35 }),
    'all-adorned': () => expect(scoreWith('all-adorned', '5c 5d', { played: cards('5c 5d').map((c) => ({ ...c, enh: 'iron-star' })) })).toMatchObject({ mult: 4 }), // 铁星只在留牌阶段生效：一对 2 ×2
    'celestial-pivot': () => expect(jokerModifiers([own('celestial-pivot')])).toMatchObject({ handSizeBonus: 1, handsPerRoundBonus: 1 }),
    starcrown: () => expect(scoreWith('starcrown', '5c 5d', { played: marked('5c 5d', 0, { ed: 'rainbow-mark' }) })).toMatchObject({ mult: 4.5 }), // 2 ×1.5 虹印 ×1.5
    nightfall: () => expect(scoreWith('nightfall', '5c 5d', { discardsLeft: 0 })).toMatchObject({ mult: 4 }),
  };

  // 每张契符一个用例
  for (const j of JOKERS) {
    it(`${j.name}（${j.id}）`, () => {
      expect(JOKER_HOOKS[j.id]).toBeDefined();
      cases[j.id]();
    });
  }
});

describe('旗标与修正', () => {
  it('旗标只看未禁用的契符', () => {
    const jokers = [own('spatter'), own('fourfold', { disabled: true }), own('byway'), own('reprise', { disabled: true })];
    expect(jokerScoreFlags(jokers)).toEqual({ spatter: true, fourfold: false, byway: true, retriggerFirst: false });
    expect(hasJoker(jokers, 'fourfold')).toBe(false);
    expect(hasJoker(jokers, 'spatter')).toBe(true);
  });

  it('翻面契符仍生效', () => {
    expect(scoreWith('stardust', '5c 5d 3s 2h')).toMatchObject({ mult: 6 });
    const r = scoreHand({
      jokers: [own('stardust', { faceDown: true })],
      played: cards('5c 5d 3s 2h'),
      held: [],
      handLevels: initialHandLevels(),
      discardsLeft: 3,
      handTypesThisRound: [],
      playedThisAnte: [],
      bossId: 'grapple',
      shadowFrondActive: false,
    });
    expect(r.mult).toBe(6);
  });
});
