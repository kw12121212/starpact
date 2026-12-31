import { useState } from 'react';
import type { Actions, AppState } from '../hooks';
import { useI18n, useMessage, useSeen, useT, useUpdates } from '../hooks';
import { ART } from '../art/images';
import { Modal } from '../components/Modal';
import { SaveCodeDialog } from '../components/SaveCodeDialog';
import { SettingsDialog } from '../components/SettingsDialog';
import { AlmanacDialog } from '../components/AlmanacDialog';
import { hasNewerRelease } from '../updateView';
import { OPEN_HELP } from '../hotkeys';
import { armOnboarding } from '../components/OnboardingGuide';
import { DEFAULT_RUN_OPTIONS, deckRows, runSummaryLine, stakeRows, type RunOptions, type OptionRow } from '../runOptions';
import { DECKS, STAKES } from '../../content/decks';
import { softHyphens } from '../displayText';

export interface ScreenProps {
  state: AppState;
  actions: Actions;
}

export function TitleScreen({ state, actions }: ScreenProps) {
  const [seed, setSeed] = useState('');
  const [saveDialog, setSaveDialog] = useState<'export' | 'import' | null>(null);
  const [exportCode, setExportCode] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // v0.9：图鉴 / 统计弹层（本机已见与统计）
  const [almanacOpen, setAlmanacOpen] = useState(false);
  const [seedOpen, setSeedOpen] = useState(false);
  // v0.7 新局选项：起始牌组 / 难度（默认基础 / 标准；开始新局时带入对局与存档）。
  // v0.8（V8-14，老板拍板方案 B）：选项不再直接铺在标题页，点「新游戏」先进入选择面板，确认后才开局
  const [runOptions, setRunOptions] = useState<RunOptions>(DEFAULT_RUN_OPTIONS);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const t = useT();
  const m = useMessage();
  const { locale } = useI18n();
  // 更新检查结果：发现新版本时在标题页给出不遮挡、不打断的入口
  const { state: updateState } = useUpdates();
  const newer = hasNewerRelease(updateState);
  // 活动存档的进度摘要（只读）：给「继续」按钮用
  const active = state.hasSave ? actions.peekActiveSave() : null;
  const progress = active ? runSummaryLine(active, locale) : null;
  // 已见（v0.9）：新局选项面板打开时列出全部牌组 / 难度，此时记为已见
  useSeen('deck', optionsOpen ? DECKS.map((d) => d.id) : []);
  useSeen('stake', optionsOpen ? STAKES.map((s) => s.id) : []);

  const openExport = () => {
    setExportCode(actions.exportSaveCode());
    setSaveDialog('export');
  };
  // 面板里「开始新游戏」：无活动存档直接开局（首次玩家此时才 arm 首局引导）；有存档则先弹既有的覆盖确认，
  // 覆盖确认取消后回到面板（pendingNewGame 清空、面板重新显示，选择保留），不开局不改存档
  const startFromOptions = () => {
    if (!state.hasSave) armOnboarding();
    actions.requestNewGame(seed, runOptions);
  };

  return (
    <div className="title" data-testid="title-screen">
      <div className="logo-ring">
        <img className="title-logo" src={ART.logo} alt={t('logoAlt')} data-testid="logo-art" />
      </div>
      <div>
        <h1>{t('gameTitle')}</h1>
        <div className="en">{t('gameTitleEn')}</div>
      </div>
      <p className="muted" style={{ maxWidth: 420 }}>
        {t('tagline')}
      </p>
      {state.loadMessage && (
        <div className="notice" role="alert" data-testid="load-message">
          <span>{m(state.loadMessage)}</span>
        </div>
      )}
      <div className="title-menu">
        {newer && updateState.latest && (
          <button type="button" className="btn update-banner" onClick={() => setSettingsOpen(true)} data-testid="update-banner">
            {t('banner', { version: updateState.latest.version })}
          </button>
        )}
        {state.hasSave && (
          <button type="button" className="btn btn-primary continue-btn" onClick={() => actions.continueGame()} data-testid="continue-run">
            <span>{t('continue')}</span>
            {progress && (
              <span className="continue-progress" data-testid="continue-progress">
                {progress}
              </span>
            )}
          </button>
        )}
        {/* 唯一金色主按钮：有存档时是「继续」，否则是「新游戏」 */}
        <button
          type="button"
          className={state.hasSave ? 'btn' : 'btn btn-primary'}
          aria-haspopup="dialog"
          aria-expanded={optionsOpen}
          onClick={() => setOptionsOpen(true)}
          data-testid="new-run"
        >
          {t('newGame')}
        </button>
        {/* 自定义种子是高级选项：默认收起，不抢占主流程 */}
        <div className="seed-advanced">
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => setSeedOpen((v) => !v)}
            aria-expanded={seedOpen}
            aria-controls="seed-panel"
            data-testid="seed-toggle"
          >
            {t('customSeed')}
            <span aria-hidden="true">{seedOpen ? ' ▴' : ' ▾'}</span>
          </button>
          {seedOpen && (
            <div id="seed-panel" className="seed-panel" data-testid="seed-panel">
              <label className="seed-field">
                <span className="small muted">{t('seedLabel')}</span>
                <input
                  className="input"
                  value={seed}
                  onChange={(e) => setSeed(e.target.value)}
                  placeholder={t('seedPlaceholder')}
                  maxLength={32}
                  autoComplete="off"
                  data-testid="seed-input"
                />
              </label>
            </div>
          )}
        </div>
        {/* v0.8（V8-06）：四个入口等宽等高（桌面 4 列、手机 2×2），文案不折行 */}
        <div className="row title-links">
          <button type="button" className="btn btn-ghost btn-small" onClick={openExport} disabled={!state.hasSave} data-testid="export-save">
            {t('exportSave')}
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setSaveDialog('import')} data-testid="import-save">
            {t('importSave')}
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => window.dispatchEvent(new Event(OPEN_HELP))} data-testid="help-open">
            {t('helpEntry')}
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setSettingsOpen(true)} data-testid="settings-open">
            {t('settingsEntry')}
          </button>
        </div>
        {/* v0.9：图鉴 / 统计——独立入口，不加入上方四入口 2×2 网格（保持 V8-06 布局） */}
        <div className="title-almanac">
          <button
            type="button"
            className="btn btn-ghost btn-small"
            aria-haspopup="dialog"
            aria-expanded={almanacOpen}
            onClick={() => setAlmanacOpen(true)}
            data-testid="almanac-open"
          >
            {t('almEntry')}
          </button>
        </div>
      </div>

      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
      {almanacOpen && <AlmanacDialog onClose={() => setAlmanacOpen(false)} />}

      {/* v0.8（V8-14）：牌组 + 难度选择面板。覆盖确认出现期间先不渲染它（同一时间只有一个弹层、焦点锁不冲突），
          覆盖确认取消后 pendingNewGame 清空、面板回来，选择仍在 */}
      {optionsOpen && !state.pendingNewGame && (
        <Modal title={t('runOptionsTitle')} onClose={() => setOptionsOpen(false)} testId="run-options-dialog">
          {/* v0.7：起始牌组 / 难度。两组 radiogroup，每项 ≥44×44、可键盘聚焦、选中态可见 */}
          <section className="run-options" aria-label={t('runOptionsTitle')} data-testid="run-options">
            <OptionGroup
              label={t('deckSection')}
              rows={deckRows(locale)}
              value={runOptions.deckId}
              testPrefix="deck"
              t={t}
              onChange={(id) => setRunOptions((v) => ({ ...v, deckId: id as RunOptions['deckId'] }))}
            />
            <OptionGroup
              label={t('stakeSection')}
              rows={stakeRows(locale)}
              value={runOptions.stakeId}
              testPrefix="stake"
              t={t}
              onChange={(id) => setRunOptions((v) => ({ ...v, stakeId: id as RunOptions['stakeId'] }))}
            />
          </section>
          <div className="row">
            <button type="button" className="btn" onClick={() => setOptionsOpen(false)} data-testid="run-options-cancel">
              {t('cancel')}
            </button>
            <button type="button" className="btn btn-primary" onClick={startFromOptions} data-testid="run-options-confirm">
              {t('startNew')}
            </button>
          </div>
        </Modal>
      )}

      {state.pendingNewGame && (
        <Modal title={t('overwriteTitle')} onClose={() => actions.cancelNewGame()} testId="overwrite-confirm">
          <p>{t('overwriteBody')}</p>
          <p className="small muted">{t('withReason', { text: t('seed'), reason: state.pendingNewGame.seed })}</p>
          <div className="row">
            <button type="button" className="btn" onClick={() => actions.cancelNewGame()} data-testid="cancel-new-game">
              {t('cancel')}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => actions.confirmNewGame()} data-testid="confirm-new-game">
              {t('startNew')}
            </button>
          </div>
        </Modal>
      )}

      {saveDialog && (
        <SaveCodeDialog
          mode={saveDialog}
          code={exportCode}
          onClose={() => setSaveDialog(null)}
          onImport={(text) => {
            // 无效存档码只在弹窗内提示一次（不再同时弹 Toast）
            if (!actions.previewSaveCode(text).ok) return { ok: false };
            // 有活动存档且待导入码有效：先在弹层内二次确认（展示两边底注 / 阶段 / 星币）；
            // 没有活动存档或码无效时沿用原导入路径（无效码仍由动作层报错）
            const current = actions.peekActiveSave();
            if (current) {
              const preview = actions.previewSaveCode(text);
              if (preview.ok) return { ok: true, pending: { current, incoming: preview.run } };
            }
            return actions.importSaveCode(text) ? { ok: true, pending: null } : { ok: false };
          }}
          onConfirmImport={(text) => actions.importSaveCode(text)}
        />
      )}
    </div>
  );
}

interface OptionGroupProps {
  label: string;
  rows: readonly OptionRow[];
  value: string;
  testPrefix: string;
  t: ReturnType<typeof useT>;
  onChange: (id: string) => void;
}

/** 一组互斥选项（radiogroup）：按钮 ≥44×44、键盘可达；选中态用 aria-checked 与 data-selected 同时标出 */
function OptionGroup({ label, rows, value, testPrefix, t, onChange }: OptionGroupProps) {
  return (
    <div className="option-group" role="radiogroup" aria-label={label} data-testid={`run-options-${testPrefix}`}>
      <div className="small muted option-group-label">{label}</div>
      <div className="option-row">
        {rows.map((row) => {
          const selected = row.id === value;
          return (
            <button
              key={row.id}
              type="button"
              role="radio"
              aria-checked={selected}
              className="btn option-btn"
              data-testid={`run-option-${testPrefix}-${row.id}`}
              data-selected={selected ? 'true' : 'false'}
              title={row.desc}
              onClick={() => onChange(row.id)}
            >
              <span className="option-name">{softHyphens(row.name)}</span>
              <span className="small muted option-desc">{row.desc}</span>
              {selected && (
                <span className="small option-check" aria-hidden="true">
                  ✓
                </span>
              )}
              <span className="sr-only">{selected ? t('optionSelected') : ''}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
