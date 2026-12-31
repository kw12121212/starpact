// 帮助 worked examples（老板 2026-12-30 追加：帮助不够详细、星契要用实例解释）。
// 数据驱动：每条示例给出「局面 / 手牌 → 步骤 → 结果」的输入与期望值；文案走 i18n（helpEx.<id>.*），
// 数字由 tests/unit/helpExamples.test.ts 用引擎真实函数（scoreHand / targetScore / 组合函数）复算断言。
// 只放在既有帮助分区（sigils / basics），不新增分区；只展示现有内容与规则。
import type { BossId, JokerId } from '../engine/types';
import type { SectionId } from './helpSections';
import type { UiKey } from '../i18n/uiTexts';

export type HelpExampleKind = 'sigil' | 'order' | 'eclipse' | 'instrument' | 'mechanic';

export interface HelpExample {
  id: string;
  kind: HelpExampleKind;
  /** 所在帮助分区 */
  section: SectionId;
  /** 手牌记号（引擎 helpers 同款：5c 5d 3s 2h）；非计分示例可空串 */
  played: string;
  /** 留牌（未打出） */
  held?: string;
  /** 持有契符（按顺序） */
  jokers?: readonly JokerId[];
  /** 星蚀 */
  bossId?: BossId;
  /** 剩余弃牌（默认 3） */
  discardsLeft?: number;
  /** 引擎复算出的期望（单测断言与文案渲染共用） */
  expect: { chips?: number; mult?: number; score?: number; money?: number; discards?: number; small?: number; big?: number };
  /** 本条示例的文案键（zh-CN / en 同键集合） */
  i18nKeys: readonly UiKey[];
}

const keys = (id: string): readonly UiKey[] =>
  ([`helpEx.${id}.title`, `helpEx.${id}.setup`, `helpEx.${id}.steps`, `helpEx.${id}.result`] as unknown) as readonly UiKey[];

export const HELP_EXAMPLES: readonly HelpExample[] = [
  // —— 契符（星契卡）分区 ——
  {
    id: 'sigil-stardust-pair',
    kind: 'sigil',
    section: 'sigils',
    played: '5c 5d',
    held: '3s 2h Kc',
    jokers: ['stardust'],
    expect: { chips: 20, mult: 6, score: 120 },
    i18nKeys: keys('sigil-stardust-pair'),
  },
  {
    id: 'sigil-crown-held-king',
    kind: 'sigil',
    section: 'sigils',
    played: '5c 5d',
    held: 'Ks 3s 9h',
    jokers: ['crown'],
    expect: { chips: 20, mult: 3, score: 60 },
    i18nKeys: keys('sigil-crown-held-king'),
  },
  // v0.9 新增内容示例：元辰（每张计分的 A +35 筹码）——高牌只计 A♠：5 + 11 + 35 = 51 × 1
  {
    id: 'sigil-zenith-ace',
    kind: 'sigil',
    section: 'sigils',
    played: 'As 9d 7c 5h 3c',
    jokers: ['zenith'],
    expect: { chips: 51, mult: 1, score: 51 },
    i18nKeys: keys('sigil-zenith-ace'),
  },
  // —— 核心循环与计分分区 ——
  {
    id: 'order-basic',
    kind: 'order',
    section: 'basics',
    played: '5c 5d',
    held: '3s 2h Kc',
    jokers: ['gravel', 'stardust'],
    expect: { chips: 70, mult: 6, score: 420 },
    i18nKeys: keys('order-basic'),
  },
  {
    id: 'eclipse-mind-read',
    kind: 'eclipse',
    section: 'basics',
    played: '5c 5d 3s 2h 7c',
    held: 'Kc 9s 7h 2c',
    bossId: 'mind-read',
    expect: { chips: 20, mult: 2, score: 40 },
    i18nKeys: keys('eclipse-mind-read'),
  },
  {
    id: 'eclipse-crystal-etch',
    kind: 'eclipse',
    section: 'basics',
    played: '5c 5d',
    held: '3s 2h Kc',
    bossId: 'crystal-etch',
    expect: { chips: 15, mult: 1, score: 15 },
    i18nKeys: keys('eclipse-crystal-etch'),
  },
  // v0.9 新增内容示例：墨蚀（黑桃与梅花禁用）——5♣ 被禁用不计分、5♦ +5 → 15 × 2 = 30
  {
    id: 'eclipse-ink-eclipse',
    kind: 'eclipse',
    section: 'basics',
    played: '5c 5d 3s 2h',
    bossId: 'ink-eclipse',
    expect: { chips: 15, mult: 2, score: 30 },
    i18nKeys: keys('eclipse-ink-eclipse'),
  },
  {
    id: 'instrument-forge-star',
    kind: 'instrument',
    section: 'basics',
    played: '5c',
    held: '3s 2h',
    // 铸星给 5♣ 施加炽核后，该牌计分 +30 筹码：高牌基础 5 + 5 + 30 = 40 × 1
    expect: { chips: 40, mult: 1, score: 40 },
    i18nKeys: keys('instrument-forge-star'),
  },
  {
    id: 'instrument-star-fall',
    kind: 'instrument',
    section: 'basics',
    played: '',
    expect: { money: 3 },
    i18nKeys: keys('instrument-star-fall'),
  },
  {
    id: 'mechanic-headstart',
    kind: 'mechanic',
    section: 'basics',
    played: '',
    expect: { money: 8 },
    i18nKeys: keys('mechanic-headstart'),
  },
  {
    id: 'mechanic-long-night',
    kind: 'mechanic',
    section: 'basics',
    played: '',
    expect: { discards: 2 },
    i18nKeys: keys('mechanic-long-night'),
  },
  {
    id: 'mechanic-ante-9',
    kind: 'mechanic',
    section: 'basics',
    played: '',
    expect: { small: 100000, big: 150000 },
    i18nKeys: keys('mechanic-ante-9'),
  },
];

export const examplesFor = (section: SectionId): HelpExample[] => HELP_EXAMPLES.filter((e) => e.section === section);
