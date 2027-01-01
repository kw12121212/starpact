// 帮助弹层的分区目录（顺序即正文顺序；label 是目录与分区标题共用的文案键；navLabel 是只给目录项的短文案键——
// v0.9 按钮文字规范 B-06：手机目录项不得词内断行 / 裁切，长标题只在分区标题里用）。
// 从 HelpDialog 抽出，供帮助示例（helpExamples.ts）断言「只放在既有分区、不新增分区」。
export const SECTIONS = [
  { id: 'basics', label: 'helpBasicsTitle' },
  { id: 'hands', label: 'helpHands', navLabel: 'helpHandsNav' },
  { id: 'marks', label: 'helpMarks' },
  { id: 'sigils', label: 'helpSigilsTitle' },
  { id: 'economy', label: 'helpEconomyTitle' },
  { id: 'shortcuts', label: 'helpShortcuts' },
  { id: 'glossary', label: 'helpGlossary' },
] as const;

export type SectionId = (typeof SECTIONS)[number]['id'];
