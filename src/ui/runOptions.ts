// 标题页「新局选项」的纯逻辑：牌组 / 难度列表、默认值、进度摘要。界面（Title.tsx）只负责渲染。
import type { DeckId, Phase, RunState, StakeId } from '../engine/types';
import { DECKS, STAKES, DEFAULT_DECK, DEFAULT_STAKE } from '../content/decks';
import { contentText } from '../i18n/content';
import type { Locale } from '../i18n/types';
import { UI_TEXTS } from '../i18n/uiTexts';

export interface RunOptions {
  deckId: DeckId;
  stakeId: StakeId;
}

export const DEFAULT_RUN_OPTIONS: RunOptions = { deckId: DEFAULT_DECK, stakeId: DEFAULT_STAKE };

export function normalizeRunOptions(v: Partial<RunOptions> | undefined): RunOptions {
  const deckId = v?.deckId && DECKS.some((d) => d.id === v.deckId) ? v.deckId : DEFAULT_DECK;
  const stakeId = v?.stakeId && STAKES.some((s) => s.id === v.stakeId) ? v.stakeId : DEFAULT_STAKE;
  return { deckId, stakeId };
}

/** 选项行：id、名称、说明（按语言） */
export interface OptionRow {
  id: string;
  name: string;
  desc: string;
}

export function deckRows(locale: Locale): OptionRow[] {
  return DECKS.map((d) => ({ id: d.id, ...contentText(locale, 'deck', d.id) }));
}

export function stakeRows(locale: Locale): OptionRow[] {
  return STAKES.map((s) => ({ id: s.id, ...contentText(locale, 'stake', s.id) }));
}

type UiKey = keyof (typeof UI_TEXTS)['zh-CN'];

const STAGE_KEY: Record<Phase, UiKey> = {
  'blind-select': 'chooseBlind',
  round: 'phaseRound',
  cashout: 'cashout',
  shop: 'shop',
  pack: 'phasePack',
  victory: 'victory',
  defeat: 'defeat',
};

function tr(locale: Locale, key: UiKey): string {
  return (UI_TEXTS[locale] ?? UI_TEXTS['zh-CN'])[key] ?? key;
}

/** 标题摘要的底注文本：沿用旧格式「底注 n」（无尽 9+ 同样只显示数字，不会出现「9 / 8」） */
export function anteText(ante: number, locale: Locale): string {
  return `${tr(locale, 'ante')} ${ante}`;
}

export function moneyText(n: number, locale: Locale): string {
  return tr(locale, 'price').replace('{n}', String(n));
}

/**
 * 标题页「继续」按钮下的进度摘要：底注 · 阶段 · 星币 · 牌组 · 难度（按当前语言，全部来自字典 / 内容表）。
 */
export function runSummaryLine(run: RunState, locale: Locale): string {
  const deck = contentText(locale, 'deck', run.deckId).name;
  const stake = contentText(locale, 'stake', run.stakeId).name;
  return [anteText(run.ante, locale), tr(locale, STAGE_KEY[run.phase]), moneyText(run.money, locale), deck, stake].join(' · ');
}
