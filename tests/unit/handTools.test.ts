import { describe, expect, it } from 'vitest';
import { fullDeck, cardFace } from '../../src/engine/cards';
import type { Card, RunState } from '../../src/engine/types';
import { newRun } from '../../src/engine/run';
import { deckEntries, sortHandForDisplay, summarizeDeck, zoneOfCard } from '../../src/ui/handTools';
import { parseSettings, patchSettings, DEFAULT_SETTINGS } from '../../src/platform/settings';

const face = (c: Card) => cardFace(c.rank, c.suit);
const byFace = (cards: Card[], faces: string[]) => faces.map((f) => cards.find((c) => face(c) === f)!);
const pick = (cards: Card[], f: string) => cards.find((c) => face(c) === f)!;

describe('hand sort is a pure display derivation', () => {
  const deck = fullDeck();
  const hand = byFace(deck, ['3-hearts', 'K-spades', '3-spades', 'A-diamonds', '7-clubs', '10-hearts', '2-clubs', 'J-diamonds']);

  it('by rank: higher rank first, same rank grouped by suit order; input untouched', () => {
    const before = hand.map((c) => c.uid).join(',');
    const sorted = sortHandForDisplay(hand, 'rank');
    expect(sorted.map(face)).toEqual(['A-diamonds', 'K-spades', 'J-diamonds', '10-hearts', '7-clubs', '3-spades', '3-hearts', '2-clubs']);
    expect(hand.map((c) => c.uid).join(',')).toBe(before);
    expect(sorted).not.toBe(hand);
  });

  it('by suit: suit order first, then rank; every card kept exactly once', () => {
    const sorted = sortHandForDisplay(hand, 'suit');
    expect(sorted.map(face)).toEqual(['K-spades', '3-spades', '10-hearts', '3-hearts', '7-clubs', '2-clubs', 'A-diamonds', 'J-diamonds']);
    expect([...sorted].map((c) => c.uid).sort()).toEqual([...hand].map((c) => c.uid).sort());
  });

  it('keeps the cards identity (uid) so a selection survives re-sorting', () => {
    const selected = new Set([pick(hand, '7-clubs').uid]);
    const sorted = sortHandForDisplay(hand, 'suit');
    expect(sorted.filter((c) => selected.has(c.uid)).map(face)).toEqual(['7-clubs']);
  });
});

describe('deck zones and summary', () => {
  it('classifies every deck card into exactly one zone without exposing draw order', () => {
    const run = newRun('DECKZONE');
    const s = summarizeDeck(run);
    expect(s.total).toBe(run.deck.length);
    expect(s.hand + s.draw + s.discard + s.played).toBe(s.total);
    for (const c of run.hand) expect(zoneOfCard(run, c.uid)).toBe('hand');
    for (const c of run.drawPile) expect(zoneOfCard(run, c.uid)).toBe('draw');
    expect(zoneOfCard(run, -1)).toBeNull();
  });

  it('lists the deck grouped by suit then rank, each entry carrying its zone', () => {
    const run = newRun('DECKLIST') as RunState;
    const entries = deckEntries(run);
    expect(entries.length).toBe(run.deck.length);
    for (let i = 1; i < entries.length; i += 1) {
      const a = entries[i - 1]!.card;
      const b = entries[i]!.card;
      const suitOrder = ['spades', 'hearts', 'clubs', 'diamonds'];
      const sa = suitOrder.indexOf(a.suit);
      const sb = suitOrder.indexOf(b.suit);
      expect(sa).toBeLessThanOrEqual(sb);
      if (sa === sb) expect(a.rank).toBeGreaterThan(b.rank);
    }
  });
});

describe('settings gain handSort incrementally', () => {
  const memory = () => {
    const map = new Map<string, string>();
    return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
  };

  it('defaults to rank, accepts only rank/suit and keeps unknown fields on write', () => {
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ handSort: 'suit' }).handSort).toBe('suit');
    expect(parseSettings({ handSort: 'weird' }).handSort).toBe('rank');
    const backend = memory();
    backend.setItem('starpact:settings:v1', JSON.stringify({ muted: true, locale: 'en', future: 1 }));
    const next = patchSettings({ handSort: 'suit' }, backend);
    expect(next.handSort).toBe('suit');
    expect(next.muted).toBe(true);
    expect(JSON.parse(backend.getItem('starpact:settings:v1')!)).toEqual({ muted: true, locale: 'en', future: 1, handSort: 'suit' });
  });
});
