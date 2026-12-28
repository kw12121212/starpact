import { describe, expect, it } from 'vitest';
import { fullDeck, cardFace } from '../../src/engine/cards';
import type { Card, RunState } from '../../src/engine/types';
import { newRun } from '../../src/engine/run';
import { claimCashout, discardCards, leaveShop, playCards, selectBlind } from '../../src/engine/run';
import { deckEntries, sortHandForDisplay, summarizeDeck, wasPlayedThisAnte, zoneOfCard } from '../../src/ui/handTools';
import { parseSettings, patchSettings, DEFAULT_SETTINGS } from '../../src/platform/settings';
import { ids } from './helpers';
import { HAND, must, startRound, winBlind, withHand } from './runHelpers';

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

  it('auto-sort keeps holding after a draw: cards appended to run.hand land in their sorted position, not at the end', () => {
    // 引擎把补的牌追加到 run.hand 末尾；显示序每次都重新派生，所以它们要落到各自的位置
    const drawn = byFace(deck, ['9-hearts', 'K-diamonds']);
    const afterDraw = [...hand, ...drawn];
    expect(face(afterDraw.at(-1)!)).toBe('K-diamonds');
    for (const mode of ['rank', 'suit'] as const) {
      const shown = sortHandForDisplay(afterDraw, mode);
      expect(shown).toHaveLength(10);
      expect(shown.map(face)).toEqual(sortHandForDisplay([...drawn, ...hand], mode).map(face));
      expect(shown.slice(-2).map(face), '补进来的牌不堆在末尾').not.toEqual(['9-hearts', 'K-diamonds']);
    }
    expect(sortHandForDisplay(afterDraw, 'rank').map(face)).toEqual(['A-diamonds', 'K-spades', 'K-diamonds', 'J-diamonds', '10-hearts', '9-hearts', '7-clubs', '3-spades', '3-hearts', '2-clubs']);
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

  it('within one ante, cards played in the small blind come back to the draw pile / hand in the big blind: the zone follows the physical pile', () => {
    // 小盲注打出一对 → 过关 → 领取 → 离开商店 → 同底注大盲注
    let s = withHand(startRound('ANTE1'), HAND);
    const played = ids('5c 5d');
    s = must(playCards(s, played));
    expect(s.playedThisAnte).toEqual(played);
    expect(s.discardPile.map(face)).toEqual(expect.arrayContaining(['5-clubs', '5-diamonds']));
    // 弃牌堆里本底注打出的牌：归「本底注已出」
    for (const uid of played) expect(zoneOfCard(s, uid)).toBe('played');
    const winHand = ids('5c 5d 3s 2h 9c');
    s = must(claimCashout(winBlind(s)));
    s = must(leaveShop(s));
    s = must(selectBlind(s));
    expect(s.ante).toBe(1);
    expect(s.blindIndex).toBe(1);
    // 引擎只在跨底注时清「本底注已出」：两道盲注里打出的牌（这一对 + 过关那一手）都还在表里，但已洗回牌堆 / 发到手里
    expect(s.playedThisAnte).toEqual([...played, ...winHand]);
    expect(s.discardPile).toHaveLength(0);
    const summary = summarizeDeck(s);
    expect(summary.draw, 'summary.draw 恒等于 drawPile.length').toBe(s.drawPile.length);
    expect(summary.hand).toBe(s.hand.length);
    expect(summary.discard).toBe(0);
    expect(summary.played).toBe(0);
    for (const uid of played) {
      expect(['hand', 'draw'], `uid ${uid} 按物理位置归类`).toContain(zoneOfCard(s, uid));
      expect(wasPlayedThisAnte(s, uid)).toBe(true);
      expect(deckEntries(s).find((e) => e.card.uid === uid)!.playedThisAnte).toBe(true);
    }
    // 大盲注里：弃掉其中一张 → 「本底注已出」；弃掉一张本底注没出过的（A♥）→ 「已弃」
    s = withHand(s, '5c 2h 3s 9c Jd 2c 3h Ah');
    const five = s.hand.find((c) => face(c) === '5-clubs')!;
    const ace = s.hand.find((c) => face(c) === 'A-hearts')!;
    s = must(discardCards(s, [five.uid, ace.uid]));
    expect(zoneOfCard(s, five.uid)).toBe('played');
    expect(zoneOfCard(s, ace.uid)).toBe('discard');
    expect(summarizeDeck(s)).toMatchObject({ draw: s.drawPile.length, hand: s.hand.length, discard: 1, played: 1 });
    expect(wasPlayedThisAnte(s, ace.uid)).toBe(false);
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
