// 结构化消息的核心类型与构造器（无任何运行时依赖，引擎 / 状态 / 存储层只依赖这里）。
// 引擎纯函数不读全局 locale：只产出 { key, params }，由界面层（message.ts 的 renderMessage）按当前语言渲染。
import type { ContentKind, LabelMap } from './content';
import type { MessageKey } from './messageTexts.zh-CN';
import type { Card } from '../engine/types';

/** 引用一条内容的名称 / 描述（契符、星仪、星蚀、星券、星签） */
export interface ContentRef {
  kind: 'content';
  content: ContentKind;
  id: string;
}

/** 引用一个枚举名称（牌型、附魔、星印、花色…） */
export interface LabelRef {
  kind: 'label';
  map: LabelMap;
  id: string;
}

/** 引用一张牌的文字名 */
export interface CardRef {
  kind: 'card';
  rank: Card['rank'];
  suit: Card['suit'];
}

export type MessageParam = string | number | Message | ContentRef | LabelRef | CardRef;

export interface Message {
  key: MessageKey;
  params?: Record<string, MessageParam>;
}

/** 构造一条结构化消息 */
export function msg(key: MessageKey, params?: Record<string, MessageParam>): Message {
  return params ? { key, params } : { key };
}

export function isMessage(value: unknown): value is Message {
  return typeof value === 'object' && value !== null && typeof (value as Message).key === 'string';
}

/** 内容引用的快捷构造 */
export const contentRef = (content: ContentKind, id: string): ContentRef => ({ kind: 'content', content, id });
export const labelRef = (map: LabelMap, id: string): LabelRef => ({ kind: 'label', map, id });
export const cardRef = (card: Pick<Card, 'rank' | 'suit'>): CardRef => ({ kind: 'card', rank: card.rank, suit: card.suit });
