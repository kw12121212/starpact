import { useAudio, useT } from '../hooks';
import { SpeakerIcon } from './SpeakerIcon';

/** 静音总开关：所有主要屏幕常显；带可访问名称与 aria 状态，至少 44×44 */
export function MuteToggle() {
  const { muted, sfx, toggleMute } = useAudio();
  const t = useT();
  const label = muted ? t('soundOff') : t('soundOn');
  return (
    <button
      type="button"
      className="icon-btn mute-toggle"
      aria-pressed={muted}
      aria-label={label}
      title={label}
      data-testid="mute-toggle"
      data-muted={muted ? 'true' : 'false'}
      onClick={() => {
        // 恢复声音时给一声反馈
        if (!toggleMute()) sfx('select');
      }}
    >
      <SpeakerIcon muted={muted} />
    </button>
  );
}
