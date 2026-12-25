// 生成美术资源的路径（Vite base 为 ./，public/ 下的文件相对文档根目录引用）
export const ART = {
  logo: 'assets/gen/logo.webp',
  cardBack: 'assets/gen/card-back.webp',
  cardFace: 'assets/gen/card-face.webp',
  tableBg: 'assets/gen/table-bg.webp',
  joker: (id: string) => `assets/gen/jokers/${id}.webp`,
  boss: (id: string) => `assets/gen/bosses/${id}.webp`,
  /** 星仪图形（32 张，按星仪 id） */
  consumable: (id: string) => `assets/gen/consumables/${id}.webp`,
  /** 星匣图形（5 类，三档共用类型图） */
  casket: (type: string) => `assets/gen/caskets/${type}.webp`,
  /** 星券图形（8 张，按星券 id） */
  voucher: (id: string) => `assets/gen/vouchers/${id}.webp`,
  /** 星签图形（6 张，按星签 id） */
  tag: (id: string) => `assets/gen/tags/${id}.webp`,
};
