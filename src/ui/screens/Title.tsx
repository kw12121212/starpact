import { useState } from 'react';
import type { Actions, AppState } from '../hooks';
import { useMessage, useT, useUpdates } from '../hooks';
import { ART } from '../art/images';
import { Modal } from '../components/Modal';
import { SaveCodeDialog } from '../components/SaveCodeDialog';
import { SettingsDialog } from '../components/SettingsDialog';
import { hasNewerRelease } from '../updateView';

export interface ScreenProps {
  state: AppState;
  actions: Actions;
}

export function TitleScreen({ state, actions }: ScreenProps) {
  const [seed, setSeed] = useState('');
  const [saveDialog, setSaveDialog] = useState<'export' | 'import' | null>(null);
  const [exportCode, setExportCode] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const t = useT();
  const m = useMessage();
  // 更新检查结果：发现新版本时在标题页给出不遮挡、不打断的入口
  const { state: updateState } = useUpdates();
  const newer = hasNewerRelease(updateState);

  const openExport = () => {
    setExportCode(actions.exportSaveCode());
    setSaveDialog('export');
  };

  return (
    <div className="title" data-testid="title-screen">
      <img className="title-logo" src={ART.logo} alt={t('logoAlt')} data-testid="logo-art" />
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
          <button type="button" className="btn btn-primary" onClick={() => actions.continueGame()} data-testid="continue-run">
            {t('continue')}
          </button>
        )}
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
        <button type="button" className="btn" onClick={() => actions.requestNewGame(seed)} data-testid="new-run">
          {t('newGame')}
        </button>
        <div className="row">
          <button type="button" className="btn btn-ghost btn-small" onClick={openExport} disabled={!state.hasSave} data-testid="export-save">
            {t('exportSave')}
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setSaveDialog('import')} data-testid="import-save">
            {t('importSave')}
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setSettingsOpen(true)} data-testid="settings-open">
            {t('settingsEntry')}
          </button>
        </div>
      </div>

      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}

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
