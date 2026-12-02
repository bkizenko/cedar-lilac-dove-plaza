// Copies the built game into desktop/game so the wrapper can serve it from local files.
// Run `npm run build:dev` (or build) in the repo root first. No network, no installs.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = resolve(repo, '.vercel/output'), dest = resolve(repo, 'desktop/game');
if (!existsSync(resolve(out, 'functions/__server.func/index.mjs'))) throw new Error('Build the game first (npm run build:dev in the repo root)');
rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(resolve(out, 'static'), resolve(dest, 'static'), { recursive: true });
cpSync(resolve(out, 'functions'), resolve(dest, 'functions'), { recursive: true });
for (const f of ['play-server.mjs', 'retained-text-storage.mjs']) cpSync(resolve(repo, 'scripts', f), resolve(dest, f));
console.log('Staged game into desktop/game');
