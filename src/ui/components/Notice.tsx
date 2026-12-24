export function Notice({ text, onDismiss }: { text: string | null; onDismiss: () => void }) {
  if (!text) return <div className="notice-slot" />;
  const ok = text.includes('成功');
  return (
    <div className={`notice${ok ? ' ok' : ''}`} role="status" data-testid="notice">
      <span>{text}</span>
      <button type="button" className="icon-btn" onClick={onDismiss} aria-label="关闭提示">
        ×
      </button>
    </div>
  );
}
