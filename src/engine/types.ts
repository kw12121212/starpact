// 引擎基础类型：牌、牌型、契符、Boss 与对局状态。
// 本文件零依赖，供 content 表与 engine 逻辑共同引用。

export type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds';

/** 2–10 为面值，11=J，12=Q，13=K，14=A */
export type Rank = number;

/** 附魔（每张牌最多 1 种，后施加覆盖）：炽核 +30 筹码、流彩 +4 倍率、万华 万能花色、铁星 留牌 ×1.5、岁金 回合末留手 +$3、琉璃 ×2 且 1/4 碎裂 */
export type Enhancement = 'ember-core' | 'flow-tint' | 'myriad' | 'iron-star' | 'gold-year' | 'glass';

/** 星印（每张牌最多 1 种，后施加覆盖）：霜印 +50 筹码、焰印 +10 倍率、虹印 ×1.5 */
export type Edition = 'frost-mark' | 'flame-mark' | 'rainbow-mark';

export interface Card {
  /** 实例标识：对局内唯一、随存档保存；选牌、强制牌、旧痕、改造与复制都按它区分 */
  uid: number;
  rank: Rank;
  suit: Suit;
  /** 附魔；缺省为无 */
  enh?: Enhancement | null;
  /** 星印；缺省为无 */
  ed?: Edition | null;
}

export type HandTypeId =
  | 'high-card'
  | 'pair'
  | 'two-pair'
  | 'three-of-a-kind'
  | 'straight'
  | 'flush'
  | 'full-house'
  | 'four-of-a-kind'
  | 'straight-flush'
  | 'five-of-a-kind'
  | 'flush-house'
  | 'flush-five';

export type Rarity = 'common' | 'uncommon' | 'rare';

/** 12 个牌型的当前等级（新局均为 1，星轨升级） */
export type HandLevels = Record<HandTypeId, number>;

export type ConsumableId =
  | 'lone-star' | 'twin-birth' | 'co-shine' | 'tri-star' | 'flow-order' | 'even-glow' | 'full-hall' | 'four-signs' | 'silver-river' | 'five-lights' | 'canopy' | 'sky-vault'
  | 'forge-star' | 'spark-flame' | 'melt-form' | 'night-watch' | 'gather-gold' | 'split-crystal' | 'frost-etch' | 'flame-etch' | 'rainbow-etch' | 'star-fall' | 'guide-star' | 'mirror-shade'
  | 'myriad-form' | 'star-cluster' | 'void-return' | 'quench-star' | 'spirit-gather' | 'bounty' | 'time-extend' | 'star-mantle';

/** 玩家持有的星仪实例（2 槽） */
export interface OwnedConsumable {
  uid: number;
  id: ConsumableId;
}

export type JokerId =
  | 'stardust'
  | 'gravel'
  | 'twin-star'
  | 'tri-glow'
  | 'prism'
  | 'afterglow'
  | 'stockpile'
  | 'spatter'
  | 'ember-heart'
  | 'dusk-blade'
  | 'gilt'
  | 'root-cudgel'
  | 'even-cadence'
  | 'odd-cadence'
  | 'guise'
  | 'grin'
  | 'coffer'
  | 'echo'
  | 'night-veil'
  | 'fourfold'
  | 'byway'
  | 'mayhem'
  | 'hoard'
  | 'nine-sky'
  | 'flower-vase'
  | 'minstrel'
  | 'corona'
  | 'eclipse'
  | 'crown'
  | 'reprise';

export type BossId =
  | 'grapple'
  | 'flame-sever'
  | 'dim-gold'
  | 'withered-vine'
  | 'black-thorn'
  | 'mind-read'
  | 'shackle'
  | 'old-scar'
  | 'rampart'
  | 'silver-pin'
  | 'crystal-etch'
  | 'sun-fruit'
  | 'shadow-frond'
  | 'amethyst-colossus'
  | 'scarlet-core'
  | 'blue-chime';

export type BlindKind = 'small' | 'big' | 'boss';

export type Phase = 'blind-select' | 'round' | 'cashout' | 'shop' | 'pack' | 'victory' | 'defeat';

/** 玩家持有的契符实例；uid 由对局内递增计数器分配，稳定可序列化 */
export interface OwnedJoker {
  uid: number;
  id: JokerId;
  /** 绯心：本手被禁用 */
  disabled: boolean;
  /** 曜果：翻面不可见 */
  faceDown: boolean;
}

/** 商店商品位的类别 */
export type ShopItemKind = 'joker' | 'oracle' | 'orbit';

export interface ShopItem {
  kind: ShopItemKind;
  /** kind = joker 时的契符 */
  jokerId: JokerId | null;
  /** kind = oracle / orbit 时的星仪 */
  consumableId: ConsumableId | null;
  sold: boolean;
}

export type CasketType = 'orbit' | 'oracle' | 'mutation' | 'joker';
export type CasketSize = 'small' | 'large' | 'mega';

export interface CasketOffer {
  type: CasketType;
  size: CasketSize;
  sold: boolean;
}

/** 开匣阶段的一个选项 */
export type PackOption =
  | { kind: 'joker'; jokerId: JokerId }
  | { kind: 'consumable'; consumableId: ConsumableId };

/** 开匣阶段：所开星匣与其选项 */
export interface PackState {
  type: CasketType;
  size: CasketSize;
  options: PackOption[];
}

export interface ShopState {
  /** 2 个商品位 */
  items: ShopItem[];
  /** 2 个星匣位 */
  caskets: CasketOffer[];
  /** 已付费重摇次数，决定下一次重摇价格 */
  paidRerolls: number;
  /** 混沌：本店是否已用过免费重摇 */
  freeRerollUsed: boolean;
  /** 非空表示正在开匣（phase = pack） */
  pack: PackState | null;
}

export interface RunStats {
  handsPlayed: number;
  blindsBeaten: number;
  bestHandScore: number;
}

/** 一手牌计分中的单个贡献来源 */
export interface ScoreContribution {
  kind: 'chips' | 'mult' | 'xmult';
  /** 显示名：牌型名、牌 id、契符名等 */
  label: string;
  value: number;
  /** 计入后的倍率快照，仅用于界面演示 */
  multAfter: number;
  /** 计入后的筹码快照 */
  chipsAfter: number;
}

export interface HandResult {
  handType: HandTypeId;
  scoringCardUids: number[];
  chips: number;
  mult: number;
  score: number;
  contributions: ScoreContribution[];
  /** 读心拒绝的出牌 */
  rejected: boolean;
}

export interface RunState {
  schema: 'starpact-run';
  seed: string;
  rngState: number;
  phase: Phase;
  ante: number;
  blindIndex: 0 | 1 | 2;
  bossId: BossId;
  bossAppearances: Partial<Record<BossId, number>>;
  money: number;
  jokers: OwnedJoker[];
  jokerLimit: number;
  /** 星仪槽（2 个） */
  instruments: OwnedConsumable[];
  deck: Card[];
  drawPile: Card[];
  hand: Card[];
  discardPile: Card[];
  /** 本底注已打出的牌实例（旧痕用） */
  playedThisAnte: number[];
  /** 本回合已打出的牌型（回响用） */
  handTypesThisRound: HandTypeId[];
  /** 12 个牌型的当前等级（星轨升级） */
  handLevels: HandLevels;
  handsLeft: number;
  discardsLeft: number;
  /** 本轮已用弃牌数（积存条件用） */
  discardsUsed: number;
  handSize: number;
  roundScore: number;
  shop: ShopState | null;
  /** 已进入过的商店数（首店第 1 个星匣位必为契符匣） */
  shopCount: number;
  lastHand: HandResult | null;
  /** 青铃：当前强制选中的手牌实例 */
  forcedCardUid: number | null;
  /** 幽叶：是否仍在禁用全部扑克牌 */
  shadowFrondActive: boolean;
  /** 绯心：上一手禁用的契符 uid */
  scarletPrevUid: number | null;
  stats: RunStats;
  uidCounter: number;
  /** 下一个可分配的星仪实例 uid */
  instrumentCounter: number;
  /** 下一个可分配的牌实例 uid（标准牌组占 1–52） */
  cardUidCounter: number;
}

export interface SaveEnvelope {
  schema: 'starpact-save';
  /** 信封版本：2 为 v0.2 起；v0.1.0 的旧档为 1，只在迁移时读取（见 saveLegacy） */
  version: 2;
  run: RunState;
}

export type CommandResult<T = undefined> =
  | { ok: true; state: RunState; value: T }
  | { ok: false; state: RunState; reason: string; value?: undefined };
