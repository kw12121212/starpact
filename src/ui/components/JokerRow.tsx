import type { JokerId, OwnedJoker } from '../../engine/types';
import { jokerDef } from '../../content/jokers';
import { ART } from '../art/images';
import { useContent, useT } from '../hooks';

export interface JokerCardViewProps {
  joker: OwnedJoker;
  onClick?: () => void;
  /** 可点开详情；商店与开匣的展示卡为 false */
  interactive?: boolean;
  /** 正在计分（演出脉冲） */
  scoring?: boolean;
}

/**
 * 一张契符卡：生成图为主体；名字收在卡内底边窄条，状态标签在卡内顶边（都不出卡、不裁切）。
 * 卡面不标价：货架缩略图只显示货架自己的一个买价，已持有契符的卖价在详情里标注；
 * 只有曜果翻面期间仍标「$ ?」（售价不可知）。
 */
export function JokerCardView({ joker, onClick, interactive = true, scoring = false }: JokerCardViewProps) {
  const t = useT();
  const ct = useContent();
  const def = jokerDef(joker.id);
  if (joker.faceDown) {
    return (
      <button
        type="button"
        className="jcard facedown"
        data-testid={`joker-${joker.uid}`}
        aria-label={t('faceDownJoker')}
        onClick={onClick}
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
      disabled={!interactive}
    >
      <img className="jart" src={ART.joker(def.id)} alt="" data-testid={`joker-art-${joker.uid}`} />
      <span className="jlabel">
        <span className="jname">{name}</span>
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
  const empties = Math.max(0, limit - jokers.length);
  return (
    <div className="joker-row" role="group" aria-label={t('jokers')} data-testid="joker-row">
      {jokers.map((j) => (
        <JokerCardView key={j.uid} joker={j} onClick={() => onOpen(j.uid)} interactive={canAdjust && !j.faceDown} scoring={j.id === highlightId} />
      ))}
      {Array.from({ length: empties }, (_, i) => (
        <div key={`empty-${i}`} className="jslot" aria-label={t('jokerEmpty')}>
          {t('jokerEmpty')}
        </div>
      ))}
    </div>
  );
}
