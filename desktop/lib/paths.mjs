import { join } from 'node:path';
import { DATA_FOLDER } from '../brand.mjs';

/**
 * Save-file location. Electron's `app.getPath('appData')` is the per-user app
 * data root (verify exact per-OS paths in Electron docs: app.getPath, see
 * claude/STEAM-DESKTOP-WRAPPER.md). Saves mirror to <appData>/<DATA_FOLDER>/saves.
 */
export function savesDir(appDataDir) { return join(appDataDir, DATA_FOLDER, 'saves'); }
/** Chromium profile (localStorage, IndexedDB) lives under userData; pinned so it survives renames. */
export function profileDir(appDataDir) { return join(appDataDir, DATA_FOLDER, 'profile'); }
