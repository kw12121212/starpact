// 美术清单只读校验（只读本仓库文件，不访问网络、不调用任何生成服务）。
// 口径：全部 158 张位图均为 gflow 原图（v0.1.0 的 52 张 + v0.2 的 36 张 + v0.3 的 27 张 + v0.7 的 15 张 + v0.9 的 28 张）。
// - v0.9（change v09-content-expansion）的 28 张（契符 16 / 星蚀 4 / 星仪 8）为 2026-12-31 生成的 gflow 原图，开发期的占位图与占位脚本已全部替换、未入库；
//   V9_PLACEHOLDER_STAGE 是实现期的两阶段开关（true = 占位阶段放宽），现为 false，下方最终严格断言（NARWHAL / media id / sha256 / 清单口径）全部生效；
// - v0.2 在清单里记为 36 张 gflow 原图（其中 8 张为 2026-12-26 的替换批）；v0.3 的 27 张为 2026-12-26 的换图批；
// - v0.7 的 15 张（契符 6 / 星蚀 3 / 星仪 6）为 2026-12-30 生成，开发期的占位图已全部替换、未入库；
// - 任何文件里都不得再出现占位措辞或占位脚本，也不得回退到 v0.2 / v0.3 / v0.7 的过渡期口径；
// - public/assets/gen 下的 156 个 WebP 全部由 gflow 原图派生、都在清单里逐张登记，契符 / 星蚀 / 星仪 / 星匣 / 星券 / 星签均为 256×256。
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BOSSES } from '../../src/content/bosses';
import { CONSUMABLES } from '../../src/content/consumables';
import { JOKERS } from '../../src/content/jokers';
import { VOUCHERS } from '../../src/content/vouchers';
import { SKIP_TAGS } from '../../src/content/skipTags';
import { ART } from '../../src/ui/art/images';

/** v0.9 占位阶段开关：gflow 任务（content-v09-art-gflow）出齐 28 张真图后置 false */
const V9_PLACEHOLDER_STAGE = false;

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');
const DOC = read('docs/ART_ASSETS.md');
const GEN = join(ROOT, 'public', 'assets', 'gen');

/** v0.7 新增的 15 张（2026-12-30，gflow 原图）：按目录分组，顺序 = 清单逐张记录 #116–#130 */
const V7_ART = {
  jokers: ['first-light', 'seven-star', 'star-keeper', 'twin-flow', 'many-hues', 'star-vault'],
  bosses: ['stacked-ridges', 'red-eclipse', 'heavy-shackle'],
  consumables: ['dual-etch', 'star-condense', 'star-engrave', 'star-return', 'star-cast', 'star-surge'],
} as const;
const V7_ORDER = Object.values(V7_ART).flat();
const V7_FILES = Object.entries(V7_ART).flatMap(([group, keys]) => (keys as readonly string[]).map((k) => `${group}/${k}.webp`));
/** v0.7 的 15 张在 Flow 项目里的 media id（清单逐张记录与文件表必须与之一致） */
const V7_MEDIA: Record<string, string> = {
  'first-light': 'fc60da14-0d7b-437f-b7a8-88c9b9515829',
  'seven-star': 'fec5b9ad-f9a3-4a02-a99b-0fa593186837',
  'star-keeper': '97b41292-6b41-4568-982b-56f3ace7857e',
  'twin-flow': '4d877366-333c-4e62-a52d-d48622ffe0e5',
  'many-hues': '051ae1bd-117f-4717-9009-76a9cec68077',
  'star-vault': 'ab45d4fd-57a7-40d6-8254-0fd0490f0c09',
  'stacked-ridges': 'cd7a1694-22bb-495e-b596-b493ecfdec4b',
  'red-eclipse': '766055e5-8b71-403c-87ff-4291053c5e28',
  'heavy-shackle': 'c8b1645a-68a8-4d31-9f95-f40e78e47da2',
  'dual-etch': 'dc267eb3-faa8-4d13-9c78-6589decdf7ee',
  'star-condense': 'b687e6cb-6e3b-42e1-9b98-8ca1ecfd93bc',
  'star-engrave': 'ae2f500f-9c81-47a5-a923-71a2b845b221',
  'star-return': 'bb8d7881-5df2-4b43-a4a9-2fbb6e008f25',
  'star-cast': 'f2181240-82a1-4f49-bea5-856553b62311',
  'star-surge': '4638c1a8-74f4-40b4-80a8-bf2cc7d1c4a9',
};
/** v0.7 的 15 张 web 文件 sha256（替换占位图后的真图；既有 113 张不得被改动） */
const V7_SHA256: Record<string, string> = {
  'jokers/first-light.webp': '4229ab7a3ca50d5044a62464b0ddc57f49a3a6c9dc1fd33f600ca55e5ded2ebc',
  'jokers/seven-star.webp': '88cbbcbe8e83b6da3ca3b7041f450da866ddfaa44a3a81be32aeeb52a54b287a',
  'jokers/star-keeper.webp': '1c9acde97ed3ce19096b43d6c1c2ba489773812b8916c5d59014dba88cfc7f70',
  'jokers/twin-flow.webp': '074d465ad77bf9cd262c3956a7f4c8bc2f6c71a3bafc0cdb0c6c882ae5cd05a9',
  'jokers/many-hues.webp': 'b0edf4d863f6ac8054c06679ec8a65abfde9f4f878e0558a9c90d6bf6d7253a7',
  'jokers/star-vault.webp': 'c41fd540c84916a308fe727e2d36af9215451c0a5dd4826be433ef3673fc0dd9',
  'bosses/stacked-ridges.webp': 'd8d93e1f7a124fbc2ebe796d4894656dec65266073aa41444ac8e6500ebdbdc3',
  'bosses/red-eclipse.webp': '310a518d3c99a034851de19e03d8e6c20a6ef7fb950f7be279ed53b3e9bffd5c',
  'bosses/heavy-shackle.webp': 'f7885776b692448ac51f375986d98b9e4940cb038e58329740ee88d7f97bc408',
  'consumables/dual-etch.webp': '7db77523d60c5b0055088f1c17d3e872942cfc6738dbbe2b45ee5ad3f11fcffc',
  'consumables/star-condense.webp': '8e6c1251f704f97c7c457217b10d2b99ab50ca77ed5395bb6a623fd034b7bd3a',
  'consumables/star-engrave.webp': '1c4ef61f81976169762f2d818766c423f34fc839c468618a434cc912625275a3',
  'consumables/star-return.webp': '85748cbab6d82517a5fe4aef9cc0d6132cc7eeb2776e31e7c39959c795247edb',
  'consumables/star-cast.webp': 'c3918f2cf29b92e33a95cecb2ef5d7bc57ef77fde554822f4592bbad5a81e020',
  'consumables/star-surge.webp': '8de9aedd833b2128863f3c30a846a0bc256e3201d0150004a3240fc851cbfaad',
};

/** v0.9 新增的 28 项（change v09-content-expansion，design 定稿 id）：按目录分组，顺序 = 清单逐张记录 #131–#158 */
const V9_ART = {
  jokers: ['ebb-tide', 'cinder-keep', 'star-etch', 'shimmer', 'one-hue', 'zenith', 'afternote', 'lampkeeper', 'twin-reflection', 'linked-pearls', 'abiding-light', 'nurture', 'all-adorned', 'celestial-pivot', 'starcrown', 'nightfall'],
  bosses: ['ink-eclipse', 'even-eclipse', 'brief-day', 'severed-flow'],
  consumables: ['gilded-frost', 'iron-flame', 'glass-frost', 'flamehue', 'flow-weave', 'star-offering', 'iron-weave', 'glassflame'],
} as const;
const V9_ORDER = Object.values(V9_ART).flat();
const V9_FILES = Object.entries(V9_ART).flatMap(([group, keys]) => (keys as readonly string[]).map((k) => `${group}/${k}.webp`));
/** v0.9 的 28 张在 Flow 项目里的 media id 与 web 文件 sha256：占位阶段为空；gflow 任务出图后填入，清单逐张记录与文件表必须与之一致 */
/** v0.9 的 28 个 media id（gflow 返回 images[0].media_name，与清单逐张记录 / 文件表 / 提示词小节一致） */
const V9_MEDIA: Record<string, string> = {
  'ebb-tide': 'fad1d3bc-852b-44b1-9553-3b1ee090928a',
  'cinder-keep': '824b453e-a3f0-4732-a56d-748a7d1d44d8',
  'star-etch': 'c7388c40-66ab-479d-a7f5-3b5a91fab28f',
  'shimmer': '877d5daf-379f-4100-8562-162628e890f2',
  'one-hue': '9fafc730-2775-48f3-8c54-9b7e333428c6',
  'zenith': '2c07bff8-6dce-44f6-9fbf-fa1ab06727e1',
  'afternote': '6130ba3e-7f83-4060-84ee-752a3ea08f5d',
  'lampkeeper': 'f4888868-515c-4a0f-ab05-995b707bbec9',
  'twin-reflection': '1b9bc804-5a7e-43a3-af58-cdda52cdd2a6',
  'linked-pearls': '55a44459-1741-4b88-823e-61799f34ba3b',
  'abiding-light': 'f7287620-3193-40f2-954d-4ea4cde76d96',
  'nurture': 'f8964c41-f961-43d0-aa13-da947c3f1c6a',
  'all-adorned': '2fb49e09-2fc9-436d-b237-45b55f7dcc18',
  'celestial-pivot': 'e32efa03-fb4e-4132-914b-01c4b409d9a1',
  'starcrown': 'b9806840-057e-4889-9c1e-1ef940501e25',
  'nightfall': '2b112f37-3e85-4453-853b-f21e316b08f7',
  'ink-eclipse': '193e2d0f-c92f-49e2-ab62-816de6b710e8',
  'even-eclipse': 'bd78f0c7-e64b-4cda-8caf-bda9596591ca',
  'brief-day': '24f22dbf-978c-4672-adda-6a8f6c67acec',
  'severed-flow': 'b4a90017-84e2-4a9b-88cd-d8347dbd0ca3',
  'gilded-frost': 'c41e3ec0-9c59-4cd1-82cd-7e60485da2b0',
  'iron-flame': '52764ade-fed6-40ce-a461-4340865f2781',
  'glass-frost': '246eeeba-815c-4c19-8322-37fd128e7f42',
  'flamehue': '8e760e89-bd27-427c-8ad5-8cd78bb55f02',
  'flow-weave': '94783894-eaf4-43c7-88fa-d06d398abf4b',
  'star-offering': '895e3213-52c2-4ab8-9579-e5a11c111c7a',
  'iron-weave': 'fa0fef7d-494c-4616-8fce-0534ce12f701',
  'glassflame': '192eef69-9901-4787-b99c-f8f39dad508a',
};
/** v0.9 的 28 个 WebP（256×256，q85，Lanczos，与 derive-art.mjs 同口径）的 sha256；键为 public/assets/gen 下的相对路径 */
const V9_SHA256: Record<string, string> = {
  'jokers/ebb-tide.webp': '02564545eb0c2f2040f4501c9375b4def9cd41a02dad072c42bc9bc195c4de79',
  'jokers/cinder-keep.webp': 'd607bd3bc3a90710d7df4db51e5bf90d7b387acf0548c9ba9db331d11d7e1dc0',
  'jokers/star-etch.webp': 'f34fd35ae2cf7704b77df1b226ab2a97b7a32c5ac7bf940d2cdebdf9868e6e7e',
  'jokers/shimmer.webp': '9708547806295b0c9642863adb75a2c071eaa244ee71259e8de1a4ba52600283',
  'jokers/one-hue.webp': 'd7c0bc03aed0fc4b7cb8e54966a7bc1d7aa61d330f38190351d9a82684c92b48',
  'jokers/zenith.webp': 'ac9198aabef708f80bd37da0e0f1768d192c4c606d3e38453924605741a74162',
  'jokers/afternote.webp': '705fa8db6f4c699d7960f6f1a2f100bd69c1db1c46b2d16e0cf5e2767ecb50ad',
  'jokers/lampkeeper.webp': '6b0b39524140ab08e34ddd0a8bfdeb4c26cfa865984dd7b845f8e1782777f363',
  'jokers/twin-reflection.webp': '8ca0c1b0c6295b7db9519a7c50b54b5ceff93126e247269c0bd9c9d5d482cdff',
  'jokers/linked-pearls.webp': '574efea49fde2c77e8f2d42789fc0ab06cbad312527e1f8701c67c9a6876b8d5',
  'jokers/abiding-light.webp': 'ea3d2444ac60204ddb589301e6cea9935bf7c3c8488a352f0a63bd0b39994a1f',
  'jokers/nurture.webp': '8461b5548b01b10a8e89962bb5f8e6e2ecad651e1f870b1d4b9e662962818301',
  'jokers/all-adorned.webp': '9ce5a6e98186a7e90a5304b22a14cd28dac37c46bf549669061b5fd8dd3a5542',
  'jokers/celestial-pivot.webp': 'de7fa06701e8993ff0a526dbed4a69afab32220bf579909ed6e1acd3cc37bdbe',
  'jokers/starcrown.webp': '1ec6f13c5318c6f44dc6b8df1daab9c2a15f0b5c2e7abde14957bb20e8de9b90',
  'jokers/nightfall.webp': '1469eecb35f61638e843645da1c6fa2d083157d26f3dedcaa9d00ac289240999',
  'bosses/ink-eclipse.webp': 'fe5e5a41677a1523d126f61350a0a6e3ae4a24a18aa325105cebccee0e3923bd',
  'bosses/even-eclipse.webp': '83851f8a75b8c07c98e77033adc9f82ad99349b3ad0c818ee3cf1974d060fdeb',
  'bosses/brief-day.webp': 'e2370f726c12b1ff43ce5d739e64570152c04196d4b297c0cdb71410154ad793',
  'bosses/severed-flow.webp': 'b6ac543978899d7a61ae070287de50ec291451cae555e56812829eda33c7feb3',
  'consumables/gilded-frost.webp': '608a8c0154d753b13b3605a6c9ea2304944d59d0db0d85d76c355866a9ca3e82',
  'consumables/iron-flame.webp': '157a2a33a9a3a8c1fff54f8eee724575460463e753a7c00820dd1740eff7dbd0',
  'consumables/glass-frost.webp': '90ccd56edfc351db3179b42c459ba7e8b6d3c142a2221aff828f0bc2722d3fba',
  'consumables/flamehue.webp': 'c0203feccc847acd2c196df94fc6d406a4955f8bf39bdf68d210db35c54995b7',
  'consumables/flow-weave.webp': '1e6e55069e09c8f4953d6cf86be2d5bc97f0bffb6ebfa57217135c8f9a5f1bb4',
  'consumables/star-offering.webp': '7273b0a435e5bacedb01484261a39073b6ec11811dc95cb4dd6ff3e86200d722',
  'consumables/iron-weave.webp': '3c7769c008bb91adbccb22ee0cbfe986b73656cb2d345b7e70cf0ecf1c18c209',
  'consumables/glassflame.webp': '966664ca8d6bf5ecc45026fe2b753da19420977426959460ac5a65f0b16a733c',
};
const V9_PLACEHOLDER_ROW = '占位（待 gflow 替换）';
const V9_SCRIPT = 'scripts/gen-placeholder-art-v09.mjs';

/** v0.2 在 2026-12-25 用 gflow 生成的 28 张星仪图（星轨 12、星谕 12、星变 4） */
const V2_FIRST_28 = [
  'lone-star', 'twin-birth', 'co-shine', 'tri-star', 'flow-order', 'even-glow', 'full-hall', 'four-signs', 'silver-river', 'five-lights', 'canopy', 'sky-vault',
  'forge-star', 'spark-flame', 'melt-form', 'night-watch', 'gather-gold', 'split-crystal', 'frost-etch', 'flame-etch', 'rainbow-etch', 'star-fall', 'guide-star', 'mirror-shade',
  'myriad-form', 'star-cluster', 'void-return', 'quench-star',
];
/** v0.2 在 2026-12-26 用 gflow 替换生成的 8 张（星变 4、星匣 4） */
const V2_REPLACED_8 = ['spirit-gather', 'bounty', 'time-extend', 'star-mantle', 'orbit', 'oracle', 'mutation', 'joker'];
/** v0.3 在 2026-12-26 用 gflow 生成的 27 张（契符 8、星蚀 4、星券 8、星签 6、牌面匣 1），与生成顺序一致 */
const V3_ART: Record<'jokers' | 'bosses' | 'vouchers' | 'tags' | 'caskets', string[]> = {
  jokers: ['polish', 'inscription', 'short-chapter', 'dawn-dew', 'star-weave', 'lone-stake', 'star-interest', 'resonance'],
  bosses: ['dark-lamp', 'star-leak', 'mute-rite', 'silent-echo'],
  vouchers: ['lingering-interest', 'light-shake', 'merchant-pact', 'broad-pact', 'instrument-voucher', 'full-hand', 'returning-spin', 'extended-battle'],
  tags: ['glean', 'daybreak', 'orbit-trace', 'oracle-heed', 'mutation-drift', 'whet-card'],
  caskets: ['standard'],
};
const V3_ORDER = Object.values(V3_ART).flat();
const V3_FILES = Object.entries(V3_ART).flatMap(([group, keys]) => keys.map((k) => `${group}/${k}.webp`));
/** v0.3 的 27 张在 Flow 项目里的 media id（清单逐张记录必须与之一致） */
const V3_MEDIA: Record<string, string> = {
  polish: 'e5a79564-f9d2-4681-835a-ffed25c0b9a8',
  inscription: '99d86e41-0d6f-40b5-8084-c426464437c9',
  'short-chapter': 'd79c9564-f765-4281-9ca5-4aec7edfd078',
  'dawn-dew': '2a4a6c5c-eeb3-4d39-bf7a-7cd514c1676a',
  'star-weave': '04512210-204e-462f-9b50-dbfbebd20faa',
  'lone-stake': '88b3e254-1686-4b55-83bb-f3a091e579ee',
  'star-interest': '9e7aeab7-8305-4614-955a-9fb22151260a',
  resonance: 'cce6fbb4-4de2-41e0-9d8c-6514ff292d3c',
  'dark-lamp': '8dce7338-a795-4c78-8fcc-f16ed5141d12',
  'star-leak': '11a869bd-2a20-46f1-8cfe-48245a349873',
  'mute-rite': '089369db-2e5f-4164-aa35-1eed383e3f06',
  'silent-echo': '2804b4bf-c4e5-4150-ac6e-b3c43e8b7c63',
  'lingering-interest': '69c39aab-61cf-4b6b-99a6-56cb730e4f66',
  'light-shake': '6774e5a2-8e6c-495f-88aa-cf62d7ee908c',
  'merchant-pact': '067d1ede-0f14-4a90-ac50-b99088fd5af0',
  'broad-pact': '996f46b9-aa92-462c-86a2-6be86c699fcb',
  'instrument-voucher': '7c3e1c30-4d01-4469-a139-be2fb7e16f8d',
  'full-hand': '20974607-1e56-47cc-ae3a-29caea15938f',
  'returning-spin': 'dab785dd-480a-450c-a7eb-066daa4dddf8',
  'extended-battle': '80f73aee-57a8-4127-83a9-f4074d1cb4bb',
  glean: 'b9ff65a6-ec23-46c7-84ed-3a8de1a5d2ce',
  daybreak: '11088e77-4b47-4b4e-ba9d-ed4ef0366e0d',
  'orbit-trace': 'f3840996-2e24-4044-97e2-754170fdc961',
  'oracle-heed': '6c90c02b-7cef-448e-8cd6-906b8ab437f2',
  'mutation-drift': '064e9199-241f-4a67-8f2c-20a8fe846983',
  'whet-card': 'a66a2735-3fdb-4b52-8a6e-03e88ea6fc72',
  standard: '4946bc86-4d31-4d92-8005-c593ed063c61',
};
const REL_OF: Record<string, string> = {
  ...Object.fromEntries(V7_FILES.map((rel) => [rel.split('/').pop()!.replace(/\.webp$/, ''), rel])),
  ...Object.fromEntries(V9_FILES.map((rel) => [rel.split('/').pop()!.replace(/\.webp$/, ''), rel])),
  ...Object.fromEntries(V2_FIRST_28.map((k) => [k, `consumables/${k}.webp`])),
  'spirit-gather': 'consumables/spirit-gather.webp',
  bounty: 'consumables/bounty.webp',
  'time-extend': 'consumables/time-extend.webp',
  'star-mantle': 'consumables/star-mantle.webp',
  orbit: 'caskets/orbit.webp',
  oracle: 'caskets/oracle.webp',
  mutation: 'caskets/mutation.webp',
  joker: 'caskets/joker.webp',
  ...Object.fromEntries(Object.entries(V3_ART).flatMap(([group, keys]) => keys.map((k) => [k, `${group}/${k}.webp`]))),
};
const NEW_PROJECT = 'e0143777-0d2b-4eca-a4db-df7fcdb5f92b';
const OLD_PROJECT = 'caccacfd-b57c-4cbb-8187-d2d22f4683da';
/** 与全部原图相同的提示词模板开头 */
const PROMPT_PREFIX = 'Original digital illustration for an astrology-themed poker roguelite card game';
/** v0.2 占位的过渡期口径（带计数的说法）：不得再出现；「v0.2 占位已全部替换」这类陈述不算 */
const V2_PLACEHOLDER_RESIDUE = /gflow 原图 80|v0\.2 占位 ?\d|v0\.2 的 28 张|web 文件 78 个|35 张占位|程序生成占位（8 张|gen-placeholder-art\.mjs/;
/** v0.3 过渡期的占位口径：换图后任何文件里都不得出现 */
const V3_PLACEHOLDER_RESIDUE = /程序生成占位|程序化占位|gen-placeholder-art|待 gflow 替换|v0\.3 占位|gflow 原图 88 \+|占位 27/;
/** 占位阶段对 docs/ART_ASSETS.md 仍要拦的 v0.2 / v0.3 过渡期残留（去掉 v0.9 占位段合法使用的「待 gflow 替换」「gen-placeholder-art」） */
const V3_PLACEHOLDER_RESIDUE_KEEP = /程序生成占位|程序化占位|v0\.3 占位|gflow 原图 88 \+|占位 27/;
/** v0.2 的 8 张替换图（已随 dev 并入）在 v0.3 换图中必须原样保留：sha256 锁定 */
const V2_REPLACED_SHA256: Record<string, string> = {
  'caskets/joker.webp': 'f23b3bb379dd56b2af5c69c1c939d23821903f2a504f9a1aff28c086e1550a60',
  'caskets/mutation.webp': '38b442476af8bb7a55a7c0492bf1b3f5fbfe2d57083ecf0ebcb8ad077c0279a9',
  'caskets/oracle.webp': 'f26ea56f03c29e45c3d765706eae675d5ac2b5a1546aa848d3bdbb067d3b0cac',
  'caskets/orbit.webp': '8ebda5abbf747658e0e379be3ae4e3537a0cd403342c2b533e57ce7ceb3b7f2e',
  'consumables/spirit-gather.webp': '876d8baa71fd3e11c6d04abfd9197cdf853b3dc871623ea0d7e8138f1ccdd455',
  'consumables/bounty.webp': 'c4e1258755503b88d597e07316cabe6ab46e1e92b31e1325e784407c6d07b71a',
  'consumables/time-extend.webp': 'b7eaaed572cbd1dc39ae167f5210a39ac44cf2facb1ee9b710dcf20d5ce724b5',
  'consumables/star-mantle.webp': 'b85946e17c8b93300e5de4a83ce1e58a668ab4072f2c39e265c41832ca076b4b',
};

/** key → 仓库相对路径；未登记的 key 直接报错 */
const relOf = (key: string): string => {
  const rel = REL_OF[key];
  if (rel === undefined) throw new Error(`清单测试未登记的 key：${key}`);
  return rel;
};

/** 清单里某个文件所在的数据行（以文件路径开头） */
const rowOf = (rel: string): string | null => DOC.split('\n').find((l) => l.startsWith(`| \`public/assets/gen/${rel}\` |`)) ?? null;
/** 清单里某个二级标题下的正文（到下一个二级标题为止） */
const section = (heading: string): string => {
  const start = DOC.indexOf(`\n## ${heading}`);
  if (start < 0) return '';
  const rest = DOC.slice(start + 1);
  const end = rest.indexOf('\n## ');
  return end < 0 ? rest : rest.slice(0, end);
};
/** 清单「提示词」一章里某个 key 的三级小节 */
const promptSection = (key: string): string => {
  const start = DOC.indexOf(`\n### ${key}\n`);
  if (start < 0) return '';
  const rest = DOC.slice(start + 1);
  const end = rest.slice(1).search(/\n(?:### |## )/);
  return end < 0 ? rest : rest.slice(0, end + 1);
};
const webpFilesIn = (dir: string): string[] =>
  readdirSync(join(GEN, dir))
    .filter((f) => f.endsWith('.webp'))
    .sort();
const walk = (dir: string, base = ''): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name), `${base}${d.name}/`) : [`${base}${d.name}`]));
/** 源码与脚本里的文本文件（用于占位措辞扫描） */
const SOURCE_TEXT_FILES = ['README.md', 'AGENTS.md', 'docs/MECHANICS.md', 'docs/ART_ASSETS.md', 'scripts/derive-art.mjs', ...walk(join(ROOT, 'src')).filter((f) => /\.(?:ts|tsx|css|mjs)$/.test(f)).map((f) => `src/${f}`)];

const isWebp = (rel: string) => {
  const buf = readFileSync(join(GEN, rel));
  return buf.length > 0 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP';
};
const sha256 = (rel: string) => createHash('sha256').update(readFileSync(join(GEN, rel))).digest('hex');

/** 读 WebP 文件头里的画布尺寸（VP8 有损 / VP8L 无损 / VP8X 扩展） */
function webpSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.subarray(0, 4).toString('latin1') !== 'RIFF' || buf.subarray(8, 12).toString('latin1') !== 'WEBP') return null;
  const fourcc = buf.subarray(12, 16).toString('latin1');
  if (fourcc === 'VP8 ') {
    // 3 字节帧标记 + 3 字节起始码，随后各 2 字节（低 14 位为宽 / 高）
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (fourcc === 'VP8L') {
    // 1 字节签名，随后 14 位宽 - 1、14 位高 - 1
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (fourcc === 'VP8X') {
    // 4 字节标志 + 3 字节保留，随后各 3 字节的宽 - 1、高 - 1
    return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  }
  return null;
}

describe('美术清单 docs/ART_ASSETS.md', () => {
  it(`${V9_PLACEHOLDER_STAGE ? 130 : 158} 张全部记为 gflow 原图：逐张记录 ${V9_PLACEHOLDER_STAGE ? 130 : 158} 行序号连续，v0.2 的 36 张、v0.3 的 27 张、v0.7 的 15 张${V9_PLACEHOLDER_STAGE ? '' : '与 v0.9 的 28 张'}依次在册，批次表张数对得上`, () => {
    expect(DOC).toContain(V9_PLACEHOLDER_STAGE ? 'gflow 原图 130 张' : 'gflow 原图 158 张');
    if (!V9_PLACEHOLDER_STAGE) {
      expect(DOC).toContain('v0.9 的 28 张');
      expect([...section('批次与 credits').matchAll(/^\| [^|\n]*v0\.9[^|\n]* \| (\d+) \|/gm)].map((x) => Number(x[1]))).toEqual([16, 4, 8]);
    }
    expect(DOC).toContain('v0.7 的 15 张');
    expect(DOC).toContain('v0.2 的 36 张');
    expect(DOC).toContain('v0.3 的 27 张');
    const batches = section('批次与 credits');
    expect([...batches.matchAll(/^\| [^|\n]*v0\.2[^|\n]* \| (\d+) \|/gm)].map((m) => Number(m[1]))).toEqual([12, 12, 4, 4, 4]);
    expect([...batches.matchAll(/^\| [^|\n]*v0\.3[^|\n]* \| (\d+) \|/gm)].map((m) => Number(m[1]))).toEqual([8, 4, 8, 6, 1]);
    expect([...batches.matchAll(/^\| [^|\n]*v0\.7[^|\n]* \| (\d+) \|/gm)].map((m) => Number(m[1]))).toEqual([6, 3, 6]);
    const ledger = [...section('逐张记录').matchAll(/^\| (\d+) \| ([\w-]+) \| NARWHAL \|/gm)].map((m) => [Number(m[1]), m[2]] as const);
    expect(ledger.map(([n]) => n)).toEqual(Array.from({ length: V9_PLACEHOLDER_STAGE ? 130 : 158 }, (_, i) => i + 1));
    expect(ledger.slice(52, 88).map(([, key]) => key)).toEqual([...V2_FIRST_28, ...V2_REPLACED_8]);
    expect(ledger.slice(88, 115).map(([, key]) => key)).toEqual(V3_ORDER);
    expect(ledger.slice(115, V9_PLACEHOLDER_STAGE ? undefined : 130).map(([, key]) => key)).toEqual(V7_ORDER);
    if (!V9_PLACEHOLDER_STAGE) expect(ledger.slice(130).map(([, key]) => key)).toEqual(V9_ORDER);
    expect(section('逐张记录').match(/^\| \d+ \| [\w-]+ \| NARWHAL \| 976 \| 976 \| 0 \|$/gm)).toHaveLength(115);
    expect(section('逐张记录').match(/^\| \d+ \| [\w-]+ \| NARWHAL \| 1050 \| 1050 \| 0 \|$/gm)).toHaveLength(V9_PLACEHOLDER_STAGE ? 15 : 43);
    // v0.2 占位的过渡期口径不得残留
    expect(DOC).not.toMatch(V2_PLACEHOLDER_RESIDUE);
  });

  it('替换 / 新增的 35 张在文件表里逐张记为 gflow 生成：NARWHAL、media id、生成文件名、1:1、读图结论', () => {
    for (const key of [...V2_REPLACED_8, ...V3_ORDER]) {
      const row = rowOf(relOf(key));
      expect(row, key).not.toBeNull();
      const media = V3_MEDIA[key];
      const idPattern = media ? `\`${media}\`` : '`[0-9a-f-]{36}`';
      expect(row, key).toMatch(new RegExp(`\\| NARWHAL \\| ${idPattern} \\| \`[0-9a-f-]{36}_1\\.jpg\` \\| 1:1 \\| [^|]+ \\|$`));
    }
  });

  it('各有提示词小节：按同一模板，记入新项目与 0 credits', () => {
    for (const key of V2_REPLACED_8) {
      const text = promptSection(key);
      expect(text.length, key).toBeGreaterThan(0);
      expect(text, key).toContain('v0.2 替换，2026-12-26');
      expect(text, key).toContain('模型：NARWHAL');
      expect(text, key).toMatch(/media id：`[0-9a-f-]{36}`/);
      expect(text, key).toContain(`项目：\`${NEW_PROJECT}\``);
      expect(text, key).toContain('credits 消耗：0');
      expect(text, key).toContain(`prompt：${PROMPT_PREFIX}`);
      expect(text, key).toContain('Subject: ');
    }
    for (const key of V3_ORDER) {
      const text = promptSection(key);
      expect(text.length, key).toBeGreaterThan(0);
      expect(text, key).toContain('v0.3，2026-12-26');
      expect(text, key).toContain('模型：NARWHAL');
      expect(text, key).toContain(`media id：\`${V3_MEDIA[key]}\``);
      expect(text, key).toContain(`项目：\`${NEW_PROJECT}\``);
      expect(text, key).toContain('credits 消耗：0');
      expect(text, key).toContain(`prompt：${PROMPT_PREFIX}`);
      expect(text, key).toContain('Subject: ');
    }
  });

  it('如实记录旧项目 404 / 未扣费的事实与新项目 id', () => {
    const text = section('批次与 credits');
    expect(text).toContain('v0.2 替换批（2026-12-26）记录');
    expect(text).toContain(`\`${OLD_PROJECT}\``);
    expect(text).toContain('project-not-found');
    expect(text).toContain('`charged: no`');
    expect(text).toContain('0.119.0 与升级后的 0.123.0');
    expect(text).toContain(`新项目 id \`${NEW_PROJECT}\``);
    expect(text).toContain('976 → 976');
    expect(text).toContain('间隔 ≥60 秒');
  });

  it('如实记录 v0.3 换图批：沿用同一项目、逐张 976 → 976、一次 UnexpectedError 停手并经授权续跑、短章缎带符号裁定', () => {
    const text = section('批次与 credits');
    expect(text).toContain('v0.3 换图批（2026-12-26）记录');
    expect(text).toContain(`同名项目 \`${NEW_PROJECT}\``);
    expect(text).toContain('未新建或切换项目');
    expect(text).toContain('UnexpectedError');
    expect(text).toContain('未重试');
    expect(text).toContain('60.1–70.5 秒');
    expect(text).toContain('976 → 976');
    expect(text).toContain('临时图生成脚本已随本批删除');
    const row = rowOf('jokers/short-chapter.webp');
    expect(row).toContain('缎带上有细小的符号状纹样');
    expect(row).toContain('已裁定接受');
  });

  it(`最终口径：全部 ${V9_PLACEHOLDER_STAGE ? 130 : 158} 张关键位图均为 gflow 原图，README 与清单一致，web 文件 ${V9_PLACEHOLDER_STAGE ? 128 : 156} 个全部由 gflow 原图派生，仓库内没有占位图`, () => {
    for (const rel of ['README.md', 'docs/ART_ASSETS.md']) {
      const text = read(rel);
      expect(text, rel).toContain(V9_PLACEHOLDER_STAGE ? '130 张' : '158 张');
      expect(text, rel).toContain(V9_PLACEHOLDER_STAGE ? 'gflow 原图 130 张' : 'gflow 原图 158 张');
      expect(text, rel).not.toContain('gflow 原图 115 张');
      expect(text, rel).not.toContain('v0.2 占位 8');
      expect(text, rel).not.toContain('35 张占位');
      // v0.9 占位阶段：只有清单可以出现「待 gflow 替换」「gen-placeholder-art」（指占位脚本）；README 仍不得出现
      expect(text, rel).not.toMatch(V9_PLACEHOLDER_STAGE && rel === 'docs/ART_ASSETS.md' ? V3_PLACEHOLDER_RESIDUE_KEEP : V3_PLACEHOLDER_RESIDUE);
    }
    expect(DOC).toContain(V9_PLACEHOLDER_STAGE ? 'web 文件 128 个' : 'web 文件 156 个');
    expect(DOC).not.toMatch(/\n## 程序生成占位/);
  });
});

// [req:player-experience#original-presentation]
describe('仓库里的位图', () => {
  it('占位脚本已删除；文档 / 派生脚本 / 样式 / 源码里没有任何占位措辞或过渡期残留', () => {
    expect(existsSync(join(ROOT, 'scripts', 'gen-placeholder-art.mjs'))).toBe(false);
    expect(existsSync(join(ROOT, 'scripts', 'gen-placeholder-art-v03.mjs'))).toBe(false);
    // v0.9 占位脚本只在占位阶段存在，gflow 任务替换真图后必须删除
    expect(existsSync(join(ROOT, V9_SCRIPT))).toBe(V9_PLACEHOLDER_STAGE);
    expect(SOURCE_TEXT_FILES.length).toBeGreaterThan(6);
    for (const rel of SOURCE_TEXT_FILES) {
      expect(read(rel), rel).not.toMatch(V2_PLACEHOLDER_RESIDUE);
      expect(read(rel), rel).not.toMatch(V9_PLACEHOLDER_STAGE && rel === 'docs/ART_ASSETS.md' ? V3_PLACEHOLDER_RESIDUE_KEEP : V3_PLACEHOLDER_RESIDUE);
    }
  });

  it(`public/assets/gen 有 ${128 + 28} 个入库 WebP（128 张 gflow 派生 + v0.9 的 28 张），每一个都在清单里逐张登记，没有草稿或中间图`, () => {
    const files = walk(GEN);
    expect(files).toHaveLength(156);
    expect(files.filter((f) => !V3_FILES.includes(f) && !V7_FILES.includes(f) && !V9_FILES.includes(f))).toHaveLength(86);
    for (const rel of files) {
      expect(rel, rel).toMatch(/^[\w/-]+\.webp$/);
      expect(isWebp(rel), rel).toBe(true);
      expect(statSync(join(GEN, rel)).size, rel).toBeGreaterThan(0);
      const row = rowOf(rel);
      expect(row, rel).not.toBeNull();
      if (V9_PLACEHOLDER_STAGE && V9_FILES.includes(rel)) {
        // 占位阶段：v0.9 的 28 张登记为占位，不得冒充 NARWHAL 成品
        expect(row, rel).toContain(`| ${V9_PLACEHOLDER_ROW} |`);
        expect(row, rel).not.toMatch(/NARWHAL/);
      } else {
        expect(row, rel).toMatch(/\| NARWHAL \| `[0-9a-f-]{36}` \| `[0-9a-f-]{36}_1\.jpg` \|/);
      }
    }
    // 各目录文件数：公共图 4、契符 60、星蚀 27、星仪 46（含 v0.9 的 16 / 4 / 8）、星匣 5、星券 8、星签 6
    expect(files.filter((f) => !f.includes('/'))).toEqual(['card-back.webp', 'card-face.webp', 'logo.webp', 'table-bg.webp']);
    expect(webpFilesIn('jokers')).toHaveLength(60);
    expect(webpFilesIn('bosses')).toHaveLength(27);
    expect(webpFilesIn('consumables')).toHaveLength(46);
    expect(webpFilesIn('caskets')).toHaveLength(5);
    expect(webpFilesIn('vouchers')).toHaveLength(8);
    expect(webpFilesIn('tags')).toHaveLength(6);
  });

  it('46 张星仪图与 5 张星匣图都存在、非空且为 256×256 WebP，星仪与内容表一一对应', () => {
    const consumables = webpFilesIn('consumables');
    const caskets = webpFilesIn('caskets');
    expect(consumables).toEqual(Object.keys(REL_OF).filter((k) => relOf(k).startsWith('consumables/')).map((k) => `${k}.webp`).sort());
    expect(consumables.length).toBe(46);
    expect(caskets).toEqual(['joker', 'mutation', 'oracle', 'orbit', 'standard'].map((k) => `${k}.webp`).sort());
    expect(new Set(consumables.map((f) => f.replace(/\.webp$/, '')))).toEqual(new Set(CONSUMABLES.map((c) => c.id)));
    for (const rel of [...consumables.map((f) => `consumables/${f}`), ...caskets.map((f) => `caskets/${f}`)]) {
      expect(webpSize(readFileSync(join(GEN, rel))), rel).toEqual({ width: 256, height: 256 });
    }
  });
});

describe('v0.3 换图批（27 张，gflow 原图）', () => {
  it('27 张都在仓库里、非空、256×256，清单逐张记为 NARWHAL 生成、credits 0、media id 一致', () => {
    expect(V3_FILES).toHaveLength(27);
    expect(new Set(V3_FILES).size).toBe(27);
    expect(Object.keys(V3_MEDIA).sort()).toEqual([...V3_ORDER].sort());
    for (const key of V3_ORDER) {
      const rel = relOf(key);
      expect(isWebp(rel), rel).toBe(true);
      expect(webpSize(readFileSync(join(GEN, rel))), rel).toEqual({ width: 256, height: 256 });
      expect(rowOf(rel), rel).toContain(`\`${V3_MEDIA[key]}\``);
      expect(section('逐张记录'), key).toMatch(new RegExp(`^\\| \\d+ \\| ${key} \\| NARWHAL \\| 976 \\| 976 \\| 0 \\|$`, 'm'));
    }
  });

  it('27 张都被应用引用：契符/星券/星签与内容表 id 一一对应，星蚀与牌面匣按类型引用', () => {
    expect(new Set(V3_ART.jokers)).toEqual(new Set(JOKERS.map((j) => j.id).filter((id) => V3_ART.jokers.includes(id))));
    expect(JOKERS.map((j) => j.id)).toEqual(expect.arrayContaining(V3_ART.jokers));
    expect(V3_ART.vouchers).toEqual(VOUCHERS.map((v) => v.id));
    expect(V3_ART.tags).toEqual(SKIP_TAGS.map((t) => t.id));
    for (const id of V3_ART.vouchers) expect(ART.voucher(id)).toBe(`assets/gen/vouchers/${id}.webp`);
    for (const id of V3_ART.tags) expect(ART.tag(id)).toBe(`assets/gen/tags/${id}.webp`);
    for (const id of V3_ART.jokers) expect(ART.joker(id)).toBe(`assets/gen/jokers/${id}.webp`);
    for (const id of V3_ART.bosses) expect(ART.boss(id)).toBe(`assets/gen/bosses/${id}.webp`);
    expect(ART.casket('standard')).toBe('assets/gen/caskets/standard.webp');
  });

  it('v0.2 的 8 张替换图在 v0.3 换图中原样保留：sha256 不变、非空、256×256，清单仍记为 NARWHAL 生成', () => {
    for (const key of V2_REPLACED_8) {
      const rel = relOf(key);
      expect(sha256(rel), rel).toBe(V2_REPLACED_SHA256[rel]);
      expect(webpSize(readFileSync(join(GEN, rel))), rel).toEqual({ width: 256, height: 256 });
      expect(rowOf(rel), rel).toContain('NARWHAL');
    }
  });
});

// [req:platform-and-save#v07-art-provenance] [req:player-experience#original-presentation]
describe('v0.7 新增批（15 张，gflow 原图，替换开发期占位图）', () => {
  it('15 张都在仓库里、非空、256×256、sha256 与替换后真图一致，清单逐张记为 NARWHAL / 1050→1050 / credits 0、media id 一致', () => {
    expect(V7_FILES).toHaveLength(15);
    expect(new Set(V7_FILES).size).toBe(15);
    expect(Object.keys(V7_MEDIA).sort()).toEqual([...V7_ORDER].sort());
    // V7_SHA256 的键带目录（与 webp 清单一致）
    expect(Object.keys(V7_SHA256).sort()).toEqual([...V7_FILES].sort());
    for (const key of V7_ORDER) {
      const rel = relOf(key);
      expect(isWebp(rel), rel).toBe(true);
      expect(webpSize(readFileSync(join(GEN, rel))), rel).toEqual({ width: 256, height: 256 });
      expect(sha256(rel), rel).toBe(V7_SHA256[rel]);
      expect(rowOf(rel), rel).toContain(`${V7_MEDIA[key]}`);
      expect(section('逐张记录'), key).toMatch(new RegExp(`^\\| \\d+ \\| ${key} \\| NARWHAL \\| 1050 \\| 1050 \\| 0 \\|$`, 'm'));
      expect(rowOf(rel), rel).not.toMatch(/占位|placeholder/i);
    }
  });

  it('15 张都被应用引用并与内容表 id 一一对应（契符 6 / 星蚀 3 / 星仪 6）；提示词小节齐全、记入同一项目与 0 credits', () => {
    expect(JOKERS.map((j) => j.id)).toEqual(expect.arrayContaining([...V7_ART.jokers]));
    expect(JOKERS).toHaveLength(60);
    const bossIds = new Set(BOSSES.map((b) => b.id));
    for (const id of V7_ART.bosses) expect(bossIds.has(id as never)).toBe(true);
    expect(BOSSES).toHaveLength(27);
    expect(CONSUMABLES.map((c) => c.id)).toEqual(expect.arrayContaining([...V7_ART.consumables]));
    expect(CONSUMABLES).toHaveLength(46);
    for (const id of V7_ART.jokers) expect(ART.joker(id)).toBe(`assets/gen/jokers/${id}.webp`);
    for (const id of V7_ART.bosses) expect(ART.boss(id)).toBe(`assets/gen/bosses/${id}.webp`);
    for (const id of V7_ART.consumables) expect(ART.consumable(id)).toBe(`assets/gen/consumables/${id}.webp`);
    const project = 'e0143777-0d2b-4eca-a4db-df7fcdb5f92b';
    for (const key of V7_ORDER) {
      const text = promptSection(key);
      expect(text.length, key).toBeGreaterThan(0);
      expect(text, key).toContain('v0.7，2026-12-30');
      expect(text, key).toContain('模型：NARWHAL');
      expect(text, key).toContain(`media id：\`${V7_MEDIA[key]}\``);
      expect(text, key).toContain(`项目：\`${project}\``);
      expect(text, key).toContain('credits 消耗：0');
      expect(text, key).toContain('prompt：Original digital illustration for an astrology-themed poker roguelite card game');
      expect(text, key).toContain('Subject: ');
    }
    const batches = section('批次与 credits');
    expect(batches).toContain('v0.7 批为 1050 → 1050');
    if (!V9_PLACEHOLDER_STAGE) expect(batches).toContain('v0.9 批为 1050 → 1050');
    expect(batches).toContain('v0.7 新增批（2026-12-30）记录');
  });

  it('既有 113 张未被本批改动（v0.2 替换批 sha256 不变）；占位措辞 / 占位脚本 / 占位任务名在仓库任何文本里都不残留', () => {
    for (const key of V2_REPLACED_8) expect(sha256(relOf(key)), key).toBe(V2_REPLACED_SHA256[relOf(key)]);
    for (const f of SOURCE_TEXT_FILES) {
      // v0.9 占位阶段：只有清单登记 v0.9 占位行（「占位（待 gflow 替换）」）；其它文件与 v0.7 的残留照旧拦
      if (V9_PLACEHOLDER_STAGE && f === 'docs/ART_ASSETS.md') {
        expect(read(f), f).not.toMatch(/v0\.7 占位|content-v07-art-placeholders/);
      } else {
        expect(read(f), f).not.toMatch(/PLACEHOLDER|占位（待|v0\.7 占位|content-v07-art-placeholders/);
      }
    }
  });
});

// [req:platform-and-save#v09-art-provenance]
describe(`v0.9 新增批（28 张：契符 16 / 星蚀 4 / 星仪 8；当前=${V9_PLACEHOLDER_STAGE ? '开发期占位图，待 gflow 替换' : 'gflow 原图'}）`, () => {
  it('28 张都在仓库里、非空、256×256 WebP；id 与内容表一一对应并被应用引用', () => {
    expect(V9_FILES).toHaveLength(28);
    expect(new Set(V9_FILES).size).toBe(28);
    for (const rel of V9_FILES) {
      expect(isWebp(rel), rel).toBe(true);
      expect(statSync(join(GEN, rel)).size, rel).toBeGreaterThan(0);
      expect(webpSize(readFileSync(join(GEN, rel))), rel).toEqual({ width: 256, height: 256 });
      expect(rowOf(rel), rel).not.toBeNull();
    }
    expect(JOKERS.map((j) => j.id)).toEqual(expect.arrayContaining([...V9_ART.jokers]));
    expect(BOSSES.map((b) => b.id)).toEqual(expect.arrayContaining([...V9_ART.bosses]));
    expect(CONSUMABLES.map((c) => c.id)).toEqual(expect.arrayContaining([...V9_ART.consumables]));
    expect(JOKERS).toHaveLength(60);
    expect(BOSSES).toHaveLength(27);
    expect(CONSUMABLES).toHaveLength(46);
    for (const id of V9_ART.jokers) expect(ART.joker(id)).toBe(`assets/gen/jokers/${id}.webp`);
    for (const id of V9_ART.bosses) expect(ART.boss(id)).toBe(`assets/gen/bosses/${id}.webp`);
    for (const id of V9_ART.consumables) expect(ART.consumable(id)).toBe(`assets/gen/consumables/${id}.webp`);
  });

  it('清单逐张记录 #131–#158 依次是 v0.9 的 28 个 key', () => {
    const ledger = [...section('逐张记录').matchAll(/^\| (\d+) \| ([\w-]+) \| [^|]+\|/gm)].map((m) => [Number(m[1]), m[2]] as const);
    expect(ledger.filter(([n]) => n >= 131).map(([, key]) => key)).toEqual(V9_ORDER);
  });

  it(V9_PLACEHOLDER_STAGE ? '占位阶段：28 张登记为「占位（待 gflow 替换）」、不计 NARWHAL / credits；清单与 README 口径为「原图 130 + 占位 28」；占位脚本在仓库' : '最终阶段：28 张全部为 gflow 原图（NARWHAL、media id、sha256、credits 记录），清单无任何占位措辞，占位脚本已删除', () => {
    if (!V9_PLACEHOLDER_STAGE) {
      // —— 最终严格口径（gflow 任务把 V9_PLACEHOLDER_STAGE 置 false 后必须全部通过）——
      expect(existsSync(join(ROOT, V9_SCRIPT))).toBe(false);
      expect(Object.keys(V9_MEDIA).sort()).toEqual([...V9_ORDER].sort());
      expect(Object.keys(V9_SHA256).sort()).toEqual([...V9_FILES].sort());
      for (const key of V9_ORDER) {
        const rel = relOf(key);
        expect(sha256(rel), rel).toBe(V9_SHA256[rel]);
        expect(rowOf(rel), rel).toContain(`\`${V9_MEDIA[key]}\``);
        expect(rowOf(rel), rel).not.toMatch(/占位|placeholder/i);
        expect(section('逐张记录'), key).toMatch(new RegExp(`^\\| \\d+ \\| ${key} \\| NARWHAL \\| \\d+ \\| \\d+ \\| 0 \\|$`, 'm'));
        const text = promptSection(key);
        expect(text.length, key).toBeGreaterThan(0);
        expect(text, key).toContain('模型：NARWHAL');
        expect(text, key).toContain(`media id：\`${V9_MEDIA[key]}\``);
        expect(text, key).toContain(`prompt：${PROMPT_PREFIX}`);
      }
      for (const rel of ['README.md', 'docs/ART_ASSETS.md']) {
        const text = read(rel);
        expect(text, rel).toContain('gflow 原图 158 张');
        // v0.9 过渡期措辞（占位阶段的口径与占位图字样）不得残留；v0.3 / v0.7「开发期的占位图已替换、未入库」是历史陈述，不算
        expect(text, rel).not.toMatch(/原图 130 \+ 占位|占位（待|placeholder|待 gflow|v0\.9 占位/i);
      }
      expect(DOC).toContain('web 文件 156 个');
      return;
    }
    // —— 占位阶段：只允许清单登记占位，且必须如实标注 ——
    expect(existsSync(join(ROOT, V9_SCRIPT))).toBe(true);
    for (const key of V9_ORDER) {
      const rel = relOf(key);
      const row = rowOf(rel);
      expect(row, rel).toContain(`| ${V9_PLACEHOLDER_ROW} |`);
      expect(row, rel).not.toMatch(/NARWHAL/);
      expect(section('逐张记录')).toMatch(new RegExp(`^\\| \\d+ \\| ${key} \\| ${V9_PLACEHOLDER_ROW} \\| — \\| — \\| — \\|$`, 'm'));
    }
    expect(DOC).toContain('原图 130 + 占位 28（待 gflow 替换）');
    expect(DOC).toContain('## v0.9 占位图（28 个，开发期临时图，待 gflow 替换；不是 gflow 成品）');
    expect(DOC).toContain('web 文件 128 个');
    expect(DOC).not.toContain('gflow 原图 158 张');
    // README 不带占位图口径（发布前仍是 v0.8 的 130 张；「占位符」是 i18n 术语，不算）
    expect(read('README.md')).not.toMatch(/占位图|placeholder|待 gflow/i);
    // 「待 gflow 替换」只出现在 v0.9 占位相关的行里
    for (const line of DOC.split('\n')) {
      if (/待 gflow 替换/.test(line)) expect(line, line).toMatch(/v0\.9|占位/);
    }
  });
});
