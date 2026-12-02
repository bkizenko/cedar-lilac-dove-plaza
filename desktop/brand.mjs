// Single place the desktop wrapper learns the game's name and storage identity.
// See claude/NAME-CHANGE-PLAN.md. The web game's own constants will move to one
// shared module later; until then this file is the only desktop-side copy.
export const APP_NAME = 'Hearthwild';
// Folder name under the OS app-data directory. Changing it moves saves, so
// LEGACY_DATA_FOLDERS lists older names the wrapper must still read.
export const DATA_FOLDER = 'Hearthwild';
export const LEGACY_DATA_FOLDERS = [];
// Local origin is fixed: browser storage (localStorage, IndexedDB) is keyed by
// origin including port, so a random port would hide every save on next launch.
export const LOCAL_HOST = '127.0.0.1';
export const LOCAL_PORT = 38086;
// Event the game fires after a durable autosave (src/game/engine.ts).
export const AUTOSAVE_EVENT = 'hearthwild:autosaved';
// Primary save key in browser storage (src/game/constants.ts SAVE_KEY). Legacy name; stays.
export const SAVE_KEY = 'dawn-of-empire-v17';
// Steamworks AppID: unknown until the app is created in Steamworks.
export const STEAM_APP_ID = null;
