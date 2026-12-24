// Electron main process. Starts the embedded game server, opens one window, wires Steam services.
// Not runnable until `npm install` is done inside desktop/ (deliberately not done in STEAM1).
import { app, BrowserWindow, Menu, ipcMain, dialog, screen } from 'electron';
import { mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_NAME, LOCAL_HOST, LOCAL_PORT, AUTOSAVE_EVENT, SAVE_KEY, STEAM_APP_ID } from './brand.mjs';
import { savesDir, profileDir } from './lib/paths.mjs';
import { startLocalServer } from './lib/local-server.mjs';
import { readWindowState, boundsVisible, writeWindowState } from './lib/window-state.mjs';
import { getPlatformServices, ACHIEVEMENTS } from './steam/index.mjs';

const here = dirname(fileURLToPath(import.meta.url));
// Packaged: electron-builder copies desktop/game next to the app (extraResources). Dev: desktop/game from stage-game.mjs.
const gameRoot = app.isPackaged ? join(process.resourcesPath, 'game') : join(here, 'game');

// Pin the Chromium profile (localStorage and IndexedDB live here) before ready.
app.setPath('userData', profileDir(app.getPath('appData')));

// Steam overlay hooks the graphics device. Flags below are from the steamworks.js
// Electron notes and are UNVERIFIED against Valve docs; test on a real Steam build.
// Windows overlay is reported to need in-process GPU and no DirectComposition.
if (process.platform === 'win32') {
  app.commandLine.appendSwitch('in-process-gpu');
  app.commandLine.appendSwitch('disable-direct-composition');
}
// A village must keep simulating even if the window loses focus (overlay open).
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

let server, win, steam;
const stateFile = () => join(app.getPath('userData'), 'window-state.json');

async function createWindow() {
  let saved = readWindowState(stateFile(), { width: 1600, height: 900 });
  if (!boundsVisible(saved, screen.getAllDisplays().map((d) => d.workArea))) saved = { width: saved.width, height: saved.height };
  win = new BrowserWindow({
    title: APP_NAME,
    width: saved.width, height: saved.height, x: saved.x, y: saved.y, minWidth: 1024, minHeight: 640,
    backgroundColor: '#1a1610',
    show: false,
    fullscreen: process.argv.includes('--fullscreen'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(here, 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: false, spellcheck: false,
    },
  });
  // No menu in production (Windows/Linux). macOS keeps its app menu so Cmd+Q and Cmd+H work.
  if (app.isPackaged && process.platform !== 'darwin') { Menu.setApplicationMenu(null); win.removeMenu(); }
  if (saved.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  let saveTimer;
  const persist = () => {
    if (win.isDestroyed() || win.isFullScreen() || win.isMinimized()) return;
    const maximized = win.isMaximized();
    writeWindowState(stateFile(), { ...(maximized ? saved : win.getBounds()), maximized });
    if (!maximized) saved = win.getBounds();
  };
  const later = () => { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 500); };
  win.on('resize', later); win.on('move', later); win.on('maximize', persist); win.on('unmaximize', later); win.on('close', persist);
  // Only the local origin may load; everything else opens nowhere (game is fully offline).
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(server.url)) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  await win.loadURL(server.url);
}

ipcMain.on('hw:brand', (e) => { e.returnValue = { autosaveEvent: AUTOSAVE_EVENT, saveKey: SAVE_KEY }; });
ipcMain.on('hw:save-mirror', (_e, name, text) => {
  if (!['primary', 'backup', 'protected'].includes(name) || typeof text !== 'string') return;
  const dir = savesDir(app.getPath('appData'));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}.json.tmp`), text);
  // rename keeps the previous file intact if the process dies mid-write
  renameSync(join(dir, `${name}.json.tmp`), join(dir, `${name}.json`));
});
ipcMain.handle('hw:achievement', (_e, id) => (Object.values(ACHIEVEMENTS).includes(id) ? steam.unlockAchievement(id) : false));
ipcMain.handle('hw:presence', (_e, key, value) => steam.setRichPresence(String(key), value == null ? null : String(value)));
ipcMain.handle('hw:fullscreen', () => { win?.setFullScreen(!win.isFullScreen()); });

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(async () => {
  if (!gotLock) return;
  steam = await getPlatformServices({ appId: STEAM_APP_ID });
  try {
    server = await startLocalServer({ gameRoot, host: LOCAL_HOST, port: LOCAL_PORT });
  } catch (error) {
    dialog.showErrorBox(APP_NAME, `Could not start the local game server on port ${LOCAL_PORT}. Close other copies and retry.\n${error?.message ?? error}`);
    app.quit(); return;
  }
  await createWindow();
});
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { steam?.shutdown(); server?.close(); });
