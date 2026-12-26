// 本地设置自 v0.4 起由 platform/settings 统一承载（增量合并写入，含更新检查开关）。
// 这里保留原有导出路径，音频相关调用方与测试无需改动导入。
export {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  loadSettings,
  patchSettings,
  type GameSettings,
  type SettingsBackend,
  type SettingsPatch,
} from '../platform/settings';
