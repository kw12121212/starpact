// 更新界面的派生信息：状态行文案、是否已知有比当前更新的版本（供标题页入口与设置面板共用）
import { compareVersions } from '../platform/updateCheck';
import type { UpdateState } from '../platform/updateController';
import { formatText, UPDATE_ERROR_TEXTS, UPDATE_TEXTS } from './updateTexts';

/** 已知有比当前版本更新的正式版（检查失败不清掉已知结果，但当前版本更高时不算） */
export function hasNewerRelease(state: UpdateState): boolean {
  if (state.latest === null) return false;
  if (state.phase !== 'available' && state.phase !== 'error') return false;
  if (state.currentVersion === null) return state.phase === 'available';
  return (compareVersions(state.latest.version, state.currentVersion) ?? 0) > 0;
}

/** 设置面板的状态行：自动检查的失败不在这里报错，手动检查的失败显示中文原因 */
export function statusTextFor(state: UpdateState): string {
  switch (state.phase) {
    case 'checking':
      return UPDATE_TEXTS.checking;
    case 'up-to-date':
      return UPDATE_TEXTS.upToDate;
    case 'available':
      return state.latest ? formatText(UPDATE_TEXTS.foundVersion, { version: state.latest.version }) : UPDATE_TEXTS.notConfirmed;
    case 'error':
      return state.errorVisible && state.errorCode ? UPDATE_ERROR_TEXTS[state.errorCode] : UPDATE_TEXTS.notConfirmed;
    case 'idle':
    default:
      return UPDATE_TEXTS.neverChecked;
  }
}
