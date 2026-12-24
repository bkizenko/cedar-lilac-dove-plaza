import * as THREE from 'three';
import type { Game } from '../game/sim';
import type { BankTerrain } from '../game/bankTerrain';
import { drainSteps, type Steps } from '../game/steps';
import { excavationTerrain } from '../game/excavation';
import { BankTileWriter, bankRaycast, repaintBanks, uncoverBanks, type BankRayQueries } from './bankTerrainLayer';
/** The finely shaped ground along rivers and lakes, made only where somebody has been.
 *
 * All of it at once is 290 thousand to 590 thousand vertices with eleven attributes, over 60 MB in memory and the same again on the graphics card, however little of the
 * world was known. Now a tile is made when explorers come near it, a tile or so a frame, nearest first. Should land come into sight before its tile is ready, the plain
 * ground stands in for it, so there is never a hole. Picking reads the tiles' own heights and needs no mesh. */
export const KNOWN_BANK_RULES = { /** tiles per side of one draw */ blockTiles: 6, /** fog cells beyond explored land: drawn (as the ground is), and made ahead of time */ shownCells: 2, aheadCells: 6, /** time a frame may spend on new tiles */ frameMilliseconds: 2 } as const;
type Block = { tiles: number[]; geometry: THREE.BufferGeometry | null; mesh: THREE.Mesh | null; standIn: THREE.Mesh | null; dirty: boolean; made: number };
export type BankDecorate = (geometry: THREE.BufferGeometry) => void | Steps<void>;
export class KnownBanks {
    /** Holds the blocks; its own geometry is empty. Rays test every tile. */
    readonly mesh: THREE.Mesh;
    readonly rayQueries: BankRayQueries = { queries: 0, lastTileCandidates: 0, lastTriangleTests: 0 };
    private readonly terrain: THREE.Mesh; private readonly game: Game; private readonly data: BankTerrain; private readonly writer: BankTileWriter; private readonly decorate?: BankDecorate;
    private readonly blocks: Block[] = []; private readonly blockOf: Int32Array;
    private readonly shown: Uint8Array; private readonly made: Uint8Array; private readonly wanted = new Set<number>();
    private cuts: unknown; private cutCount = -1; private cutSignature = '';
    private constructor(terrain: THREE.Mesh, g: Game, decorate?: BankDecorate) {
        this.terrain = terrain; this.game = g; this.decorate = decorate; this.writer = new BankTileWriter(terrain, g);
        const data = this.data = this.writer.data, count = data.tiles.length, at = new Map<number, number>();
        this.blockOf = new Int32Array(count); this.shown = new Uint8Array(count); this.made = new Uint8Array(count);
        data.tiles.forEach((tile, t) => {
            const key = Math.floor(tile.z / KNOWN_BANK_RULES.blockTiles) * 4096 + Math.floor(tile.x / KNOWN_BANK_RULES.blockTiles);
            let b = at.get(key); if (b === undefined) { b = this.blocks.length; at.set(key, b); this.blocks.push({ tiles: [], geometry: null, mesh: null, standIn: null, dirty: false, made: 0 }); }
            this.blockOf[t] = b; this.blocks[b].tiles.push(t);
        });
        this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), terrain.material); this.mesh.name = 'terrain-refined-banks'; this.mesh.geometry.setDrawRange(0, 0); this.mesh.frustumCulled = false;
        bankRaycast(this.mesh, data, g.world.size, this.rayQueries, (_t, _i, x, z) => this.isCut(x, z));
    }
    static *build(terrain: THREE.Mesh, g: Game, decorate?: BankDecorate): Steps<KnownBanks> {
        const layer = new KnownBanks(terrain, g, decorate); yield* uncoverBanks(terrain, layer.data, g.world.size); layer.sync(g); return layer;
    }
    get stats() { let vertices = 0, shown = 0; for (const b of this.blocks) vertices += b.geometry ? b.tiles.length * this.writer.perTile : 0; for (const s of this.shown) shown += s; let made = 0; for (const m of this.made) made += m; return { tiles: this.data.tiles.length, shown, made, waiting: this.wanted.size, vertices }; }
    private isCut(x: number, z: number) {
        if (!this.cutSignature) return false; const cuts = excavationTerrain(this.game), half = this.game.world.size / 2;
        return cuts.tiles.has(Math.floor((z + half) / cuts.tileSize) * cuts.width + Math.floor((x + half) / cuts.tileSize));
    }
    /** New completed cuts: the ground under them is drawn by the excavation layer instead. */
    sync(g: Game) {
        const records = g.state.excavations, count = records?.length || 0; if (records === this.cuts && count === this.cutCount) return; this.cuts = records; this.cutCount = count;
        const signature = (records || []).map(c => [c.id, c.x, c.z, c.w, c.d, c.depth].join(',')).join(';'); if (signature === this.cutSignature) return; this.cutSignature = signature;
        for (const b of this.blocks) if (b.mesh || b.standIn) b.dirty = true; this.flush();
    }
    /** Take in newly explored land. `ring(x0,z0,x1,z1)` is how many fog cells a square lies beyond explored land. */
    reach(ring: (x0: number, z0: number, x1: number, z1: number) => number) {
        const { tiles, tileSize: s } = this.data, half = this.game.world.size / 2;
        for (let t = 0; t < tiles.length; t++) {
            if (this.shown[t]) continue; const x = tiles[t].x * s - half, z = tiles[t].z * s - half, far = ring(x, z, x + s, z + s);
            if (far > KNOWN_BANK_RULES.aheadCells) continue;
            if (!this.made[t]) this.wanted.add(t);
            if (far <= KNOWN_BANK_RULES.shownCells) { this.shown[t] = 1; this.blocks[this.blockOf[t]].dirty = true; }
        }
        this.flush();
    }
    /** Land was hidden again: nothing is in sight until the next reach(). What was made is kept. */
    forget() { this.shown.fill(0); this.wanted.clear(); for (const b of this.blocks) if (b.mesh || b.standIn) b.dirty = true; }
    /** Make waiting tiles, land in sight first and then nearest to (x,z), for about `milliseconds`; at least one a call. Returns how many are left. */
    step(x: number, z: number, milliseconds: number = KNOWN_BANK_RULES.frameMilliseconds, now = () => performance.now()): number {
        if (!this.wanted.size) return 0; const start = now(), { tiles, tileSize: s } = this.data, half = this.game.world.size / 2;
        do {
            let best = -1, near = Infinity;
            for (const t of this.wanted) { const d = Math.hypot((tiles[t].x + .5) * s - half - x, (tiles[t].z + .5) * s - half - z) + (this.shown[t] ? 0 : 1e6); if (d < near) { near = d; best = t; } }
            this.make(best);
        } while (this.wanted.size && now() - start < milliseconds);
        this.flush(); return this.wanted.size;
    }
    /** Everything in sight, for the loading screen. */
    *prime(x: number, z: number): Steps<void> {
        const all = [...this.wanted].filter(t => this.shown[t]).length;
        for (let left = all; left > 0; left--) { this.step(x, z, 0); yield 1 - left / all; }
    }
    private make(t: number) {
        this.wanted.delete(t); if (this.made[t]) return; this.made[t] = 1;
        const one = this.writer.geometry(1), block = this.blocks[this.blockOf[t]], slot = block.tiles.indexOf(t), per = this.writer.perTile; this.writer.write(t, one, 0);
        { const extra = this.decorate?.(one); if (extra) drainSteps(extra); }
        const g = block.geometry ??= new THREE.BufferGeometry();
        for (const [name, a] of Object.entries(one.attributes) as [string, THREE.BufferAttribute][]) {
            let to = g.getAttribute(name) as THREE.BufferAttribute | undefined; if (!to) { to = new THREE.BufferAttribute(new Float32Array(block.tiles.length * per * a.itemSize), a.itemSize); to.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, to); }
            (to.array as Float32Array).set(a.array as Float32Array, slot * per * a.itemSize); to.addUpdateRange(slot * per * a.itemSize, per * a.itemSize); to.needsUpdate = true;
        }
        block.made++; if (this.shown[t]) block.dirty = true;
    }
    private flush() { for (const b of this.blocks) if (b.dirty) { b.dirty = false; this.redraw(b); } }
    private redraw(block: Block) {
        const fine: number[] = [], plain: number[] = [], g = block.geometry, p = g?.getAttribute('position') as THREE.BufferAttribute | undefined, cut = !!this.cutSignature;
        block.tiles.forEach((t, slot) => {
            if (!this.shown[t]) return; if (!this.made[t]) { plain.push(t); return; }
            this.writer.triangles(slot, (a, b, c) => { if (!cut || !this.isCut((p!.getX(a) + p!.getX(b) + p!.getX(c)) / 3, (p!.getZ(a) + p!.getZ(b) + p!.getZ(c)) / 3)) fine.push(a, b, c); });
        });
        if (g && fine.length) {
            const old = g.index; if (old && old.array.length >= fine.length) { (old.array as Uint32Array).set(fine); old.clearUpdateRanges(); old.addUpdateRange(0, fine.length); old.needsUpdate = true; }
            else { const n = this.data.subdivisions; const ids = new Uint32Array(Math.min(block.tiles.length * n * n * 6, Math.max(fine.length, (old?.array.length ?? 0) * 2))); ids.set(fine); const index = new THREE.BufferAttribute(ids, 1); index.setUsage(THREE.DynamicDrawUsage); g.setIndex(index); }
            g.setDrawRange(0, fine.length); g.boundingSphere ??= this.around(block);
            if (!block.mesh) { block.mesh = this.piece(g, 'bank-tiles'); }
            block.mesh.visible = true;
        } else if (block.mesh) block.mesh.visible = false;
        if (block.standIn) { this.mesh.remove(block.standIn); block.standIn.geometry.dispose(); block.standIn = null; }
        if (plain.length) block.standIn = this.piece(this.plainGround(plain), 'bank-stand-in');
    }
    private piece(g: THREE.BufferGeometry, name: string) { const m = new THREE.Mesh(g, this.terrain.material); m.name = name; m.receiveShadow = true; m.raycast = () => {}; this.mesh.add(m); return m; }
    private around(block: Block) {
        const box = new THREE.Box3(), { tiles, tileSize: s } = this.data, half = this.game.world.size / 2;
        for (const t of block.tiles) { const tile = tiles[t]; box.expandByPoint(new THREE.Vector3(tile.x * s - half, Math.min(...tile.heights), tile.z * s - half)); box.expandByPoint(new THREE.Vector3((tile.x + 1) * s - half, Math.max(...tile.heights), (tile.z + 1) * s - half)); }
        return box.getBoundingSphere(new THREE.Sphere());
    }
    /** The coarse ground of these tiles, copied from the full ground mesh. */
    private plainGround(tiles: number[]) {
        const { segs, size } = this.game.world, k = Math.max(1, Math.round(this.data.tileSize / (size / segs))), w = segs + 1, ids: number[] = [], index: number[] = [], source = this.terrain.geometry, p = source.getAttribute('position');
        for (const t of tiles) {
            const { x, z } = this.data.tiles[t], o = ids.length; for (let iz = 0; iz <= k; iz++) for (let ix = 0; ix <= k; ix++) ids.push(Math.min(segs, z * k + iz) * w + Math.min(segs, x * k + ix));
            for (let iz = 0; iz < k; iz++) for (let ix = 0; ix < k; ix++) { const a = o + iz * (k + 1) + ix, b = a + k + 1, d = a + 1; for (const tri of [[a, b, d], [b, b + 1, d]]) if (!this.cutSignature || !this.isCut(tri.reduce((s, i) => s + p.getX(ids[i]), 0) / 3, tri.reduce((s, i) => s + p.getZ(ids[i]), 0) / 3)) index.push(...tri); }
        }
        const out = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(source.attributes) as [string, THREE.BufferAttribute][]) { if (name === 'uv') continue; const s = a.itemSize, to = new Float32Array(ids.length * s); ids.forEach((v, i) => { for (let j = 0; j < s; j++) to[i * s + j] = a.array[v * s + j]; }); out.setAttribute(name, new THREE.BufferAttribute(to, s)); }
        out.setIndex(index); out.computeBoundingSphere(); return out;
    }
    get blockCount() { return this.blocks.length; }
    /** Give one block the ground's present colours; returns how many vertices that was. */
    repaint(i: number): number {
        const block = this.blocks[i], g = block.geometry; if (!g || !block.made) return 0;
        const color = g.getAttribute('color') as THREE.BufferAttribute, positions = g.getAttribute('position').array, per = this.writer.perTile, { segs, size } = this.game.world, source = this.terrain.geometry.getAttribute('color'); let n = 0;
        block.tiles.forEach((t, slot) => { if (!this.made[t]) return; repaintBanks(positions, color.array, source, segs, size, slot * per, (slot + 1) * per); color.addUpdateRange(slot * per * 3, per * 3); n += per; });
        color.needsUpdate = true; return n;
    }
    dispose() { for (const b of this.blocks) { b.geometry?.dispose(); b.standIn?.geometry.dispose(); } this.mesh.clear(); this.mesh.geometry.dispose(); }
}
