import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { useT } from '../hooks';
import { OPEN_HELP } from '../hotkeys';

const SHORTCUTS = [
  ['keyCards', 'keyCardsDesc'],
  ['keyPlay', 'keyPlayDesc'],
  ['keyDiscard', 'keyDiscardDesc'],
  ['keySort', 'keySortDesc'],
  ['keyLevels', 'keyLevelsDesc'],
  ['keyHelp', 'keyHelpDesc'],
  ['keyEsc', 'keyEscDesc'],
] as const;

const GLOSSARY = [
  'glossAnte',
  'glossBlind',
  'glossEclipse',
  'glossOmen',
  'glossChips',
  'glossMult',
  'glossSigil',
  'glossInstrument',
  'glossCharter',
  'glossCasket',
] as const;

/**
 * 玩法说明 / 术语速查 / 快捷键（v05-ux-polish）：按 H 或从菜单打开；
 * 由外壳挂载，监听 OPEN_HELP 事件，只在一处存在。
 */
export function HelpDialog() {
  const [open, setOpen] = useState(false);
  const t = useT();
  useEffect(() => {
    const onHelp = (): void => setOpen(true);
    window.addEventListener(OPEN_HELP, onHelp);
    return () => window.removeEventListener(OPEN_HELP, onHelp);
  }, []);
  if (!open) return null;
  return (
    <Modal title={t('helpTitle')} onClose={() => setOpen(false)} testId="help-dialog">
      <section className="help-section" data-testid="help-basics">
        <p>{t('helpGoal')}</p>
        <p>{t('helpFlow')}</p>
        <p>{t('helpShop')}</p>
      </section>
      <section className="help-section" data-testid="help-shortcuts">
        <h3>{t('helpShortcuts')}</h3>
        <table className="help-keys">
          <tbody>
            {SHORTCUTS.map(([k, d]) => (
              <tr key={k}>
                <th scope="row">
                  <kbd>{t(k)}</kbd>
                </th>
                <td>{t(d)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="help-section" data-testid="help-glossary">
        <h3>{t('helpGlossary')}</h3>
        <dl className="help-glossary">
          {GLOSSARY.map((k) => (
            <div key={k}>
              <dt>{t(`${k}Term`)}</dt>
              <dd>{t(k)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Modal>
  );
}
