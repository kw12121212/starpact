import { useState } from 'react';
import { Modal } from './Modal';
import { useT } from '../hooks';

export interface SaveCodeDialogProps {
  mode: 'export' | 'import';
  code: string | null;
  onClose: () => void;
  onImport: (text: string) => boolean;
}

/** 存档码导出/导入弹层 */
export function SaveCodeDialog({ mode, code, onClose, onImport }: SaveCodeDialogProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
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
                if (!onImport(text)) setError(t('invalidSaveCode'));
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
