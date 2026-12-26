// 结构化消息的渲染：按当前语言把 { key, params } 变成句子（嵌套消息、内容引用、枚举名称、牌名都会就地本地化）。
// 只有界面层与测试依赖这里；引擎 / 状态 / 存储层只依赖 messageCore.ts。
import type { Locale } from './types';
import { MESSAGE_ZH, type MessageKey } from './messageTexts.zh-CN';
import { MESSAGE_EN, legacyDetailEn } from './messageTexts.en';
import { cardLabel, contentLabel, contentText } from './content';
import { formatText } from './uiTexts';
import { isMessage, type Message, type MessageParam } from './messageCore';
import type { ScoreContribution } from '../engine/types';
import { ENHANCEMENTS } from '../engine/cardMods';

export type { Message, MessageParam, MessageKey };

export const MESSAGE_TEXTS: Record<Locale, Record<MessageKey, string>> = { 'zh-CN': MESSAGE_ZH, en: MESSAGE_EN };

const CJK = /[\u4e00-\u9fff]/;

/** 把一个参数值变成当前语言的文字 */
export function renderParam(locale: Locale, value: MessageParam): string {
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    // 冻结的 v1 校验器（saveLegacy.ts）仍返回中文细节：英文界面下查表翻译，未收录的原样显示
    return locale === 'en' && CJK.test(value) ? legacyDetailEn(value) : value;
  }
  if (isMessage(value)) return renderMessage(locale, value);
  switch (value.kind) {
    case 'content':
      return contentText(locale, value.content, value.id).name;
    case 'label':
      return contentLabel(locale, value.map, value.id);
    case 'card':
      return cardLabel(locale, value);
  }
}

export function renderMessage(locale: Locale, message: Message): string {
  const table = MESSAGE_TEXTS[locale] ?? MESSAGE_TEXTS['zh-CN'];
  const template = table[message.key] ?? MESSAGE_TEXTS['zh-CN'][message.key] ?? message.key;
  if (!message.params) return template;
  const vars: Record<string, string> = {};
  for (const [name, value] of Object.entries(message.params)) vars[name] = renderParam(locale, value);
  return formatText(template, vars);
}

/** 计分明细一条贡献的文字：新存档带结构化 source（按语言渲染）；旧存档只有 zh 的 label，原样显示 */
export function contributionLabel(locale: Locale, c: ScoreContribution): string {
  const s = c.source;
  if (!s) return c.label;
  if (s.kind === 'hand') return contentLabel(locale, 'hand', s.handType);
  if (s.kind === 'joker') return contentText(locale, 'joker', s.jokerId).name;
  let label = cardLabel(locale, s);
  if (s.mod) {
    const map = ENHANCEMENTS.includes(s.mod as (typeof ENHANCEMENTS)[number]) ? 'enhancement' : 'edition';
    label += locale === 'en' ? ` \u00b7 ${contentLabel(locale, map, s.mod)}` : `\u00b7${contentLabel(locale, map, s.mod)}`;
  }
  if (s.debuffed) label += locale === 'en' ? ' (Debuffed)' : '\uFF08\u7981\u7528\uFF09';
  return label;
}

/** 这条贡献是否是被禁用的牌（用于样式）；兼容只有 label 的旧存档 */
export function isDebuffedContribution(c: ScoreContribution): boolean {
  const s = c.source;
  if (s) return s.kind === 'card' && s.debuffed;
  return c.label.includes('\u7981\u7528');
}
