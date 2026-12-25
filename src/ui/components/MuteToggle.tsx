import { useAudio } from '../hooks';
import { STR } from '../strings';

/** 静音总开关：所有主要屏幕常显；带可访问名称与 aria 状态，至少 44×44 */
export function MuteToggle() {
  const { muted, sfx, toggleMute } = useAudio();
  return (
    <button
      type="button"
      className="icon-btn mute-toggle"
      aria-pressed={muted}
      aria-label={muted ? STR.soundOff : STR.soundOn}
      title={muted ? STR.soundOff : STR.soundOn}
      data-testid="mute-toggle"
      data-muted={muted ? 'true' : 'false'}
      onClick={() => {
        // 恢复声音时给一声反馈
        if (!toggleMute()) sfx('select');
      }}
    >
      <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
    </button>
  );
}
