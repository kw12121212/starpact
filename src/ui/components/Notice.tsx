import { useEffect, useRef } from 'react';
import { useMessage, useT } from '../hooks';
import type { Message } from '../hooks';
import { AUTO_DISMISS_MS, errorDismissesOnRunChange, isTransientNotice, noticeRole, noticeSignature } from '../noticePolicy';

/**
 * 全局提示 Toast（v05-ux-polish-toast-feedback）：fixed 浮层，不占文档流，出现 / 消失不改变页面任何元素的几何。
 * 普通提示约 3 秒后自动消失且可手动关闭；错误保留到玩家关闭，或对局状态因成功操作而改变时收起；
 * 同一时刻只有一条（同一错误不堆叠）。避开顶栏与底部操作栏，关闭按钮 ≥44×44。
 * 判定规则在 noticePolicy.ts（纯逻辑，有单测）；这里只负责计时与渲染。
 */
export function Notice({ message, onDismiss, run }: { message: Message | null; onDismiss: () => void; run: unknown }) {
  const t = useT();
  const m = useMessage();
  const ok = isTransientNotice(message);
  const runAtShow = useRef<unknown>(run);
  const shownFor = useRef<string | null>(null);
  // 新消息到来时记下当时的对局状态；同一条消息重复设置（去重）不重置
  const signature = noticeSignature(message);
  if (signature !== shownFor.current) {
    shownFor.current = signature;
    runAtShow.current = run;
  }
  // 普通提示：约 3 秒自动消失
  useEffect(() => {
    if (!message || !ok) return;
    const id = window.setTimeout(onDismiss, AUTO_DISMISS_MS);
    return () => window.clearTimeout(id);
  }, [message, signature, ok, onDismiss]);
  // 错误：对局状态因成功操作改变后收起（失败的操作不会改变状态，错误保留）
  useEffect(() => {
    if (errorDismissesOnRunChange(message, run, runAtShow.current)) onDismiss();
  }, [run, message, ok, onDismiss]);
  if (!message) return null;
  const { kind, role, live } = noticeRole(message);
  return (
    <div className={`notice${ok ? ' ok' : ''}`} role={role} aria-live={live} data-testid="notice" data-key={message.key} data-kind={kind}>
      <span>{m(message)}</span>
      <button type="button" className="icon-btn" onClick={onDismiss} aria-label={t('closeNotice')} data-testid="notice-dismiss">
        ×
      </button>
    </div>
  );
}
