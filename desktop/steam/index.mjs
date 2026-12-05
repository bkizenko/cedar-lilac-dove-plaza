import { noopServices } from './noop-services.mjs';
import { createSteamServices } from './steamworks-adapter.mjs';
export { noopServices } from './noop-services.mjs';
export { completeServices, SERVICE_METHODS } from './steam-interface.mjs';
export { ACHIEVEMENTS, ACHIEVEMENT_LIST, PRESENCE } from './achievements.mjs';

/** Never throws; returns the no-op services unless Steam initialises. */
export async function getPlatformServices(options = {}) {
  try { return (await createSteamServices(options)) ?? noopServices; } catch { return noopServices; }
}
