import type { Card as CardT } from '../../engine/types';
import { cardFace, rankLabel } from '../../engine/cards';
import { SuitGlyph } from '../art/Suits';
import { ART } from '../art/images';
import { useContent, useT } from '../hooks';

export interface CardProps {
  card: CardT;
  selected: boolean;
  debuffed: boolean;
  forced: boolean;
  onClick: () => void;
}

/** 一张扑克牌：左上点数 + 小花色，右下大花色；选中上浮 + 勾选；禁用灰化 + 标签；强制虚线框 */
export function PlayingCard({ card, selected, debuffed, forced, onClick }: CardProps) {
  const t = useT();
  const ct = useContent();
  const label = ct.card(card);
  const enhName = card.enh ? ct.label('enhancement', card.enh) : null;
  const edName = card.ed ? ct.label('edition', card.ed) : null;
  const aria = `${label}${enhName ? t('paren', { text: enhName }) : ''}${edName ? t('paren', { text: edName }) : ''}${
    debuffed ? t('paren', { text: t('debuffed') }) : ''
  }${forced ? t('paren', { text: t('cardForced') }) : ''}`;
  return (
    <button
      type="button"
      className={`pcard suit-${card.suit}${selected ? ' selected' : ''}${debuffed ? ' debuffed' : ''}${forced ? ' forced' : ''}`}
      data-testid={`card-${card.uid}`}
      data-face={cardFace(card.rank, card.suit)}
      data-enh={card.enh ?? undefined}
      data-ed={card.ed ?? undefined}
      aria-pressed={selected}
      aria-label={aria}
      onClick={onClick}
      style={{ backgroundImage: `url(${ART.cardFace})` }}
    >
      <span className="rank">{rankLabel(card.rank)}</span>
      <SuitGlyph suit={card.suit} className="suit-sm" />
      <SuitGlyph suit={card.suit} className="suit-big" />
      {/* 附魔与星印直接显示在牌面，不只靠悬停 */}
      {enhName && (
        <span className={`mod enh enh-${card.enh}`} data-testid={`card-enh-${card.uid}`}>
          <span className="mod-full">{enhName}</span>
          <span className="mod-short">{enhName.slice(0, 1)}</span>
        </span>
      )}
      {edName && (
        <span className={`mod ed ed-${card.ed}`} data-testid={`card-ed-${card.uid}`}>
          <span className="mod-full">{edName}</span>
          <span className="mod-short">{edName.slice(0, 1)}</span>
        </span>
      )}
      {selected && (
        <span className="check" aria-hidden="true">
          ✓
        </span>
      )}
      {forced && <span className="tag forced">{t('forced')}</span>}
      {debuffed && <span className="tag">{t('debuffed')}</span>}
    </button>
  );
}
