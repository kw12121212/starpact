/**
 * 局内菜单里「保存提示 / 导出存档码」是否有效（v0.8 V8-10，修订 v05-in-run-menu）：
 * 失败停留时活动存档已清理，没有可导出 / 可继续的进度；进行中与胜利停留（存档保留到玩家选择）都有效。
 */
export function runMenuSaveActive(phase: string): boolean {
  return phase !== 'defeat';
}
