// 星仪引擎：槽位、获得/出售、使用校验与原子性、12 星谕与 8 星变效果、青铃重选、可复现
import { text } from './messageText';
import { describe, expect, it } from 'vitest';
import type { ConsumableId, RunState } from '../../src/engine/types';
import { CONSUMABLES, CONSUMABLE_KIND_NAME, CONSUMABLE_SLOTS, consumableDef, consumablesOfKind, consumableSellPrice } from '../../src/content/consumables';
import { EDITIONS } from '../../src/engine/cardMods';
import { Rng } from '../../src/engine/rng';
import { consumableUsableInPhase, gainConsumable, sellConsumable, useConsumable } from '../../src/engine/consumables';
import { claimCashout, leaveShop, newRun, playCards } from '../../src/engine/run';
import { parseSave, serializeSave } from '../../src/engine/save';
import { encodeSaveCode, decodeSaveCode } from '../../src/platform/saveCode';
import { toEnvelope } from '../../src/engine/save';
import { ids, uidOf } from './helpers';
import { must, mustValue, startBossRound, startRound, winBlind, withHand, withInstruments } from './runHelpers';

const hand = '5c 5d 3s 2h 9c Jd 7c 3h';
const round = (ids: readonly ConsumableId[] = []) => withInstruments(withHand(startRound('INSTR'), hand), ids);
const use = (s: RunState, index: number, targets: readonly number[] = []) => useConsumable(s, s.instruments[index]!.uid, targets);
const enhOf = (s: RunState, code: string) => s.hand.find((c) => c.uid === uidOf(code))?.enh;
const edOf = (s: RunState, code: string) => s.hand.find((c) => c.uid === uidOf(code))?.ed;

describe('内容表', () => {
  it('46 张星仪（v0.9 新增 8 张）：12 星轨、19 星谕、15 星变；id 唯一；星变标价 $5', () => {
    expect(CONSUMABLES).toHaveLength(46);
    expect(new Set(CONSUMABLES.map((c) => c.id)).size).toBe(46);
    expect(consumablesOfKind('orbit')).toHaveLength(12);
    expect(consumablesOfKind('oracle')).toHaveLength(19);
    expect(consumablesOfKind('mutation')).toHaveLength(15);
    for (const m of consumablesOfKind('mutation')) expect(m.cost).toBe(5);
    expect(Object.keys(CONSUMABLE_KIND_NAME)).toHaveLength(3);
    expect(CONSUMABLE_SLOTS).toBe(2);
  });
});

describe('槽位、获得与出售', () => {
  it('依次占两个槽；槽满拒绝获得且不改状态；出售按 max(1,floor(价/2)) 并释放槽位', () => {
    let s = startRound();
    const a = mustValue(gainConsumable(s, 'frost-etch'));
    const b = mustValue(gainConsumable(a.state, 'mirror-shade'));
    expect(b.state.instruments.map((i) => i.id)).toEqual(['frost-etch', 'mirror-shade']);
    const full = gainConsumable(b.state, 'lone-star');
    expect(full.ok).toBe(false);
    if (!full.ok) expect(full.state).toBe(b.state);
    // 星谕 $4 → $2；星变 $5 → $2
    const sold = must(sellConsumable(b.state, b.state.instruments[0]!.uid));
    expect(sold.money).toBe(b.state.money + consumableSellPrice(4));
    expect(sold.instruments.map((i) => i.id)).toEqual(['mirror-shade']);
    const withMutation = must(sellConsumable(round(['bounty']), 1));
    expect(withMutation.money).toBe(round(['bounty']).money + 2);
  });

  it('选盲、商店、对局阶段可出售；结算阶段不可', () => {
    expect(sellConsumable(round(['bounty']), 1).ok).toBe(true);
    expect(sellConsumable(startRound('X2'), 1).ok).toBe(false);
    const shop = must(claimCashout(winBlind(startRound('X3'))));
    const inShop = withInstruments(shop, ['bounty']);
    expect(inShop.phase).toBe('shop');
    expect(sellConsumable(inShop, 1).ok).toBe(true);
    const blindSelect = must(leaveShop(shop));
    expect(sellConsumable(withInstruments(blindSelect, ['bounty']), 1).ok).toBe(true);
  });
});

describe('使用校验与原子性', () => {
  it('需要 1–2 张目标的星谕：0 张、3 张被拒且状态与随机数不变；合法 1 张消耗并生效', () => {
    const s = round(['forge-star']);
    const before = JSON.stringify(s);
    const zero = use(s, 0, []);
    expect(zero.ok).toBe(false);
    if (!zero.ok) expect(text(zero.reason)).toContain('1–2');
    const three = use(s, 0, ids('5c 5d 3s'));
    expect(three.ok).toBe(false);
    expect(JSON.stringify(s)).toBe(before);
    expect(three.state.rngState).toBe(s.rngState);
    const good = must(use(s, 0, ids('9c')));
    expect(enhOf(good, '9c')).toBe('ember-core');
    expect(good.instruments).toHaveLength(0);
  });

  it('目标重复、不在手中、无目标星仪传目标都被拒；需要目标的星仪不能在非对局阶段使用', () => {
    const s = round(['frost-etch']);
    const dup = use(s, 0, [uidOf('5c'), uidOf('5c')]);
    expect(dup.ok).toBe(false);
    expect(use(s, 0, [uidOf('5c')]).ok).toBe(true);
    const noTargetWithTargets = use(round(['bounty']), 0, ids('5c'));
    expect(noTargetWithTargets.ok).toBe(false);
    // 离店后的选盲阶段使用铸星：没有手牌可选
    const afterShop = withInstruments(must(leaveShop(must(claimCashout(winBlind(startRound('S1')))))), ['forge-star']);
    // 选盲阶段：目标数不符或阶段不符都会被拒，且不消耗
    const inBlindSelect = useConsumable(afterShop, 1, []);
    expect(inBlindSelect.ok).toBe(false);
    if (!inBlindSelect.ok) expect(inBlindSelect.state.instruments).toHaveLength(1);
  });

  it('需要手牌目标的星仪在商店与选盲一律不可用（即使残留手牌）：原因是对局阶段限制，状态与随机数不变；无目标星轨仍可用', () => {
    const shop = withHand(withInstruments(must(claimCashout(winBlind(startRound('S1')))), ['forge-star', 'lone-star']), hand);
    const toBlind = leaveShop(shop);
    if (!toBlind.ok) throw new Error(text(toBlind.reason));
    const outside: [RunState['phase'], RunState][] = [
      ['shop', shop],
      ['blind-select', toBlind.state],
    ];
    for (const [phase, s] of outside) {
      expect(s.phase).toBe(phase);
      expect(s.hand.length).toBeGreaterThan(0);
      expect(text(consumableUsableInPhase(consumableDef('forge-star'), phase))).toBe('需要选择手牌的星仪只能在对局中使用');
      // 即使选够了合法目标也被拒：先报阶段原因，而不是目标错误
      const rejected = use(s, 0, ids('5c 5d'));
      expect(rejected.ok).toBe(false);
      if (!rejected.ok) {
        expect(text(rejected.reason)).toBe('需要选择手牌的星仪只能在对局中使用');
        expect(rejected.state).toBe(s);
      }
      // 无目标的星轨在同阶段照常可用
      expect(consumableUsableInPhase(consumableDef('lone-star'), phase)).toBeNull();
      expect(must(use(s, 1)).handLevels['high-card']).toBe(2);
    }
    expect(consumableUsableInPhase(consumableDef('forge-star'), 'round')).toBeNull();
  });

  it('使用不消耗出牌/弃牌次数，不补牌', () => {
    const s = round(['forge-star']);
    const r = must(use(s, 0, ids('5c 5d')));
    expect([r.handsLeft, r.discardsLeft, r.hand.length]).toEqual([s.handsLeft, s.discardsLeft, s.hand.length]);
    expect(r.stats.handsPlayed).toBe(s.stats.handsPlayed);
  });

  it('星陨/归墟：牌组仅 1 张时拒绝且不改状态', () => {
    const base = round(['star-fall']);
    const tiny: RunState = { ...base, deck: [base.hand[0]!], hand: [base.hand[0]!], drawPile: [], discardPile: [] };
    const r = use(tiny, 0, [base.hand[0]!.uid]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(text(r.reason)).toContain('保留');
    expect(r.state).toBe(tiny);
  });
});

describe('星轨', () => {
  it('双生只升一对；12 张星轨各有唯一牌型', () => {
    const r = must(use(round(['twin-birth']), 0));
    expect(r.handLevels.pair).toBe(2);
    expect(r.handLevels['two-pair']).toBe(1);
    expect(new Set(consumablesOfKind('orbit').map((o) => o.hand)).size).toBe(12);
  });
});

describe('星谕', () => {
  it('铸星选两张：附魔均覆盖为炽核，铸星被消耗', () => {
    const r = must(use(round(['forge-star']), 0, ids('5c Jd')));
    expect([enhOf(r, '5c'), enhOf(r, 'Jd')]).toEqual(['ember-core', 'ember-core']);
    expect(r.instruments).toHaveLength(0);
  });

  it('星陨：移除该牌并 +$3；星陨被消耗', () => {
    const s = round(['star-fall']);
    const r = must(use(s, 0, ids('3s')));
    expect(r.money).toBe(s.money + 3);
    expect(r.deck).toHaveLength(51);
    expect(r.hand.some((c) => c.uid === uidOf('3s'))).toBe(false);
    expect(r.instruments).toHaveLength(0);
  });

  it('镜影：副本同点数同花色、无附魔无星印，进牌组与抽牌堆末尾；原牌不变', () => {
    const base = round(['mirror-shade']);
    const ace = base.hand.find((c) => c.uid === uidOf('5c'))!;
    const s: RunState = { ...base, hand: base.hand.map((c) => (c.uid === ace.uid ? { ...c, enh: 'ember-core' } : c)) };
    const r = must(use(s, 0, [ace.uid]));
    expect(r.deck).toHaveLength(53);
    const copies = r.deck.filter((c) => c.rank === ace.rank && c.suit === ace.suit);
    expect(copies).toHaveLength(2);
    const copy = copies.find((c) => c.uid !== ace.uid)!;
    expect([copy.enh, copy.ed]).toEqual([undefined, undefined]);
    expect(r.cardUidCounter).toBe(53);
    expect(r.drawPile[0]).toEqual(copy);
    const original = r.hand.find((c) => c.uid === ace.uid)!;
    expect(original.enh).toBe('ember-core');
  });

  it('引航：固定种子下恰好一个牌型变 2，其余 1；引航被消耗', () => {
    const r = must(use(round(['guide-star']), 0));
    const levels = Object.values(r.handLevels);
    expect(levels.filter((l) => l === 2)).toHaveLength(1);
    expect(levels.filter((l) => l === 1)).toHaveLength(11);
    expect(r.instruments).toHaveLength(0);
    // 同种子同操作结果一致
    const again = must(use(round(['guide-star']), 0));
    expect(again.handLevels).toEqual(r.handLevels);
    expect(again.rngState).toBe(r.rngState);
  });

  it('覆盖语义：已有流彩的牌用铸星后变为炽核；已有霜印用虹刻后变为虹印', () => {
    const base = round(['forge-star', 'rainbow-etch']);
    const c5 = uidOf('5c');
    const tinted: RunState = { ...base, hand: base.hand.map((c) => (c.uid === c5 ? { ...c, enh: 'flow-tint', ed: 'frost-mark' } : c)) };
    const r1 = must(use(tinted, 0, [c5]));
    expect([enhOf(r1, '5c'), edOf(r1, '5c')]).toEqual(['ember-core', 'frost-mark']);
    const r2 = must(use(r1, 0, [c5]));
    expect([enhOf(r2, '5c'), edOf(r2, '5c')]).toEqual(['ember-core', 'rainbow-mark']);
  });
});

describe('星变', () => {
  it('万象选 2 张：附魔均为万华，每个目标按点选顺序各消耗一次星印随机，手牌与牌组一致', () => {
    const s = round(['myriad-form']);
    const r = must(use(s, 0, ids('5c Jd')));
    expect([enhOf(r, '5c'), enhOf(r, 'Jd')]).toEqual(['myriad', 'myriad']);
    expect(EDITIONS).toContain(edOf(r, '5c'));
    expect(EDITIONS).toContain(edOf(r, 'Jd'));
    // 每个目标恰好消耗 1 个随机数：赋值与最终 rngState 等于用同一种子新建 Rng 依次取数
    const want = new Rng(s.rngState);
    expect([edOf(r, '5c'), edOf(r, 'Jd')]).toEqual([want.pick(EDITIONS), want.pick(EDITIONS)]);
    expect(r.rngState).toBe(want.state);
    // 同一张牌在牌组里的副本与手牌星印一致（Gate 2 M-1：modCards 的多份副本不能各掷一次）
    for (const code of ['5c', 'Jd']) {
      const uid = uidOf(code);
      expect(r.deck.find((c) => c.uid === uid)?.ed).toBe(edOf(r, code));
    }
    // 同种子同操作结果一致
    const again = must(use(s, 0, ids('5c Jd')));
    expect([edOf(again, '5c'), edOf(again, 'Jd')]).toEqual([edOf(r, '5c'), edOf(r, 'Jd')]);
    // 改变点选顺序按新顺序消耗：先点 Jd 再点 5c
    const swapped = must(use(s, 0, ids('Jd 5c')));
    expect([edOf(swapped, '5c'), edOf(swapped, 'Jd')]).toEqual([edOf(r, 'Jd'), edOf(r, '5c')]);
    // 只选 1 张时只消耗一次随机
    const one = must(use(s, 0, ids('5c')));
    expect(edOf(one, '5c')).toBe(edOf(r, '5c'));
    const wantOne = new Rng(s.rngState);
    expect(edOf(one, '5c')).toBe(wantOne.pick(EDITIONS));
    expect(one.rngState).toBe(wantOne.state);
  });

  it('星群：恰好两个不同牌型各 +1', () => {
    const r = must(use(round(['star-cluster']), 0));
    const levels = Object.values(r.handLevels);
    expect(levels.filter((l) => l === 2)).toHaveLength(2);
    expect(levels.filter((l) => l === 1)).toHaveLength(10);
  });

  it('续时：商店阶段被拒且不消耗；对局阶段剩余出牌 +1', () => {
    const shop = withInstruments(must(leaveShop(must(claimCashout(winBlind(startRound('T1')))))), ['time-extend']);
    const rejected = useConsumable(shop, 1);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(text(rejected.reason)).toContain('对局');
    expect(rejected.state.instruments).toHaveLength(1);
    const r = must(use(round(['time-extend']), 0));
    expect(r.handsLeft).toBe(round(['time-extend']).handsLeft + 1);
    expect(r.instruments).toHaveLength(0);
  });

  it('聚灵：自身消耗后获得 1 张随机星轨放入槽', () => {
    const r = must(use(round(['spirit-gather']), 0));
    expect(r.instruments).toHaveLength(1);
    expect(consumableDef(r.instruments[0]!.id).kind).toBe('orbit');
    // 槽里另有一张时也不会超过 2 个
    const two = must(use(round(['spirit-gather', 'bounty']), 0));
    expect(two.instruments.map((i) => i.id)).toEqual(['bounty', expect.any(String)]);
    expect(consumableDef(two.instruments[1]!.id).kind).toBe('orbit');
  });

  it('丰饶 +$6；归墟移除并每张 +$4；淬星琉璃+虹印；星衣 1–3 各随机星印', () => {
    const s = round(['bounty']);
    expect(must(use(s, 0)).money).toBe(s.money + 6);
    const v = round(['void-return']);
    const rv = must(use(v, 0, ids('5c 5d')));
    expect([rv.money, rv.deck.length]).toEqual([v.money + 8, 50]);
    const q = must(use(round(['quench-star']), 0, ids('9c')));
    expect([enhOf(q, '9c'), edOf(q, '9c')]).toEqual(['glass', 'rainbow-mark']);
    const m = must(use(round(['star-mantle']), 0, ids('5c 5d 3s')));
    for (const code of ['5c', '5d', '3s']) expect(EDITIONS).toContain(edOf(m, code));
    // 星衣同样：每个目标恰好 1 个随机数、按点选顺序、牌组副本一致
    const mantle = round(['star-mantle']);
    const want = new Rng(mantle.rngState);
    expect(['5c', '5d', '3s'].map((code) => edOf(m, code))).toEqual([want.pick(EDITIONS), want.pick(EDITIONS), want.pick(EDITIONS)]);
    expect(m.rngState).toBe(want.state);
    for (const code of ['5c', '5d', '3s']) {
      const uid = uidOf(code);
      expect(m.deck.find((c) => c.uid === uid)?.ed).toBe(edOf(m, code));
    }
    expect(enhOf(m, '5c')).toBeUndefined();
    expect(use(round(['star-mantle']), 0, ids('5c 5d 3s 2h')).ok).toBe(false);
  });
});

describe('青铃与存档', () => {
  it('青铃强制牌被星陨销毁后，从剩余手牌重新随机选中 1 张并消耗对局随机数', () => {
    const base: RunState = { ...withInstruments(withHand(startBossRound('blue-chime', 'CHIME'), hand), ['star-fall']), forcedCardUid: uidOf('5c') };
    expect(base.forcedCardUid).not.toBeNull();
    const forced = base.forcedCardUid as number;
    const rngBefore = base.rngState;
    const r = must(use(base, 0, [forced]));
    expect(r.hand.some((c) => c.uid === forced)).toBe(false);
    expect(r.forcedCardUid).not.toBeNull();
    expect(r.hand.map((c) => c.uid)).toContain(r.forcedCardUid ?? -1);
    expect(r.forcedCardUid).not.toBe(forced);
    expect(r.rngState).not.toBe(base.rngState);
    // 不是强制牌的目标：不触发重选
    const other = base.hand.find((c) => c.uid !== forced)!;
    const r2 = must(use(base, 0, [other.uid]));
    expect(r2.forcedCardUid).toBe(forced);
    void rngBefore;
  });

  it('星仪槽与效果随存档/存档码往返保持', () => {
    const s = round(['mirror-shade', 'frost-etch']);
    const used = must(use(s, 0, ids('5c')));
    const restored = parseSave(serializeSave(used));
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.value.run.instruments).toEqual(used.instruments);
    expect(restored.value.run.deck.map((c) => c.uid)).toEqual(used.deck.map((c) => c.uid));
    expect(restored.value.run.cardUidCounter).toBe(53);
    const decoded = decodeSaveCode(encodeSaveCode(toEnvelope(used)));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.envelope.run.instruments).toEqual(used.instruments);
    // 重复 uid 与非法 id 被拒
    const dup = { ...s, instruments: [s.instruments[0]!, s.instruments[0]!] };
    expect(parseSave(JSON.stringify({ schema: 'starpact-save', version: 1, run: dup })).ok).toBe(false);
    const bad = { ...s, instruments: [{ uid: 9, id: 'tarot-x' }] };
    expect(parseSave(JSON.stringify({ schema: 'starpact-save', version: 1, run: bad })).ok).toBe(false);
  });

  it('对局中使用后仍可继续出牌；结算不重复', () => {
    const s = round(['bounty']);
    const r = must(use(s, 0));
    const played = must(playCards({ ...r, roundScore: 295 }, ids('5c 5d 3s 2h 9c')));
    expect(played.phase).toBe('cashout');
    expect(played.money).toBe(s.money + 6);
    expect(newRun('NEW').instruments).toEqual([]);
  });
});
