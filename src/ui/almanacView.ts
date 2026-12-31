// 图鉴 / 统计弹层的纯展示逻辑（v0.9）：把 Almanac 快照变成按语言排好的行，界面（AlmanacDialog）只负责渲染。
// 图鉴只显示已见条目（名称 / 说明按内容表顺序），未见过条目只贡献总数——这里不会、也不能列出它们。
import { seenCounts, topJokers, type Almanac, type RecentRun, type SeenKind } from '../engine/almanac';
import { contentText } from '../i18n/content';
import type { Locale } from '../i18n/types';
import { UI_TEXTS } from '../i18n/uiTexts';

export type { SeenKind };

export const ALMANAC_KIND_ORDER: readonly SeenKind[] = ['joker', 'consumable', 'boss', 'deck', 'stake'];

export interface SeenRow {
  id: string;
  name: string;
  desc: string;
}

export interface SeenSectionView {
  kind: SeenKind;
  seen: number;
  total: number;
  rows: SeenRow[];
}

export interface TopJokerRow {
  id: string;
  name: string;
  count: number;
}

export interface RecentRunRow {
  key: string;
  won: boolean;
  /** 供 data-won 与样式 */
  result: string;
  line: string;
}

export interface AlmanacView {
  wins: number;
  highestAnte: number;
  highestEndless: number;
  top: TopJokerRow[];
  recent: RecentRunRow[];
  sections: SeenSectionView[];
}

/** 五类已见：只含已见条目，按内容表顺序（Almanac.seen 已按内容表顺序存放） */
export function seenSections(data: Almanac, locale: Locale): SeenSectionView[] {
  const counts = seenCounts(data);
  return ALMANAC_KIND_ORDER.map((kind) => {
    const [seen, total] = counts[kind];
    return {
      kind,
      seen,
      total,
      rows: data.seen[kind].map((id) => {
        const text = contentText(locale, kind, id);
        return { id, name: text.name, desc: text.desc };
      }),
    };
  });
}

/** 常用契符前 5：计数降序、并列按内容表顺序（topJokers 已排好） */
export function topJokerRows(data: Almanac, locale: Locale): TopJokerRow[] {
  return topJokers(data).map((id) => ({ id, name: contentText(locale, 'joker', id).name, count: data.jokerSettlements[id] ?? 0 }));
}

function formatNumber(n: number, locale: Locale): string {
  // 两种语言都用千分位；与引擎既有分数格式一致（分数展示用 toLocaleString）
  return n.toLocaleString(locale === 'en' ? 'en-US' : 'zh-CN');
}

/** 最近几局：每条一行（牌组 · 难度 · 种子 · 到达底注 · 击败盲注数 · 最佳单手），新在前 */
export function recentRunRows(runs: readonly RecentRun[], locale: Locale): RecentRunRow[] {
  const t = UI_TEXTS[locale];
  return runs.map((r, i) => ({
    key: `${r.seed}-${r.won ? 'w' : 'l'}-${i}`,
    won: r.won,
    result: r.won ? t.almResultWon : t.almResultLost,
    // 用函数 replacer：种子 / 名称里若含 $& $1 之类不会被当成替换模式（与 src/i18n/uiTexts 同一写法）
    line: t.almRecentLine.replace(/\{(\w+)\}/g, (m, key: string) => {
      const params: Record<string, string> = {
        deck: contentText(locale, 'deck', r.deckId).name,
        stake: contentText(locale, 'stake', r.stakeId).name,
        seed: r.seed,
        ante: String(r.ante),
        blinds: String(r.blindsBeaten),
        best: formatNumber(r.bestHandScore, locale),
      };
      return key in params ? params[key]! : m;
    }),
  }));
}

/** 整个弹层的展示数据（按语言） */
export function almanacView(data: Almanac, locale: Locale): AlmanacView {
  return {
    wins: data.wins,
    highestAnte: data.highestAnte,
    highestEndless: data.highestEndless,
    top: topJokerRows(data, locale),
    recent: recentRunRows(data.recentRuns, locale),
    sections: seenSections(data, locale),
  };
}
