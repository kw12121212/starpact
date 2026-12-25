import { useState } from 'react';
import type { OwnedJoker } from '../../engine/types';
import { jokerDef, RARITY_NAME } from '../../content/jokers';
import { CONSUMABLE_KIND_NAME, consumableDef, consumableSellPrice } from '../../content/consumables';
import { CASKET_CHOICES, CASKET_PRICE, CASKET_SIZE_NAME, CASKET_TYPE_NAME, itemCost, rerollPrice } from '../../engine/shop';
import { JokerCardView, JokerRow } from '../components/JokerRow';
import { JokerDetail } from '../components/JokerDetail';
import { ART } from '../art/images';
import { STR } from '../strings';
import type { ScreenProps } from './Title';

export function ShopScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const shop = run.shop!;
  const [openUid, setOpenUid] = useState<number | null>(null);
  const open = run.jokers.find((j) => j.uid === openUid) as OwnedJoker | undefined;
  const price = rerollPrice(run.jokers, shop);
  const jokersFull = run.jokers.length >= run.jokerLimit;
  const instrumentsFull = run.instruments.length >= 2;

  // 开匣阶段：展示星匣与选项，阻断商店操作
  if (run.phase === 'pack' && shop.pack) {
    const pack = shop.pack;
    return (
      <div className="center-page" data-testid="pack-screen">
        <div className="row-between">
          <h1>
            {CASKET_TYPE_NAME[pack.type]}（{CASKET_SIZE_NAME[pack.size]}）
          </h1>
          <span className="num" data-testid="money">
            {STR.money} ${run.money}
          </span>
        </div>
        <p className="small muted" data-testid="pack-hint">
          开匣中：选择 1 个选项或跳过；开匣期间不能重摇、离店、购买、使用或出售。
        </p>
        <div className="shop-grid" data-testid="pack-options">
          {pack.options.map((option, i) =>
            option.kind === 'joker' ? (
              <div className="shop-card" key={i} data-testid={`pack-option-${i}`}>
                <JokerCardView joker={{ uid: -1 - i, id: option.jokerId, disabled: false, faceDown: false }} interactive={false} />
                <div className="info">
                  <strong>
                    {jokerDef(option.jokerId).name}
                    <span className={`rarity ${jokerDef(option.jokerId).rarity}`} style={{ marginLeft: 8 }}>
                      {RARITY_NAME[jokerDef(option.jokerId).rarity]}
                    </span>
                  </strong>
                  <span className="desc">{jokerDef(option.jokerId).desc}</span>
                  <button type="button" className="btn btn-small btn-primary" onClick={() => actions.pickPackOption(i)}>
                    选择
                  </button>
                </div>
              </div>
            ) : (
              <div className="shop-card" key={i} data-testid={`pack-option-${i}`}>
                <img className="pack-art" src={ART.consumable(option.consumableId)} alt="" loading="lazy" data-testid={`pack-art-${i}`} />
                <div className="info">
                  <strong>
                    {consumableDef(option.consumableId).name}
                    <span className="rarity uncommon" style={{ marginLeft: 8 }}>
                      {CONSUMABLE_KIND_NAME[consumableDef(option.consumableId).kind]}
                    </span>
                  </strong>
                  <span className="desc">{consumableDef(option.consumableId).desc}</span>
                  <button type="button" className="btn btn-small btn-primary" onClick={() => actions.pickPackOption(i)}>
                    选择
                  </button>
                </div>
              </div>
            ),
          )}
        </div>
        <div className="row wrap">
          <button type="button" className="btn" onClick={() => actions.skipPack()} data-testid="pack-skip">
            跳过
          </button>
        </div>
        <span className="small muted num" data-testid="seed">
          {STR.seed} {run.seed}
        </span>
      </div>
    );
  }

  return (
    <div className="center-page" data-testid="shop-screen">
      <div className="row-between">
        <h1>{STR.shop}</h1>
        <span className="num" data-testid="money">
          {STR.money} ${run.money}
        </span>
      </div>
      <div className="shop-grid" data-testid="shop-offers">
        {shop.items.map((item, slot) => {
          const cost = itemCost(item);
          const isJoker = item.kind === 'joker';
          const full = isJoker ? jokersFull : instrumentsFull;
          const blocked = item.sold ? '已售出' : full ? (isJoker ? STR.slotsFull : '星仪槽已满') : run.money < cost ? STR.notEnoughMoney : null;
          const name = isJoker ? jokerDef(item.jokerId!).name : consumableDef(item.consumableId!).name;
          return (
            <div className="shop-card" key={slot} data-testid={`shop-slot-${slot}`}>
              {isJoker ? (
                <JokerCardView joker={{ uid: -1 - slot, id: item.jokerId!, disabled: false, faceDown: false }} interactive={false} />
              ) : (
                <img className="pack-art" src={ART.consumable(item.consumableId!)} alt="" loading="lazy" />
              )}
              <div className="info">
                <strong>
                  {name}
                  {isJoker ? (
                    <span className={`rarity ${jokerDef(item.jokerId!).rarity}`} style={{ marginLeft: 8 }}>
                      {RARITY_NAME[jokerDef(item.jokerId!).rarity]}
                    </span>
                  ) : (
                    <span className="rarity uncommon" style={{ marginLeft: 8 }}>
                      {CONSUMABLE_KIND_NAME[consumableDef(item.consumableId!).kind]}
                    </span>
                  )}
                </strong>
                <span className="desc">{isJoker ? jokerDef(item.jokerId!).desc : consumableDef(item.consumableId!).desc}</span>
                <span className="small num" data-testid={`shop-price-${slot}`}>
                  ${cost}
                </span>
                <button
                  type="button"
                  className="btn btn-small btn-primary"
                  disabled={blocked !== null}
                  onClick={() => actions.buyShopItem(slot)}
                  data-testid={`shop-buy-${slot}`}
                  aria-label={`${STR.buy}${name}（$${cost}）${blocked ? `：${blocked}` : ''}`}
                >
                  {blocked ?? `${STR.buy} $${cost}`}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <h2 className="small muted">星匣</h2>
      <div className="shop-grid" data-testid="shop-caskets">
        {shop.caskets.map((casket, slot) => {
          const cost = CASKET_PRICE[casket.size];
          const needJokerSlot = casket.type === 'joker';
          const full = needJokerSlot ? jokersFull : instrumentsFull;
          const blocked = casket.sold ? '已售出' : full ? (needJokerSlot ? '契符槽已满' : '星仪槽已满') : run.money < cost ? STR.notEnoughMoney : null;
          const label = `${CASKET_TYPE_NAME[casket.type]}·${CASKET_SIZE_NAME[casket.size]}`;
          return (
            <div className="shop-card" key={slot} data-testid={`casket-slot-${slot}`}>
              <img className="pack-art" src={ART.casket(casket.type)} alt="" loading="lazy" data-testid={`casket-art-${slot}`} data-casket-type={casket.type} />
              <div className="info">
                <strong>{label}</strong>
                <span className="desc">
                  {CASKET_CHOICES[casket.size]} 选 1
                </span>
                <span className="small num" data-testid={`casket-price-${slot}`}>
                  ${cost}
                </span>
                <button
                  type="button"
                  className="btn btn-small btn-primary"
                  disabled={blocked !== null}
                  onClick={() => actions.buyCasket(slot)}
                  data-testid={`casket-buy-${slot}`}
                  aria-label={`购买${label}（$${cost}）${blocked ? `：${blocked}` : ''}`}
                >
                  {blocked ?? `购买 $${cost}`}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="row wrap">
        <button type="button" className="btn" disabled={run.money < price} onClick={() => actions.rerollShop()} data-testid="reroll-shop">
          {STR.reroll} ${price}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => actions.leaveShop()} data-testid="leave-shop">
          {STR.leaveShop}
        </button>
      </div>
      <section className="panel">
        <div className="row-between">
          <span className="small muted">{STR.owned}</span>
          <span className="small muted" data-testid="joker-slots">
            {run.jokers.length} / {run.jokerLimit}
          </span>
        </div>
        <JokerRow jokers={run.jokers} limit={run.jokerLimit} canAdjust onOpen={setOpenUid} />
      </section>
      <section className="panel">
        <div className="row-between">
          <span className="small muted">星仪</span>
          <span className="small muted" data-testid="instrument-slots">
            {run.instruments.length} / 2
          </span>
        </div>
        <div className="joker-row" data-testid="instrument-row">
          {run.instruments.map((inst) => {
            const def = consumableDef(inst.id);
            return (
              <button
                type="button"
                className="jcard uncommon"
                key={inst.uid}
                data-testid={`instrument-${inst.uid}`}
                onClick={() => actions.sellInstrument(inst.uid)}
                aria-label={`出售${def.name}（$${consumableSellPrice(def.cost)}）`}
              >
                <span className="jlabel">
                  <span className="jname">{def.name}</span>
                  <span className="jprice">$ {consumableSellPrice(def.cost)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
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
        />
      )}
      <div className="small muted" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        出售契符或星仪可得买价的一半（最低 $1）。点星仪即出售。
      </div>
      <span className="small muted num" data-testid="seed">
        {STR.seed} {run.seed}
      </span>
    </div>
  );
}
