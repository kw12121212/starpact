import { useState } from 'react';
import type { CardOption, ConsumableId, JokerId, OwnedJoker, VoucherId } from '../../engine/types';
import { CASKET_CHOICES, CASKET_PRICE, casketPriceFor, itemCost, itemPriceFor, rerollPrice } from '../../engine/shop';
import { JokerCardView, JokerRow } from '../components/JokerRow';
import { JokerDetail } from '../components/JokerDetail';
import { InstrumentRow } from '../components/InstrumentRow';
import { InstrumentDetail } from '../components/InstrumentDetail';
import { instrumentDetailNav, jokerDetailNav } from '../detailNav';
import { HandLevelsButton } from '../components/HandLevels';
import { Coin } from '../components/Coin';
import { Peek } from '../components/Peek';
import { ART } from '../art/images';
import { SuitGlyph } from '../art/Suits';
import { jokerDef } from '../../content/jokers';
import { consumableDef } from '../../content/consumables';
import { VOUCHER_PRICE } from '../../content/vouchers';
import { rankLabel } from '../../engine/cards';
import { casketLabel, casketTitle } from '../../i18n/content';
import { cardMarkShort } from '../../i18n/cardMarks';
import { useContent, useI18n, useSeen, useT } from '../hooks';
import { useTwoStepConfirm } from '../useTwoStepConfirm';
import { CONFIRM_WINDOW_MS } from '../confirmStep';
import type { ScreenProps } from './Title';

const jokerRarity = (id: JokerId): string => jokerDef(id).rarity;
const consumableKind = (id: ConsumableId): string => consumableDef(id).kind;

/** 牌面匣选项的牌面：与 PlayingCard 同一结构（rank-row + 完整名称 / 短标识互斥显示），只展示、不可点 */
function CardOptionView({ option, index }: { option: CardOption; index: number }) {
  const ct = useContent();
  const t = useT();
  const { locale } = useI18n();
  const enhName = option.enh ? ct.label('enhancement', option.enh) : null;
  const edName = option.ed ? ct.label('edition', option.ed) : null;
  const label = ct.card(option);
  const aria = `${label}${enhName ? t('paren', { text: enhName }) : ''}${edName ? t('paren', { text: edName }) : ''}`;
  return (
    <div
      className={`pcard suit-${option.suit} pack-card-option`}
      data-testid={`pack-card-${index}`}
      data-face={`${rankLabel(option.rank)}-${option.suit}`}
      data-enh={option.enh ?? undefined}
      data-ed={option.ed ?? undefined}
      style={{ backgroundImage: `url(${ART.cardFace})` }}
      aria-label={aria}
    >
      <span className="rank-row">
        <span className="rank">{rankLabel(option.rank)}</span>
      </span>
      <SuitGlyph suit={option.suit} className="suit-sm" />
      <SuitGlyph suit={option.suit} className="suit-big" />
      {/* 与 PlayingCard 一致：完整名称（桌面）与短标识（手机）互斥显示，带附魔 + 星印的选项牌面不折行 */}
      {enhName && option.enh && (
        <span className={`mod enh enh-${option.enh}`}>
          <span className="mod-full">{enhName}</span>
          <span className="mod-short">{cardMarkShort(locale, option.enh)}</span>
        </span>
      )}
      {edName && option.ed && (
        <span className={`mod ed ed-${option.ed}`}>
          <span className="mod-full">{edName}</span>
          <span className="mod-short">{cardMarkShort(locale, option.ed)}</span>
        </span>
      )}
    </div>
  );
}

/** 星券面板：待售星券（图像、名称、效果、$10、购买按钮）与已拥有星券列表 */
function VoucherPanel({ run, actions }: { run: ScreenProps['state']['run'] & object; actions: ScreenProps['actions'] }) {
  const t = useT();
  const ct = useContent();
  const offer = run.voucherOffer;
  const broke = run.money < VOUCHER_PRICE;
  const reasonSuffix = broke ? t('reasonSuffix', { reason: t('notEnoughMoney') }) : '';
  return (
    <section className="panel voucher-panel" data-testid="voucher-panel">
      <div className="small muted">{t('vouchers')}</div>
      {offer !== null ? (
        <div className="shop-card voucher-offer" data-testid="voucher-offer" data-voucher={offer}>
          <img className="pack-art" src={ART.voucher(offer)} alt="" data-testid="voucher-art" />
          <Peek
            testId="peek-voucher"
            anchor="self"
            content={
              <>
                <div className="peek-title">{ct.name('voucher', offer)}</div>
                <div className="peek-meta">{t('vouchers')}</div>
                <div className="peek-desc">{ct.desc('voucher', offer)}</div>
                <div className="peek-meta">{t('withReason', { text: t('buy'), reason: `$${VOUCHER_PRICE}` })}</div>
              </>
            }
          >
            <div className="info">
              <strong data-testid="voucher-name">{ct.name('voucher', offer)}</strong>
              <span className="desc">{ct.desc('voucher', offer)}</span>
              <span className="small num" data-testid="voucher-price">
                ${VOUCHER_PRICE}
              </span>
              <button
                type="button"
                className="btn btn-small"
                disabled={broke}
                onClick={() => actions.buyVoucher()}
                data-testid="voucher-buy"
                aria-label={t('buyAria', { name: ct.name('voucher', offer), price: `$${VOUCHER_PRICE}`, reason: reasonSuffix })}
              >
                {broke ? t('notEnoughMoney') : t('buy')}
              </button>
            </div>
          </Peek>
        </div>
      ) : (
        <div className="small muted" data-testid="voucher-none">
          {run.vouchers.length >= 8 ? t('voucherAllOwned') : t('voucherNoneOffered')}
        </div>
      )}
      <div className="voucher-owned" data-testid="owned-vouchers" data-count={run.vouchers.length}>
        {run.vouchers.length === 0 ? (
          <span className="small muted">{t('voucherNoneOwned')}</span>
        ) : (
          run.vouchers.map((id: VoucherId) => (
            <span className="voucher-chip" key={id} data-testid={`owned-voucher-${id}`} title={ct.desc('voucher', id)}>
              <img src={ART.voucher(id)} alt="" />
              <span>{ct.name('voucher', id)}</span>
            </span>
          ))
        )}
      </div>
    </section>
  );
}

export function ShopScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const shop = run.shop!;
  const [openUid, setOpenUid] = useState<number | null>(null);
  const [openInst, setOpenInst] = useState<number | null>(null);
  const t = useT();
  const ct = useContent();
  const { locale } = useI18n();
  const open = run.jokers.find((j) => j.uid === openUid) as OwnedJoker | undefined;
  const price = rerollPrice(run.jokers, shop, run.vouchers);
  const jokersFull = run.jokers.length >= run.jokerLimit;
  const instrumentsFull = run.instruments.length >= run.instrumentLimit;
  // 开匣「跳过」的两段确认（v0.8 V8-15）：第一次点只进入待确认，再点才跳过；取消不丢星匣
  const packSkip = useTwoStepConfirm();
  // 已见（v0.9）：货架上未售的星仪与开匣选项里的星仪此刻对玩家可见（契符选项经 JokerCardView 已记录）
  const shownConsumables = run.phase === 'pack' && shop.pack
    ? shop.pack.options.flatMap((o) => (o.kind === 'consumable' ? [o.consumableId] : []))
    : shop.items.flatMap((it) => (it.kind !== 'joker' && !it.sold && it.consumableId ? [it.consumableId] : []));
  useSeen('consumable', shownConsumables);

  // 开匣阶段：展示星匣与选项，阻断商店操作
  if (run.phase === 'pack' && shop.pack) {
    const pack = shop.pack;
    return (
      <div className="center-page" data-testid="pack-screen">
        <div className="row-between">
          <h1>{casketTitle(locale, pack.type, pack.size)}</h1>
          <Coin value={run.money} label={t('money')} />
        </div>
        {/* 开匣阻断说明只出现一次（底部 pack-blocked-reason）；这里不再重复 */}
        <div className="row wrap small muted" data-testid="pack-slots">
          <span>{t('withReason', { text: t('jokers'), reason: `${run.jokers.length} / ${run.jokerLimit}` })}</span>
          <span>{t('withReason', { text: t('instruments'), reason: `${run.instruments.length} / ${run.instrumentLimit}` })}</span>
        </div>
        <div className="shop-grid pack-options" data-testid="pack-options">
          {pack.options.map((option, i) =>
            option.kind === 'card' ? (
              <div className="shop-card" key={i} data-testid={`pack-option-${i}`} data-option-kind="card">
                <CardOptionView option={option} index={i} />
                <div className="info">
                  <strong data-testid={`pack-card-face-${i}`}>{ct.card(option)}</strong>
                  <span className="desc" data-testid={`pack-card-mods-${i}`}>
                    {option.enh ? ct.label('enhancement', option.enh) : t('noEnhancement')}
                    {' · '}
                    {option.ed ? ct.label('edition', option.ed) : t('noEdition')}
                  </span>
                  <button type="button" className="btn btn-primary btn-small" onClick={() => actions.pickPackOption(i)}>
                    {t('select')}
                  </button>
                </div>
              </div>
            ) : option.kind === 'joker' ? (
              <div className="shop-card" key={i} data-testid={`pack-option-${i}`} data-option-kind="joker">
                <JokerCardView joker={{ uid: -1 - i, id: option.jokerId, disabled: false, faceDown: false }} interactive={false} />
                <div className="info">
                  <strong>
                    {ct.name('joker', option.jokerId)}
                    <span className={`rarity ${jokerRarity(option.jokerId)}`} style={{ marginLeft: 8 }}>
                      {ct.label('rarity', jokerRarity(option.jokerId))}
                    </span>
                  </strong>
                  <span className="desc">{ct.desc('joker', option.jokerId)}</span>
                  <button type="button" className="btn btn-primary btn-small" onClick={() => actions.pickPackOption(i)}>
                    {t('select')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="shop-card" key={i} data-testid={`pack-option-${i}`} data-option-kind="consumable">
                <img className="pack-art" src={ART.consumable(option.consumableId)} alt="" data-testid={`pack-art-${i}`} />
                <div className="info">
                  <strong>
                    {ct.name('consumable', option.consumableId)}
                    <span className="rarity uncommon" style={{ marginLeft: 8 }}>
                      {ct.label('consumableKind', consumableKind(option.consumableId))}
                    </span>
                  </strong>
                  <span className="desc">{ct.desc('consumable', option.consumableId)}</span>
                  <button type="button" className="btn btn-primary btn-small" onClick={() => actions.pickPackOption(i)}>
                    {t('select')}
                  </button>
                </div>
              </div>
            ),
          )}
        </div>
        {/* v0.8（V8-15）：「选择」是主按钮、「跳过」是次要按钮且要二次确认（同跳过盲注的两段确认） */}
        <div className="row wrap confirm-group">
          <button
            type="button"
            className={`btn${packSkip.pending ? ' btn-danger confirm-active' : ''}`}
            onClick={() => {
              if (packSkip.confirm()) actions.skipPack();
            }}
            data-testid="pack-skip"
          >
            {packSkip.pending ? t('confirmSkip') : t('skip')}
          </button>
          {packSkip.pending && (
            <>
              <span className="small muted confirm-hint" data-testid="pack-skip-hint">
                {t('confirmSkipPackHint', { s: (CONFIRM_WINDOW_MS / 1000).toFixed(1) })}
              </span>
              <button type="button" className="btn" onClick={() => packSkip.reset()} data-testid="pack-skip-cancel">
                {t('cancel')}
              </button>
            </>
          )}
          {/* v05-ux-polish：开匣期间不渲染禁用的「重摇」「离开商店」；阻断说明在下方，动作层仍拒绝这些操作 */}
        </div>
        <p className="small" style={{ color: 'var(--danger)' }} data-testid="pack-blocked-reason">
          {t('packBlocked')}
        </p>
        <span className="small muted num" data-testid="seed">
          {t('seed')} {run.seed}
        </span>
      </div>
    );
  }

  return (
    <div className="center-page shop-screen" data-testid="shop-screen">
      <div className="row-between">
        <h1>{t('shop')}</h1>
        <Coin value={run.money} label={t('money')} />
      </div>
      {/* v0.9（V8-30）：DOM 与主区顺序改为 商品位 → 星匣位 → 星券 → 持有 → 页脚（原先星券在最前，买不起的星券占首屏而星匣在首屏外）。
          桌面用下方 grid-area 保持原画面（左栏星券 / 货架 / 星匣、右栏持有）；价格留在价格行，按钮只写「购买」，aria 含价格 */}
      <div className="shop-grid" data-testid="shop-offers">
        {shop.items.map((item, slot) => {
          // 已售位标价不变（内容表价）；未售位显示当前实际支付价（含商约券折扣）
          const cost = item.sold ? itemCost(item) : itemPriceFor(run, item);
          const isJoker = item.kind === 'joker';
          const full = isJoker ? jokersFull : instrumentsFull;
          const blocked = item.sold
            ? t('sold')
            : full
              ? isJoker
                ? t('slotsFull')
                : t('instrumentSlotsFull')
              : run.money < cost
                ? t('notEnoughMoney')
                : null;
          const id = isJoker ? item.jokerId! : item.consumableId!;
          const kind = isJoker ? 'joker' : 'consumable';
          const name = ct.name(kind, id);
          const rarity = isJoker ? jokerRarity(item.jokerId!) : null;
          const kindLabel = isJoker ? null : consumableKind(item.consumableId!);
          return (
            <div className="shop-card" key={slot} data-testid={`shop-slot-${slot}`} data-sold={item.sold ? 'true' : 'false'}>
              {isJoker ? (
                <JokerCardView joker={{ uid: -1 - slot, id: item.jokerId!, disabled: false, faceDown: false }} interactive={false} />
              ) : (
                <img className="pack-art" src={ART.consumable(item.consumableId!)} alt="" />
              )}
              <div className="info">
                <strong>
                  {name}
                  {isJoker ? (
                    <span className={`rarity ${rarity}`} style={{ marginLeft: 8 }}>
                      {ct.label('rarity', rarity!)}
                    </span>
                  ) : (
                    <span className="rarity uncommon" style={{ marginLeft: 8 }}>
                      {ct.label('consumableKind', kindLabel!)}
                    </span>
                  )}
                </strong>
                <span className="desc">{ct.desc(kind, id)}</span>
                <span className="small num" data-testid={`shop-price-${slot}`}>
                  ${cost}
                </span>
                <button
                  type="button"
                  className="btn btn-small"
                  disabled={blocked !== null}
                  onClick={() => actions.buyShopItem(slot)}
                  data-testid={`shop-buy-${slot}`}
                  aria-label={t('buyAria', { name, price: `$${cost}`, reason: blocked ? t('reasonSuffix', { reason: blocked }) : '' })}
                >
                  {blocked ?? t('buy')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <h2 className="small muted caskets-title">{t('caskets')}</h2>
      <div className="shop-grid" data-testid="shop-caskets">
        {shop.caskets.map((casket, slot) => {
          const cost = casket.sold ? CASKET_PRICE[casket.size] : casketPriceFor(run, casket.size);
          const needSlot = casket.type !== 'standard';
          const needJokerSlot = casket.type === 'joker';
          const full = !needSlot ? false : needJokerSlot ? jokersFull : instrumentsFull;
          const blocked = casket.sold
            ? t('sold')
            : full
              ? needJokerSlot
                ? t('slotsFull')
                : t('instrumentSlotsFull')
              : run.money < cost
                ? t('notEnoughMoney')
                : null;
          const label = casketLabel(locale, casket.type, casket.size);
          return (
            <div className="shop-card" key={slot} data-testid={`casket-slot-${slot}`} data-sold={casket.sold ? 'true' : 'false'}>
              <img className="pack-art" src={ART.casket(casket.type)} alt="" data-testid={`casket-art-${slot}`} data-casket-type={casket.type} />
              <div className="info">
                <strong>{label}</strong>
                <span className="desc">
                  {t('casketChooseOne', { n: CASKET_CHOICES[casket.size] })}
                  {casket.type === 'standard' ? t('casketStandardNote') : ''}
                </span>
                <span className="small num" data-testid={`casket-price-${slot}`}>
                  ${cost}
                </span>
                <button
                  type="button"
                  className="btn btn-small"
                  disabled={blocked !== null}
                  onClick={() => actions.buyCasket(slot)}
                  data-testid={`casket-buy-${slot}`}
                  aria-label={t('buyAria', { name: label, price: `$${cost}`, reason: blocked ? t('reasonSuffix', { reason: blocked }) : '' })}
                >
                  {blocked ?? t('buy')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <VoucherPanel run={run} actions={actions} />
      {/* 右栏（桌面）：持有契符 → 星仪 → 重摇 / 离店；手机按 DOM 顺序单列，操作吸底 */}
      <aside className="shop-owned">
        <section className="panel" data-testid="owned-jokers">
          <div className="row-between">
            <span className="small muted">{t('owned')}</span>
            <span className="small muted" data-testid="joker-slots">
              {run.jokers.length} / {run.jokerLimit}
            </span>
          </div>
          <JokerRow jokers={run.jokers} limit={run.jokerLimit} canAdjust onOpen={setOpenUid} />
        </section>
        <section className="panel panel-instruments" data-testid="instruments-panel">
          <div className="row-between">
            <span className="small muted">{t('instruments')}</span>
            <span className="small muted" data-testid="instrument-slots">
              {run.instruments.length} / {run.instrumentLimit}
            </span>
          </div>
          <InstrumentRow instruments={run.instruments} limit={run.instrumentLimit} onOpen={setOpenInst} />
        </section>
        <div className="row wrap shop-actions">
          {/* v0.9（V8-30）：吸底栏常显当前星币（新 testid，页头 money 保留）；买卖 / 重摇后随 run.money 即时更新 */}
          <Coin value={run.money} label={t('money')} testId="shop-bar-money" />
          <button type="button" className="btn" disabled={run.money < price} onClick={() => actions.rerollShop()} data-testid="reroll-shop">
            {t('reroll')} ${price}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => actions.leaveShop()} data-testid="leave-shop">
            {t('leaveShop')}
          </button>
          <HandLevelsButton run={run} />
        </div>
      </aside>
      {open && (
        <JokerDetail
          joker={open}
          index={run.jokers.indexOf(open)}
          count={run.jokers.length}
          canAdjust
          adjustBlockedReason={null}
          onMove={(dir) => actions.reorderJoker(open.uid, dir)}
          onSell={() => {
            actions.sellJoker(open.uid);
            setOpenUid(null);
          }}
          onClose={() => setOpenUid(null)}
          nav={jokerDetailNav(run, openUid, setOpenUid)}
        />
      )}
      {openInst !== null && run.instruments.some((i) => i.uid === openInst) && (
        <InstrumentDetail run={run} uid={openInst} blockedReason={null} actions={actions} onClose={() => setOpenInst(null)} nav={instrumentDetailNav(run, openInst, setOpenInst)} />
      )}
      <div className="small muted shop-footer">
        <span>{t('shopHint')}</span>
        <span className="num" data-testid="seed">
          {t('seed')} {run.seed}
        </span>
      </div>
    </div>
  );
}
