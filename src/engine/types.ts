// 引擎基础类型：牌、牌型、契符、Boss 与对局状态。
// 本文件只有类型级依赖（Message 为结构化消息的类型，编译后不产生运行时引用），供 content 表与 engine 逻辑共同引用。
import type { Message } from '../i18n/messageCore';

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
  | 'myriad-form' | 'star-cluster' | 'void-return' | 'quench-star' | 'spirit-gather' | 'bounty' | 'time-extend' | 'star-mantle'
  // v0.7
  | 'dual-etch' | 'star-condense' | 'star-engrave' | 'star-return' | 'star-cast' | 'star-surge'
  // v0.9
  | 'gilded-frost' | 'iron-flame' | 'glass-frost' | 'flamehue'
  | 'flow-weave' | 'star-offering' | 'iron-weave' | 'glassflame';

/** 8 张星券（永久优惠券，每张全局只能获得一次） */
export type VoucherId =
  | 'lingering-interest'
  | 'light-shake'
  | 'merchant-pact'
  | 'broad-pact'
  | 'instrument-voucher'
  | 'full-hand'
  | 'returning-spin'
  | 'extended-battle';

/** 6 种星签（跳过盲注时立即结算效果） */
export type SkipTagId = 'glean' | 'daybreak' | 'orbit-trace' | 'oracle-heed' | 'mutation-drift' | 'whet-card';

/** 星签状态：待领取 / 已领取（跳过时结算） / 已失效（开始了该盲注或已错过） */
export type TagStatus = 'pending' | 'claimed' | 'forfeited';

export interface SkipTag {
  /** 0 = 小盲注，1 = 大盲注 */
  blindIndex: 0 | 1;
  id: SkipTagId;
  status: TagStatus;
}

/** 玩家持有的星仪实例（基础 2 槽，星仪券后 3 槽；上限见 RunState.instrumentLimit） */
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
  | 'reprise'
  | 'polish'
  | 'inscription'
  | 'short-chapter'
  | 'dawn-dew'
  | 'star-weave'
  | 'lone-stake'
  | 'star-interest'
  | 'resonance'
  // v0.7
  | 'first-light'
  | 'seven-star'
  | 'star-keeper'
  | 'twin-flow'
  | 'many-hues'
  | 'star-vault'
  // v0.9
  | 'ebb-tide'
  | 'cinder-keep'
  | 'star-etch'
  | 'shimmer'
  | 'one-hue'
  | 'zenith'
  | 'afternote'
  | 'lampkeeper'
  | 'twin-reflection'
  | 'linked-pearls'
  | 'abiding-light'
  | 'nurture'
  | 'all-adorned'
  | 'celestial-pivot'
  | 'starcrown'
  | 'nightfall';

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
  | 'blue-chime'
  | 'dark-lamp'
  | 'star-leak'
  | 'mute-rite'
  | 'silent-echo'
  | 'red-eclipse'
  | 'stacked-ridges'
  | 'heavy-shackle'
  // v0.9
  | 'ink-eclipse'
  | 'even-eclipse'
  | 'brief-day'
  | 'severed-flow';

export type BlindKind = 'small' | 'big' | 'boss';

/** 起始牌组（v0.7）：默认 base；旧存档缺省归一化为 base */
export type DeckId = 'base' | 'headstart' | 'margin' | 'loop';
/** 难度档（v0.7）：默认 standard；旧存档缺省归一化为 standard */
export type StakeId = 'standard' | 'headwind' | 'long-night';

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

export type CasketType = 'orbit' | 'oracle' | 'mutation' | 'joker' | 'standard';
export type CasketSize = 'small' | 'large' | 'mega';

export interface CasketOffer {
  type: CasketType;
  size: CasketSize;
  sold: boolean;
}

/** 牌面匣的选项：一张标准牌面（点数/花色），可带附魔与星印 */
export interface CardOption {
  kind: 'card';
  rank: Rank;
  suit: Suit;
  enh: Enhancement | null;
  ed: Edition | null;
}

/** 开匣阶段的一个选项 */
export type PackOption =
  | { kind: 'joker'; jokerId: JokerId }
  | { kind: 'consumable'; consumableId: ConsumableId }
  | CardOption;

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

/** 计分明细里一条贡献的结构化来源（界面按当前语言渲染；引擎不存已翻译的句子） */
export type ContributionSource =
  | { kind: 'hand'; handType: HandTypeId }
  | { kind: 'joker'; jokerId: JokerId }
  | { kind: 'card'; rank: Rank; suit: Suit; mod: Enhancement | Edition | null; debuffed: boolean };

/** 一手牌计分中的单个贡献来源 */
export interface ScoreContribution {
  kind: 'chips' | 'mult' | 'xmult';
  /** 简体中文显示名（与 v0.3 逐字一致）；仅作兼容字段，界面用 source 按语言渲染 */
  label: string;
  /** 结构化来源；v0.3 的旧存档没有这个字段，界面回退到 label */
  source?: ContributionSource;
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
  /** 起始牌组（v0.7 起；旧存档无此字段时按 base 加载） */
  deckId: DeckId;
  /** 难度档（v0.7 起；旧存档无此字段时按 standard 加载） */
  stakeId: StakeId;
  bossId: BossId;
  bossAppearances: Partial<Record<BossId, number>>;
  money: number;
  jokers: OwnedJoker[];
  /** 契符槽上限：基础 5，购买广契券后 6 */
  jokerLimit: number;
  /** 星仪槽（基础 2 个，星仪券后 3 个） */
  instruments: OwnedConsumable[];
  /** 星仪槽上限：基础 2，购买星仪券后 3 */
  instrumentLimit: number;
  /** 已拥有的星券（按获得顺序；每张全局只能获得一次） */
  vouchers: VoucherId[];
  /** 当前待售星券；null 表示本店不售星券（已购买或已全部拥有） */
  voucherOffer: VoucherId | null;
  /** 当前底注的两张星签：[小盲注, 大盲注] */
  skipTags: SkipTag[];
  /** 星签 RNG 状态：由对局种子派生，独立于主 RNG，随存档保存 */
  tagRngState: number;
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
  /** 信封版本：3 为 v0.3 起；v0.2 的存档为 2、v0.1.0 的为 1，只在迁移时读取（见 saveLegacy / saveMigrate） */
  version: 3;
  run: RunState;
}

export type CommandResult<T = undefined> =
  | { ok: true; state: RunState; value: T }
  | { ok: false; state: RunState; reason: Message; value?: undefined };
