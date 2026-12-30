// 全局提示 Toast 的判定（v05-ux-polish-toast-feedback）：纯逻辑、无 React 依赖，组件只负责渲染。
// 普通提示（成功类）约 3 秒自动消失；错误 / 拒绝保留到玩家关闭，或对局状态因成功操作而改变时收起；
// 同一时刻只有一条（状态里只有一个 notice 槽位，同一错误不堆叠），重复设置同一条消息不重置计时与基准。
import type { Message } from '../i18n/messageCore';

/** 会自动消失的成功类提示；其余（错误 / 拒绝）保留到玩家关闭或操作成功 */
export const TRANSIENT_KEYS: ReadonlySet<string> = new Set(['skip.success', 'save.import-ok', 'save.import-ok-migrated', 'onboarding.reset-later']);
export const AUTO_DISMISS_MS = 3000;

/** 普通提示（成功类）才自动消失；错误不自动消失 */
export function isTransientNotice(message: Message | null): boolean {
  return message !== null && TRANSIENT_KEYS.has(message.key);
}

/** 一条提示的签名：同一文案 / 同一错误重复设置时视为同一条（不重置计时与对局状态基准） */
export function noticeSignature(message: Message | null): string | null {
  return message ? `${message.key}:${JSON.stringify(message.params ?? {})}` : null;
}

/** 错误提示：对局状态因成功操作改变后收起（失败的操作不会改变状态，错误保留） */
export function errorDismissesOnRunChange(message: Message | null, run: unknown, runAtShow: unknown): boolean {
  return message !== null && !isTransientNotice(message) && run !== runAtShow;
}

/** 提示的语义种类与无障碍角色 */
export function noticeRole(message: Message): { kind: 'info' | 'error'; role: 'status' | 'alert'; live: 'polite' | 'assertive' } {
  return isTransientNotice(message) ? { kind: 'info', role: 'status', live: 'polite' } : { kind: 'error', role: 'alert', live: 'assertive' };
}
