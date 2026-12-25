import { useState } from 'react';
import type { RunState } from '../../engine/types';
import { HANDS } from '../../content/hands';
import { baseValues } from '../../engine/scoring';
import { Modal } from './Modal';
import { STR } from '../strings';

/** 「牌型等级」入口 + 面板：列出全部 12 个牌型的当前等级与基础筹码 × 倍率 */
export function HandLevelsButton({ run }: { run: RunState }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-small" onClick={() => setOpen(true)} data-testid="hand-levels-open" aria-label={STR.handLevels}>
        {STR.handLevels}
      </button>
      {open && (
        <Modal title={STR.handLevels} onClose={() => setOpen(false)} testId="hand-levels">
          <p className="small muted">{STR.handLevelsHint}</p>
          <table className="hand-levels" data-testid="hand-levels-table">
            <thead>
              <tr>
                <th>{STR.handType}</th>
                <th>{STR.level}</th>
                <th className="num">
                  {STR.chips} × {STR.mult}
                </th>
              </tr>
            </thead>
            <tbody>
              {HANDS.map((h) => {
                const level = run.handLevels[h.id];
                const v = baseValues(h.id, level, null);
                return (
                  <tr key={h.id} data-testid={`hand-level-${h.id}`}>
                    <td>{h.name}</td>
                    <td className="num" data-testid={`hand-level-value-${h.id}`}>
                      Lv.{level}
                    </td>
                    <td className="num">
                      {v.chips} × {v.mult}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Modal>
      )}
    </>
  );
}
