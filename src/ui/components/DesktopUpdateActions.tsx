import { useEffect } from 'react';
import { useDesktopUpdater, useI18n, useT } from '../hooks';

/**
 * 桌面端的更新动作（Electron 专用）：下载 → 进度 → 校验通过 →「重启并安装」。
 * 每一步都由用户点击触发；当前运行方式不支持应用内安装时只说明原因（发布页按钮由外层提供）。
 */
export function DesktopUpdateActions({ latestVersion }: { latestVersion: string }) {
  const { view, controller } = useDesktopUpdater();
  const t = useT();
  const { i18n } = useI18n();
  const capability = view.capability;
  const download = view.download;

  useEffect(() => {
    void controller.loadCapabilities();
  }, [controller]);

  // 能力未知（或读取失败）：不显示任何下载/安装动作，只保留发布页
  if (!capability) return null;
  if (!capability.autoInstall) {
    return (
      <p className="small muted update-unavailable-reason" data-testid="update-download-unavailable" data-code={capability.code ?? ''}>
        {i18n.error(capability.code ?? 'UNSUPPORTED')}
      </p>
    );
  }

  const retryable = download.phase === 'idle' || download.phase === 'error';
  return (
    <div className="update-actions" data-phase={download.phase} data-testid="update-actions">
      {capability.platform === 'win32' && <p className="small muted">{t('unsignedWarning')}</p>}
      {retryable && (
        <button type="button" className="btn btn-primary" onClick={() => void controller.download(latestVersion)} data-testid="update-download">
          {t('downloadUpdate')}
        </button>
      )}
      {download.phase === 'error' && download.code && (
        <p className="small" role="alert" data-testid="update-download-error">
          {i18n.error(download.code)}
        </p>
      )}
      {download.phase === 'checking' && (
        <p className="small muted" role="status" data-testid="update-download-status">
          {t('downloadChecking')}
        </p>
      )}
      {download.phase === 'downloading' && (
        <>
          <div
            className="update-progress"
            role="progressbar"
            aria-label={t('downloadingLabel')}
            aria-valuenow={download.percent ?? 0}
            aria-valuemin={0}
            aria-valuemax={100}
            data-testid="update-progress"
          >
            <div className="update-progress-bar" style={{ width: `${download.percent ?? 0}%` }} />
          </div>
          <p className="small muted" role="status" data-testid="update-download-status">
            {t('downloading', { percent: download.percent ?? 0 })}
          </p>
        </>
      )}
      {download.phase === 'downloaded' && (
        <>
          <p className="small" role="status" data-testid="update-download-status">
            {t('downloaded')}
          </p>
          <button type="button" className="btn btn-primary" onClick={() => void controller.install()} data-testid="update-install">
            {t('installUpdate')}
          </button>
        </>
      )}
      {download.phase === 'installing' && (
        <p className="small muted" role="status" data-testid="update-download-status">
          {t('installing')}
        </p>
      )}
    </div>
  );
}
