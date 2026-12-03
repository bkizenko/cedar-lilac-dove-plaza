/** PERF2: a bucket grid over a fixed list of map nodes (trees, stones, forage). Resource positions never change after the world is created, so one grid per list
 * identity and length answers "any node whose x/z lies in this box" without reading the whole list. Callers keep their own exact predicate; the grid only narrows
 * the nodes they look at, so the answer is the same as scanning the list (a box query visits a superset of the nodes inside the box). */
type Point = { x: number; z: number };
type Grid = { list: readonly Point[]; length: number; cells: Map<number, number[]> };
const CELL = 16, SPAN = 2048;
const grids = new WeakMap<readonly Point[], Grid>();
const clamp = (v: number) => (v < 0 ? 0 : v >= SPAN ? SPAN - 1 : v);
const cellOf = (v: number) => clamp(Math.floor(v / CELL) + 1024);
const keyOf = (cx: number, cz: number) => cx * SPAN + cz;
function gridFor(list: readonly Point[]): Grid {
  let g = grids.get(list);
  if (g && g.length === list.length) return g;
  const cells = new Map<number, number[]>();
  for (let i = 0; i < list.length; i++) {
    const n = list[i], k = keyOf(cellOf(n.x), cellOf(n.z));
    const bucket = cells.get(k);
    if (bucket) bucket.push(i); else cells.set(k, [i]);
  }
  g = { list, length: list.length, cells };
  grids.set(list, g);
  return g;
}
/** Calls visit for every node whose cell touches the box; stops and returns true as soon as visit returns true. Order inside the box is not the list order. */
export function scanNodesIn<T extends Point>(list: readonly T[], xmin: number, xmax: number, zmin: number, zmax: number, visit: (n: T) => boolean | void): boolean {
  if (list.length < 48) { for (const n of list) if (visit(n)) return true; return false; }
  const g = gridFor(list), x0 = cellOf(xmin), x1 = cellOf(xmax), z0 = cellOf(zmin), z1 = cellOf(zmax);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const bucket = g.cells.get(keyOf(cx, cz));
    if (bucket) for (let i = 0; i < bucket.length; i++) if (visit(list[bucket[i]])) return true;
  }
  return false;
}
/** Same, but the visited indices are returned to the callback too (for flag arrays); never early-stops. */
export function scanIndicesIn(list: readonly Point[], xmin: number, xmax: number, zmin: number, zmax: number, visit: (i: number) => void): void {
  const g = gridFor(list), x0 = cellOf(xmin), x1 = cellOf(xmax), z0 = cellOf(zmin), z1 = cellOf(zmax);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const bucket = g.cells.get(keyOf(cx, cz));
    if (bucket) for (let i = 0; i < bucket.length; i++) visit(bucket[i]);
  }
}
