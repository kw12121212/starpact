import { describe, expect, it } from 'vitest';
import { cardFace } from '../../src/engine/cards';
import { playCards } from '../../src/engine/run';
import { deriveHandPresentation, presentationHoldsRound } from '../../src/state/presentation';
import { getMotionPrefs, setMotionPrefs } from '../../src/platform/motionPrefs';
import { parseSettings, patchSettings } from '../../src/platform/settings';
import { ids } from './helpers';
import { HAND, nearlyWon, startRound, withHand } from './runHelpers';

/** 距门槛只差 1 分、手牌固定的一局 */
function roundOneBelow() {
  return nearlyWon(withHand(startRound('PRESENT'), HAND));
}

describe('hand presentation snapshot (in-memory only)', () => {
  it('captures the played cards, the previous score and the outcome phase', () => {
    const before = roundOneBelow();
    const uids = ids('5c 5d');
    const result = playCards(before, uids);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const pres = deriveHandPresentation(before, result.state, uids);
    expect(pres).not.toBeNull();
    expect(pres!.played.map((c) => cardFace(c.rank, c.suit))).toEqual(['5-clubs', '5-diamonds']);
    expect(pres!.prevScore).toBe(before.roundScore);
    expect(pres!.prevHandsLeft).toBe(before.handsLeft);
    expect(pres!.outcome).toBe('cashout');
    expect(result.state.phase).toBe('cashout');
  });

  it('reports no outcome for an ordinary hand and null when nothing was played', () => {
    const before = withHand(startRound('PRESENT'), HAND);
    const uids = ids('5c 5d');
    const result = playCards(before, uids);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(deriveHandPresentation(before, result.state, uids)!.outcome).toBeNull();
    expect(deriveHandPresentation(before, result.state, [])).toBeNull();
  });

  it('holds the round screen while the snapshot exists for round / cashout / defeat only', () => {
    expect(presentationHoldsRound(null, { phase: 'round' })).toBe(false);
    const pres = { played: [], prevScore: 0, prevHandsLeft: 4, outcome: 'cashout' as const };
    expect(presentationHoldsRound(pres, { phase: 'round' })).toBe(true);
    expect(presentationHoldsRound(pres, { phase: 'cashout' })).toBe(true);
    expect(presentationHoldsRound(pres, { phase: 'defeat' })).toBe(true);
    expect(presentationHoldsRound(pres, { phase: 'shop' })).toBe(false);
    expect(presentationHoldsRound(pres, null)).toBe(false);
  });

  it('the snapshot never enters the save: the run carries no presentation fields', () => {
    const before = withHand(startRound('PRESENT'), HAND);
    const result = playCards(before, ids('5c 5d'));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(JSON.stringify(result.state)).not.toContain('prevScore');
    expect('presentation' in result.state).toBe(false);
  });
});

describe('motion preferences', () => {
  it('persist scoreSpeed and reducedMotion incrementally and reject invalid values', () => {
    setMotionPrefs({ scoreSpeed: 2, reducedMotion: 'on' });
    expect(getMotionPrefs()).toEqual({ scoreSpeed: 2, reducedMotion: 'on' });
    expect(parseSettings({ scoreSpeed: 3, reducedMotion: 'sometimes' })).toEqual(parseSettings({}));
    expect(parseSettings({ scoreSpeed: 4, reducedMotion: 'off' }).scoreSpeed).toBe(4);
    expect(parseSettings({ scoreSpeed: 4, reducedMotion: 'off' }).reducedMotion).toBe('off');
    const map = new Map<string, string>();
    const backend = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
    backend.setItem('starpact:settings:v1', JSON.stringify({ muted: true, future: 'keep' }));
    const next = patchSettings({ scoreSpeed: 4 }, backend);
    expect(next.scoreSpeed).toBe(4);
    expect(next.reducedMotion).toBe('system');
    expect(next.muted).toBe(true);
    expect(JSON.parse(map.get('starpact:settings:v1')!)).toEqual({ muted: true, future: 'keep', scoreSpeed: 4 });
    setMotionPrefs({ scoreSpeed: 1, reducedMotion: 'system' });
  });
});
