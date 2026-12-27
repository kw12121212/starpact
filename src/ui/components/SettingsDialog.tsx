import { useState, useSyncExternalStore } from 'react';
import { DesktopUpdateActions } from './DesktopUpdateActions';
import { AndroidUpdateActions } from './AndroidUpdateActions';
import { Modal, useModalClose } from './Modal';
import { SpeakerIcon } from './SpeakerIcon';
import { useAudio, useAudioMix } from '../hooks';
import { useI18n, useT, useUpdates } from '../hooks';
import { getMotionPrefs, setMotionPrefs, subscribeMotionPrefs } from '../../platform/motionPrefs';
import type { ReducedMotion, ScoreSpeed } from '../../platform/settings';
import { useReducedMotion, useScoreSpeed } from '../useMotionPrefs';
import { openReleasePage, reloadForUpdate } from '../../platform/desktopBridge';
import { summarizeNotes } from '../../platform/updateCheck';
import { hasNewerRelease, statusTextFor } from '../updateView';
import { LOCALES, LOCALE_LABEL } from '../../i18n/types';

/** 设置与更新面板：语言、当前版本、自动检查开关、手动检查、更新日志与平台动作；所有控件 ≥44×44 */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { mix, setMix } = useAudioMix();
  const { muted, toggleMute } = useAudio();
  const { state, controller, platform } = useUpdates();
  const t = useT();
  const { i18n } = useI18n();
  const [pageResult, setPageResult] = useState<'none' | 'ok' | 'failed'>('none');
  const scoreSpeed = useScoreSpeed();
  const reducedMotionPref = useSyncExternalStore(subscribeMotionPrefs, () => getMotionPrefs().reducedMotion);
  const systemReduced = useReducedMotion();
  const latest = state.latest;
  const available = hasNewerRelease(state);
  const checking = state.phase === 'checking';

  const openPage = async (): Promise<void> => {
    if (!latest) return;
    setPageResult((await openReleasePage(latest.htmlUrl)) ? 'ok' : 'failed');
  };

  return (
    <Modal title={t('settingsTitle')} onClose={onClose} testId="settings-dialog">
      <div className="row-between settings-row">
        <label htmlFor="language-select">{t('languageLabel')}</label>
        <select
          id="language-select"
          className="input settings-select language-select"
          value={i18n.getLocale()}
          onChange={(e) => i18n.setLocale(e.target.value as (typeof LOCALES)[number])}
          data-testid="language-select"
          data-following-system={i18n.isFollowingSystem() ? 'true' : 'false'}
        >
          {LOCALES.map((locale) => (
            <option key={locale} value={locale}>
              {LOCALE_LABEL[locale]}
            </option>
          ))}
        </select>
      </div>
      <p className="small muted">{t('languageHint')}</p>
      <div className="row-between settings-row">
        <label htmlFor="score-speed-select">{t('scoreSpeedLabel')}</label>
        <select
          id="score-speed-select"
          className="input settings-select"
          value={scoreSpeed}
          onChange={(e) => setMotionPrefs({ scoreSpeed: Number(e.target.value) as ScoreSpeed })}
          data-testid="score-speed-select"
        >
          <option value={1}>{t('speed1x')}</option>
          <option value={2}>{t('speed2x')}</option>
          <option value={4}>{t('speed4x')}</option>
        </select>
      </div>
      <p className="small muted">{t('scoreSpeedHint')}</p>
      <div className="row-between settings-row">
        <label htmlFor="reduced-motion-select">{t('reducedMotionLabel')}</label>
        <select
          id="reduced-motion-select"
          className="input settings-select"
          value={reducedMotionPref}
          onChange={(e) => setMotionPrefs({ reducedMotion: e.target.value as ReducedMotion })}
          data-testid="reduced-motion-select"
          data-effective={systemReduced ? 'reduced' : 'full'}
        >
          <option value="system">{t('reducedMotionSystem')}</option>
          <option value="on">{t('reducedMotionOn')}</option>
          <option value="off">{t('reducedMotionOff')}</option>
        </select>
      </div>
      <p className="small muted">{t('reducedMotionHint')}</p>
      <section className="audio-settings" data-testid="audio-settings">
        <h3>{t('audioSection')}</h3>
        {/* 总静音：弹层打开时顶栏开关被遮罩盖住，这里必须也能静音 */}
        <div className="row-between audio-row" data-testid="audio-mute-row">
          <span id="mute-all-label" className="audio-label">
            <SpeakerIcon muted={muted} />
            {t('muteAll')}
          </span>
          <button
            type="button"
            className="btn btn-small"
            aria-pressed={muted}
            aria-labelledby="mute-all-label"
            onClick={toggleMute}
            data-testid="mute-all-toggle"
          >
            {muted ? t('audioOn') : t('audioOff')}
          </button>
        </div>
        <AudioRow
          id="bgm"
          label={t('bgm')}
          volumeLabel={t('bgmVolume')}
          on={mix.bgmOn}
          volume={mix.bgmVolume}
          testId="bgm"
          onToggle={() => setMix({ bgmOn: !mix.bgmOn })}
          onVolume={(v) => setMix({ bgmVolume: v })}
        />
        <AudioRow
          id="sfx"
          label={t('sfxLabel')}
          volumeLabel={t('sfxVolume')}
          on={mix.sfxOn}
          volume={mix.sfxVolume}
          testId="sfx"
          onToggle={() => setMix({ sfxOn: !mix.sfxOn })}
          onVolume={(v) => setMix({ sfxVolume: v })}
        />
        <p className="small muted">{t('audioHint')}</p>
      </section>
      <div className="row-between">
        <span>{t('currentVersion')}</span>
        <strong className="num" data-testid="settings-version">
          {state.currentVersion ?? t('versionUnknown')}
        </strong>
      </div>
      <button
        type="button"
        className="btn btn-ghost update-toggle"
        aria-pressed={state.autoCheck}
        onClick={() => controller.setAutoCheck(!state.autoCheck)}
        data-testid="update-auto-toggle"
      >
        {state.autoCheck ? t('autoCheckOn') : t('autoCheckOff')}
      </button>
      <p className="small muted">{t('autoCheckHint')}</p>
      <div className="row wrap">
        <button
          type="button"
          className="btn"
          onClick={() => void controller.checkManually()}
          disabled={checking}
          data-testid="update-check"
        >
          {checking ? t('checking') : t('checkNow')}
        </button>
        <span className="update-status" role="status" data-testid="update-status" data-phase={state.phase}>
          {statusTextFor(state, t, i18n.error)}
        </span>
      </div>
      {state.lastCheckedAt !== null && (
        <p className="small muted" data-testid="update-last-checked">
          {t('lastChecked', { time: i18n.formatTime(state.lastCheckedAt) })}
        </p>
      )}

      {available && latest && (
        <section className="panel update-available" data-testid="update-available" data-version={latest.version}>
          <h3>{t('foundVersion', { version: latest.version })}</h3>
          <p className="small muted update-meta">
            {t('versionTag', { tag: latest.tag })}
            {latest.publishedAt ? ` · ${t('publishedAt', { time: i18n.formatTime(Date.parse(latest.publishedAt)) })}` : ''}
          </p>
          <h4>{t('releaseNotes')}</h4>
          <div className="update-notes" data-testid="update-notes">
            {summarizeNotes(latest.notes)}
          </div>
          {platform === 'electron' && <DesktopUpdateActions latestVersion={latest.version} />}
          {platform === 'android' && <AndroidUpdateActions latest={latest} />}
          <div className="row wrap">
            <button type="button" className="btn" onClick={() => void openPage()} data-testid="update-open-page">
              {t('openReleasePage')}
            </button>
            {platform === 'web' && (
              <button type="button" className="btn btn-primary" onClick={() => reloadForUpdate(latest.version)} data-testid="update-reload">
                {t('reloadPage')}
              </button>
            )}
          </div>
          {platform === 'web' && <p className="small muted">{t('reloadHint')}</p>}
          {platform === 'android' && <p className="small muted">{t('androidHint')}</p>}
          {pageResult === 'failed' && (
            <p className="small" role="alert" data-testid="update-open-page-failed">
              {t('openPageFailed', { url: latest.htmlUrl })}
            </p>
          )}
        </section>
      )}

      <SettingsCloseRow onClose={onClose} />
    </Modal>
  );
}

/** 音频行：图标 + 单行标签 | 开关按钮 + 音量滑杆（滑杆不沿用 .input 全宽） */
function AudioRow(props: {
  id: string;
  label: string;
  volumeLabel: string;
  on: boolean;
  volume: number;
  testId: string;
  onToggle: () => void;
  onVolume: (v: number) => void;
}) {
  const t = useT();
  const labelId = `${props.id}-label`;
  return (
    <div className="row-between audio-row" data-testid={`audio-${props.testId}-row`}>
      <span id={labelId} className="audio-label">
        <SpeakerIcon muted={!props.on} />
        {props.label}
      </span>
      <div className="audio-controls">
        <button
          type="button"
          className="btn btn-small"
          aria-pressed={props.on}
          aria-labelledby={labelId}
          onClick={props.onToggle}
          data-testid={`${props.testId}-toggle`}
        >
          {props.on ? t('audioOn') : t('audioOff')}
        </button>
        <input
          type="range"
          className="audio-range"
          min={0}
          max={1}
          step={0.1}
          value={props.volume}
          disabled={!props.on}
          aria-label={props.volumeLabel}
          onChange={(e) => props.onVolume(Number(e.target.value))}
          data-testid={`${props.testId}-volume`}
        />
      </div>
    </div>
  );
}

/** 底部「关闭」：渲染在弹层内部，用它提供的 close() 走退场动效 */
function SettingsCloseRow({ onClose }: { onClose: () => void }) {
  const closeModal = useModalClose();
  const t = useT();
  return (
    <div className="row">
      <button type="button" className="btn" onClick={closeModal ?? onClose} data-testid="settings-close">
        {t('close')}
      </button>
    </div>
  );
}
