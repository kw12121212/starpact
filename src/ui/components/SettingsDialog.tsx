import { useState } from 'react';
import { DesktopUpdateActions } from './DesktopUpdateActions';
import { AndroidUpdateActions } from './AndroidUpdateActions';
import { Modal } from './Modal';
import { useUpdates } from '../hooks';
import { openReleasePage, reloadForUpdate } from '../../platform/desktopBridge';
import { summarizeNotes } from '../../platform/updateCheck';
import { hasNewerRelease, statusTextFor } from '../updateView';
import { formatText, formatTimeMs, UPDATE_TEXTS } from '../updateTexts';

/** 设置与更新面板：当前版本、自动检查开关、手动检查、更新日志与平台动作；所有控件 ≥44×44 */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { state, controller, platform } = useUpdates();
  const [pageResult, setPageResult] = useState<'none' | 'ok' | 'failed'>('none');
  const latest = state.latest;
  const available = hasNewerRelease(state);
  const checking = state.phase === 'checking';

  const openPage = async (): Promise<void> => {
    if (!latest) return;
    setPageResult((await openReleasePage(latest.htmlUrl)) ? 'ok' : 'failed');
  };

  return (
    <Modal title={UPDATE_TEXTS.settingsTitle} onClose={onClose} testId="settings-dialog">
      <div className="row-between">
        <span>{UPDATE_TEXTS.currentVersion}</span>
        <strong className="num" data-testid="settings-version">
          {state.currentVersion ?? UPDATE_TEXTS.versionUnknown}
        </strong>
      </div>
      <button
        type="button"
        className="btn btn-ghost update-toggle"
        aria-pressed={state.autoCheck}
        onClick={() => controller.setAutoCheck(!state.autoCheck)}
        data-testid="update-auto-toggle"
      >
        {state.autoCheck ? UPDATE_TEXTS.autoCheckOn : UPDATE_TEXTS.autoCheckOff}
      </button>
      <p className="small muted">{UPDATE_TEXTS.autoCheckHint}</p>
      <div className="row wrap">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void controller.checkManually()}
          disabled={checking}
          data-testid="update-check"
        >
          {checking ? UPDATE_TEXTS.checking : UPDATE_TEXTS.checkNow}
        </button>
        <span className="update-status" role="status" data-testid="update-status" data-phase={state.phase}>
          {statusTextFor(state)}
        </span>
      </div>
      {state.lastCheckedAt !== null && (
        <p className="small muted" data-testid="update-last-checked">
          {formatText(UPDATE_TEXTS.lastChecked, { time: formatTimeMs(state.lastCheckedAt) })}
        </p>
      )}

      {available && latest && (
        <section className="panel update-available" data-testid="update-available" data-version={latest.version}>
          <h3>{formatText(UPDATE_TEXTS.foundVersion, { version: latest.version })}</h3>
          <p className="small muted update-meta">
            {formatText(UPDATE_TEXTS.versionTag, { tag: latest.tag })}
            {latest.publishedAt ? ` · ${formatText(UPDATE_TEXTS.publishedAt, { time: formatTimeMs(Date.parse(latest.publishedAt)) })}` : ''}
          </p>
          <h4>{UPDATE_TEXTS.releaseNotes}</h4>
          <div className="update-notes" data-testid="update-notes">
            {summarizeNotes(latest.notes)}
          </div>
          {platform === 'electron' && <DesktopUpdateActions latestVersion={latest.version} />}
          {platform === 'android' && <AndroidUpdateActions latest={latest} />}
          <div className="row wrap">
            <button type="button" className="btn" onClick={() => void openPage()} data-testid="update-open-page">
              {UPDATE_TEXTS.openReleasePage}
            </button>
            {platform === 'web' && (
              <button type="button" className="btn btn-primary" onClick={() => reloadForUpdate(latest.version)} data-testid="update-reload">
                {UPDATE_TEXTS.reloadPage}
              </button>
            )}
          </div>
          {platform === 'web' && <p className="small muted">{UPDATE_TEXTS.reloadHint}</p>}
          {platform === 'android' && <p className="small muted">{UPDATE_TEXTS.androidHint}</p>}
          {pageResult === 'failed' && (
            <p className="small" role="alert" data-testid="update-open-page-failed">
              {formatText(UPDATE_TEXTS.openPageFailed, { url: latest.htmlUrl })}
            </p>
          )}
        </section>
      )}

      <div className="row">
        <button type="button" className="btn" onClick={onClose} data-testid="settings-close">
          {UPDATE_TEXTS.close}
        </button>
      </div>
    </Modal>
  );
}
