'use strict';
// Preload helper (CommonJS: sandboxed preloads cannot use ESM).
// After each durable autosave the game fires an event; copy the save slots from
// browser storage into plain files so Steam Auto-Cloud (file based) can sync them.
// IndexedDB-overflow saves (value starts "hwidb1:") are pointers, not content: skipped; see plan doc.
function install({ ipcRenderer, autosaveEvent, saveKey }) {
  const slots = { primary: saveKey, backup: saveKey + ':bak', protected: saveKey + ':protected' };
  window.addEventListener(autosaveEvent, () => {
    for (const [name, key] of Object.entries(slots)) {
      let text = null;
      try { text = window.localStorage.getItem(key); } catch { /* storage unavailable */ }
      if (text && !text.startsWith('hwidb1:')) ipcRenderer.send('hw:save-mirror', name, text);
    }
  });
}
module.exports = { install };
