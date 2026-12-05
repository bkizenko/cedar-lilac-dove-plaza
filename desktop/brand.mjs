// Single place the desktop wrapper learns the product name and storage identity.
// Everything comes from product.json, which electron-builder.config.cjs also reads,
// so a rename is a one-line change there (plus NAME-CHANGE-PLAN.md follow-ups).
import { readFileSync } from 'node:fs';

export const PRODUCT = Object.freeze(JSON.parse(readFileSync(new URL('./product.json', import.meta.url), 'utf8')));

export const APP_NAME = PRODUCT.name;
// Folder under the OS app-data directory. Changing it moves saves, so list older names in legacyDataFolders.
export const DATA_FOLDER = PRODUCT.dataFolder;
export const LEGACY_DATA_FOLDERS = PRODUCT.legacyDataFolders;
// Fixed origin on purpose: localStorage and IndexedDB are keyed by origin including port,
// so a random port would hide every save on the next launch.
export const LOCAL_HOST = PRODUCT.local.host;
export const LOCAL_PORT = PRODUCT.local.port;
// Names the web game already uses (src/game/engine.ts event, src/game/constants.ts SAVE_KEY). Not product branding.
export const AUTOSAVE_EVENT = PRODUCT.game.autosaveEvent;
export const SAVE_KEY = PRODUCT.game.saveKey;
// Steamworks AppID: null until the app exists in Steamworks.
export const STEAM_APP_ID = PRODUCT.steamAppId;
