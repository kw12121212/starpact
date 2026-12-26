// 计分明细贡献来源的简体中文标签：与 v0.3 的 label 逐字一致，作为存档兼容字段写入 lastHand；
// 界面显示用的是结构化 source 按当前语言渲染（见 i18n/message.ts 的 contributionLabel）。
import type { ContributionSource } from './types';
import { cardName } from './cards';
import { ENHANCEMENT_NAME, ENHANCEMENTS, EDITION_NAME } from './cardMods';
import { handDef } from '../content/hands';
import { jokerDef } from '../content/jokers';

export function sourceLabelZh(source: ContributionSource): string {
  if (source.kind === 'hand') return handDef(source.handType).name;
  if (source.kind === 'joker') return jokerDef(source.jokerId).name;
  let label = cardName(source);
  if (source.mod) {
    const names: Record<string, string> = ENHANCEMENTS.includes(source.mod as (typeof ENHANCEMENTS)[number]) ? ENHANCEMENT_NAME : EDITION_NAME;
    label += `\u00b7${names[source.mod]}`;
  }
  if (source.debuffed) label += '\uFF08\u7981\u7528\uFF09';
  return label;
}
