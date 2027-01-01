import { useEffect, useState } from 'react';
import { OPEN_HAND_LEVELS } from '../hotkeys';
import type { RunState } from '../../engine/types';
import { HANDS } from '../../content/hands';
import { baseValues } from '../../engine/scoring';
import { Modal } from './Modal';
import { useContent, useT } from '../hooks';

/** 「牌型等级」入口 + 面板：列出全部 12 个牌型的当前等级与基础筹码 × 倍率 */
export function HandLevelsButton({ run }: { run: RunState }) {
  const [open, setOpen] = useState(false);
  // 快捷键 L（无弹层、焦点不在输入 / 按钮上）打开牌型等级
  useEffect(() => {
    const onOpen = (): void => setOpen(true);
    window.addEventListener(OPEN_HAND_LEVELS, onOpen);
    return () => window.removeEventListener(OPEN_HAND_LEVELS, onOpen);
  }, []);
  const t = useT();
  const ct = useContent();
  return (
    <>
      <button type="button" className="btn btn-small" onClick={() => setOpen(true)} data-testid="hand-levels-open" aria-label={t('handLevels')}>
        {t('handLevelsButton')}
      </button>
      {open && (
        <Modal title={t('handLevels')} onClose={() => setOpen(false)} testId="hand-levels">
          <p className="small muted">{t('handLevelsHint')}</p>
          <table className="hand-levels" data-testid="hand-levels-table">
            <thead>
              <tr>
                <th>{t('handType')}</th>
                <th>{t('level')}</th>
                <th className="num">
                  {t('chips')} × {t('mult')}
                </th>
              </tr>
            </thead>
            <tbody>
              {HANDS.map((h) => {
                const level = run.handLevels[h.id];
                const v = baseValues(h.id, level, null);
                return (
                  <tr key={h.id} data-testid={`hand-level-${h.id}`}>
                    <td>{ct.label('hand', h.id)}</td>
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
