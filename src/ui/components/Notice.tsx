import { useMessage, useT } from '../hooks';
import type { Message } from '../hooks';

/** 全局即时提示；message 为结构化消息，按当前语言渲染（切换语言立即重绘） */
export function Notice({ message, onDismiss }: { message: Message | null; onDismiss: () => void }) {
  const t = useT();
  const m = useMessage();
  if (!message) return <div className="notice-slot" />;
  const ok = message.key === 'skip.success' || message.key === 'save.import-ok' || message.key === 'save.import-ok-migrated';
  return (
    <div className={`notice${ok ? ' ok' : ''}`} role="status" data-testid="notice" data-key={message.key}>
      <span>{m(message)}</span>
      <button type="button" className="icon-btn" onClick={onDismiss} aria-label={t('closeNotice')} data-testid="notice-dismiss">
        ×
      </button>
    </div>
  );
}
