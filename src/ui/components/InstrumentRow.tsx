import type { OwnedConsumable } from '../../engine/types';
import { CONSUMABLE_SLOTS, consumableDef, consumableSellPrice } from '../../content/consumables';
import { ART } from '../art/images';
import { useContent, useT } from '../hooks';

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
  return (
    <div className="joker-row instrument-row" role="group" aria-label={t('instruments')} data-testid="instrument-row">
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
        return (
          <button
            type="button"
            className="jcard instrument"
            key={inst.uid}
            data-testid={`instrument-${inst.uid}`}
            onClick={() => onOpen(inst.uid)}
            disabled={disabled}
            aria-label={label}
          >
            <img className="jart" src={ART.consumable(def.id)} alt="" data-testid={`instrument-art-${inst.uid}`} loading="lazy" />
            <span className="jlabel">
              <span className="jname">{name}</span>
              <span className="jprice">$ {price}</span>
            </span>
          </button>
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
