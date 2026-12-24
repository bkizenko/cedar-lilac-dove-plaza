import type { Terrain } from './terrain';
import { mulberry32 } from '../rng';

/** Every fresh map holds at least one mountain (worlds with mountainVersion 1). Some presets (steppe, lakeland, a gentle roll of the dice) come out with no high ground
 * at all; mountains.ts counts a massif as land at least 9 m above the median land height. When the base relief has no cluster of cells standing `needMetres` above that median,
 * one smooth massif is raised in the interior, far from the shore, and the uplift envelope follows it so rough ground and erosion treat it as a real range. Maps that
 * already hold a mountain are not touched, so only worlds that lacked one change. Pure function of the terrain and the seed; runs before climate and rivers. */
export const MOUNTAIN_GUARANTEE = { needMetres: 15, minimumCells: 24, amplitude: [36, 50], sigmaMetres: [50, 72] } as const;
export function ensureMountain(t: Terrain, seed: number): boolean {
  const R = MOUNTAIN_GUARANTEE, n = t.n, land: number[] = [];
  for (let i = 0; i < n * n; i++) if (!t.sea[i] && t.h[i] > 1) land.push(t.h[i]);
  if (land.length < 400) return false; // no land worth a mountain
  const sorted = Float32Array.from(land).sort(), median = sorted[sorted.length >> 1], line = median + R.needMetres;
  let high = 0;
  for (let i = 0; i < n * n; i++) if (!t.sea[i] && t.h[i] >= line) high++;
  if (high >= R.minimumCells) return false;
  // the site: one of the most inland land cells, chosen by the seed, so the massif sits on solid ground and not on a coast
  const inland: number[] = [];
  for (let i = 0; i < n * n; i++) if (!t.sea[i] && t.h[i] > 1) inland.push(i);
  inland.sort((a, b) => t.signed[b] - t.signed[a] || a - b);
  const rand = mulberry32((seed ^ 0x6d6f756e) >>> 0), top = inland.slice(0, Math.max(1, Math.floor(inland.length * 0.08))), site = top[Math.floor(rand() * top.length)];
  const cx = (site % n) * t.cell - t.size / 2, cz = Math.floor(site / n) * t.cell - t.size / 2;
  const amp = R.amplitude[0] + (R.amplitude[1] - R.amplitude[0]) * rand(), sigma = R.sigmaMetres[0] + (R.sigmaMetres[1] - R.sigmaMetres[0]) * rand();
  const reach = sigma * 3.2, r = Math.ceil(reach / t.cell), sx = site % n, sz = Math.floor(site / n);
  for (let z = Math.max(0, sz - r); z <= Math.min(n - 1, sz + r); z++) for (let x = Math.max(0, sx - r); x <= Math.min(n - 1, sx + r); x++) {
    const i = z * n + x;
    if (t.sea[i]) continue;
    const dx = x * t.cell - t.size / 2 - cx, dz = z * t.cell - t.size / 2 - cz, g = Math.exp(-(dx * dx + dz * dz) / (2 * sigma * sigma));
    // a ridged crown: the massif is not a single bell but has a spine, so it reads as a mountain and not a mound
    const spine = 0.82 + 0.18 * Math.cos(Math.atan2(dz, dx) * 2 + (seed % 7));
    t.h[i] += amp * g * spine;
    t.uplift[i] = Math.max(t.uplift[i], Math.min(1, g * 0.9));
  }
  return true;
}
