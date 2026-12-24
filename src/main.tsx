import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { ART } from './ui/art/images';
import './ui/styles/global.css';

const root = document.getElementById('root');
if (!root) {
  throw new Error('缺少 #root 挂载点');
}
// 生成美术：全站桌面底图（相对文档根目录，三端通用）
document.body.style.backgroundImage = `url(${ART.tableBg})`;

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
