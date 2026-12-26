// 牌实例身份：同点数同花色的多张牌可分别选中、计分、追踪；uid 随存档保持
import { messageExact } from './messageText';
import { describe, expect, it } from 'vitest';
import type { RunState } from '../../src/engine/types';
import { discardCards, playCards } from '../../src/engine/run';
import { cardName, cardFace, cardsByUids } from '../../src/engine/cards';
import { parseSave, serializeSave, validateRun } from '../../src/engine/save';
import { decodeSaveCode, encodeSaveCode } from '../../src/platform/saveCode';
import { toEnvelope } from '../../src/engine/save';
import { cards, faces, ids } from './helpers';
import { HAND, must, startBossRound, startRound, withHand } from './runHelpers';

const ACE_SPADES = ids('As')[0] as number;
const COPY_UID = 53;

/** 在对局里加一张黑桃 A 的副本（uid 53），原牌与副本都放进手牌，其余牌保持各归其位 */
function withAceCopy(s: RunState): RunState {
  const original = s.deck.find((c) => c.uid === ACE_SPADES)!;
  const copy = { ...original, uid: COPY_UID };
  const hand = [original, copy, ...cards('5c 5d 3s 2h 9c Jd')];
  const handUids = new Set(hand.map((c) => c.uid));
  const previousHand = s.hand.filter((c) => !handUids.has(c.uid));
  return {
    ...s,
    deck: [...s.deck, copy],
    cardUidCounter: COPY_UID,
    hand,
    drawPile: [...previousHand, ...s.drawPile.filter((c) => !handUids.has(c.uid))],
    discardPile: s.discardPile.filter((c) => !handUids.has(c.uid)),
  };
}

const uidsOf = (s: RunState, zone: 'hand' | 'drawPile' | 'discardPile' | 'deck') => s[zone].map((c) => c.uid);

describe('牌实例身份', () => {
  it('两张黑桃 A：只打出选中的那张，另一张留在手里，明细只含该实例一次', () => {
    const s = withAceCopy(startRound());
    expect(faces(s.hand.slice(0, 2))).toEqual(['A-spades', 'A-spades']);
    expect(s.hand[0]!.uid).not.toBe(s.hand[1]!.uid);
    // 高牌：只打出原牌 A 与两张小牌
    const r = must(playCards(s, [ACE_SPADES, ...ids('3s 2h')]));
    expect(uidsOf(r, 'hand')).toContain(COPY_UID);
    expect(uidsOf(r, 'hand')).not.toContain(ACE_SPADES);
    expect(uidsOf(r, 'discardPile')).toContain(ACE_SPADES);
    expect(r.lastHand!.scoringCardUids).toEqual([ACE_SPADES]);
    expect(r.lastHand!.scoringCardUids).not.toContain(COPY_UID);
    const aces = r.lastHand!.contributions.filter((c) => c.label === cardName(s.hand[0]!));
    expect(aces).toHaveLength(1);
    expect(aces[0]).toMatchObject({ kind: 'chips', value: 11 });
  });

  it('旧痕只禁用本底注此前打出的那个实例，另一张黑桃 A 正常计分', () => {
    const base = withAceCopy(startBossRound('old-scar'));
    const s: RunState = { ...base, playedThisAnte: [ACE_SPADES] };
    const r = must(playCards(s, [ACE_SPADES, COPY_UID, ...ids('5c 5d')]));
    // 两对：A A 5 5——原牌被旧痕禁用记 0，副本计 11：基础 20 + 11 + 5 + 5 = 41，×2 = 82
    const labels = r.lastHand!.contributions.map((c) => `${c.label}:${c.value}`);
    expect(labels).toContain(`${cardName(s.hand[0]!)}（禁用）:0`);
    expect(labels).toContain(`${cardName(s.hand[1]!)}:11`);
    expect(r.lastHand!.score).toBe((20 + 11 + 5 + 5) * 2);
  });

  it('副本与原牌互不影响：弃掉副本后原牌仍在牌组，弃牌堆只含副本', () => {
    const s = withAceCopy(startRound());
    const r = must(discardCards(s, [COPY_UID, ...ids('5c 5d')]));
    expect(uidsOf(r, 'discardPile')).toContain(COPY_UID);
    expect(uidsOf(r, 'discardPile')).not.toContain(ACE_SPADES);
    expect(uidsOf(r, 'deck')).toEqual(expect.arrayContaining([ACE_SPADES, COPY_UID]));
    expect(new Set(uidsOf(r, 'deck')).size).toBe(53);
  });

  it('刷新/存档码往返后所有牌实例标识与所在区域不变', () => {
    const played = must(playCards(withAceCopy(startRound()), [ACE_SPADES, ...ids('3s 2h')]));
    const text = serializeSave(played);
    const restored = parseSave(text);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    for (const zone of ['deck', 'hand', 'drawPile', 'discardPile'] as const) {
      expect(uidsOf(restored.value.run, zone)).toEqual(uidsOf(played, zone));
    }
    expect(restored.value.run.cardUidCounter).toBe(COPY_UID);
    expect(faces(restored.value.run.hand)).toEqual(faces(played.hand));
    // 存档码
    const code = encodeSaveCode(toEnvelope(played));
    const decoded = decodeSaveCode(code);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(uidsOf(decoded.envelope.run, 'hand')).toEqual(uidsOf(played, 'hand'));
    expect(uidsOf(decoded.envelope.run, 'deck')).toEqual(uidsOf(played, 'deck'));
  });

  it('存档校验：牌组内重复实例、区域里重复实例、不在牌组中的实例都被拒绝', () => {
    const s = withHand(startRound(), HAND);
    const dupDeck = { ...s, deck: [s.deck[0]!, s.deck[0]!, ...s.deck.slice(2)] };
    expect(validateRun(dupDeck)).toMatchObject({ ok: false, reason: messageExact('牌组中有重复的牌实例') });
    const dupZone = { ...s, hand: [s.hand[0]!, ...s.hand.slice(1)], drawPile: [s.hand[0]!, ...s.drawPile] };
    expect(validateRun(dupZone)).toMatchObject({ ok: false, reason: messageExact('手牌/抽牌堆/弃牌堆中有重复牌实例') });
    const stray = { ...s, hand: [...s.hand, { uid: 999, rank: 5, suit: 'clubs' as const }] };
    expect(validateRun(stray)).toMatchObject({ ok: false, reason: messageExact('存在不在牌组中的牌') });
    const badFace = { ...s, hand: [{ uid: s.hand[0]!.uid, rank: 1, suit: s.hand[0]!.suit }, ...s.hand.slice(1)] };
    expect(validateRun(badFace)).toMatchObject({ ok: false });
  });

  it('标准手牌助手里每张牌都是牌组中的标准实例', () => {
    const s = withHand(startRound(), HAND);
    for (const c of cards(HAND)) {
      expect(s.deck.some((d) => d.uid === c.uid)).toBe(true);
      expect(cardFace(c.rank, c.suit)).toBe(cardFace(c.rank, c.suit));
    }
    expect(cardsByUids(s.hand, s.hand.map((c) => c.uid))).toHaveLength(8);
  });
});
