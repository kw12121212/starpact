import { useEffect, useState, type ReactNode } from 'react';
import { Modal } from './Modal';
import { useT } from '../hooks';
import { useContent, useI18n } from '../hooks';
import { OPEN_HELP } from '../hotkeys';
import { HANDS } from '../../content/hands';
import { handExample } from '../../i18n/handExamples';
import { cardMarkEffect } from '../../i18n/cardMarkEffects';
import { ENHANCEMENT_SHORT, EDITION_SHORT } from '../../i18n/cardMarks';
import { MarkGlyph } from './MarkGlyph';
import { JOKERS, type JokerDef } from '../../content/jokers';
import type { Rarity } from '../../engine/types';
import { JOKER_SLOTS } from '../../content/constants';
import { contentText } from '../../i18n/content';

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

/** 可由外部按 id 打开的帮助弹层：H 快捷键、标题页与局内菜单的入口都走 OPEN_HELP */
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
        <p data-testid="help-scoring">{t('helpScoring')}</p>
      </section>
      <HelpTables />
      <section className="help-section" data-testid="help-economy">
        <h3>{t('helpEconomyTitle')}</h3>
        <p>{t('helpEconomy')}</p>
        <p>{t('helpShop')}</p>
      </section>
      <HelpSigils />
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

/** 契符（星契卡）节：规则说明 + 全部契符一览（数据由内容表派生、按稀有度分组、随当前语言） */
const RARITY_ORDER: readonly Rarity[] = ['common', 'uncommon', 'rare'];
const byRarity = (r: Rarity): readonly JokerDef[] => JOKERS.filter((j) => j.rarity === r);
function HelpSigils() {
  const t = useT();
  const ct = useContent();
  const { locale } = useI18n();
  const counts = { common: byRarity('common').length, uncommon: byRarity('uncommon').length, rare: byRarity('rare').length };
  return (
    <section className="help-section" data-testid="help-sigils">
      <h3>{t('helpSigilsTitle')}</h3>
      <p data-testid="help-sigil-alias">{t('helpSigilsAlias', { total: JOKERS.length })}</p>
      <p>{t('helpSigilsWhat')}</p>
      <p>{t('helpSigilsGet')}</p>
      <p>{t('helpSigilsSlots', { base: JOKER_SLOTS, broad: JOKER_SLOTS + 1 })}</p>
      <p data-testid="help-sigil-rarity-line">{t('helpSigilsRarity', { ...counts, total: JOKERS.length })}</p>
      <p>{t('helpSigilsTrigger')}</p>
      <p>{t('helpSigilsSell')}</p>
      <p>{t('helpSigilsDiff')}</p>
      <h4>{t('helpSigilsList', { total: JOKERS.length })}</h4>
      <div className="help-sigil-list" data-testid="help-sigil-list">
        {RARITY_ORDER.map((r) => (
          <div key={r} className="help-sigil-group" data-rarity={r} data-count={byRarity(r).length}>
            <h5 className="help-sigil-rarity">
              {ct.label('rarity', r)} · {byRarity(r).length}
            </h5>
            <ul>
              {byRarity(r).map((j) => {
                const text = contentText(locale, 'joker', j.id);
                return (
                  <li key={j.id} data-sigil={j.id}>
                    <span className="sigil-name">{text.name}</span>
                    <span className="sigil-desc">{text.desc}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/** 牌型表与附魔 / 星印表（数据来自内容表与效果说明，随当前语言） */
function HelpTables() {
  const t = useT();
  const ct = useContent();
  const { locale } = useI18n();
  const hands = [...HANDS].sort((a, b) => a.baseChips - b.baseChips);
  const marks: ReactNode[] = [
    ...(Object.keys(ENHANCEMENT_SHORT['zh-CN']) as (keyof typeof ENHANCEMENT_SHORT['zh-CN'])[]).map((id) => (
      <tr key={id}>
        <th scope="row">
          <span className="help-mark">
            <MarkGlyph mark={id} />
            {ct.label('enhancement', id)}
          </span>
        </th>
        <td>{cardMarkEffect(locale, id)}</td>
      </tr>
    )),
    ...(Object.keys(EDITION_SHORT['zh-CN']) as (keyof typeof EDITION_SHORT['zh-CN'])[]).map((id) => (
      <tr key={id}>
        <th scope="row">
          <span className="help-mark">
            <MarkGlyph mark={id} />
            {ct.label('edition', id)}
          </span>
        </th>
        <td>{cardMarkEffect(locale, id)}</td>
      </tr>
    )),
  ];
  return (
    <>
      <section className="help-section" data-testid="help-hands">
        <h3>{t('helpHands')}</h3>
        <table className="help-table">
          <tbody>
            {hands.map((h) => (
              <tr key={h.id} data-hand={h.id}>
                <th scope="row">{ct.label('hand', h.id)}</th>
                <td className="num">
                  {h.baseChips} × {h.baseMult}
                </td>
                <td className="help-example">{handExample(locale, h.id)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="help-section" data-testid="help-marks">
        <h3>{t('helpMarks')}</h3>
        <table className="help-table">
          <tbody>{marks}</tbody>
        </table>
      </section>
    </>
  );
}
