import { useState } from 'react';
import type { Actions, AppState } from '../hooks';
import { ART } from '../art/images';
import { Modal } from '../components/Modal';
import { SaveCodeDialog } from '../components/SaveCodeDialog';
import { STR } from '../strings';

export interface ScreenProps {
  state: AppState;
  actions: Actions;
}

export function TitleScreen({ state, actions }: ScreenProps) {
  const [seed, setSeed] = useState('');
  const [saveDialog, setSaveDialog] = useState<'export' | 'import' | null>(null);
  const [exportCode, setExportCode] = useState<string | null>(null);

  const openExport = () => {
    setExportCode(actions.exportSaveCode());
    setSaveDialog('export');
  };

  return (
    <div className="title" data-testid="title-screen">
      <img className="title-logo" src={ART.logo} alt="星契牌局" data-testid="logo-art" />
      <div>
        <h1>{STR.gameTitle}</h1>
        <div className="en">{STR.gameTitleEn}</div>
      </div>
      <p className="muted" style={{ maxWidth: 420 }}>
        {STR.tagline}
      </p>
      {state.loadMessage && (
        <div className="notice" role="alert" data-testid="load-message">
          <span>{state.loadMessage}</span>
        </div>
      )}
      <div className="title-menu">
        {state.hasSave && (
          <button type="button" className="btn btn-primary" onClick={() => actions.continueGame()} data-testid="continue-run">
            {STR.continue}
          </button>
        )}
        <label className="seed-field">
          <span className="small muted">{STR.seedLabel}</span>
          <input
            className="input"
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            placeholder={STR.seedPlaceholder}
            maxLength={32}
            autoComplete="off"
            data-testid="seed-input"
          />
        </label>
        <button type="button" className="btn" onClick={() => actions.requestNewGame(seed)} data-testid="new-run">
          {STR.newGame}
        </button>
        <div className="row">
          <button type="button" className="btn btn-ghost btn-small" onClick={openExport} disabled={!state.hasSave} data-testid="export-save">
            {STR.exportSave}
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setSaveDialog('import')} data-testid="import-save">
            {STR.importSave}
          </button>
        </div>
      </div>

      {state.pendingNewGame && (
        <Modal title={STR.overwriteTitle} onClose={() => actions.cancelNewGame()} testId="overwrite-confirm">
          <p>{STR.overwriteBody}</p>
          <p className="small muted">
            {STR.seed}：{state.pendingNewGame.seed}
          </p>
          <div className="row">
            <button type="button" className="btn" onClick={() => actions.cancelNewGame()} data-testid="cancel-new-game">
              {STR.cancel}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => actions.confirmNewGame()} data-testid="confirm-new-game">
              {STR.startNew}
            </button>
          </div>
        </Modal>
      )}

      {saveDialog && (
        <SaveCodeDialog
          mode={saveDialog}
          code={exportCode}
          onClose={() => setSaveDialog(null)}
          onImport={(text) => actions.importSaveCode(text)}
        />
      )}
    </div>
  );
}
