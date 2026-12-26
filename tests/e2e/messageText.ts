// E2E 辅助：把引擎返回的结构化消息按 zh-CN 渲染（E2E 固定 locale=zh-CN）
import { renderMessage } from '../../src/i18n/message';
import type { Message } from '../../src/i18n/messageCore';

export function text(message: Message | string | null | undefined): string {
  if (message === null || message === undefined) return '';
  return typeof message === 'string' ? message : renderMessage('zh-CN', message);
}
