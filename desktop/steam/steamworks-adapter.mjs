import { completeServices } from './steam-interface.mjs';
import { noopServices } from './noop-services.mjs';

/**
 * Real Steam adapter, loaded lazily so a missing package never breaks startup.
 * Package choice is OPEN: `steamworks.js` is a third-party binding and is not
 * installed. See claude/STEAM-DESKTOP-WRAPPER.md (unverified items).
 * The call names below follow Valve's C++ API names; map them to whichever binding is chosen.
 */
export async function createSteamServices({ appId, load = (name) => import(name) } = {}) {
  if (!appId) return noopServices;
  let steam;
  try {
    const mod = await load('steamworks.js');
    steam = (mod.default ?? mod).init(appId);
  } catch (error) {
    console.warn('[desktop] Steam unavailable, using no-op services:', error?.message ?? error);
    return noopServices;
  }
  return completeServices({
    kind: 'steam',
    available: () => true,
    unlockAchievement: async (id) => { try { return !!steam.achievement.activate(id); } catch { return false; } },
    hasAchievement: async (id) => { try { return !!steam.achievement.isActivated(id); } catch { return false; } },
    setRichPresence: (key, value) => { try { steam.localplayer.setRichPresence(key, value ?? undefined); return true; } catch { return false; } },
    playerName: () => { try { return steam.localplayer.getName(); } catch { return null; } },
    // Cloud files: Auto-Cloud (no code) is the plan, so these stay no-op until the Cloud API is needed.
    shutdown: () => {},
  }, noopServices);
}
