import { useEffect, useState, type ReactNode } from 'react';
import { Modal } from './Modal';
import { useApp, useSeen, useT } from '../hooks';
import { useContent, useI18n } from '../hooks';
import { OPEN_HELP } from '../hotkeys';
import { HANDS } from '../../content/hands';
import { handExample } from '../../i18n/handExamples';
import { SuitGlyph } from '../art/Suits';
import type { Suit } from '../../engine/types';
import { cardMarkEffect } from '../../i18n/cardMarkEffects';
import { ENHANCEMENT_SHORT, EDITION_SHORT } from '../../i18n/cardMarks';
import { contentText } from '../../i18n/content';
import { MarkGlyph } from './MarkGlyph';
import { JOKERS, type JokerDef } from '../../content/jokers';
import { JOKER_SLOTS } from '../../content/constants';
import type { Rarity } from '../../engine/types';
import { SECTIONS } from '../helpSections';
import type { SectionId } from '../helpSections';
import { HELP_EXAMPLES } from '../helpExamples';
import type { UiKey } from '../../i18n/uiTexts';
import { replayOnboarding } from './OnboardingGuide';
import { patchSettings } from '../../platform/settings';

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

/** 桌面（>900px）目录常驻左侧；手机单列时目录默认折叠，点「目录」展开 */
const DESKTOP_NAV = '(min-width: 901px)';
const navDefaultOpen = (): boolean => typeof window !== 'undefined' && window.matchMedia(DESKTOP_NAV).matches;

/** 可由外部按 id 打开的帮助弹层：H 快捷键、标题页与局内菜单的入口都走 OPEN_HELP */
export function HelpDialog() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onHelp = (): void => setOpen(true);
    window.addEventListener(OPEN_HELP, onHelp);
    return () => window.removeEventListener(OPEN_HELP, onHelp);
  }, []);
  if (!open) return null;
  return <HelpBody onClose={() => setOpen(false)} />;
}

function HelpBody({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { state, actions } = useApp();
  const [navOpen, setNavOpen] = useState(navDefaultOpen);
  // v0.8（V8-09）：重看引导——重置引导状态；当前在选盲页就关掉帮助立即从第 1 步显示，
  // 否则关掉帮助给一句短提示，下次进入选盲页时显示。只改设置里的 onboardingSeen，不碰存档 / RNG。
  // 布置（replayOnboarding）必须在任何页面都做：它是「下次进选盲页显示」的唯一来源，
  // 只在选盲页调用的话，在别处点重看后引导再也不会出现
  const replayOnboardingFromHelp = (): void => {
    patchSettings({ onboardingSeen: false });
    onClose();
    replayOnboarding();
    if (!(state.screen === 'game' && state.run?.phase === 'blind-select')) actions.showNotice('onboarding.reset-later');
  };
  const jump = (id: SectionId) => {
    const el = document.getElementById(`help-sec-${id}`);
    if (el) {
      el.scrollIntoView({ block: 'start' });
      el.focus({ preventScroll: true });
    }
    if (!window.matchMedia(DESKTOP_NAV).matches) setNavOpen(false);
  };
  return (
    <Modal title={t('helpTitle')} onClose={onClose} testId="help-dialog" className="help-overlay">
      <div className="help-layout">
        <nav className="help-nav" data-testid="help-nav" aria-label={t('helpNavTitle')}>
          <button
            type="button"
            className="btn btn-ghost help-nav-toggle"
            data-testid="help-nav-toggle"
            aria-expanded={navOpen}
            aria-controls="help-sections"
            onClick={() => setNavOpen((v) => !v)}
          >
            {t('helpNavTitle')}
          </button>
          {navOpen && (
            <ul className="help-nav-list" data-testid="help-nav-list">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <button type="button" className="help-nav-link" data-testid={`help-nav-${s.id}`} onClick={() => jump(s.id)}>
                    {t('navLabel' in s && s.navLabel ? s.navLabel : s.label)}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>
        <div className="help-content" data-testid="help-content" id="help-sections">
          <section className="help-section" data-testid="help-basics" id="help-sec-basics" tabIndex={-1}>
            <h3>{t('helpBasicsTitle')}</h3>
            <p>{t('helpGoal')}</p>
            <p>{t('helpFlow')}</p>
            <p data-testid="help-scoring">{t('helpScoring')}</p>
            {/* 提示说明（v06）：对局页的提示开关是什么、按什么算、不会替玩家做什么 */}
            <p data-testid="help-hint">{t('helpHint')}</p>
            {/* v0.7：worked examples（计分顺序 / 星蚀 / 星仪 / 牌组-难度-无尽），可折叠 */}
            <HelpExamples section="basics" />
            <p>
              <button type="button" className="btn btn-small" onClick={replayOnboardingFromHelp} data-testid="help-replay-onboarding">
                {t('helpReplayOnboarding')}
              </button>
            </p>
          </section>
          <HelpTables />
          <HelpSigils />
          <section className="help-section" data-testid="help-economy" id="help-sec-economy" tabIndex={-1}>
            <h3>{t('helpEconomyTitle')}</h3>
            <p>{t('helpEconomy')}</p>
            <p>{t('helpShop')}</p>
          </section>
          <section className="help-section" data-testid="help-shortcuts" id="help-sec-shortcuts" tabIndex={-1}>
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
          <section className="help-section" data-testid="help-glossary" id="help-sec-glossary" tabIndex={-1}>
            <h3>{t('helpGlossary')}</h3>
            <dl className="help-glossary">
              {GLOSSARY.map((k) => (
                <div key={k} className="gloss-card">
                  <dt>{t(`${k}Term`)}</dt>
                  <dd>{t(k)}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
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
  useSeen('joker', JOKERS.map((j) => j.id)); // 已见（v0.9）：帮助一览列出全部契符
  return (
    <section className="help-section" data-testid="help-sigils" id="help-sec-sigils" tabIndex={-1}>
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
      {/* v0.7：契符 worked examples（星屑 + 一对 / 王冠 + 留牌 K），在一览之后、可折叠 */}
      <HelpExamples section="sigils" />
    </section>
  );
}

/**
 * v0.7 worked examples：「局面 / 手牌 → 步骤 → 结果」的可折叠区块（数据来自 helpExamples.ts，
 * 数字由单测用引擎函数复算）。只渲染所属分区的示例，不替代 60 张一览（v0.9 扩充后）。
 */
function HelpExamples({ section }: { section: SectionId }) {
  const t = useT();
  const items = HELP_EXAMPLES.filter((e) => e.section === section);
  if (items.length === 0) return null;
  return (
    <div className="help-examples" data-testid={`help-examples-${section}`} data-count={items.length}>
      <h4>{t('helpExamplesTitle')}</h4>
      {items.map((ex) => (
        <details className="help-ex" key={ex.id} data-testid={`help-example-${ex.id}`} data-kind={ex.kind}>
          <summary>
            <span className="help-example-label">{t('helpExampleLabel')}</span>
            <strong>{t(`helpEx.${ex.id}.title` as UiKey)}</strong>
          </summary>
          <div className="help-ex-body">
            <p>
              <SuitText text={t(`helpEx.${ex.id}.setup` as UiKey)} />
            </p>
            <p>
              <SuitText text={t(`helpEx.${ex.id}.steps` as UiKey)} />
            </p>
            <p className="help-ex-result">
              <SuitText text={t(`helpEx.${ex.id}.result` as UiKey)} />
            </p>
            <p className="small muted">{t('helpExampleNoOther')}</p>
          </div>
        </details>
      ))}
    </div>
  );
}

export const SUIT_OF: Record<string, Suit> = { '♠': 'spades', '♥': 'hearts', '♦': 'diamonds', '♣': 'clubs' };

/**
 * 把含花色符号的文案拆成交替的「文本 | 花色」片段，供展示层用内联 SVG 花色渲染（MUST：深色面板上的花色不得直接输出 Unicode 字符）。
 * 纯函数、可单测；不含花色的文案原样返回一段。
 */
export type SuitTextPart = string | { suit: Suit };
export function splitSuitText(text: string): SuitTextPart[] {
  const parts: SuitTextPart[] = [];
  let buf = '';
  for (const ch of text) {
    const suit = SUIT_OF[ch];
    if (suit) {
      if (buf) parts.push(buf);
      buf = '';
      parts.push({ suit });
    } else {
      buf += ch;
    }
  }
  if (buf) parts.push(buf);
  return parts;
}

/** 含花色的文案 → 文本与内联 SVG 花色（与牌型示例 HandExample 同一套 SuitGlyph） */
function SuitText({ text }: { text: string }) {
  return (
    <>
      {splitSuitText(text).map((p, i) =>
        typeof p === 'string' ? p : <SuitGlyph key={i} suit={p.suit} className={`suit-glyph suit-${p.suit}`} />,
      )}
    </>
  );
}

/** 示例牌：点数 + 内联 SVG 花色（★ 是星印符号，保留为文本） */
function HandExample({ text }: { text: string }) {
  const tokens = text.split(' ');
  return (
    <>
      {tokens.map((token, i) => {
        const rank = token.slice(0, -1);
        const sym = token.slice(-1);
        const suit = SUIT_OF[sym];
        return (
          <span key={i} className="example-card">
            {rank}
            {suit ? <SuitGlyph suit={suit} className={`suit-glyph suit-${suit}`} /> : <span className="example-star">{sym}</span>}
            {i < tokens.length - 1 ? ' ' : ''}
          </span>
        );
      })}
    </>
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
      <section className="help-section" data-testid="help-hands" id="help-sec-hands" tabIndex={-1}>
        <h3>{t('helpHands')}</h3>
        <table className="help-table help-hands-table">
          <tbody>
            {hands.map((h) => (
              <tr key={h.id} data-hand={h.id}>
                <th scope="row">{ct.label('hand', h.id)}</th>
                <td className="num">
                  {h.baseChips} × {h.baseMult}
                </td>
                <td className="help-example">
                  <HandExample text={handExample(locale, h.id)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="help-section" data-testid="help-marks" id="help-sec-marks" tabIndex={-1}>
        <h3>{t('helpMarks')}</h3>
        <table className="help-table">
          <tbody>{marks}</tbody>
        </table>
      </section>
    </>
  );
}
