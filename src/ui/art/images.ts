// 生成美术资源的路径（Vite base 为 ./，public/ 下的文件相对文档根目录引用）
export const ART = {
  logo: 'assets/gen/logo.webp',
  cardBack: 'assets/gen/card-back.webp',
  cardFace: 'assets/gen/card-face.webp',
  tableBg: 'assets/gen/table-bg.webp',
  joker: (id: string) => `assets/gen/jokers/${id}.webp`,
  boss: (id: string) => `assets/gen/bosses/${id}.webp`,
};
