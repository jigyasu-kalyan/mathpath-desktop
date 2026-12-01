const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mathpathDesktop', {
  isElectron: true,
  readStore: () => ipcRenderer.invoke('store:readAll'),
  writeStoreKey: (key, value) => ipcRenderer.invoke('store:writeKey', key, value),
  clearStore: () => ipcRenderer.invoke('store:clear'),
  pickImage: () => ipcRenderer.invoke('dialog:pickImage'),
  showNotification: (payload) => ipcRenderer.invoke('notify:show', payload),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  getAppInfo: () => ipcRenderer.invoke('app:getInfo'),
  onDeepLink: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('app:deepLink', listener);
    return () => ipcRenderer.removeListener('app:deepLink', listener);
  },
});
