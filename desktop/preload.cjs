'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const { install } = require('./lib/save-mirror.cjs');
const brand = ipcRenderer.sendSync('hw:brand');
install({ ipcRenderer, autosaveEvent: brand.autosaveEvent, saveKey: brand.saveKey });
// Narrow, optional bridge. The game must feature-detect it (window.hwDesktop?.). The web build never sees it.
contextBridge.exposeInMainWorld('hwDesktop', {
  platform: process.platform,
  unlockAchievement: (id) => ipcRenderer.invoke('hw:achievement', id),
  setRichPresence: (key, value) => ipcRenderer.invoke('hw:presence', key, value),
  toggleFullscreen: () => ipcRenderer.invoke('hw:fullscreen'),
});
