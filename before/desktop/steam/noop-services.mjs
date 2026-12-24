/** Fallback used by the web build, dev runs, non-Steam launches and any Steam init failure. */
export const noopServices = Object.freeze({
  kind: 'none',
  available: () => false,
  unlockAchievement: async () => false,
  hasAchievement: async () => false,
  setRichPresence: () => false,
  clearRichPresence: async () => {},
  writeCloudFile: async () => false,
  readCloudFile: async () => null,
  listCloudFiles: async () => [],
  playerName: () => null,
  shutdown: () => {},
});
