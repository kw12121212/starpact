import type { OwnedJoker } from '../../engine/types';
import { jokerDef, sellPrice } from '../../content/jokers';
import { Glyph } from '../art/Glyphs';
import { CardBackPattern } from '../art/CardBack';
import { STR } from '../strings';

export interface JokerRowProps {
  jokers: readonly OwnedJoker[];
  limit: number;
  /** 是否可打开详情（调序/出售） */
  canAdjust: boolean;
  onOpen: (uid: number) => void;
}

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
        <CardBackPattern id={`jb-${joker.uid}`} />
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
      <Glyph name={def.glyph} className="glyph" />
      <span className="jname">{def.name}</span>
      <span className="jprice">$ {sellPrice(def)}</span>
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
