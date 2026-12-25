import { useState } from 'react';
import type { RunState } from '../../engine/types';
import { CONSUMABLE_KIND_NAME, consumableDef, consumableSellPrice } from '../../content/consumables';
import { consumableUsableInPhase, targetError } from '../../engine/consumables';
import { activeBossId } from '../../engine/bosses';
import { ART } from '../art/images';
import { Modal } from './Modal';
import { PlayingCard } from './Card';
import { STR } from '../strings';
import type { Actions } from '../hooks';

export interface InstrumentDetailProps {
  run: RunState;
  uid: number;
  /** 外部阻断原因（计分进行中 / 开匣中等）；null 表示不阻断 */
  blockedReason: string | null;
  actions: Actions;
  onClose: () => void;
}

/** 星仪详情：图、类别、效果、售价；可使用（需要手牌目标时先进入目标选择）或出售 */
export function InstrumentDetail({ run, uid, blockedReason, actions, onClose }: InstrumentDetailProps) {
  const inst = run.instruments.find((i) => i.uid === uid);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  if (!inst) return null;
  const def = consumableDef(inst.id);
  const price = consumableSellPrice(def.cost);
  const phaseReason = consumableUsableInPhase(def, run.phase, activeBossId(run));
  const needTargets = def.targets !== null;
  const noHand = needTargets && run.hand.length === 0;
  const useBlocked = blockedReason ?? phaseReason ?? (noHand ? '当前没有手牌，无法选择目标' : null);
  const pickError = def.targets ? targetError(run, def, picked) : null;

  const use = () => {
    if (useBlocked) return;
    if (needTargets) {
      setPicked([]);
      setPicking(true);
      return;
    }
    if (actions.useInstrument(uid)) onClose();
  };
  const togglePick = (cardUid: number) => {
    if (!def.targets) return;
    setPicked((sel) => {
      if (sel.includes(cardUid)) return sel.filter((x) => x !== cardUid);
      if (sel.length >= def.targets!.max) return sel;
      return [...sel, cardUid];
    });
  };
  const confirmPick = () => {
    if (pickError) return;
    // 引擎接受才关闭；被拒时原因显示在全局提示里，界面保持以便重选
    if (actions.useInstrument(uid, picked)) {
      setPicking(false);
      onClose();
    }
  };

  return (
    <Modal title={def.name} onClose={onClose} testId="instrument-detail">
      <div className="row" style={{ gap: 14 }}>
        <img className="joker-detail-art" src={ART.consumable(def.id)} alt={def.name} />
        <div>
          <span className="rarity uncommon">{CONSUMABLE_KIND_NAME[def.kind]}</span>
          <div className="small muted">
            {STR.sell}：$ {price}
          </div>
        </div>
      </div>
      <p data-testid="instrument-desc">{def.desc}</p>
      {useBlocked && (
        <p className="small" style={{ color: 'var(--danger)' }} data-testid="instrument-use-blocked">
          {useBlocked}
        </p>
      )}
      {picking && def.targets ? (
        <div className="target-picker" data-testid="target-picker">
          <p className="small muted" data-testid="target-picker-count">
            {STR.targetPick.replace('{min}', String(def.targets.min)).replace('{max}', String(def.targets.max))}（已选 {picked.length}）
          </p>
          <div className="hand-row target-hand" role="group" aria-label={STR.targetPick}>
            {run.hand.map((c) => (
              <PlayingCard
                key={c.uid}
                card={c}
                selected={picked.includes(c.uid)}
                debuffed={false}
                forced={false}
                onClick={() => togglePick(c.uid)}
              />
            ))}
          </div>
          {pickError && picked.length > 0 && (
            <p className="small" style={{ color: 'var(--danger)' }} data-testid="target-picker-error">
              {pickError}
            </p>
          )}
          <div className="row wrap">
            <button type="button" className="btn" onClick={() => setPicking(false)} data-testid="target-cancel">
              {STR.cancel}
            </button>
            <button type="button" className="btn btn-primary" onClick={confirmPick} disabled={pickError !== null} data-testid="target-confirm">
              {STR.confirm}
            </button>
          </div>
        </div>
      ) : (
        <div className="row wrap">
          <button type="button" className="btn btn-primary" onClick={use} disabled={useBlocked !== null} data-testid="instrument-use">
            {STR.use}
          </button>
          <button type="button" className="btn btn-danger" onClick={() => actions.sellInstrument(uid)} data-testid={`instrument-sell-${uid}`}>
            {STR.sell}（$ {price}）
          </button>
        </div>
      )}
    </Modal>
  );
}
