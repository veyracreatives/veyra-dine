// The small bridge between the website and the Windows app: version, updates and text size. Nothing else. Only for our own website.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const arg = k => (process.argv.find(x => x.startsWith('--va-' + k + '=')) || '').split('=').slice(1).join('=');
if (location.origin === new URL(arg('base')).origin) {
  contextBridge.exposeInMainWorld('VAWin', {
    version: arg('version'),
    state: () => ipcRenderer.invoke('va:state'),
    check: () => ipcRenderer.invoke('va:check'),
    restart: () => ipcRenderer.invoke('va:restart'),
    zoom: d => ipcRenderer.invoke('va:zoom', d),
    onUpdate: f => { ipcRenderer.on('va:update', (_e, x) => f(x)); },
    onOpen: f => { ipcRenderer.on('va:open-updates', () => f()); },
  });
}
