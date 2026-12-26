import { useAndroidUpdater } from '../hooks';
import type { ReleaseInfo } from '../../platform/updateCheck';
import { formatText, UPDATE_ERROR_TEXTS, UPDATE_TEXTS } from '../updateTexts';

/**
 * Android 的更新动作：用户点「下载并安装」→ 原生取 SHA256SUMS.txt → 下载并校验 → 交给系统安装器。
 * 缺「安装未知应用」授权时说明并给出「继续安装」；任何失败都显示原因，「打开发布页」由外层提供。
 */
export function AndroidUpdateActions({ latest }: { latest: ReleaseInfo }) {
  const { view, controller } = useAndroidUpdater();
  const phase = view.phase;
  const canStart = phase === 'idle' || phase === 'error';

  return (
    <div className="update-actions" data-phase={phase} data-testid="update-actions">
      {canStart && (
        <button type="button" className="btn btn-primary" onClick={() => void controller.downloadAndInstall(latest)} data-testid="update-download">
          {UPDATE_TEXTS.androidDownloadInstall}
        </button>
      )}
      {phase === 'preparing' && (
        <p className="small muted" role="status" data-testid="update-download-status">
          {UPDATE_TEXTS.androidPreparing}
        </p>
      )}
      {phase === 'downloading' && (
        <>
          <div
            className="update-progress"
            role="progressbar"
            aria-label={UPDATE_TEXTS.downloading.replace(' {percent}%', '')}
            aria-valuenow={view.percent ?? 0}
            aria-valuemin={0}
            aria-valuemax={100}
            data-testid="update-progress"
          >
            <div className="update-progress-bar" style={{ width: `${view.percent ?? 0}%` }} />
          </div>
          <p className="small muted" role="status" data-testid="update-download-status">
            {formatText(UPDATE_TEXTS.downloading, { percent: view.percent ?? 0 })}
          </p>
        </>
      )}
      {phase === 'needs-permission' && (
        <>
          <p className="small" role="alert" data-testid="update-download-error">
            {UPDATE_TEXTS.androidPermissionNeeded}
          </p>
          <button type="button" className="btn btn-primary" onClick={() => void controller.install()} data-testid="update-install">
            {UPDATE_TEXTS.androidContinueInstall}
          </button>
        </>
      )}
      {phase === 'installing' && (
        <p className="small" role="status" data-testid="update-download-status">
          {UPDATE_TEXTS.androidInstalling}
        </p>
      )}
      {phase === 'error' && (
        <p className="small" role="alert" data-testid="update-download-error">
          {view.missing ? UPDATE_TEXTS.androidMissingAssets : UPDATE_ERROR_TEXTS[view.code ?? 'DOWNLOAD_FAILED']}
        </p>
      )}
    </div>
  );
}
