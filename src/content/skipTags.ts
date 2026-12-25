// 星签内容表：跳过小盲注/大盲注时立即结算的 6 种效果。全部名称与文案原创。
import type { SkipTagId } from '../engine/types';

export type { SkipTagId } from '../engine/types';

export interface SkipTagDef {
  id: SkipTagId;
  name: string;
  desc: string;
}

export const SKIP_TAGS: readonly SkipTagDef[] = [
  { id: 'glean', name: '拾遗签', desc: '跳过盲注时获得 $4。' },
  { id: 'daybreak', name: '启明签', desc: '跳过盲注时随机使 1 个牌型等级 +1。' },
  { id: 'orbit-trace', name: '循轨签', desc: '跳过盲注时获得 1 张随机星轨；星仪槽已满则改为获得 $3。' },
  { id: 'oracle-heed', name: '聆谕签', desc: '跳过盲注时获得 1 张随机星谕；星仪槽已满则改为获得 $3。' },
  { id: 'mutation-drift', name: '异变签', desc: '跳过盲注时获得 1 张随机星变；星仪槽已满则改为获得 $4。' },
  { id: 'whet-card', name: '砺牌签', desc: '跳过盲注时随机 1 张无附魔的牌获得随机附魔；没有则改为获得 $3。' },
];

export const SKIP_TAG_IDS: readonly SkipTagId[] = SKIP_TAGS.map((t) => t.id);

const BY_ID = new Map<SkipTagId, SkipTagDef>(SKIP_TAGS.map((t) => [t.id, t]));

export function skipTagDef(id: SkipTagId): SkipTagDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`未知星签：${id}`);
  return def;
}

export function isSkipTagId(v: unknown): v is SkipTagId {
  return typeof v === 'string' && BY_ID.has(v as SkipTagId);
}
