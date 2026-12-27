import { useState } from 'react';
import type { RunState, Suit } from '../../engine/types';
import { activeBossId, isCardDebuffed } from '../../engine/bosses';
import { rankLabel } from '../../engine/cards';
import { cardMarkShort } from '../../i18n/cardMarks';
import type { CardZone } from '../handTools';
import { deckEntries, summarizeDeck } from '../handTools';
import { SuitGlyph } from '../art/Suits';
import { Modal } from './Modal';
import { useContent, useI18n, useT } from '../hooks';

const SUITS: readonly Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];

/**
 * 「牌组」入口 + 查看弹层：按花色 × 点数列出当前牌组的每张牌，标明位置类别
 * （在手 / 在牌堆 / 已弃 / 本底注已出）、附魔 / 星印与禁用；只给类别，不暴露抽牌顺序。
 * 每次渲染都从 run 重新派生，所以抽牌、弃牌、删牌、加牌后实时一致。
 */
export function DeckViewButton({ run }: { run: RunState }) {
  const [open, setOpen] = useState(false);
  const t = useT();
  const ct = useContent();
  const { locale } = useI18n();
  const boss = activeBossId(run);
  const zoneText: Record<CardZone, string> = {
    hand: t('deckZoneHand'),
    draw: t('deckZoneDraw'),
    discard: t('deckZoneDiscard'),
    played: t('deckZonePlayed'),
  };
  const entries = deckEntries(run);
  const summary = summarizeDeck(run);
  const sep = locale === 'en' ? ', ' : '，';
  return (
    <>
      <button type="button" className="btn btn-small" onClick={() => setOpen(true)} data-testid="deck-view-open" aria-label={t('deckViewAria')}>
        {t('deckView')}
      </button>
      {open && (
        <Modal title={t('deckViewTitle')} onClose={() => setOpen(false)} testId="deck-view">
          <p className="num deck-summary" data-testid="deck-summary">
            {t('deckSummary', { total: summary.total, hand: summary.hand, draw: summary.draw, discard: summary.discard, played: summary.played })}
          </p>
          <p className="small muted">{t('deckNoOrderHint')}</p>
          <ul className="deck-legend small" aria-label={t('deckLegend')}>
            {(['draw', 'hand', 'discard', 'played'] as const).map((zone) => (
              <li key={zone} className={`zone-${zone}`}>
                <span className="deck-swatch" aria-hidden="true" />
                {zoneText[zone]}
              </li>
            ))}
            <li className="debuffed">
              <span className="deck-swatch" aria-hidden="true" />
              {t('debuffed')}
            </li>
          </ul>
          <div className="deck-grid" data-testid="deck-grid">
            {SUITS.map((suit) => {
              const cards = entries.filter((e) => e.card.suit === suit);
              return (
                <section key={suit} className="deck-suit" data-suit={suit} data-testid={`deck-suit-${suit}`}>
                  <h3 className="small">
                    <SuitGlyph suit={suit} className="suit-xs" /> {ct.label('suit', suit)}
                    <span className="muted num"> {cards.length}</span>
                  </h3>
                  <div className="deck-row">
                    {cards.map(({ card, zone, playedThisAnte }) => {
                      const debuffed = isCardDebuffed(card, boss, run.playedThisAnte, run.shadowFrondActive);
                      const mods = [card.enh ? ct.label('enhancement', card.enh) : null, card.ed ? ct.label('edition', card.ed) : null].filter(
                        (m): m is string => m !== null,
                      );
                      // 「本底注出过」与位置正交：在手 / 在牌堆的牌也可能出过（同一底注洗回）；弃牌堆里的已由位置类别表达
                      const playedMark = playedThisAnte && zone !== 'played';
                      const parts = [ct.card(card), zoneText[zone], ...(playedMark ? [t('deckZonePlayed')] : []), ...mods, ...(debuffed ? [t('debuffed')] : [])];
                      return (
                        <span
                          key={card.uid}
                          className={`deck-chip suit-${suit} zone-${zone}${playedMark ? ' played-this-ante' : ''}${debuffed ? ' debuffed' : ''}`}
                          data-testid={`deck-card-${rankLabel(card.rank)}-${suit}`}
                          data-zone={zone}
                          data-played-this-ante={playedThisAnte ? 'true' : 'false'}
                          data-debuffed={debuffed ? 'true' : 'false'}
                          data-enh={card.enh ?? ''}
                          data-ed={card.ed ?? ''}
                          aria-label={parts.join(sep)}
                        >
                          <span className="rank" aria-hidden="true">
                            {rankLabel(card.rank)}
                          </span>
                          <SuitGlyph suit={suit} className="suit-xs" />
                          {playedMark && (
                            <span className="mod ante" aria-hidden="true">
                              {t('deckPlayedShort')}
                            </span>
                          )}
                          {card.enh && (
                            <span className="mod enh" aria-hidden="true">
                              {cardMarkShort(locale, card.enh)}
                            </span>
                          )}
                          {card.ed && (
                            <span className="mod ed" aria-hidden="true">
                              {cardMarkShort(locale, card.ed)}
                            </span>
                          )}
                          {debuffed && (
                            <span className="mod debuff" aria-hidden="true">
                              {t('debuffedShort')}
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </Modal>
      )}
    </>
  );
}
