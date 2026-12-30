// 标题页「新局选项」的纯逻辑：牌组 / 难度列表、默认值、进度摘要。界面（Title.tsx）只负责渲染。
import type { DeckId, Phase, RunState, StakeId } from '../engine/types';
import { DECKS, STAKES, DEFAULT_DECK, DEFAULT_STAKE } from '../content/decks';
import { contentLabel, contentText } from '../i18n/content';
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

/** 阶段名取词器：由调用方按语言构造（标题摘要用 locale，存档码弹层用 t / ct），逻辑只写一份 */
export interface StageNameSource {
  ui(key: UiKey): string;
  bossName(id: RunState['bossId']): string;
  blindLabel(kind: 'small' | 'big'): string;
}

/**
 * 存档 / 对局进度的一句话阶段名（无 React 依赖，供标题「继续」摘要与存档码弹层的 runStageLabel 共用）：
 * 选盲阶段显示当前盲注名（小盲注 / 大盲注 / 「星蚀 · 名称」，en: Small Blind / Big Blind / Eclipse · <name>），其余按阶段。
 */
export function stageName(run: Pick<RunState, 'phase' | 'blindIndex' | 'bossId'>, src: StageNameSource): string {
  if (run.phase === 'blind-select') {
    return run.blindIndex === 2 ? `${src.ui('bossBlind')} · ${src.bossName(run.bossId)}` : src.blindLabel(run.blindIndex === 0 ? 'small' : 'big');
  }
  return src.ui(STAGE_KEY[run.phase]);
}

export function stageNameSource(locale: Locale): StageNameSource {
  return {
    ui: (key) => tr(locale, key),
    bossName: (id) => contentText(locale, 'boss', id).name,
    blindLabel: (kind) => contentLabel(locale, 'blind', kind),
  };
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
  return [anteText(run.ante, locale), stageName(run, stageNameSource(locale)), moneyText(run.money, locale), deck, stake].join(' · ');
}
