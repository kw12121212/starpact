import type { OwnedConsumable } from '../../engine/types';
import { CONSUMABLE_SLOTS, consumableDef, consumableSellPrice } from '../../content/consumables';
import { ART } from '../art/images';
import { softHyphens } from '../displayText';
import { Peek } from './Peek';
import { useContent, useSeen, useT } from '../hooks';

export interface InstrumentRowProps {
  instruments: readonly OwnedConsumable[];
  /** 星仪槽上限：基础 2，星仪券后 3 */
  limit?: number;
  onOpen: (uid: number) => void;
  /** 整体不可点（如开匣中） */
  disabled?: boolean;
}

/** 2 个星仪槽常显：空槽可见；有星仪时显示图、名称、类别与售价，点按打开详情 */
export function InstrumentRow({ instruments, limit = CONSUMABLE_SLOTS, onOpen, disabled = false }: InstrumentRowProps) {
  const t = useT();
  const ct = useContent();
  const empties = Math.max(0, limit - instruments.length);
  useSeen('consumable', instruments.map((i) => i.id)); // 已见（v0.9）
  return (
    <div className={`joker-row instrument-row${instruments.length === 0 ? ' empty' : ''}`} role="group" aria-label={t('instruments')} data-testid="instrument-row">
      {instruments.map((inst) => {
        const def = consumableDef(inst.id);
        const price = consumableSellPrice(def.cost);
        const name = ct.name('consumable', inst.id);
        const label = t('instrumentAria', {
          name,
          kind: ct.label('consumableKind', def.kind),
          desc: ct.desc('consumable', inst.id),
          sell: t('sell'),
          price: t('price', { n: price }),
        });
        const card = (
          <button
            type="button"
            className="jcard instrument"
            data-testid={`instrument-${inst.uid}`}
            onClick={() => onOpen(inst.uid)}
            disabled={disabled}
            aria-label={label}
          >
            <img className="jart" src={ART.consumable(def.id)} alt="" data-testid={`instrument-art-${inst.uid}`} />
            <span className="jlabel">
              <span className="jname">{softHyphens(name)}</span>
              <span className="jprice">$ {price}</span>
            </span>
          </button>
        );
        if (disabled) return card;
        // 快览（可打开详情的星仪）：悬停 / 聚焦时显示名称、类别、效果与售价
        return (
          <Peek
            key={inst.uid}
            testId={`peek-instrument-${inst.uid}`}
            content={
              <>
                <div className="peek-title">{name}</div>
                <div className="peek-meta">{ct.label('consumableKind', def.kind)}</div>
                <div className="peek-desc">{ct.desc('consumable', inst.id)}</div>
                <div className="peek-meta">{t('withReason', { text: t('sell'), reason: t('price', { n: price }) })}</div>
              </>
            }
          >
            {card}
          </Peek>
        );
      })}
      {Array.from({ length: empties }, (_, i) => (
        <div key={`empty-${i}`} className="jslot instrument-slot" aria-label={t('instrumentEmpty')} data-testid="instrument-empty">
          {t('instrumentEmpty')}
        </div>
      ))}
    </div>
  );
}
