import { useEffect, type ReactNode } from 'react';
import { useT } from '../hooks';

export interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
}

/** 可关闭弹层：右上角关闭按钮、Esc、点击遮罩均关闭 */
export function Modal({ title, onClose, children, testId }: ModalProps) {
  const t = useT();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="overlay" onClick={onClose} data-testid={testId}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('close')} data-testid="modal-close">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
