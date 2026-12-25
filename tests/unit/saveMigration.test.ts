// v1（v0.1.0）→ v2 存档迁移、跨代读取顺序、v1 键清理与存档码跨版本。
import { describe, expect, it } from 'vitest';
import type { Card, Rank, RunState, Suit } from '../../src/engine/types';
import { cardFace, fullDeck } from '../../src/engine/cards';
import { newRun, buyCasket, claimCashout, leaveShop, pickPackOption } from '../../src/engine/run';
import { rollCasket } from '../../src/engine/shop';
import { Rng } from '../../src/engine/rng';
import { initialHandLevels } from '../../src/content/hands';
import type { CardV1, RunStateV1 } from '../../src/engine/saveLegacy';
import { validateRunV1 } from '../../src/engine/saveLegacy';
import { SAVE_VERSION, acceptEnvelope, parseSave, readLegacySave, toEnvelope } from '../../src/engine/save';
import {
  BACKUP_KEY,
  LEGACY_BACKUP_KEY,
  LEGACY_SAVE_KEY,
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

const allLevelsOne = (run: RunState) => expect(run.handLevels).toEqual(initialHandLevels());

describe('v1 → v2 迁移', () => {
  it('v1 fixture 本身是合法的 v0.1.0 存档', () => {
    expect(validateRunV1(v1Run()).ok).toBe(true);
    expect(v1Run().deck).toHaveLength(52);
  });

  it('v1 主档：商店阶段迁移为 v2，保留商品/已售/重摇计数/星币，补 2 个星匣位并写回随机数，写 v2 主备并删 v1 键', () => {
    const mem = memory();
    const old = v1Run();
    mem.map.set(LEGACY_SAVE_KEY, v1Envelope(old));
    const st = createStorage(mem);

    const loaded = st.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.message).toContain('迁移');
    const run = loaded.run!;
    expect(run.phase).toBe('shop');
    expect(run.money).toBe(9);
    expect(run.shop!.paidRerolls).toBe(1);
    expect(run.shop!.freeRerollUsed).toBe(false);
    expect(run.shop!.items).toEqual([
      { kind: 'joker', jokerId: 'gravel', consumableId: null, sold: true },
      { kind: 'joker', jokerId: 'twin-star', consumableId: null, sold: false },
    ]);
    // 星匣位由存档内的随机数状态按新规则生成，并把推进后的状态写回；旧档不知是否首店 → 不强制契符匣
    expect(run.shop!.caskets).toHaveLength(2);
    const rng = new Rng(old.rngState);
    expect(run.shop!.caskets).toEqual([rollCasket(rng), rollCasket(rng)]);
    expect(run.rngState).toBe(rng.state);
    expect(run.rngState).not.toBe(old.rngState);
    expect(run.shopCount).toBeGreaterThanOrEqual(1);
    expect(run.shop!.pack).toBeNull();

    // 落盘：v2 主档与备份都是迁移结果，v1 键被移除
    const main = parseSave(mem.map.get(SAVE_KEY)!);
    const backup = parseSave(mem.map.get(BACKUP_KEY)!);
    expect(main.ok && main.value.version).toBe(SAVE_VERSION);
    expect(backup.ok && backup.value.version).toBe(SAVE_VERSION);
    expect(main.ok && main.value.run).toEqual(run);
    expect(backup.ok && backup.value.run).toEqual(run);
    expect(mem.map.has(LEGACY_SAVE_KEY)).toBe(false);
    expect(mem.map.has(LEGACY_BACKUP_KEY)).toBe(false);

    // 再次读取走 v2 主档，不再提示迁移
    const again = st.load();
    expect(again.status).toBe('ok');
    expect(again.message).toBeNull();
    expect(again.run).toEqual(run);
  });

  it('迁移后的牌带标准 uid 1–52，等级全 1、星仪空、无附魔/星印；出牌记录与强制牌按实例转换；上一手补空明细；能离开商店继续', () => {
    const old = v1Run({ forcedCardId: '3-spades' });
    const res = readLegacySave(v1Envelope(old));
    if (!res.ok) throw new Error(res.reason);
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
    // 迁移结果是可玩的 v2 对局
    const left = must(leaveShop(run));
    expect(left.phase).toBe('blind-select');
  });

  it('v1 主档损坏、v1 备份有效：提示回退备份，从备份迁移并写 v2 主备、删 v1 键', () => {
    const mem = memory();
    mem.map.set(LEGACY_SAVE_KEY, '{broken');
    mem.map.set(LEGACY_BACKUP_KEY, v1Envelope(v1Run({ money: 12 })));
    const loaded = createStorage(mem).load();
    expect(loaded.status).toBe('backup');
    expect(loaded.message).toContain('备份');
    expect(loaded.message).toContain('迁移');
    expect(loaded.run!.money).toBe(12);
    expect(mem.map.has(SAVE_KEY)).toBe(true);
    expect(mem.map.has(BACKUP_KEY)).toBe(true);
    expect(mem.map.has(LEGACY_SAVE_KEY)).toBe(false);
    expect(mem.map.has(LEGACY_BACKUP_KEY)).toBe(false);
  });

  it('读取顺序：v2 主档 → v2 备份 → v1 主档 → v1 备份', () => {
    const mem = memory();
    const st = createStorage(mem);
    const v2a = startRound('V2MAIN');
    const v2b = startRound('V2BACKUP');
    // 同时存在四份：v2 主档优先
    mem.map.set(SAVE_KEY, JSON.stringify(toEnvelope(v2a)));
    mem.map.set(BACKUP_KEY, JSON.stringify(toEnvelope(v2b)));
    mem.map.set(LEGACY_SAVE_KEY, v1Envelope(v1Run()));
    mem.map.set(LEGACY_BACKUP_KEY, v1Envelope(v1Run({ money: 1 })));
    let loaded = st.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.message).toBeNull();
    expect(loaded.run!.seed).toBe('V2MAIN');
    // v2 主档损坏：v2 备份优先于 v1，且不写盘、v1 键保留
    mem.map.set(SAVE_KEY, 'junk');
    loaded = st.load();
    expect(loaded.status).toBe('backup');
    expect(loaded.run!.seed).toBe('V2BACKUP');
    expect(loaded.message).toBe('主存档损坏，已回退到最近一次有效备份');
    expect(mem.map.get(SAVE_KEY)).toBe('junk');
    expect(mem.map.has(LEGACY_SAVE_KEY)).toBe(true);
    // v2 主备均无效：v1 主档（迁移）
    mem.map.set(BACKUP_KEY, 'junk-too');
    loaded = st.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.run!.seed).toBe('V1OLD');
    expect(loaded.run!.money).toBe(9);
    expect(loaded.message).toContain('迁移');
    // v1 主档也无效：v1 备份（迁移并提示回退）
    mem.map.set(SAVE_KEY, 'junk');
    mem.map.set(BACKUP_KEY, 'junk-too');
    mem.map.set(LEGACY_SAVE_KEY, 'junk-old');
    mem.map.set(LEGACY_BACKUP_KEY, v1Envelope(v1Run({ money: 1 })));
    loaded = st.load();
    expect(loaded.status).toBe('backup');
    expect(loaded.run!.money).toBe(1);
  });

  it('两代主备均损坏：不加载、不清空任何键、提示存档损坏', () => {
    const mem = memory();
    mem.map.set(SAVE_KEY, 'a');
    mem.map.set(BACKUP_KEY, 'b');
    mem.map.set(LEGACY_SAVE_KEY, 'c');
    mem.map.set(LEGACY_BACKUP_KEY, 'd');
    const loaded = createStorage(mem).load();
    expect(loaded.status).toBe('corrupt');
    expect(loaded.run).toBeNull();
    expect(loaded.message).toContain('存档损坏');
    expect([...mem.map.entries()].sort()).toEqual(
      [
        [SAVE_KEY, 'a'],
        [BACKUP_KEY, 'b'],
        [LEGACY_SAVE_KEY, 'c'],
        [LEGACY_BACKUP_KEY, 'd'],
      ].sort(),
    );
  });

  it('v2 写入、导入成功、清空都移除 v1 键', () => {
    const mem = memory();
    const st = createStorage(mem);
    const seedLegacy = () => {
      mem.map.set(LEGACY_SAVE_KEY, v1Envelope(v1Run()));
      mem.map.set(LEGACY_BACKUP_KEY, v1Envelope(v1Run()));
    };
    seedLegacy();
    st.save(startRound('WRITEREMOVES'));
    expect(mem.map.has(LEGACY_SAVE_KEY)).toBe(false);
    expect(mem.map.has(LEGACY_BACKUP_KEY)).toBe(false);

    seedLegacy();
    const run = startRound('IMPORTREMOVES');
    expect(st.importCode(st.exportCode(run)).ok).toBe(true);
    expect(mem.map.has(LEGACY_SAVE_KEY)).toBe(false);
    expect(mem.map.has(LEGACY_BACKUP_KEY)).toBe(false);

    seedLegacy();
    st.clear();
    expect(mem.map.size).toBe(0);
  });

  it('非商店阶段的 v1 存档：商店为空，shopCount 按已走过的底注数推算', () => {
    const res = readLegacySave(v1Envelope(v1Run({ phase: 'round', shop: null, ante: 3 })));
    if (!res.ok) throw new Error(res.reason);
    expect(res.envelope.run.shop).toBeNull();
    expect(res.envelope.run.shopCount).toBe(2);
    expect(res.envelope.run.rngState).toBe(123456789);
  });
});

describe('存档码跨版本', () => {
  it('v1 存档码：按迁移规则恢复为 v2 并落盘，标记 migrated，移除 v1 键', () => {
    const mem = memory();
    mem.map.set(LEGACY_SAVE_KEY, v1Envelope(v1Run()));
    const st = createStorage(mem);
    const res = st.importCode(v1Code(v1Run()));
    expect(res.ok).toBe(true);
    if (!res.ok) throw new Error(res.reason);
    expect(res.migrated).toBe(true);
    expect(res.value.phase).toBe('shop');
    expect(res.value.shop!.caskets).toHaveLength(2);
    allLevelsOne(res.value);
    expect(res.value.instruments).toEqual([]);
    expect(new Set(res.value.deck.map((c: Card) => c.uid)).size).toBe(52);
    const main = parseSave(mem.map.get(SAVE_KEY)!);
    expect(main.ok && main.value.version).toBe(SAVE_VERSION);
    expect(main.ok && main.value.run).toEqual(res.value);
    expect(mem.map.has(LEGACY_SAVE_KEY)).toBe(false);
    expect(mem.map.has(LEGACY_BACKUP_KEY)).toBe(false);
  });

  it('v2 存档码往返：商店（含星仪、等级、改造）、对局、开匣三阶段完全一致，migrated 为 false', () => {
    const st = createStorage(memory());
    const shop = must(claimCashout(winBlind(startRound('CODEV2'))));
    const enhanced: RunState = {
      ...shop,
      money: 20,
      instruments: [{ uid: 1, id: 'forge-star' }, { uid: 2, id: 'lone-star' }],
      instrumentCounter: 2,
      handLevels: { ...shop.handLevels, pair: 3, 'two-pair': 2 },
      deck: shop.deck.map((c) => (c.uid === uidOf('5c') ? { ...c, enh: 'ember-core', ed: 'rainbow-mark' } : c)),
    };
    const opened = must(buyCasket(enhanced, 0));
    expect(opened.phase).toBe('pack');
    expect(opened.shop!.pack!.options.length).toBeGreaterThanOrEqual(3);
    const round = startRound('CODEV2R');

    for (const run of [enhanced, opened, round]) {
      const code = st.exportCode(run);
      expect(code.startsWith('STARPACT1:')).toBe(true);
      st.clear();
      const res = st.importCode(code);
      expect(res.ok).toBe(true);
      if (!res.ok) throw new Error(res.reason);
      expect(res.migrated).toBe(false);
      expect(res.value).toEqual(run);
      expect(st.load().run).toEqual(run);
    }
    // 存档码里的信封是 version 2
    const decoded = acceptEnvelope(JSON.parse(decodeJson(st.exportCode(opened))));
    expect(decoded.ok && decoded.envelope.version).toBe(SAVE_VERSION);
  });

  it('开匣阶段：本地保存/刷新读取往返，恢复后能选取匣中项回到商店', () => {
    const mem = memory();
    const st = createStorage(mem);
    const opened = must(buyCasket({ ...must(claimCashout(winBlind(startRound('PACKRESUME')))), money: 20 }, 0));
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
    // 信封序列化同样往返
    const back = parseSave(JSON.stringify(toEnvelope(opened)));
    expect(back.ok && back.value.run).toEqual(opened);
  });

  it('非法存档码：v1 结构非法、迁移后牌实例重复、v2 重复 uid、未知版本均拒绝且不改当前存档', () => {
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
      run: { ...current, deck: [...current.deck, current.deck[0]!] },
    } as unknown as ReturnType<typeof toEnvelope>);
    const unknownVersion = encodeSaveCode({ schema: 'starpact-save', version: 7, run: current } as unknown as ReturnType<typeof toEnvelope>);

    for (const code of [badV1, dupAfterMigrate, dupV2, unknownVersion]) {
      const res = st.importCode(code);
      expect(res.ok).toBe(false);
      expect(st.load().run).toEqual(current);
    }
    expect(readLegacySave(v1Envelope(v1Run({ deck: [...V1_DECK, V1_DECK[0]!] }))).ok).toBe(false);
    expect(readLegacySave(v1Envelope(v1Run({ deck: [...V1_DECK, V1_DECK[0]!] })))).toMatchObject({ ok: false, reason: expect.stringContaining('重复') });
    expect([...mem.map.entries()].sort()).toEqual(before);
  });
});

/** 从存档码取回 JSON 文本（不经校验） */
function decodeJson(code: string): string {
  const body = code.slice('STARPACT1:'.length);
  return new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0)));
}
