import type { Card as CardT } from '../../engine/types';
import { cardFace, rankLabel } from '../../engine/cards';
import { SuitGlyph } from '../art/Suits';
import { ART } from '../art/images';
import { cardMarkShort } from '../../i18n/cardMarks';
import { MARK_VISUALS } from '../cardMarkVisuals';
import { MarkGlyph } from './MarkGlyph';
import type { FocusEvent as ReactFocusEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useContent, useI18n, useT } from '../hooks';

export interface CardProps {
  card: CardT;
  selected: boolean;
  debuffed: boolean;
  forced: boolean;
  onClick: () => void;
  /** 指针点击（e.detail > 0）完成后失焦：让全局 Enter 出牌重新生效；键盘激活（detail 0）不受影响。
   *  只由手牌开启——星仪目标选择弹层里的牌要保持焦点在弹层内 */
  blurOnPointerClick?: boolean;
  /** 额外类名（演出高亮 / 提示标记） */
  extraClass?: string | undefined;
  /** testid 前缀（默认 card）；演出快照牌用 played-card，避免被手牌选择器数进去 */
  testIdPrefix?: string;
  /** 不可点（演出快照牌）：不进 Tab 顺序、点击无效 */
  inert?: boolean;
  /** 快览注入的长按 / 悬停 / 焦点处理（Peek 用 cloneElement 注入，这里原样转发到按钮） */
  onMouseEnter?: (e: ReactMouseEvent<HTMLElement>) => void;
  onMouseLeave?: (e: ReactMouseEvent<HTMLElement>) => void;
  onFocus?: (e: ReactFocusEvent<HTMLElement>) => void;
  onBlur?: (e: ReactFocusEvent<HTMLElement>) => void;
  onPointerDown?: (e: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp?: (e: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel?: (e: ReactPointerEvent<HTMLElement>) => void;
  onContextMenu?: (e: ReactMouseEvent<HTMLElement>) => void;
}

/**
 * 一张扑克牌。左列自上而下：选中 ✓ 与点数同一行、小花色、附魔角标、星印角标（彼此不相交）；
 * 大花色在桌面右上角；禁用 / 强制标签是底部条（两者同时存在时只画一个，另一个仍写进可访问名称）。
 * 角标短标识（手机与叠放手牌）来自显式映射，不再取名称首字。
 */
export function PlayingCard({
  card,
  selected,
  debuffed,
  forced,
  onClick,
  blurOnPointerClick = false,
  extraClass,
  testIdPrefix = 'card',
  inert = false,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onContextMenu,
}: CardProps) {
  const t = useT();
  const ct = useContent();
  const { locale } = useI18n();
  const label = ct.card(card);
  const enhName = card.enh ? ct.label('enhancement', card.enh) : null;
  const edName = card.ed ? ct.label('edition', card.ed) : null;
  const aria = `${label}${enhName ? t('paren', { text: enhName }) : ''}${edName ? t('paren', { text: edName }) : ''}${
    debuffed ? t('paren', { text: t('debuffed') }) : ''
  }${forced ? t('paren', { text: t('cardForced') }) : ''}`;
  return (
    <button
      type="button"
      className={`pcard suit-${card.suit}${selected ? ' selected' : ''}${debuffed ? ' debuffed' : ''}${forced ? ' forced' : ''}${extraClass ? ` ${extraClass}` : ''}`}
      data-testid={`${testIdPrefix}-${card.uid}`}
      data-face={cardFace(card.rank, card.suit)}
      data-enh={card.enh ?? undefined}
      data-ed={card.ed ?? undefined}
      aria-pressed={inert ? undefined : selected}
      aria-disabled={inert ? true : undefined}
      aria-label={aria}
      tabIndex={inert ? -1 : undefined}
      onClick={
        inert
          ? undefined
          : (e) => {
              if (blurOnPointerClick && e.detail > 0) e.currentTarget.blur();
              onClick();
            }
      }
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocus={onFocus}
      onBlur={onBlur}
      onPointerDown={inert ? undefined : onPointerDown}
      onPointerUp={inert ? undefined : onPointerUp}
      onPointerCancel={inert ? undefined : onPointerCancel}
      onContextMenu={onContextMenu}
      style={{ backgroundImage: `url(${ART.cardFace})` }}
    >
      <span className="rank-row">
        {selected && (
          <span className="check" aria-hidden="true">
            ✓
          </span>
        )}
        <span className="rank">{rankLabel(card.rank)}</span>
      </span>
      <SuitGlyph suit={card.suit} className="suit-sm" />
      <SuitGlyph suit={card.suit} className="suit-big" />
      {/* 附魔与星印直接显示在牌面，不只靠悬停：完整名称（桌面）与短标识（手机 / 叠放）互斥显示 */}
      {enhName && card.enh && (
        <span
          className={`mod enh enh-${card.enh} texture-${MARK_VISUALS[card.enh].texture}`}
          data-testid={`card-enh-${card.uid}`}
          data-mark={card.enh}
          style={{ color: MARK_VISUALS[card.enh].color, borderStyle: MARK_VISUALS[card.enh].border }}
        >
          <MarkGlyph mark={card.enh} />
          <span className="mod-full">{enhName}</span>
          <span className="mod-short">{cardMarkShort(locale, card.enh)}</span>
        </span>
      )}
      {edName && card.ed && (
        <span
          className={`mod ed ed-${card.ed} texture-${MARK_VISUALS[card.ed].texture}`}
          data-testid={`card-ed-${card.uid}`}
          data-mark={card.ed}
          style={{ color: MARK_VISUALS[card.ed].color, borderStyle: MARK_VISUALS[card.ed].border }}
        >
          <MarkGlyph mark={card.ed} />
          <span className="mod-full">{edName}</span>
          <span className="mod-short">{cardMarkShort(locale, card.ed)}</span>
        </span>
      )}
      {/* 两个标签共用底部条：强制优先；另一个状态仍保留在 aria-label 里 */}
      {/* 手机显示短形（tag-short）以免溢出牌宽；可访问名称仍用完整说法 */}
      {(forced || debuffed) && (
        <span className={`tag${forced ? ' forced' : ''}`}>
          <span className="tag-full">{forced ? t('forced') : t('debuffed')}</span>
          <span className="tag-short">{forced ? t('forcedShort') : t('debuffedShort')}</span>
        </span>
      )}
    </button>
  );
}
