// 更新层自己的本地缓存（与设置、对局存档相互独立）：记住上次检查发现的更新。
// 自动检查 24 小时最多一次；若不保留结果，用户没处理时更新入口会在下次启动后消失一整天。
import { isReleasePageUrl, normalizeVersion, type ReleaseInfo } from './updateCheck';
import type { SettingsBackend } from './settings';

export const UPDATE_CACHE_KEY = 'starpact:update:v1';

/** 校验缓存内容：版本、标签、更新日志、发布页缺一或非法即视为没有 */
export function parseKnownUpdate(raw: unknown): ReleaseInfo | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.tag !== 'string' || typeof p.version !== 'string' || typeof p.notes !== 'string') return null;
  const version = normalizeVersion(p.version);
  if (!version || !isReleasePageUrl(p.htmlUrl)) return null;
  const publishedAt = typeof p.publishedAt === 'string' && !Number.isNaN(Date.parse(p.publishedAt)) ? p.publishedAt : null;
  return { tag: p.tag, version, notes: p.notes, htmlUrl: p.htmlUrl, publishedAt };
}

export function loadKnownUpdate(backend: SettingsBackend | null): ReleaseInfo | null {
  try {
    const raw = backend?.getItem(UPDATE_CACHE_KEY);
    if (typeof raw !== 'string') return null;
    return parseKnownUpdate(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** 保存已知更新；传 null 表示清除（已是最新 / 已安装）。存储不可用时静默。 */
export function saveKnownUpdate(backend: SettingsBackend | null, info: ReleaseInfo | null): void {
  try {
    backend?.setItem(UPDATE_CACHE_KEY, JSON.stringify(info));
  } catch {
    // 缓存写不进去不影响游戏，也不影响本次已显示的结果
  }
}
