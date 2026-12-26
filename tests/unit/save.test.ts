import { describe, expect, it } from 'vitest';
import { text } from './messageText';
import type { RunState } from '../../src/engine/types';
import { parseSave, serializeSave, toEnvelope, validateEnvelope, validateRun } from '../../src/engine/save';
import { claimCashout, playCards } from '../../src/engine/run';
import { BACKUP_KEY, SAVE_KEY, createStorage, type StorageLike } from '../../src/platform/storage';
import { SAVE_CODE_PREFIX, decodeSaveCode, encodeSaveCode } from '../../src/platform/saveCode';
import { ids } from './helpers';
import { clone, must, startRound, winBlind, withHand, withJokers } from './runHelpers';

function memory(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

const sampleRun = (): RunState => withJokers(startRound('SAVETEST'), ['stardust', 'gravel']);
const shopRun = (): RunState => must(claimCashout(winBlind(startRound('SHOPSAVE'))));

describe('存档信封往返', () => {
  it('序列化再解析得到相同对局', () => {
    const run = sampleRun();
    const parsed = parseSave(serializeSave(run));
    expect(parsed.ok).toBe(true);
    expect(parsed.ok ? parsed.value.run : null).toEqual(run);
    expect(parsed.ok ? parsed.value.schema : '').toBe('starpact-save');
    expect(parsed.ok ? parsed.value.version : 0).toBe(3);
  });

  it('精确还原手牌、抽牌堆、弃牌堆、契符顺序、随机数状态', () => {
    const played = must(playCards(withHand(sampleRun(), '5c 5d 3s 2h 9c Jd 2c 3h'), ids('5c 5d')));
    const parsed = parseSave(serializeSave(played));
    if (!parsed.ok) throw new Error(text(parsed.reason));
    const restored = parsed.value.run;
    expect(restored.hand.map((c) => c.uid)).toEqual(played.hand.map((c) => c.uid));
    expect(restored.drawPile).toEqual(played.drawPile);
    expect(restored.discardPile).toEqual(played.discardPile);
    expect(restored.jokers.map((j) => j.uid)).toEqual(played.jokers.map((j) => j.uid));
    expect(restored.rngState).toBe(played.rngState);
    expect(restored.lastHand).toEqual(played.lastHand);
  });

  it('存档后继续操作与不中断一致', () => {
    const run = startRound('PERSIST2');
    const restored = clone(run);
    const ops = [ids('5c 5d'), ids('9c'), ids('Jd')];
    let a = run;
    let b = restored;
    for (const op of ops) {
      a = must(playCards(withHand(a, '5c 5d 3s 2h 9c Jd 2c 3h'), op));
      b = must(playCards(withHand(clone(b), '5c 5d 3s 2h 9c Jd 2c 3h'), op));
    }
    expect(a).toEqual(b);
  });
});

describe('存档校验', () => {
  const base = () => toEnvelope(sampleRun()) as unknown as Record<string, unknown>;

  it('拒绝非对象、错误 schema、未知 version、缺 run', () => {
    expect(validateEnvelope(null).ok).toBe(false);
    expect(validateEnvelope('x').ok).toBe(false);
    const badSchema = { ...base(), schema: 'other' };
    expect(validateEnvelope(badSchema).ok).toBe(false);
    const badVersion = { ...base(), version: 4 };
    expect(validateEnvelope(badVersion).ok).toBe(false);
    const noRun = { schema: 'starpact-save', version: 3 };
    expect(validateEnvelope(noRun).ok).toBe(false);
    expect(parseSave('{not json').ok).toBe(false);
  });

  it('拒绝非法契符 id、星蚀 id、卡牌与重复 uid', () => {
    const run = sampleRun();
    const jokerBad = { ...run, jokers: [{ uid: 1, id: 'not-a-sigil', disabled: false, faceDown: false }] };
    expect(validateRun(jokerBad).ok).toBe(false);
    const bossBad = { ...run, bossId: 'not-a-boss' };
    expect(validateRun(bossBad).ok).toBe(false);
    const cardBad = { ...run, hand: [{ id: 'Z-spades', rank: 2, suit: 'spades' }] };
    expect(validateRun(cardBad).ok).toBe(false);
    const inconsistent = { ...run, hand: [{ id: 'A-spades', rank: 5, suit: 'spades' }] };
    expect(validateRun(inconsistent).ok).toBe(false);
    const dupUid = withJokers(run, ['stardust', 'gravel']);
    dupUid.jokers[1] = { ...dupUid.jokers[1]!, uid: 1 };
    expect(validateRun(dupUid).ok).toBe(false);
    const dupCard = { ...run, discardPile: [run.hand[0]] };
    expect(validateRun(dupCard).ok).toBe(false);
    const badPhase = { ...run, phase: 'nope' };
    expect(validateRun(badPhase).ok).toBe(false);
    const badMoney = { ...run, money: -1 };
    expect(validateRun(badMoney).ok).toBe(false);
    const badShop = { ...run, shop: { offers: [{ jokerId: 'nope', sold: false }], paidRerolls: 0, freeRerollUsed: false } };
    expect(validateRun(badShop).ok).toBe(false);
    const badStats = { ...run, stats: { handsPlayed: 0, blindsBeaten: 0, bestHandScore: 'x' } };
    expect(validateRun(badStats).ok).toBe(false);
    const badLastHand = { ...run, lastHand: { handType: 'nope', chips: 1, mult: 1, score: 1, contributions: [], rejected: false } };
    expect(validateRun(badLastHand).ok).toBe(false);
    const badPlayed = { ...run, playedThisAnte: ['nope'] };
    expect(validateRun(badPlayed).ok).toBe(false);
  });
});

describe('主备双槽存储', () => {
  it('每次保存先把有效主档写进备份再写主档', () => {
    const mem = memory();
    const storage = createStorage(mem);
    const first = sampleRun();
    storage.save(first);
    expect(mem.map.has(SAVE_KEY)).toBe(true);
    expect(mem.map.has(BACKUP_KEY)).toBe(false);
    const second = { ...first, money: 9 };
    storage.save(second);
    expect(mem.map.get(BACKUP_KEY)).toBe(serializeSave(first));
    expect(mem.map.get(SAVE_KEY)).toBe(serializeSave(second));
    const loaded = storage.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.run?.money).toBe(9);
  });

  it('主档损坏时回退备份并提示', () => {
    const mem = memory();
    const storage = createStorage(mem);
    storage.save(sampleRun());
    storage.save({ ...sampleRun(), money: 7 });
    mem.map.set(SAVE_KEY, '{broken');
    const loaded = storage.load();
    expect(loaded.status).toBe('backup');
    expect(loaded.run?.money).toBe(4);
    expect(text(loaded.message)).toContain('备份');
  });

  it('主备均损坏：不加载、不清空、提示存档损坏', () => {
    const mem = memory();
    const storage = createStorage(mem);
    mem.map.set(SAVE_KEY, 'garbage');
    mem.map.set(BACKUP_KEY, 'also-garbage');
    const loaded = storage.load();
    expect(loaded.status).toBe('corrupt');
    expect(loaded.run).toBeNull();
    expect(text(loaded.message)).toContain('存档损坏');
    expect(mem.map.get(SAVE_KEY)).toBe('garbage');
    expect(mem.map.get(BACKUP_KEY)).toBe('also-garbage');
  });

  it('无存档返回 none；clear 清空两槽', () => {
    const mem = memory();
    const storage = createStorage(mem);
    expect(storage.load().status).toBe('none');
    storage.save(sampleRun());
    storage.save(sampleRun());
    storage.clear();
    expect([mem.map.has(SAVE_KEY), mem.map.has(BACKUP_KEY)]).toEqual([false, false]);
    expect(storage.load().status).toBe('none');
  });

  it('有效主档存在时不因备份而降级；只有备份时从备份恢复', () => {
    const mem = memory();
    const storage = createStorage(mem);
    storage.save(sampleRun());
    storage.save({ ...sampleRun(), money: 6 });
    mem.map.delete(SAVE_KEY);
    const loaded = storage.load();
    expect(loaded.status).toBe('backup');
    expect(loaded.run).not.toBeNull();
  });
});

describe('存档码', () => {
  it('前缀 STARPACT1: + Base64(UTF-8 JSON)，往返一致', () => {
    const code = encodeSaveCode(toEnvelope(shopRun()));
    expect(code.startsWith(SAVE_CODE_PREFIX)).toBe(true);
    expect(code.slice(SAVE_CODE_PREFIX.length)).toMatch(/^[A-Za-z0-9+/]+=*$/);
    const decoded = decodeSaveCode(`  ${code}\n`);
    expect(decoded.ok).toBe(true);
    expect(decoded.ok ? decoded.envelope.run : null).toEqual(shopRun());
  });

  it('商店阶段导出 → 清空 → 导入，恢复相同阶段、星币、货架与契符', () => {
    const mem = memory();
    const storage = createStorage(mem);
    const shop = must(claimCashout(winBlind(withJokers(startRound('CODESHOP'), ['stardust']))));
    const code = storage.exportCode(shop);
    storage.clear();
    expect(storage.load().status).toBe('none');
    const imported = storage.importCode(code);
    expect(imported.ok).toBe(true);
    const loaded = storage.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.run).toEqual(shop);
  });

  it('非法存档码均被拒绝且不改当前存档', () => {
    const mem = memory();
    const storage = createStorage(mem);
    const current = sampleRun();
    storage.save(current);
    const before = mem.map.get(SAVE_KEY);
    const good = encodeSaveCode(toEnvelope(current));
    const cases: string[] = [
      '',
      '   ',
      'WRONG1:abc',
      `${SAVE_CODE_PREFIX}not*valid*base64`,
      `${SAVE_CODE_PREFIX}AAAA`,
      `${SAVE_CODE_PREFIX}${btoa('not json')}`,
      SAVE_CODE_PREFIX + btoa(JSON.stringify({ schema: 'starpact-save', version: 99, run: current })),
      SAVE_CODE_PREFIX + btoa(JSON.stringify({ schema: 'starpact-save', version: 1 })),
      SAVE_CODE_PREFIX + btoa(JSON.stringify({ ...toEnvelope(current), run: { ...current, jokers: [{ uid: 1, id: 'bogus', disabled: false, faceDown: false }] } })),
      SAVE_CODE_PREFIX + btoa(JSON.stringify({ ...toEnvelope(current), run: { ...current, hand: [] , deck: 'nope' } })),
    ];
    for (const bad of cases) {
      const r = storage.importCode(bad);
      expect(r.ok).toBe(false);
      expect(mem.map.get(SAVE_KEY)).toBe(before);
      expect(storage.load().status).toBe('ok');
    }
    const ok = storage.importCode(good);
    expect(ok.ok).toBe(true);
  });

  it('导入成功时覆盖主档并把旧主档放进备份', () => {
    const mem = memory();
    const storage = createStorage(mem);
    const old = sampleRun();
    storage.save(old);
    const other = must(claimCashout(winBlind(startRound('OTHER'))));
    expect(storage.importCode(encodeSaveCode(toEnvelope(other))).ok).toBe(true);
    expect(mem.map.get(SAVE_KEY)).toBe(serializeSave(other));
    expect(mem.map.get(BACKUP_KEY)).toBe(serializeSave(old));
  });

  it('UTF-8 中文在存档码中往返无误', () => {
    const run = { ...sampleRun(), seed: '星契种子' };
    const decoded = decodeSaveCode(encodeSaveCode(toEnvelope(run)));
    expect(decoded.ok && decoded.envelope.run.seed).toBe('星契种子');
  });
});
