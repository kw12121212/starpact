// 预加载脚本：沙箱模式下只暴露最小的平台标识，不暴露 Node 能力。
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('starpact', Object.freeze({ platform: 'electron' }));
