// 牌面匣（第 5 类星匣）：五类权重、选项数量/去重/概率、满槽可买、选牌入牌组末尾、跳过、保存恢复、可复现。
import { messageContaining } from './messageText';
import { describe, expect, it } from 'vitest';
import type { CasketSize, CasketType, RunState, VoucherId } from '../../src/engine/types';
import { buyCasket, leaveShop, pickPackOption, rerollShop, skipPack, claimCashout } from '../../src/engine/run';
import { CASKET_CHOICES, casketPriceFor, casketSlotFree, rollCasket, rollPackOptions, rollShop } from '../../src/engine/shop';
import { rollStandardOptions } from '../../src/engine/shop';
import { sellConsumable, useConsumable } from '../../src/engine/consumables';
import { sellJoker } from '../../src/engine/run';
import { createStorage } from '../../src/platform/storage';
import { parseSave, serializeSave } from '../../src/engine/save';
import { Rng } from '../../src/engine/rng';
import { isValidFace } from '../../src/engine/cards';
import { ENHANCEMENTS, EDITIONS } from '../../src/engine/cardMods';
import { must, startRound, winBlind, withInstruments, withJokers } from './runHelpers';

const TYPES: readonly CasketType[] = ['orbit', 'oracle', 'mutation', 'joker', 'standard'];
const SIZES: readonly CasketSize[] = ['small', 'large', 'mega'];

/** 进入商店并把指定星匣位换成给定类型/尺寸 */
function shopWith(seed: string, slot: number, type: CasketType, size: CasketSize, over: Partial<RunState> = {}): RunState {
  const shop = must(claimCashout(winBlind(startRound(seed))));
  const caskets = shop.shop!.caskets.map((c, i) => (i === slot ? { type, size, sold: false } : c));
  return { ...shop, shop: { ...shop.shop!, caskets }, ...over };
}

function memory() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe('五类星匣权重', () => {
  it('2000 个星匣位：星轨/星谕/星变/契符/牌面占比与 20/20/15/25/20 的偏差均不超过 3 个百分点', () => {
    const rng = new Rng(20251226);
    const counts: Record<CasketType, number> = { orbit: 0, oracle: 0, mutation: 0, joker: 0, standard: 0 };
    const n = 2000;
    for (let i = 0; i < n; i++) counts[rollCasket(rng).type]++;
    const expected: Record<CasketType, number> = { orbit: 0.2, oracle: 0.2, mutation: 0.15, joker: 0.25, standard: 0.2 };
    for (const t of TYPES) {
      expect(Math.abs(counts[t] / n - expected[t]), t).toBeLessThanOrEqual(0.03);
    }
  });

  it('首店第 1 个星匣位仍固定契符匣，第 2 个按五类权重；重摇替换全部星匣位', () => {
    for (const seed of ['A', 'B', 'C']) {
      const rng = new Rng(seed.length);
      const first = rollShop(rng, true);
      expect(first.caskets[0]!.type).toBe('joker');
      expect(TYPES).toContain(first.caskets[1]!.type);
      const next = rollShop(rng, false);
      expect(TYPES).toContain(next.caskets[0]!.type);
    }
  });
});

describe('牌面选项', () => {
  it('小/大/巨牌面匣分别有 3/4/5 个互不重复点数/花色的牌面选项；均为标准 52 张牌面', () => {
    const rng = new Rng(7);
    for (const size of SIZES) {
      const options = rollPackOptions(rng, { type: 'standard', size });
      expect(options).toHaveLength(CASKET_CHOICES[size]);
      expect(options.every((o) => o.kind === 'card')).toBe(true);
      const faces = new Set(options.map((o) => (o.kind === 'card' ? `${o.rank}-${o.suit}` : '')));
      expect(faces.size).toBe(options.length);
      expect(options.every((o) => o.kind === 'card' && isValidFace(o))).toBe(true);
    }
  });

  it('批量 2000 个选项：附魔约 40%、星印约 15%（偏差 ≤3pp），且两者互不影响', () => {
    const rng = new Rng(99);
    // 52 张牌面无放回，单匣最多 5 个：用 500 个大匣凑 2000 个选项
    const options = Array.from({ length: 500 }, () => rollStandardOptions(rng, 4)).flat();
    expect(options).toHaveLength(2000);
    const enhanced = options.filter((o) => o.kind === 'card' && o.enh !== null);
    const editoned = options.filter((o) => o.kind === 'card' && o.ed !== null);
    expect(Math.abs(enhanced.length / 2000 - 0.4)).toBeLessThanOrEqual(0.03);
    expect(Math.abs(editoned.length / 2000 - 0.15)).toBeLessThanOrEqual(0.03);
    // 独立性：有附魔的牌里星印比例也约 15%
    const edAmongEnh = enhanced.filter((o) => o.kind === 'card' && o.ed !== null).length / enhanced.length;
    expect(Math.abs(edAmongEnh - 0.15)).toBeLessThanOrEqual(0.05);
    expect(enhanced.every((o) => o.kind === 'card' && ENHANCEMENTS.includes(o.enh!))).toBe(true);
    expect(editoned.every((o) => o.kind === 'card' && EDITIONS.includes(o.ed!))).toBe(true);
  });

  it('同种子同操作得到相同选项', () => {
    const a = rollPackOptions(new Rng(31), { type: 'standard', size: 'mega' });
    const b = rollPackOptions(new Rng(31), { type: 'standard', size: 'mega' });
    expect(a).toEqual(b);
  });
});

describe('购买与开匣', () => {
  it('契符槽与星仪槽均已满时仍可购买牌面匣；扣款、标记已售、进入牌面匣开匣阶段', () => {
    const base = shopWith('STDBUY', 0, 'standard', 'small', { money: 10 });
    const full = withInstruments(withJokers(base, ['stardust', 'gravel', 'twin-star', 'tri-glow', 'prism']), ['lone-star', 'twin-birth']);
    expect(full.jokers).toHaveLength(5);
    expect(full.instruments).toHaveLength(2);
    expect(casketSlotFree(full, 'standard')).toBe(true);
    const r = must(buyCasket(full, 0));
    expect(r.money).toBe(6);
    expect(r.phase).toBe('pack');
    expect(r.shop!.caskets[0]!.sold).toBe(true);
    expect(r.shop!.pack!.type).toBe('standard');
    expect(r.shop!.pack!.options).toHaveLength(3);
  });

  it('价格遵循星匣标价；商约券时小/大/巨为 $3/$5/$7；星币不足拒绝且不扣款', () => {
    const base = shopWith('STDPRICE', 0, 'standard', 'large', { money: 10, vouchers: ['merchant-pact' as VoucherId] });
    expect([casketPriceFor(base, 'small'), casketPriceFor(base, 'large'), casketPriceFor(base, 'mega')]).toEqual([3, 5, 7]);
    const r = must(buyCasket(base, 0));
    expect(r.money).toBe(5);
    const broke = buyCasket({ ...base, money: 4 }, 0);
    expect(broke).toMatchObject({ ok: false, reason: messageContaining('星币不足') });
    expect(broke.state.money).toBe(4);
  });

  it('选择牌面：以新 uid 加入牌组末尾，点数/花色/附魔/星印与选项一致；不进手牌/抽牌堆/弃牌堆；回到商店', () => {
    const base = shopWith('STDPICK', 0, 'standard', 'mega', { money: 20 });
    const opened = must(buyCasket(base, 0));
    const idx = opened.shop!.pack!.options.findIndex((o) => o.kind === 'card' && o.enh && o.ed);
    const option = opened.shop!.pack!.options[idx >= 0 ? idx : 0]!;
    if (option.kind !== 'card') throw new Error('牌面匣选项应全为牌面');
    const deckSize = opened.deck.length;
    const picked = must(pickPackOption(opened, idx >= 0 ? idx : 0));
    expect(picked.phase).toBe('shop');
    expect(picked.shop!.pack).toBeNull();
    expect(picked.deck).toHaveLength(deckSize + 1);
    const added = picked.deck[picked.deck.length - 1]!;
    expect(added.uid).toBe(opened.cardUidCounter + 1);
    expect(picked.cardUidCounter).toBe(added.uid);
    expect([added.rank, added.suit]).toEqual([option.rank, option.suit]);
    expect(added.enh ?? null).toBe(option.enh);
    expect(added.ed ?? null).toBe(option.ed);
    expect([...picked.hand, ...picked.drawPile, ...picked.discardPile].filter((c) => c.uid === added.uid)).toHaveLength(0);
    expect(picked.jokers).toHaveLength(opened.jokers.length);
    expect(picked.instruments).toHaveLength(opened.instruments.length);
  });

  it('跳过：不获得任何牌，牌组数量不变，回到商店', () => {
    const opened = must(buyCasket(shopWith('STDSKIP', 0, 'standard', 'small', { money: 20 }), 0));
    const skipped = must(skipPack(opened));
    expect(skipped.phase).toBe('shop');
    expect(skipped.deck).toEqual(opened.deck);
    expect(skipped.cardUidCounter).toBe(opened.cardUidCounter);
    expect(skipped.shop!.pack).toBeNull();
  });

  it('开匣阶段禁止重摇、离店、再购买、使用或出售星仪与出售契符', () => {
    const prepared = withInstruments(withJokers(shopWith('STDBLOCK', 0, 'standard', 'small', { money: 30 }), ['stardust']), ['bounty']);
    const opened = must(buyCasket(prepared, 0));
    expect(rerollShop(opened).ok).toBe(false);
    expect(leaveShop(opened).ok).toBe(false);
    expect(buyCasket(opened, 1).ok).toBe(false);
    expect(useConsumable(opened, opened.instruments[0]!.uid).ok).toBe(false);
    expect(sellConsumable(opened, opened.instruments[0]!.uid).ok).toBe(false);
    expect(sellJoker(opened, 1).ok).toBe(false);
    expect(opened.money).toBe(26);
    expect(opened.shop!.pack!.options).toHaveLength(3);
  });
});

describe('保存与恢复', () => {
  it('开匣中途保存/刷新：恢复同一星匣、相同选项与已售状态；恢复后能选牌或跳过', () => {
    const st = createStorage(memory());
    const opened = must(buyCasket(shopWith('STDSAVE', 0, 'standard', 'large', { money: 20 }), 0));
    st.save(opened);
    const loaded = st.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.run).toEqual(opened);
    expect(loaded.run!.shop!.pack!.options).toEqual(opened.shop!.pack!.options);
    const picked = must(pickPackOption(loaded.run!, 1));
    expect(picked.phase).toBe('shop');
    expect(picked.deck).toHaveLength(opened.deck.length + 1);
    expect(parseSave(serializeSave(opened))).toMatchObject({ ok: true });
  });

  it('随机走对局种子 PRNG：同种子两次购买得到相同选项，且推进主 RNG', () => {
    const a = must(buyCasket(shopWith('STDDET', 0, 'standard', 'mega', { money: 20 }), 0));
    const b = must(buyCasket(shopWith('STDDET', 0, 'standard', 'mega', { money: 20 }), 0));
    expect(a.shop!.pack!.options).toEqual(b.shop!.pack!.options);
    expect(a.rngState).toBe(b.rngState);
    expect(a.rngState).not.toBe(shopWith('STDDET', 0, 'standard', 'mega', { money: 20 }).rngState);
  });
});
