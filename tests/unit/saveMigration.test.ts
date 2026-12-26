// 存档迁移与跨代读取：v1（v0.1.0）→ v2 → v3、v2（v0.2）→ v3、三代读取顺序、旧键清理与存档码跨版本。
import { messageContaining, text } from './messageText';
import { describe, expect, it } from 'vitest';
import type { Card, Rank, RunState, Suit } from '../../src/engine/types';
import { cardFace, fullDeck } from '../../src/engine/cards';
import { newRun, buyCasket, claimCashout, leaveShop, pickPackOption, selectBlind } from '../../src/engine/run';
import { migrateRunV1, rollCasketV2 } from '../../src/engine/saveMigrate';
import { Rng } from '../../src/engine/rng';
import { rollAnteTags, tagRngFromSeed } from '../../src/engine/skipTags';
import { initialHandLevels } from '../../src/content/hands';
import { SKIP_TAG_IDS } from '../../src/content/skipTags';
import type { CardV1, RunStateV1 } from '../../src/engine/saveLegacy';
import { validateRunV1 } from '../../src/engine/saveLegacy';
import { SAVE_VERSION, acceptEnvelope, parseSave, readLegacySave, serializeSave, toEnvelope, validateRun, validateRunV2 } from '../../src/engine/save';
import {
  BACKUP_KEY,
  LEGACY_BACKUP_KEY,
  LEGACY_SAVE_KEY,
  LEGACY_V2_BACKUP_KEY,
  LEGACY_V2_SAVE_KEY,
  SAVE_KEY,
  createStorage,
  type StorageLike,
} from '../../src/platform/storage';
import { encodeSaveCode } from '../../src/platform/saveCode';
import { uidOf } from './helpers';
import { must, startRound, winBlind } from './runHelpers';

function memory(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

// —— v0.1.0 形状的自造 fixture：牌以「点数-花色」字符串为身份，没有 uid / 等级 / 星仪 / 星匣 ——
const v1Card = (rank: number, suit: string): CardV1 => ({ id: cardFace(rank as Rank, suit as Suit), rank, suit });
const V1_DECK: CardV1[] = fullDeck().map((c) => v1Card(c.rank, c.suit));

function v1Run(over: Partial<RunStateV1> = {}): RunStateV1 {
  const probe = newRun('V1OLD');
  const base: RunStateV1 = {
    schema: 'starpact-run',
    seed: 'V1OLD',
    rngState: 123456789,
    phase: 'shop',
    ante: 2,
    blindIndex: 0,
    bossId: probe.bossId,
    bossAppearances: probe.bossAppearances,
    money: 9,
    jokers: [{ uid: 1, id: 'stardust', disabled: false, faceDown: false }],
    jokerLimit: 5,
    deck: [...V1_DECK],
    hand: V1_DECK.slice(0, 8),
    discardPile: V1_DECK.slice(8, 10),
    drawPile: V1_DECK.slice(10),
    playedThisAnte: ['5-clubs', '5-diamonds'],
    handTypesThisRound: ['pair'],
    handsLeft: 3,
    discardsLeft: 2,
    discardsUsed: 1,
    handSize: 8,
    roundScore: 120,
    shop: {
      offers: [
        { jokerId: 'gravel', sold: true },
        { jokerId: 'twin-star', sold: false },
      ],
      paidRerolls: 1,
      freeRerollUsed: false,
    },
    lastHand: { handType: 'pair', chips: 30, mult: 2, score: 60 },
    forcedCardId: null,
    shadowFrondActive: false,
    scarletPrevUid: null,
    stats: { handsPlayed: 2, blindsBeaten: 3, bestHandScore: 60 },
    uidCounter: 1,
  };
  return { ...base, ...over };
}

const v1Envelope = (run: RunStateV1) => JSON.stringify({ schema: 'starpact-save', version: 1, run });
const v1Code = (run: RunStateV1) => encodeSaveCode({ schema: 'starpact-save', version: 1, run } as unknown as ReturnType<typeof toEnvelope>);

// —— v0.2 形状的 fixture：从当前对局剥掉 v3 字段，牌面匣换成契符匣 ——
function toV2Run(run: RunState): Record<string, unknown> {
  const { vouchers, voucherOffer, skipTags, tagRngState, instrumentLimit, ...rest } = run;
  void vouchers;
  void voucherOffer;
  void skipTags;
  void tagRngState;
  void instrumentLimit;
  const shop = rest.shop
    ? {
        ...rest.shop,
        pack: null,
        caskets: rest.shop.caskets.map((c) => (c.type === 'standard' ? { ...c, type: 'joker' as const } : c)),
      }
    : null;
  return { ...rest, shop, phase: rest.phase === 'pack' ? 'shop' : rest.phase, instruments: rest.instruments.slice(0, 2) };
}
const v2Envelope = (run: RunState) => JSON.stringify({ schema: 'starpact-save', version: 2, run: toV2Run(run) });
const v2Code = (run: RunState) => encodeSaveCode({ schema: 'starpact-save', version: 2, run: toV2Run(run) } as unknown as ReturnType<typeof toEnvelope>);

const allLevelsOne = (run: RunState) => expect(run.handLevels).toEqual(initialHandLevels());
const tagIds = (run: RunState) => run.skipTags.map((t) => t.id);
const tagStatuses = (run: RunState) => run.skipTags.map((t) => t.status);

describe('v1 → v2 → v3 迁移', () => {
  it('v1 fixture 本身是合法的 v0.1.0 存档', () => {
    expect(validateRunV1(v1Run()).ok).toBe(true);
    expect(v1Run().deck).toHaveLength(52);
  });

  it('v1 主档：商店阶段迁移为 v3，保留商品/已售/重摇计数/星币，按冻结 v2 四类权重补 2 个星匣位并写回随机数，写 v3 主备并删 v1 键', () => {
    const mem = memory();
    const old = v1Run();
    mem.map.set(LEGACY_SAVE_KEY, v1Envelope(old));
    const st = createStorage(mem);

    const loaded = st.load();
    expect(loaded.status).toBe('ok');
    expect(text(loaded.message)).toContain('迁移');
    const run = loaded.run!;
    expect(run.phase).toBe('shop');
    expect(run.money).toBe(9);
    expect(run.shop!.paidRerolls).toBe(1);
    expect(run.shop!.freeRerollUsed).toBe(false);
    expect(run.shop!.items).toEqual([
      { kind: 'joker', jokerId: 'gravel', consumableId: null, sold: true },
      { kind: 'joker', jokerId: 'twin-star', consumableId: null, sold: false },
    ]);
    // 星匣位由存档内的随机数状态按冻结的 v2 四类权重生成（不出现牌面匣），并把推进后的状态写回；旧档不知是否首店 → 不强制契符匣
    expect(run.shop!.caskets).toHaveLength(2);
    const rng = new Rng(old.rngState);
    expect(run.shop!.caskets).toEqual([rollCasketV2(rng), rollCasketV2(rng)]);
    expect(run.shop!.caskets.every((c) => c.type !== 'standard')).toBe(true);
    expect(run.rngState).toBe(rng.state);
    expect(run.rngState).not.toBe(old.rngState);
    expect(run.shopCount).toBeGreaterThanOrEqual(1);
    expect(run.shop!.pack).toBeNull();
    // v3 字段：星券空、无待售（当前商店不补发）、星仪槽上限 2、星签已为底注 2 生成
    expect(run.vouchers).toEqual([]);
    expect(run.voucherOffer).toBeNull();
    expect(run.instrumentLimit).toBe(2);
    expect(tagIds(run)).toHaveLength(2);
    expect(new Set(tagIds(run)).size).toBe(2);

    // 落盘：v3 主档与备份都是迁移结果，v1 键被移除
    const main = parseSave(mem.map.get(SAVE_KEY)!);
    const backup = parseSave(mem.map.get(BACKUP_KEY)!);
    expect(main.ok && main.value.version).toBe(SAVE_VERSION);
    expect(backup.ok && backup.value.version).toBe(SAVE_VERSION);
    expect(main.ok && main.value.run).toEqual(run);
    expect(backup.ok && backup.value.run).toEqual(run);
    expect(mem.map.has(LEGACY_SAVE_KEY)).toBe(false);
    expect(mem.map.has(LEGACY_BACKUP_KEY)).toBe(false);

    // 再次读取走 v3 主档，不再提示迁移
    const again = st.load();
    expect(again.status).toBe('ok');
    expect(again.message).toBeNull();
    expect(again.run).toEqual(run);
  });

  it('迁移后的牌带标准 uid 1–52，等级全 1、星仪空、无附魔/星印；出牌记录与强制牌按实例转换；上一手补空明细；能离开商店继续', () => {
    const old = v1Run({ forcedCardId: '3-spades' });
    const res = readLegacySave(v1Envelope(old));
    if (!res.ok) throw new Error(text(res.reason));
    expect(res.migrated).toBe(true);
    expect(res.fromVersion).toBe(1);
    const run = res.envelope.run;
    const canonical = new Map(fullDeck().map((c) => [cardFace(c.rank, c.suit), c.uid]));
    expect(run.deck.map((c) => c.uid).sort((a, b) => a - b)).toEqual(Array.from({ length: 52 }, (_, i) => i + 1));
    expect(run.deck.every((c) => c.uid === canonical.get(cardFace(c.rank, c.suit)))).toBe(true);
    expect(run.hand.map((c) => c.uid)).toEqual(old.hand.map((c) => canonical.get(c.id)));
    expect(run.drawPile.map((c) => c.uid)).toEqual(old.drawPile.map((c) => canonical.get(c.id)));
    expect(run.discardPile.map((c) => c.uid)).toEqual(old.discardPile.map((c) => canonical.get(c.id)));
    expect(run.cardUidCounter).toBe(52);
    allLevelsOne(run);
    expect(run.instruments).toEqual([]);
    expect(run.instrumentCounter).toBe(0);
    expect(run.deck.every((c) => c.enh === undefined && c.ed === undefined)).toBe(true);
    expect(run.playedThisAnte).toEqual([uidOf('5c'), uidOf('5d')]);
    expect(run.forcedCardUid).toBe(uidOf('3s'));
    expect(run.lastHand).toEqual({ handType: 'pair', scoringCardUids: [], chips: 30, mult: 2, score: 60, contributions: [], rejected: false });
    expect(run.jokers).toEqual(old.jokers);
    expect(run.stats).toEqual(old.stats);
    // 迁移结果是可玩的 v3 对局
    const left = must(leaveShop(run));
    expect(left.phase).toBe('blind-select');
  });

  it('v1 主档损坏、v1 备份有效：提示回退备份，从备份迁移并写 v3 主备、删 v1 键', () => {
    const mem = memory();
    mem.map.set(LEGACY_SAVE_KEY, '{broken');
    mem.map.set(LEGACY_BACKUP_KEY, v1Envelope(v1Run({ money: 12 })));
    const loaded = createStorage(mem).load();
    expect(loaded.status).toBe('backup');
    expect(text(loaded.message)).toContain('备份');
    expect(text(loaded.message)).toContain('迁移');
    expect(loaded.run!.money).toBe(12);
    expect(mem.map.has(SAVE_KEY)).toBe(true);
    expect(mem.map.has(BACKUP_KEY)).toBe(true);
    expect(mem.map.has(LEGACY_SAVE_KEY)).toBe(false);
    expect(mem.map.has(LEGACY_BACKUP_KEY)).toBe(false);
  });

  it('非商店阶段的 v1 存档：商店为空，shopCount 按已走过的底注数推算', () => {
    const res = readLegacySave(v1Envelope(v1Run({ phase: 'round', shop: null, ante: 3 })));
    if (!res.ok) throw new Error(text(res.reason));
    expect(res.envelope.run.shop).toBeNull();
    expect(res.envelope.run.shopCount).toBe(2);
    expect(res.envelope.run.rngState).toBe(123456789);
  });

  it('v1 → v2 中间态通过冻结 v2 校验且不含牌面匣；v2 中间态含牌面匣时被冻结校验拒绝', () => {
    const v1 = v1Run();
    const mid = migrateRunV1(v1);
    expect(validateRunV2(mid).ok).toBe(true);
    expect(mid.shop!.caskets.every((c) => c.type !== 'standard')).toBe(true);
    const bad = { ...mid, shop: { ...mid.shop!, caskets: [{ type: 'standard', size: 'small', sold: false }, mid.shop!.caskets[1]!] } };
    expect(validateRunV2(bad).ok).toBe(false);
    expect(acceptEnvelope({ schema: 'starpact-save', version: 2, run: bad }).ok).toBe(false);
  });
});

describe('v2 → v3 迁移', () => {
  const shopV2 = (seed = 'V2OLD') => must(claimCashout(winBlind(startRound(seed))));

  it('v2 主档（商店阶段）：保留商店与进度，星券空、无待售星券、星仪槽上限 2，星签按种子生成，写 v3 主备并删 v2 键', () => {
    const mem = memory();
    const old = shopV2();
    mem.map.set(LEGACY_V2_SAVE_KEY, v2Envelope(old));
    mem.map.set(LEGACY_V2_BACKUP_KEY, v2Envelope(old));
    const st = createStorage(mem);

    const loaded = st.load();
    expect(loaded.status).toBe('ok');
    expect(text(loaded.message)).toContain('迁移');
    const run = loaded.run!;
    // v2 状态原样保留（除随机数推进：星签 RNG 是独立的，主 rngState 不变）
    expect(run.shop).toEqual(old.shop);
    expect(run.money).toBe(old.money);
    expect(run.rngState).toBe(old.rngState);
    expect(run.handLevels).toEqual(old.handLevels);
    expect(run.jokers).toEqual(old.jokers);
    expect(run.instruments).toEqual(old.instruments);
    // v3 默认
    expect(run.vouchers).toEqual([]);
    expect(run.voucherOffer).toBeNull();
    expect(run.instrumentLimit).toBe(2);
    const expectedRng = tagRngFromSeed('V2OLD');
    const expectedTags = rollAnteTags(expectedRng);
    expect(tagIds(run)).toEqual(expectedTags.map((t) => t.id));
    expect(run.tagRngState).toBe(expectedRng.state);
    // 商店阶段（击破小盲注后）：小盲注星签已失效（已开始），大盲注星签待领取
    expect(tagStatuses(run)).toEqual(['forfeited', 'pending']);

    const main = parseSave(mem.map.get(SAVE_KEY)!);
    const backup = parseSave(mem.map.get(BACKUP_KEY)!);
    expect(main.ok && main.value.version).toBe(SAVE_VERSION);
    expect(backup.ok && backup.value.version).toBe(SAVE_VERSION);
    expect(mem.map.has(LEGACY_V2_SAVE_KEY)).toBe(false);
    expect(mem.map.has(LEGACY_V2_BACKUP_KEY)).toBe(false);
    expect(mem.map.has(LEGACY_SAVE_KEY)).toBe(false);
    const again = st.load();
    expect(again.message).toBeNull();
    expect(again.run).toEqual(run);
  });

  it('按迁移时阶段与 blindIndex 标记星签：选盲阶段待领取；对局阶段当前盲注星签也失效；更早的盲注已失效', () => {
    const atSelectBig = newRun('TAGSTATES');
    const r1 = acceptV2({ ...atSelectBig, blindIndex: 1, phase: 'blind-select' });
    expect(tagStatuses(r1)).toEqual(['forfeited', 'pending']);
    const r2 = acceptV2({ ...atSelectBig, blindIndex: 1, phase: 'round', handsLeft: 3 });
    expect(tagStatuses(r2)).toEqual(['forfeited', 'forfeited']);
    const r3 = acceptV2({ ...atSelectBig, blindIndex: 0, phase: 'blind-select' });
    expect(tagStatuses(r3)).toEqual(['pending', 'pending']);
    const r4 = acceptV2({ ...atSelectBig, blindIndex: 2, phase: 'blind-select' });
    expect(tagStatuses(r4)).toEqual(['forfeited', 'forfeited']);
    const r5 = acceptV2({ ...atSelectBig, blindIndex: 0, phase: 'cashout' });
    expect(tagStatuses(r5)).toEqual(['forfeited', 'pending']);
  });

  it('无 v3 存档、v2 主档损坏但 v2 备份有效：提示回退备份并从 v2 备份迁移，写 v3 主备、删旧键', () => {
    const mem = memory();
    mem.map.set(LEGACY_V2_SAVE_KEY, '{broken');
    mem.map.set(LEGACY_V2_BACKUP_KEY, v2Envelope({ ...shopV2('V2BACKUP'), money: 12 }));
    const loaded = createStorage(mem).load();
    expect(loaded.status).toBe('backup');
    expect(text(loaded.message)).toContain('备份');
    expect(text(loaded.message)).toContain('迁移');
    expect(loaded.run!.money).toBe(12);
    expect(mem.map.has(SAVE_KEY)).toBe(true);
    expect(mem.map.has(BACKUP_KEY)).toBe(true);
    expect(mem.map.has(LEGACY_V2_SAVE_KEY)).toBe(false);
    expect(mem.map.has(LEGACY_V2_BACKUP_KEY)).toBe(false);
  });

  it('读取顺序：v3 主档 → v3 备份 → v2 主档 → v2 备份 → v1 主档 → v1 备份', () => {
    const mem = memory();
    const st = createStorage(mem);
    const v3a = startRound('V3MAIN');
    const v3b = startRound('V3BACKUP');
    const v2 = shopV2('V2MAIN');
    // 每一步重新铺满六份（迁移成功会写 v3 并删掉全部旧键，所以各步独立验证）
    const seed = (junk: Partial<Record<'v3main' | 'v3backup' | 'v2main' | 'v2backup' | 'v1main' | 'v1backup', string>>) => {
      mem.map.clear();
      mem.map.set(SAVE_KEY, junk.v3main ?? JSON.stringify(toEnvelope(v3a)));
      mem.map.set(BACKUP_KEY, junk.v3backup ?? JSON.stringify(toEnvelope(v3b)));
      mem.map.set(LEGACY_V2_SAVE_KEY, junk.v2main ?? v2Envelope(v2));
      mem.map.set(LEGACY_V2_BACKUP_KEY, junk.v2backup ?? v2Envelope({ ...v2, money: 1 }));
      mem.map.set(LEGACY_SAVE_KEY, junk.v1main ?? v1Envelope(v1Run()));
      mem.map.set(LEGACY_BACKUP_KEY, junk.v1backup ?? v1Envelope(v1Run({ money: 2 })));
    };
    // 六份同时有效：v3 主档优先，不写盘、旧键保留
    seed({});
    let loaded = st.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.message).toBeNull();
    expect(loaded.run!.seed).toBe('V3MAIN');
    expect(mem.map.has(LEGACY_V2_SAVE_KEY)).toBe(true);
    // v3 主档损坏：v3 备份优先于旧代，且不写盘、旧键保留
    seed({ v3main: 'junk' });
    loaded = st.load();
    expect(loaded.status).toBe('backup');
    expect(loaded.run!.seed).toBe('V3BACKUP');
    expect(text(loaded.message)).toBe('主存档损坏，已回退到最近一次有效备份');
    expect(mem.map.get(SAVE_KEY)).toBe('junk');
    expect(mem.map.has(LEGACY_V2_SAVE_KEY)).toBe(true);
    // v3 主备均无效：v2 主档（迁移）
    seed({ v3main: 'junk', v3backup: 'junk-too' });
    loaded = st.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.run!.seed).toBe('V2MAIN');
    expect(text(loaded.message)).toContain('迁移');
    expect(mem.map.has(LEGACY_V2_SAVE_KEY)).toBe(false);
    // v2 主档也无效：v2 备份（迁移并提示回退）
    seed({ v3main: 'junk', v3backup: 'junk-too', v2main: 'junk-v2' });
    loaded = st.load();
    expect(loaded.status).toBe('backup');
    expect(loaded.run!.seed).toBe('V2MAIN');
    expect(loaded.run!.money).toBe(1);
    expect(text(loaded.message)).toContain('备份');
    expect(text(loaded.message)).toContain('迁移');
    // v2 主备均无效：v1 主档（迁移）
    seed({ v3main: 'junk', v3backup: 'junk-too', v2main: 'junk-v2', v2backup: 'junk-v2-too' });
    loaded = st.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.run!.seed).toBe('V1OLD');
    expect(loaded.run!.money).toBe(9);
    expect(mem.map.has(LEGACY_SAVE_KEY)).toBe(false);
    // v1 主档也无效：v1 备份
    seed({ v3main: 'junk', v3backup: 'junk-too', v2main: 'junk-v2', v2backup: 'junk-v2-too', v1main: 'junk-old' });
    loaded = st.load();
    expect(loaded.status).toBe('backup');
    expect(loaded.run!.money).toBe(2);
  });

  it('三代主备均损坏：不加载、不清空任何键、提示存档损坏', () => {
    const mem = memory();
    mem.map.set(SAVE_KEY, 'a');
    mem.map.set(BACKUP_KEY, 'b');
    mem.map.set(LEGACY_V2_SAVE_KEY, 'c');
    mem.map.set(LEGACY_V2_BACKUP_KEY, 'd');
    mem.map.set(LEGACY_SAVE_KEY, 'e');
    mem.map.set(LEGACY_BACKUP_KEY, 'f');
    const loaded = createStorage(mem).load();
    expect(loaded.status).toBe('corrupt');
    expect(loaded.run).toBeNull();
    expect(text(loaded.message)).toContain('存档损坏');
    expect([...mem.map.entries()].sort()).toEqual(
      [
        [SAVE_KEY, 'a'],
        [BACKUP_KEY, 'b'],
        [LEGACY_V2_SAVE_KEY, 'c'],
        [LEGACY_V2_BACKUP_KEY, 'd'],
        [LEGACY_SAVE_KEY, 'e'],
        [LEGACY_BACKUP_KEY, 'f'],
      ].sort(),
    );
  });

  it('v3 写入、导入成功、清空都移除 v1 与 v2 旧键', () => {
    const mem = memory();
    const st = createStorage(mem);
    const seedLegacy = () => {
      mem.map.set(LEGACY_V2_SAVE_KEY, v2Envelope(shopV2()));
      mem.map.set(LEGACY_V2_BACKUP_KEY, v2Envelope(shopV2()));
      mem.map.set(LEGACY_SAVE_KEY, v1Envelope(v1Run()));
      mem.map.set(LEGACY_BACKUP_KEY, v1Envelope(v1Run()));
    };
    seedLegacy();
    st.save(startRound('WRITEREMOVES'));
    expect([LEGACY_V2_SAVE_KEY, LEGACY_V2_BACKUP_KEY, LEGACY_SAVE_KEY, LEGACY_BACKUP_KEY].every((k) => !mem.map.has(k))).toBe(true);

    seedLegacy();
    const run = startRound('IMPORTREMOVES');
    expect(st.importCode(st.exportCode(run)).ok).toBe(true);
    expect([LEGACY_V2_SAVE_KEY, LEGACY_V2_BACKUP_KEY, LEGACY_SAVE_KEY, LEGACY_BACKUP_KEY].every((k) => !mem.map.has(k))).toBe(true);

    seedLegacy();
    st.clear();
    expect(mem.map.size).toBe(0);
  });

  it('迁移后的 v2 商店不补发星券；进入下一家商店才提供待售星券', () => {
    const run = acceptV2(shopV2('V2NOOFFER'));
    expect(run.phase).toBe('shop');
    expect(run.voucherOffer).toBeNull();
  });
});

describe('v3 状态与往返', () => {
  it('新局：星券空、无待售、星仪槽上限 2、底注 1 两张互不相同的星签；同种子星签一致，星签 RNG 独立于主 RNG', () => {
    const a = newRun('TAGS');
    const b = newRun('TAGS');
    const c = newRun('OTHER');
    expect(a.vouchers).toEqual([]);
    expect(a.voucherOffer).toBeNull();
    expect(a.instrumentLimit).toBe(2);
    expect(a.skipTags).toHaveLength(2);
    expect(a.skipTags.map((t) => t.blindIndex)).toEqual([0, 1]);
    expect(new Set(tagIds(a)).size).toBe(2);
    expect(a.skipTags.every((t) => t.status === 'pending' && SKIP_TAG_IDS.includes(t.id))).toBe(true);
    expect(a.skipTags).toEqual(b.skipTags);
    expect(a.tagRngState).toBe(b.tagRngState);
    // 星签 RNG 不消耗主 RNG：两次新局的主随机数状态与没有星签时一致
    expect(a.rngState).toBe(b.rngState);
    expect(a.tagRngState).not.toBe(a.rngState);
    void c;
  });

  it('进入下一底注时重新生成两张互不相同的星签，并推进星签 RNG', () => {
    let s = newRun('NEXTANTE');
    const before = { tags: s.skipTags.map((t) => t.id), rng: s.tagRngState };
    // 走完底注 1 的三个盲注：开始 → 击破 → 结算 → 离开商店
    for (let blind = 0; blind < 3; blind++) {
      s = must(claimCashout(winBlind(must(selectBlind(s)))));
      s = must(leaveShop(s));
    }
    expect(s.ante).toBe(2);
    expect(new Set(tagIds(s)).size).toBe(2);
    expect(s.tagRngState).not.toBe(before.rng);
    expect(tagIds(s)).not.toEqual(before.tags);
    expect(s.skipTags.every((t) => t.status === 'pending')).toBe(true);
  });

  it('v3 往返：星券、待售星券、星签状态、星仪槽上限、牌面匣开匣选项全部精确还原；选取牌面后以新实例加入牌组末尾', () => {
    const mem = memory();
    const st = createStorage(mem);
    const base = { ...must(claimCashout(winBlind(startRound('V3ROUND')))), money: 30, instrumentLimit: 3, vouchers: ['instrument-voucher' as const, 'light-shake' as const], voucherOffer: 'broad-pact' as const };
    const packState: RunState = {
      ...base,
      instruments: [
        { uid: 1, id: 'forge-star' as const },
        { uid: 2, id: 'lone-star' as const },
        { uid: 3, id: 'bounty' as const },
      ],
      instrumentCounter: 3,
      skipTags: [
        { blindIndex: 0, id: 'glean' as const, status: 'claimed' as const },
        { blindIndex: 1, id: 'daybreak' as const, status: 'forfeited' as const },
      ],
      shop: { ...base.shop!, caskets: [{ type: 'standard' as const, size: 'mega' as const, sold: false }, base.shop!.caskets[1]!] },
    };
    const opened = must(buyCasket(packState, 0));
    expect(opened.phase).toBe('pack');
    expect(opened.shop!.pack!.type).toBe('standard');
    expect(opened.shop!.pack!.options).toHaveLength(5);
    expect(opened.shop!.pack!.options.every((o) => o.kind === 'card')).toBe(true);
    const deckSize = opened.deck.length;
    for (const run of [base, opened]) {
      const code = st.exportCode(run);
      st.clear();
      const res = st.importCode(code);
      expect(res.ok).toBe(true);
      if (!res.ok) throw new Error(text(res.reason));
      expect(res.migrated).toBe(false);
      expect(res.value).toEqual(run);
      expect(st.load().run).toEqual(run);
      expect(parseSave(serializeSave(run))).toMatchObject({ ok: true });
    }
    // 选取牌面：新 uid、点数/花色/附魔/星印与选项一致，加入牌组末尾，不进手牌/牌堆；回到商店
    const withEnh = opened.shop!.pack!.options.findIndex((o) => o.kind === 'card' && o.enh && o.ed);
    const idx = withEnh >= 0 ? withEnh : 0;
    const option = opened.shop!.pack!.options[idx]!;
    if (option.kind !== 'card') throw new Error('牌面匣选项应全为牌面');
    const picked = must(pickPackOption(opened, idx));
    expect(picked.phase).toBe('shop');
    expect(picked.shop!.pack).toBeNull();
    expect(picked.deck).toHaveLength(deckSize + 1);
    const added = picked.deck[picked.deck.length - 1]!;
    expect(added.uid).toBe(opened.cardUidCounter + 1);
    expect(added.rank).toBe(option.rank);
    expect(added.suit).toBe(option.suit);
    expect(added.enh ?? null).toBe(option.enh);
    expect(added.ed ?? null).toBe(option.ed);
    expect([...picked.hand, ...picked.drawPile, ...picked.discardPile].some((c) => c.uid === added.uid)).toBe(false);
  });

  it('校验：非法星券/待售星券/星签/槽上限/牌面选项均被拒绝', () => {
    const s = newRun('VALIDV3');
    const bad = (over: Record<string, unknown>) => validateRun({ ...s, ...over }).ok;
    expect(bad({ vouchers: ['nope'] })).toBe(false);
    expect(bad({ vouchers: ['glean'] })).toBe(false);
    expect(bad({ vouchers: ['lingering-interest', 'lingering-interest'] })).toBe(false);
    expect(bad({ voucherOffer: 'nope' })).toBe(false);
    expect(bad({ voucherOffer: 'lingering-interest', vouchers: ['lingering-interest'] })).toBe(false);
    expect(bad({ skipTags: [] })).toBe(false);
    expect(bad({ skipTags: [{ blindIndex: 0, id: 'glean', status: 'pending' }, { blindIndex: 1, id: 'glean', status: 'pending' }] })).toBe(false);
    expect(bad({ skipTags: [{ blindIndex: 1, id: 'glean', status: 'pending' }, { blindIndex: 0, id: 'daybreak', status: 'pending' }] })).toBe(false);
    expect(bad({ skipTags: [{ blindIndex: 0, id: 'glean', status: 'nope' }, { blindIndex: 1, id: 'daybreak', status: 'pending' }] })).toBe(false);
    expect(bad({ instrumentLimit: 4 })).toBe(false);
    expect(bad({ instruments: [{ uid: 1, id: 'bounty' }, { uid: 2, id: 'bounty' }, { uid: 3, id: 'bounty' }] })).toBe(false);
    expect(bad({ jokerLimit: 7 })).toBe(false);
    // 槽上限必须与星券一致
    expect(bad({ instrumentLimit: 3 })).toBe(false);
    expect(bad({ instrumentLimit: 3, vouchers: ['instrument-voucher'] })).toBe(true);
    expect(bad({ vouchers: ['instrument-voucher'] })).toBe(false);
    expect(bad({ jokerLimit: 6 })).toBe(false);
    expect(bad({ jokerLimit: 6, vouchers: ['broad-pact'] })).toBe(true);
    expect(bad({ vouchers: ['broad-pact'] })).toBe(false);
    expect(
      validateRun({ ...s, instrumentLimit: 3, vouchers: ['instrument-voucher'], instruments: [{ uid: 1, id: 'bounty' }, { uid: 2, id: 'bounty' }, { uid: 3, id: 'bounty' }] }).ok,
    ).toBe(true);
    const shop = must(claimCashout(winBlind(startRound('VALIDV3'))));
    const pack = (options: unknown[], type = 'standard') => ({ ...shop, phase: 'pack', shop: { ...shop.shop!, pack: { type, size: 'small', options } } });
    const card = (rank: number, suit: string) => ({ kind: 'card', rank, suit, enh: null, ed: null });
    expect(validateRun(pack([card(2, 'spades'), card(3, 'hearts'), card(4, 'clubs')])).ok).toBe(true);
    expect(validateRun(pack([card(2, 'spades'), card(2, 'spades'), card(4, 'clubs')])).ok).toBe(false);
    expect(validateRun(pack([{ ...card(2, 'spades'), enh: 'laser' }, card(3, 'hearts'), card(4, 'clubs')])).ok).toBe(false);
    expect(validateRun(pack([card(2, 'spades'), card(3, 'hearts'), { kind: 'joker', jokerId: 'stardust' }])).ok).toBe(false);
    expect(validateRun(pack([card(2, 'spades'), card(3, 'hearts'), card(4, 'clubs')], 'joker')).ok).toBe(false);
  });
});

describe('存档码跨版本', () => {
  it('v1 存档码：按迁移规则恢复为 v3 并落盘，标记 migrated，移除 v1/v2 键', () => {
    const mem = memory();
    mem.map.set(LEGACY_SAVE_KEY, v1Envelope(v1Run()));
    mem.map.set(LEGACY_V2_SAVE_KEY, v2Envelope(shopV2Run()));
    const st = createStorage(mem);
    const res = st.importCode(v1Code(v1Run()));
    expect(res.ok).toBe(true);
    if (!res.ok) throw new Error(text(res.reason));
    expect(res.migrated).toBe(true);
    expect(res.value.phase).toBe('shop');
    expect(res.value.shop!.caskets).toHaveLength(2);
    allLevelsOne(res.value);
    expect(res.value.instruments).toEqual([]);
    expect(new Set(res.value.deck.map((c: Card) => c.uid)).size).toBe(52);
    expect(res.value.vouchers).toEqual([]);
    const main = parseSave(mem.map.get(SAVE_KEY)!);
    expect(main.ok && main.value.version).toBe(SAVE_VERSION);
    expect(main.ok && main.value.run).toEqual(res.value);
    expect(mem.map.has(LEGACY_SAVE_KEY)).toBe(false);
    expect(mem.map.has(LEGACY_BACKUP_KEY)).toBe(false);
    expect(mem.map.has(LEGACY_V2_SAVE_KEY)).toBe(false);
  });

  it('v2 存档码：按 v2→v3 规则迁移，标记 migrated 且来源版本为 2', () => {
    const st = createStorage(memory());
    const old = shopV2Run();
    const res = st.importCode(v2Code(old));
    expect(res.ok).toBe(true);
    if (!res.ok) throw new Error(text(res.reason));
    expect(res.migrated).toBe(true);
    expect(res.value.vouchers).toEqual([]);
    expect(res.value.shop).toEqual(old.shop);
    const decoded = acceptEnvelope(JSON.parse(decodeJson(v2Code(old))));
    expect(decoded.ok && decoded.envelope.version).toBe(SAVE_VERSION);
    expect(decoded.ok && decoded.migrated && decoded.fromVersion).toBe(2);
  });

  it('v3 存档码往返：商店（含星仪、等级、改造、星券、星签）、对局、牌面匣开匣三阶段完全一致，migrated 为 false', () => {
    const st = createStorage(memory());
    const shop = must(claimCashout(winBlind(startRound('CODEV3'))));
    const enhanced: RunState = {
      ...shop,
      money: 20,
      instruments: [{ uid: 1, id: 'forge-star' }, { uid: 2, id: 'lone-star' }],
      instrumentCounter: 2,
      handLevels: { ...shop.handLevels, pair: 3, 'two-pair': 2 },
      deck: shop.deck.map((c) => (c.uid === uidOf('5c') ? { ...c, enh: 'ember-core', ed: 'rainbow-mark' } : c)),
      vouchers: ['merchant-pact'],
      voucherOffer: 'full-hand',
      skipTags: [
        { blindIndex: 0, id: 'glean', status: 'claimed' },
        { blindIndex: 1, id: 'whet-card', status: 'forfeited' },
      ],
    };
    const opened = must(buyCasket({ ...enhanced, shop: { ...enhanced.shop!, caskets: [{ type: 'standard', size: 'large', sold: false }, enhanced.shop!.caskets[1]!] } }, 0));
    expect(opened.phase).toBe('pack');
    expect(opened.shop!.pack!.options).toHaveLength(4);
    const round = startRound('CODEV3R');

    for (const run of [enhanced, opened, round]) {
      const code = st.exportCode(run);
      expect(code.startsWith('STARPACT1:')).toBe(true);
      st.clear();
      const res = st.importCode(code);
      expect(res.ok).toBe(true);
      if (!res.ok) throw new Error(text(res.reason));
      expect(res.migrated).toBe(false);
      expect(res.value).toEqual(run);
      expect(st.load().run).toEqual(run);
    }
    // 存档码里的信封是 version 3
    const decoded = acceptEnvelope(JSON.parse(decodeJson(st.exportCode(opened))));
    expect(decoded.ok && decoded.envelope.version).toBe(SAVE_VERSION);
    expect(decoded.ok && decoded.fromVersion).toBe(SAVE_VERSION);
  });

  it('开匣阶段（含牌面匣选项）：本地保存/刷新读取往返，恢复后能选取牌面回到商店', () => {
    const mem = memory();
    const st = createStorage(mem);
    const base = must(claimCashout(winBlind(startRound('PACKRESUME'))));
    const opened = must(buyCasket({ ...base, money: 20, shop: { ...base.shop!, caskets: [{ type: 'standard', size: 'small', sold: false }, base.shop!.caskets[1]!] } }, 0));
    st.save(opened);
    const loaded = st.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.run).toEqual(opened);
    expect(loaded.run!.phase).toBe('pack');
    expect(loaded.run!.shop!.pack!.options).toEqual(opened.shop!.pack!.options);
    expect(loaded.run!.shop!.caskets.map((c) => c.sold)).toEqual([true, false]);
    const picked = must(pickPackOption(loaded.run!, 0));
    expect(picked.phase).toBe('shop');
    expect(picked.shop!.pack).toBeNull();
    expect(picked.deck).toHaveLength(opened.deck.length + 1);
    // 信封序列化同样往返
    const back = parseSave(JSON.stringify(toEnvelope(opened)));
    expect(back.ok && back.value.run).toEqual(opened);
  });

  it('非法存档码：v1 结构非法、迁移后牌实例重复、v2 重复 uid、v2 含牌面匣、未知版本均拒绝且不改当前存档', () => {
    const mem = memory();
    const st = createStorage(mem);
    const current = startRound('KEEPME');
    st.save(current);
    const before = [...mem.map.entries()].sort();

    const badV1 = v1Code(v1Run({ shop: { offers: [{ jokerId: 'nope' as never, sold: false }], paidRerolls: 0, freeRerollUsed: false } }));
    // v1 牌组里同一张牌出现两次：v1 校验放行，迁移后实例 uid 重复 → 拒绝
    const dupAfterMigrate = v1Code(v1Run({ deck: [...V1_DECK, V1_DECK[0]!] }));
    const dupV2 = encodeSaveCode({
      schema: 'starpact-save',
      version: 2,
      run: { ...toV2Run(current), deck: [...current.deck, current.deck[0]!] },
    } as unknown as ReturnType<typeof toEnvelope>);
    const shopRun = must(claimCashout(winBlind(startRound('KEEPME'))));
    const standardV2 = encodeSaveCode({
      schema: 'starpact-save',
      version: 2,
      run: { ...toV2Run(shopRun), shop: { ...shopRun.shop!, caskets: [{ type: 'standard', size: 'small', sold: false }, shopRun.shop!.caskets[1]!] } },
    } as unknown as ReturnType<typeof toEnvelope>);
    const unknownVersion = encodeSaveCode({ schema: 'starpact-save', version: 7, run: current } as unknown as ReturnType<typeof toEnvelope>);

    for (const code of [badV1, dupAfterMigrate, dupV2, standardV2, unknownVersion]) {
      const res = st.importCode(code);
      expect(res.ok).toBe(false);
      expect(st.load().run).toEqual(current);
    }
    expect(readLegacySave(v1Envelope(v1Run({ deck: [...V1_DECK, V1_DECK[0]!] }))).ok).toBe(false);
    expect(readLegacySave(v1Envelope(v1Run({ deck: [...V1_DECK, V1_DECK[0]!] })))).toMatchObject({ ok: false, reason: messageContaining('重复') });
    expect([...mem.map.entries()].sort()).toEqual(before);
  });
});

/** 把 v3 对局包成 v2 信封并经 acceptEnvelope 迁移到 v3 */
function acceptV2(run: RunState): RunState {
  const res = acceptEnvelope(JSON.parse(v2Envelope(run)));
  if (!res.ok) throw new Error(text(res.reason));
  return res.envelope.run;
}

function shopV2Run(seed = 'V2CODE'): RunState {
  return must(claimCashout(winBlind(startRound(seed))));
}

/** 从存档码取回 JSON 文本（不经校验） */
function decodeJson(code: string): string {
  const body = code.slice('STARPACT1:'.length);
  return new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0)));
}
