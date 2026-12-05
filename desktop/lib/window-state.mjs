import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';

const num = (v) => typeof v === 'number' && Number.isFinite(v);

/** Reads saved window bounds; any missing, corrupt or implausible file gives the defaults. */
export function readWindowState(file, defaults) {
  try {
    const s = JSON.parse(readFileSync(file, 'utf8'));
    if (!num(s.width) || !num(s.height) || s.width < 400 || s.height < 300) return { ...defaults };
    const out = { width: Math.round(s.width), height: Math.round(s.height), maximized: s.maximized === true };
    if (num(s.x) && num(s.y)) { out.x = Math.round(s.x); out.y = Math.round(s.y); }
    return out;
  } catch { return { ...defaults }; }
}

/** True when at least a 100x50 corner of the window lies inside some display work area (monitor unplugged since last run). */
export function boundsVisible(b, workAreas) {
  if (!num(b.x) || !num(b.y)) return true; // no saved position: the OS places it
  return workAreas.some((a) => Math.min(b.x + b.width, a.x + a.width) - Math.max(b.x, a.x) >= 100
    && Math.min(b.y + b.height, a.y + a.height) - Math.max(b.y, a.y) >= 50);
}

/** Atomic write so a crash mid-save never leaves a half file. */
export function writeWindowState(file, state) {
  try {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.tmp`, JSON.stringify(state));
    renameSync(`${file}.tmp`, file);
  } catch { /* window state is a convenience; never block quitting */ }
}
