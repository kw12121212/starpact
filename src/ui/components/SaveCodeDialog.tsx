import { useState } from 'react';
import type { RunState } from '../../engine/types';
import { Modal } from './Modal';
import { blindName } from './Info';
import { useContent, useT } from '../hooks';

/** 提交导入的结果：无效 → {ok:false}；有活动存档且待导入码有效 → pending（弹层内二次确认）；否则已直接导入 */
export type ImportOutcome = { ok: false } | { ok: true; pending: { current: RunState; incoming: RunState } | null };

export interface SaveCodeDialogProps {
  mode: 'export' | 'import';
  code: string | null;
  onClose: () => void;
  onImport: (text: string) => ImportOutcome;
  /** 二次确认后真正执行导入（v05-ux-polish：覆盖活动存档前先核对两边进度） */
  onConfirmImport?: (text: string) => boolean;
}

/** 存档进度的一句话阶段：选盲显示当前盲注名，其余按阶段 */
export function runStageLabel(run: RunState, t: ReturnType<typeof useT>, ct: ReturnType<typeof useContent>): string {
  switch (run.phase) {
    case 'blind-select':
      return blindName(run, t, ct);
    case 'round':
      return t('phaseRound');
    case 'cashout':
      return t('cashout');
    case 'shop':
      return t('shop');
    case 'pack':
      return t('phasePack');
    case 'victory':
      return t('victory');
    case 'defeat':
      return t('defeat');
  }
}

/** 一份存档的进度摘要：底注、阶段、星币 */
function SaveSummary({ run, label, side }: { run: RunState; label: string; side: 'current' | 'incoming' }) {
  const t = useT();
  const ct = useContent();
  return (
    <div className="import-summary" data-testid={`import-${side}`}>
      <strong>{label}</strong>
      <dl className="kv">
        <dt>{t('ante')}</dt>
        <dd className="num" data-testid={`import-${side}-ante`}>
          {run.ante}
        </dd>
        <dt>{t('stage')}</dt>
        <dd data-testid={`import-${side}-phase`}>{runStageLabel(run, t, ct)}</dd>
        <dt>{t('money')}</dt>
        <dd className="num" data-testid={`import-${side}-money`}>
          ${run.money}
        </dd>
      </dl>
    </div>
  );
}

/** 存档码导出/导入弹层；导入会覆盖活动存档时先在同一弹层内二次确认（取消回到输入态，文本不丢） */
export function SaveCodeDialog({ mode, code, onClose, onImport, onConfirmImport }: SaveCodeDialogProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [overwriting, setOverwriting] = useState<{ current: RunState; incoming: RunState } | null>(null);
  const t = useT();

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const el = document.getElementById('save-code-text') as HTMLTextAreaElement | null;
      el?.select();
      document.execCommand?.('copy');
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Modal title={mode === 'export' ? t('exportTitle') : t('importTitle')} onClose={onClose} testId="save-code-dialog">
      {mode === 'export' ? (
        <>
          <p className="small muted">{t('exportHint')}</p>
          <textarea
            id="save-code-text"
            className="textarea"
            readOnly
            value={code ?? ''}
            data-testid="save-code-text"
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={copy} data-testid="copy-save-code">
              {copied ? t('copied') : t('copy')}
            </button>
          </div>
        </>
      ) : overwriting ? (
        // 覆盖活动存档前：两边底注 / 阶段 / 星币并排；取消不改存档，回到输入态
        <div data-testid="import-overwrite-confirm">
          <p>{t('importOverwriteBody')}</p>
          <div className="import-compare">
            <SaveSummary run={overwriting.current} label={t('importCurrent')} side="current" />
            <SaveSummary run={overwriting.incoming} label={t('importIncoming')} side="incoming" />
          </div>
          <div className="row wrap">
            <button type="button" className="btn" onClick={() => setOverwriting(null)} data-testid="import-overwrite-cancel">
              {t('cancel')}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setOverwriting(null);
                if (onConfirmImport ? onConfirmImport(text) : false) onClose();
                else setError(t('invalidSaveCode'));
              }}
              data-testid="import-overwrite-confirm-button"
            >
              {t('importOverwriteConfirm')}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="small muted">{t('importHint')}</p>
          <textarea
            className="textarea"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            placeholder={t('importPlaceholder')}
            data-testid="import-code-text"
          />
          {error && (
            <p className="small" role="alert" style={{ color: 'var(--danger)' }}>
              {error}
            </p>
          )}
          <div className="row">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!text.trim()}
              onClick={() => {
                const outcome = onImport(text);
                if (!outcome.ok) setError(t('invalidSaveCode'));
                else if (outcome.pending) setOverwriting(outcome.pending);
                else onClose();
              }}
              data-testid="do-import"
            >
              {t('importConfirm')}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
