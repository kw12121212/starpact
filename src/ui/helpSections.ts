// 帮助弹层的分区目录（顺序即正文顺序；label 是目录与分区标题共用的文案键）。
// 从 HelpDialog 抽出，供帮助示例（helpExamples.ts）断言「只放在既有分区、不新增分区」。
export const SECTIONS = [
  { id: 'basics', label: 'helpBasicsTitle' },
  { id: 'hands', label: 'helpHands' },
  { id: 'marks', label: 'helpMarks' },
  { id: 'sigils', label: 'helpSigilsTitle' },
  { id: 'economy', label: 'helpEconomyTitle' },
  { id: 'shortcuts', label: 'helpShortcuts' },
  { id: 'glossary', label: 'helpGlossary' },
] as const;

export type SectionId = (typeof SECTIONS)[number]['id'];
