import type { JokerId, OwnedJoker } from '../../engine/types';
import { jokerDef, sellPrice } from '../../content/jokers';
import { ART } from '../art/images';
import { Peek, type PeekTriggerProps } from './Peek';
import { useContent, useSeen, useT } from '../hooks';
import { softHyphens } from '../displayText';

export interface JokerCardViewProps {
  joker: OwnedJoker;
  onClick?: () => void;
  /** 可点开详情；商店与开匣的展示卡为 false */
  interactive?: boolean;
  /** 正在计分（演出脉冲） */
  scoring?: boolean;
  /** 快览注入的悬停 / 焦点处理（Peek 用 cloneElement 注入，这里原样转发到按钮） */
  onMouseEnter?: PeekTriggerProps['onMouseEnter'];
  onMouseLeave?: PeekTriggerProps['onMouseLeave'];
  onFocus?: PeekTriggerProps['onFocus'];
  onBlur?: PeekTriggerProps['onBlur'];
}

/**
 * 一张契符卡：生成图为主体；名字收在卡内底边窄条，状态标签在卡内顶边（都不出卡、不裁切）。
 * 卡面不标价：货架缩略图只显示货架自己的一个买价，已持有契符的卖价在详情里标注；
 * 只有曜果翻面期间仍标「$ ?」（售价不可知）。
 */
export function JokerCardView({ joker, onClick, interactive = true, scoring = false, onMouseEnter, onMouseLeave, onFocus, onBlur }: JokerCardViewProps) {
  const t = useT();
  const ct = useContent();
  const def = jokerDef(joker.id);
  // 已见（v0.9）：卡面展示即记录；翻面期间玩家看不到是哪张，不记
  useSeen('joker', joker.faceDown ? [] : [joker.id]);
  if (joker.faceDown) {
    return (
      <button
        type="button"
        className="jcard facedown"
        data-testid={`joker-${joker.uid}`}
        aria-label={t('faceDownJoker')}
        onClick={onClick}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onFocus={onFocus}
        onBlur={onBlur}
        disabled={!interactive}
      >
        <img className="jart" src={ART.cardBack} alt="" />
        <span className="jtag facedown">{t('faceDown')}</span>
        <span className="jlabel">
          <span className="jprice" data-testid={`joker-price-${joker.uid}`}>
            {t('unknownPrice')}
          </span>
        </span>
      </button>
    );
  }
  const name = ct.name('joker', joker.id);
  return (
    <button
      type="button"
      className={`jcard ${def.rarity}${joker.disabled ? ' disabled' : ''}${scoring ? ' scoring' : ''}`}
      data-testid={`joker-${joker.uid}`}
      aria-label={t('withReason', { text: name, reason: ct.desc('joker', joker.id) })}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocus={onFocus}
      onBlur={onBlur}
      disabled={!interactive}
    >
      <img className="jart" src={ART.joker(def.id)} alt="" data-testid={`joker-art-${joker.uid}`} />
      <span className="jlabel">
        <span className="jname">{softHyphens(name)}</span>
      </span>
      {/* 稀有度图形标识：不只靠颜色。作为卡片的直接子级放在右上角，不占名称条（名称条是 relative，放里面会以它为基准） */}
      <span className={`rglyph rarity-${def.rarity}`} aria-hidden="true" data-testid={`joker-rarity-${joker.uid}`}>
        {def.rarity === 'rare' ? '★' : def.rarity === 'uncommon' ? '◆' : '●'}
      </span>
      {joker.disabled && <span className="jtag">{t('disabled')}</span>}
    </button>
  );
}

export interface JokerRowProps {
  jokers: readonly OwnedJoker[];
  limit: number;
  /** 是否可打开详情（调序/出售） */
  canAdjust: boolean;
  onOpen: (uid: number) => void;
  /** 正在计分的契符（演出高亮） */
  highlightId?: JokerId | null;
}

export function JokerRow({ jokers, limit, canAdjust, onOpen, highlightId = null }: JokerRowProps) {
  const t = useT();
  const ct = useContent();
  const empties = Math.max(0, limit - jokers.length);
  // data-slots（v0.8 V8-19/20）：手机上 ≤5 槽同排等宽；6 槽（广契券）按原样换行，免得每张只有 45px 放不下名字
  return (
    <div className={`joker-row${jokers.length === 0 ? ' empty' : ''}`} role="group" aria-label={t('jokers')} data-testid="joker-row" data-slots={limit}>
      {jokers.map((j) => {
        const card = <JokerCardView key={j.uid} joker={j} onClick={() => onOpen(j.uid)} interactive={canAdjust && !j.faceDown} scoring={j.id === highlightId} />;
        // 快览（可打开详情的契符）：悬停 / 聚焦时显示名称、稀有度、效果与售价
        if (!canAdjust || j.faceDown) return card;
        const def = jokerDef(j.id);
        return (
          <Peek
            key={j.uid}
            testId={`peek-joker-${j.uid}`}
            content={
              <>
                <div className="peek-title">{ct.name('joker', j.id)}</div>
                <div className="peek-meta">
                  <span className={`rarity ${def.rarity}`}>{ct.label('rarity', def.rarity)}</span>
                  {j.disabled && <span> · {t('disabled')}</span>}
                </div>
                <div className="peek-desc">{ct.desc('joker', j.id)}</div>
                <div className="peek-meta">{t('withReason', { text: t('sell'), reason: t('price', { n: sellPrice(def) }) })}</div>
              </>
            }
          >
            {card}
          </Peek>
        );
      })}
      {Array.from({ length: empties }, (_, i) => (
        <div key={`empty-${i}`} className="jslot" aria-label={t('jokerEmpty')}>
          {t('jokerEmpty')}
        </div>
      ))}
    </div>
  );
}
