/**
 * 结算页主按钮的行为（v0.8 V8-24，修订 v05-ux-polish-settlement-recap）：
 * 按钮文案从首帧起就是「确认并进入商店」语义；逐行显示未完成时，点击只补完全部收入显示（reveal，不改金额、不入账、不离开），
 * 补完后再点才确认入账（claim）。
 */
export type CashoutPrimaryAction = 'reveal' | 'claim';

export function cashoutPrimaryAction(shownRows: number, totalRows: number): CashoutPrimaryAction {
  return shownRows >= totalRows ? 'claim' : 'reveal';
}
