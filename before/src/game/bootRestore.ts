/** Boot-time save restore decisions, boot-loop marker and kept-copies quarantine. Pure: storage is injected, no engine or DOM imports.
 *  Rules (also in claude/HANDOFF.md, "Save compatibility"):
 *  - A save that cannot be restored is never deleted. It is copied to a kept slot (verified by read-back) and only then cleared from the active slots.
 *  - A start that began restoring and never finished (hang, crash, killed tab) leaves a marker; the next start skips restore and shows the start screen.
 *  - Restore never throws into the error screen: it returns a decision and the start screen says "Restore failed: <reason>" with Try again. */
export type KeyStore = {safeForRecovery?(key:string,value:string):boolean; getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem?(k: string): void};
export const BOOT_MARK_KEY = 'hearthwild:boot-restore-attempt';
export const MAX_RESTORE_CHARS = 60_000_000;
export const KEPT_INDEX_SUFFIX = ':kept-index';
export type RestoreInput = {skipRestore: boolean; present: boolean; interrupted: boolean; chars: number; loadable: boolean; reasons: string[]};
export type RestoreDecision = {action: 'restore'} | {action: 'fresh'; quarantine: boolean; failure: string | null};
export function updateRestoreIssue(chars:number):string {
 return chars>MAX_RESTORE_CHARS?'Update paused. Saved copies exceed the startup limit. Export your village before closing.':'';
}
export function decideRestore(i: RestoreInput): RestoreDecision {
  if (!i.present) return {action: 'fresh', quarantine: false, failure: null};
  if (i.skipRestore) return {action: 'fresh', quarantine: true, failure: null};
  if (i.interrupted) return {action: 'fresh', quarantine: true, failure: 'the last start did not finish (the page stopped responding while restoring)'};
  if (i.chars > MAX_RESTORE_CHARS) return {action: 'fresh', quarantine: true, failure: `the saved village is too large to restore safely (${Math.round(i.chars / 1e6)} MB)`};
  if (!i.loadable) return {action: 'fresh', quarantine: true, failure: i.reasons.length ? `no saved copy could be read (${i.reasons[0]})` : 'no saved copy could be read (damaged, or written by a newer build)'};
  return {action: 'restore'};
}
export const restoreFailedLine = (reason: string) => `Restore failed: ${reason}. Your saved copies have been kept.`;
/** Marker lives in plain localStorage (tiny, synchronous). Returns true when a previous restore attempt never cleared it. */
export function beginRestoreAttempt(store: KeyStore, now: number): boolean {
  let interrupted = false;
  try { interrupted = store.getItem(BOOT_MARK_KEY) !== null; } catch { /* unreadable marker: treat as clean */ }
  try { store.setItem(BOOT_MARK_KEY, String(now)); } catch { /* cannot mark: a hang cannot be detected next time */ }
  return interrupted;
}
export function clearRestoreAttempt(store: KeyStore) { try { store.removeItem?.(BOOT_MARK_KEY); } catch { /* nothing to clear */ } }
/** Arm only after the restored scene and first HUD exist. A deliberate navigation
 * can finish sooner than the hang-detection grace period. Don't clear a later boot. */
export function finishRestoredBoot(store:KeyStore,startedAt:number,page:Pick<Window,'addEventListener'|'removeEventListener'|'setTimeout'|'clearTimeout'>){
 const finish=()=>{
  page.removeEventListener('pagehide',finish);
  page.clearTimeout(timer);
  try{if(store.getItem(BOOT_MARK_KEY)===String(startedAt))clearRestoreAttempt(store);}catch{/* storage unavailable */}
 };
 const timer=page.setTimeout(finish,2000);
 page.addEventListener('pagehide',finish,{once:true});
}
function fnv(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
export const keptKey = (slotKey: string, raw: string) => `${slotKey}:kept:${raw.length}-${fnv(raw)}`;
export type KeptEntry = {slot: string; slotKey: string; key: string; at: number; reason: string};
export function readKeptIndex(store: KeyStore, baseKey: string): KeptEntry[] {
  try { const v = JSON.parse(store.getItem(baseKey + KEPT_INDEX_SUFFIX) ?? '[]'); return Array.isArray(v) ? v.filter((e): e is KeptEntry => !!e && typeof e.key === 'string' && typeof e.slotKey === 'string') : []; } catch { return []; }
}
/** Copy each non-empty active slot to a kept slot (content-addressed, so repeats add nothing), verify by read-back, then clear the active slot.
 *  A slot whose copy cannot be verified is left in place and reported in `unsafe`. Nothing is ever deleted without a verified copy. */
export function quarantineSlots(store: KeyStore, baseKey: string, slots: {slot: string; slotKey: string}[], reason: string, now: number): {kept: number; unsafe: string[]} {
  let kept = 0; const unsafe: string[] = []; let index = readKeptIndex(store, baseKey);
  for (const {slot, slotKey} of slots) {
    let raw: string | null = null;
    try { raw = store.getItem(slotKey); } catch { unsafe.push(slot); continue; }
    if (raw === null) continue;
    if(store.safeForRecovery?.(slotKey,raw)===false){unsafe.push(slot);continue;}
    const key = keptKey(slotKey, raw);
    try {
      if (store.getItem(key) !== raw) store.setItem(key, raw);
      if (store.getItem(key) !== raw) throw new Error('kept copy did not read back');
      if (!index.some(e => e.key === key)) { index = [...index, {slot, slotKey, key, at: now, reason}]; store.setItem(baseKey + KEPT_INDEX_SUFFIX, JSON.stringify(index)); }
    } catch { unsafe.push(slot); continue; }
    // Do not detach the active slot for a pending or failed archive write.
    const indexKey=baseKey+KEPT_INDEX_SUFFIX;
    try {
      const entries=store.getItem(indexKey);
      if(!entries||store.safeForRecovery?.(key,raw)===false||
        store.safeForRecovery?.(indexKey,entries)===false||
        !readKeptIndex(store,baseKey).some(e=>e.key===key&&e.slotKey===slotKey)||
        store.getItem(slotKey)!==raw){unsafe.push(slot);continue;}
    }catch{unsafe.push(slot);continue;}
    kept++;
    try { store.removeItem?.(slotKey); if (store.getItem(slotKey) !== null) unsafe.push(slot); } catch { unsafe.push(slot); }
  }
  return {kept, unsafe};
}
/** Try again: put the newest kept copy of each empty active slot back. Kept copies stay. Returns how many slots were put back. */
export function restoreKeptSlots(store: KeyStore, baseKey: string): number {
  const newest = new Map<string, KeptEntry>();
  for (const e of readKeptIndex(store, baseKey)) { const o = newest.get(e.slotKey); if (!o || e.at >= o.at) newest.set(e.slotKey, e); }
  let n = 0;
  for (const e of newest.values()) {
    try { if (store.getItem(e.slotKey) !== null) continue; const raw = store.getItem(e.key); if (raw === null||store.safeForRecovery?.(e.key,raw)===false) continue; store.setItem(e.slotKey, raw); n++; } catch { /* leave it kept */ }
  }
  return n;
}
