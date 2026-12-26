// 单测辅助：把引擎 / 存储层返回的结构化消息按 zh-CN 渲染成句子（测试在固定 zh-CN 下断言既有中文语义）
import { renderMessage } from '../../src/i18n/message';
import { isMessage, type Message } from '../../src/i18n/messageCore';

export function text(message: Message | string | null | undefined): string {
  if (message === null || message === undefined) return '';
  return typeof message === 'string' ? message : renderMessage('zh-CN', message);
}

/** 非对称匹配器：用于 toMatchObject 里断言结构化消息的 zh-CN 文本包含 / 等于某字符串 */
function asymmetric(test: (message: Message) => boolean, label: string) {
  return {
    $$typeof: Symbol.for('jest.asymmetricMatcher'),
    asymmetricMatch: (other: unknown) => isMessage(other) && test(other),
    toAsymmetricMatcher: () => label,
  };
}

export function messageContaining(substr: string): ReturnType<typeof asymmetric> {
  return asymmetric((m) => renderMessage('zh-CN', m).includes(substr), `MessageContaining(${JSON.stringify(substr)})`);
}

export function messageExact(expected: string): ReturnType<typeof asymmetric> {
  return asymmetric((m) => renderMessage('zh-CN', m) === expected, `MessageExact(${JSON.stringify(expected)})`);
}
