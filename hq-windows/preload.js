const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hqBridge', {
  req: (method, p, body) => ipcRenderer.invoke('req', method, p, body),
  server: () => ipcRenderer.sendSync('server'),
  setServer: url => ipcRenderer.invoke('setServer', url),
  backup: () => ipcRenderer.invoke('backup')
});
