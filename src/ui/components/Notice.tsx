import { useT } from '../hooks';

export function Notice({ text, onDismiss }: { text: string | null; onDismiss: () => void }) {
  const t = useT();
  if (!text) return <div className="notice-slot" />;
  const ok = text.includes('成功');
  return (
    <div className={`notice${ok ? ' ok' : ''}`} role="status" data-testid="notice">
      <span>{text}</span>
      <button type="button" className="icon-btn" onClick={onDismiss} aria-label={t('closeNotice')}>
        ×
      </button>
    </div>
  );
}
