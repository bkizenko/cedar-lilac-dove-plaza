/**
 * Platform-service interface. The game never talks to Steam directly: it talks
 * to this shape, and the wrapper supplies either a Steamworks adapter or the
 * no-op fallback. Every method must be safe to call when Steam is absent.
 *
 * @typedef {Object} PlatformServices
 * @property {'steam'|'none'} kind
 * @property {() => boolean} available
 * @property {(id: string) => Promise<boolean>} unlockAchievement   ISteamUserStats SetAchievement + StoreStats
 * @property {(id: string) => Promise<boolean>} hasAchievement
 * @property {(key: string, value: string|null) => boolean} setRichPresence   ISteamFriends SetRichPresence; null clears the key
 * @property {() => Promise<void>} clearRichPresence
 * @property {(name: string, text: string) => Promise<boolean>} writeCloudFile  ISteamRemoteStorage FileWrite
 * @property {(name: string) => Promise<string|null>} readCloudFile
 * @property {() => Promise<string[]>} listCloudFiles
 * @property {() => string|null} playerName
 * @property {() => void} shutdown
 */

export const SERVICE_METHODS = ['available', 'unlockAchievement', 'hasAchievement', 'setRichPresence', 'clearRichPresence', 'writeCloudFile', 'readCloudFile', 'listCloudFiles', 'playerName', 'shutdown'];

/** Fills any method an adapter forgot with the no-op, so callers never branch on Steam. */
export function completeServices(partial, fallback) {
  const out = { ...fallback, ...partial };
  for (const m of SERVICE_METHODS) if (typeof out[m] !== 'function') out[m] = fallback[m];
  return out;
}
