import type { OwnedJoker } from '../../engine/types';
import { jokerDef, sellPrice } from '../../content/jokers';
import { ART } from '../art/images';
import { STR } from '../strings';

export interface JokerRowProps {
  jokers: readonly OwnedJoker[];
  limit: number;
  /** 是否可打开详情（调序/出售） */
  canAdjust: boolean;
  onOpen: (uid: number) => void;
}

/** 一张契符卡：生成图为主体，底部叠名称与售价；翻面显示牌背 */
export function JokerCardView({ joker, onClick, interactive = true }: { joker: OwnedJoker; onClick?: () => void; interactive?: boolean }) {
  const def = jokerDef(joker.id);
  if (joker.faceDown) {
    return (
      <button
        type="button"
        className="jcard facedown"
        data-testid={`joker-${joker.uid}`}
        aria-label={`${STR.faceDown}契符`}
        onClick={onClick}
        disabled={!interactive}
      >
        <img className="jart" src={ART.cardBack} alt="" />
        <span className="jtag facedown">{STR.faceDown}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      className={`jcard ${def.rarity}${joker.disabled ? ' disabled' : ''}`}
      data-testid={`joker-${joker.uid}`}
      aria-label={`${def.name}：${def.desc}`}
      onClick={onClick}
      disabled={!interactive}
    >
      <img className="jart" src={ART.joker(def.id)} alt="" data-testid={`joker-art-${joker.uid}`} loading="lazy" />
      <span className="jlabel">
        <span className="jname">{def.name}</span>
        <span className="jprice">$ {sellPrice(def)}</span>
      </span>
      {joker.disabled && <span className="jtag">{STR.disabled}</span>}
    </button>
  );
}

export function JokerRow({ jokers, limit, canAdjust, onOpen }: JokerRowProps) {
  const empties = Math.max(0, limit - jokers.length);
  return (
    <div className="joker-row" role="group" aria-label={STR.jokers} data-testid="joker-row">
      {jokers.map((j) => (
        <JokerCardView key={j.uid} joker={j} onClick={() => onOpen(j.uid)} interactive={canAdjust && !j.faceDown} />
      ))}
      {Array.from({ length: empties }, (_, i) => (
        <div key={`empty-${i}`} className="jslot" aria-label={STR.jokerEmpty}>
          {STR.jokerEmpty}
        </div>
      ))}
    </div>
  );
}
