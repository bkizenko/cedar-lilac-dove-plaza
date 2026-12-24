/** Autosave transport only (P0.3 save hitch). The main thread turns the large,
 * flat record lists of a snapshot (trees, forage, stones...) into columnar typed
 * arrays and hands their buffers to the worker as transferables, so postMessage
 * copies a few buffers instead of structured-cloning thousands of objects. The
 * worker rebuilds the exact snapshot (same keys, same key order, same values)
 * before validation and serialization, so the stored save format is unchanged. */
export const SNAPSHOT_PACKING_RULES = Object.freeze({
  version: 1,
  /** Shorter lists cost less to clone than to pack. */
  minimumRecords: 256,
  /** State lists considered for packing; any other field travels unchanged. */
  stateLists: ['trees', 'forage', 'stones', 'copper', 'iron', 'fish', 'wildlife'] as readonly string[],
  maximumShapes: 4096,
  maximumDictionary: 65535,
});

type Column =
  | {key: string; kind: 'n'; values: Float64Array}
  | {key: string; kind: 'd'; codes: Uint16Array; dictionary: unknown[]}
  | {key: string; kind: 'a'; values: unknown[]};
export type PackedRecords = {length: number; shapes: number[][]; shapeIds: Uint16Array; columns: Column[]};
type TypedFog = Uint8Array | Float32Array;
export type PackedSnapshot = {version: 1; lists: Record<string, PackedRecords>; typed: Record<string, TypedFog>};

const plainRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
const primitive = (v: unknown) => v === null || v === undefined || typeof v === 'string' || typeof v === 'boolean';

/** Returns null when the list cannot be packed exactly (caller sends it unchanged).
 * One pass over the records, no per-record allocation while the key order repeats. */
export function packRecords(list: unknown[]): PackedRecords | null {
  const n = list.length, R = SNAPSHOT_PACKING_RULES;
  const shapeIndex = new Map<string, number>(), shapes: number[][] = [], shapeIds = new Uint16Array(n);
  const keyIndex = new Map<string, number>(), keys: string[] = [];
  const nums: (Float64Array | null)[] = [], generic: (unknown[] | null)[] = [];
  let prevKeys: string[] = [], prevCols: number[] = [], prevId = -1;
  for (let i = 0; i < n; i++) {
    const o = list[i];
    if (!plainRecord(o)) return null;
    // Same key order as the previous record? (for-in follows own-key order for plain records)
    let same = prevId >= 0, c = 0;
    if (same) { for (const k in o) { if (c >= prevKeys.length || k !== prevKeys[c]) { same = false; break; } c++; } if (c !== prevKeys.length) same = false; }
    if (!same) {
      const ks = Object.keys(o), sig = ks.join('\u0000');
      let id = shapeIndex.get(sig);
      if (id === undefined) {
        if (shapes.length >= R.maximumShapes) return null;
        id = shapes.length; shapeIndex.set(sig, id);
        shapes.push(ks.map(k => { let col = keyIndex.get(k); if (col === undefined) { col = keys.length; keyIndex.set(k, col); keys.push(k); nums.push(new Float64Array(n)); generic.push(null); } return col; }));
      }
      prevKeys = ks; prevCols = shapes[id]; prevId = id;
    }
    shapeIds[i] = prevId;
    const rec = o as Record<string, unknown>;
    for (let k = 0; k < prevKeys.length; k++) {
      const col = prevCols[k], v = rec[prevKeys[k]], f = nums[col];
      if (f && typeof v === 'number') { f[i] = v; continue; }
      let g = generic[col];
      if (!g) { g = generic[col] = new Array(n); if (f) { for (let j = 0; j < i; j++) g[j] = f[j]; nums[col] = null; } }
      g[i] = v;
    }
  }
  const columns: Column[] = [];
  for (let col = 0; col < keys.length; col++) {
    const key = keys[col], f = nums[col];
    if (f) { columns.push({key, kind: 'n', values: f}); continue; }
    const g = generic[col]!;
    // A column of primitives (strings, booleans, null, numbers mixed in) becomes a small dictionary.
    // Map keys use SameValueZero, which would fold -0 into 0, so a -0 keeps the column generic.
    let ok = true;
    for (let i = 0; i < n; i++) { const v = g[i]; if (typeof v === 'number' ? Object.is(v, -0) : !primitive(v)) { ok = false; break; } }
    if (ok) {
      const codes = new Uint16Array(n), dictionary: unknown[] = [], map = new Map<unknown, number>();
      for (let i = 0; i < n && ok; i++) {
        const v = g[i]; let code = map.get(v);
        if (code === undefined) { if (dictionary.length >= R.maximumDictionary) { ok = false; break; } code = dictionary.length; dictionary.push(v); map.set(v, code); }
        codes[i] = code;
      }
      if (ok) { columns.push({key, kind: 'd', codes, dictionary}); continue; }
    }
    columns.push({key, kind: 'a', values: g});
  }
  return {length: n, shapes, shapeIds, columns};
}

export function unpackRecords(p: PackedRecords): Record<string, unknown>[] {
  const out = new Array<Record<string, unknown>>(p.length), cols = p.columns;
  for (let i = 0; i < p.length; i++) {
    const o: Record<string, unknown> = {}, cs = p.shapes[p.shapeIds[i]];
    for (let k = 0; k < cs.length; k++) {
      const col = cols[cs[k]];
      o[col.key] = col.kind === 'n' ? col.values[i] : col.kind === 'a' ? col.values[i] : col.dictionary[col.codes[i]];
    }
    out[i] = o;
  }
  return out;
}

/** Splits a snapshot into a skeleton (structured-cloned) and packed sections
 * whose buffers are listed in `transfer`. Never mutates the input or live state. */
export function packSnapshot(snapshot: unknown): {snapshot: unknown; packed?: PackedSnapshot; transfer: ArrayBuffer[]} {
  if (!plainRecord(snapshot)) return {snapshot, transfer: []};
  const transfer: ArrayBuffer[] = [], lists: Record<string, PackedRecords> = {}, typed: Record<string, TypedFog> = {};
  let skeleton: Record<string, unknown> = snapshot, any = false;
  for (const [k, v] of Object.entries(snapshot)) {
    if (v instanceof Uint8Array || v instanceof Float32Array) {
      if (skeleton === snapshot) skeleton = {...snapshot};
      // Own the bytes: transferring detaches them, which must never touch live fog.
      const copy = v.slice() as TypedFog;
      typed[k] = copy; transfer.push(copy.buffer as ArrayBuffer); skeleton[k] = null; any = true;
    }
  }
  const state = snapshot.state;
  if (plainRecord(state)) {
    let nextState: Record<string, unknown> | null = null;
    for (const name of SNAPSHOT_PACKING_RULES.stateLists) {
      const list = state[name];
      if (!Array.isArray(list) || list.length < SNAPSHOT_PACKING_RULES.minimumRecords) continue;
      const packed = packRecords(list);
      if (!packed) continue;
      lists[name] = packed; any = true;
      transfer.push(packed.shapeIds.buffer as ArrayBuffer);
      for (const c of packed.columns) if (c.kind === 'n') transfer.push(c.values.buffer as ArrayBuffer); else if (c.kind === 'd') transfer.push(c.codes.buffer as ArrayBuffer);
      nextState ??= {...state};
      nextState[name] = null;
    }
    if (nextState) { if (skeleton === snapshot) skeleton = {...snapshot}; skeleton.state = nextState; }
  }
  return any ? {snapshot: skeleton, packed: {version: 1, lists, typed}, transfer} : {snapshot, transfer: []};
}

/** Worker side: rebuilds the full snapshot. Throws on a malformed pack. */
export function unpackSnapshot(snapshot: unknown, packed: PackedSnapshot | undefined): unknown {
  if (!packed) return snapshot;
  if (!plainRecord(snapshot) || packed.version !== 1) throw new Error('Malformed packed autosave snapshot');
  const out: Record<string, unknown> = {...snapshot};
  for (const [k, v] of Object.entries(packed.typed ?? {})) out[k] = Array.from(v);
  const lists = Object.entries(packed.lists ?? {});
  if (lists.length) {
    if (!plainRecord(out.state)) throw new Error('Malformed packed autosave snapshot');
    const state: Record<string, unknown> = {...out.state};
    for (const [name, p] of lists) state[name] = unpackRecords(p);
    out.state = state;
  }
  return out;
}
