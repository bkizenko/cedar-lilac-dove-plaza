import { drainSteps, type Steps } from '../game/steps';
import * as THREE from 'three';
import type { Game } from '../game/sim';
import { sampleWorldHeight } from '../game/worldgen';
import { bankTileAt, type BankTerrain } from '../game/bankTerrain';
import { excavationTerrain } from '../game/excavation';
type Decorate = (geometry: THREE.BufferGeometry) => void | Steps<void>;
/** Writes the vertices of one refined bank tile: position, normal and what the coarse ground carries there. */
export class BankTileWriter {
    readonly data: BankTerrain;
    readonly perTile: number;
    private g: Game;
    private sources: [string, number, THREE.BufferAttribute][];
    private normal = new THREE.Vector3();
    constructor(terrain: THREE.Mesh, g: Game) {
        this.g = g; this.data = g.world.bankTerrain!; this.perTile = (this.data.subdivisions + 1) ** 2;
        this.sources = ([['color', 3], ['surfaceRock', 1], ['surfaceSand', 1]] as const).map(([name, size]) => [name, size, terrain.geometry.getAttribute(name) as THREE.BufferAttribute]);
    }
    /** Coarse attribute at a point, on the same triangle the coarse ground draws. */
    private sample(attr: THREE.BufferAttribute, x: number, z: number, channel: number) {
        const { segs, size } = this.g.world, px = Math.max(0, Math.min(segs, (x / size + .5) * segs)), pz = Math.max(0, Math.min(segs, (z / size + .5) * segs)), ix = Math.min(segs - 1, Math.floor(px)), iz = Math.min(segs - 1, Math.floor(pz)), fx = px - ix, fz = pz - iz, id = iz * (segs + 1) + ix;
        const get = (i: number) => channel === 0 ? attr.getX(i) : channel === 1 ? attr.getY(i) : attr.getZ(i), a = get(id), b = get(id + 1), c = get(id + segs + 1), d = get(id + segs + 2);
        return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
    }
    /** An empty geometry with room for `tiles` tiles. */
    geometry(tiles: number) {
        const V = tiles * this.perTile, out = new THREE.BufferGeometry();
        for (const [name, size] of [['position', 3], ['surfaceBank', 1], ['normal', 3], ['color', 3], ['surfaceRock', 1], ['surfaceSand', 1]] as const)
            out.setAttribute(name, new THREE.BufferAttribute(name === 'surfaceBank' ? new Float32Array(V).fill(1) : new Float32Array(V * size), size));
        return out;
    }
    write(tileNo: number, out: THREE.BufferGeometry, slot: number) {
        const { data, g, normal } = this, tile = data.tiles[tileNo], n = data.subdivisions, half = g.world.size / 2, height = (x: number, z: number) => sampleWorldHeight(g.world, x, z);
        const array = (name: string) => out.getAttribute(name).array as Float32Array, positions = array('position'), normals = array('normal');
        let vertex = slot * this.perTile;
        for (let iz = 0; iz <= n; iz++)
            for (let ix = 0; ix <= n; ix++) {
                const x = (tile.x + ix / n) * data.tileSize - half, z = (tile.z + iz / n) * data.tileSize - half;
                positions[vertex * 3] = x; positions[vertex * 3 + 1] = tile.heights[iz * (n + 1) + ix]; positions[vertex * 3 + 2] = z;
                normal.set(height(x - .5, z) - height(x + .5, z), 1, height(x, z - .5) - height(x, z + .5)).normalize();
                normals[vertex * 3] = normal.x; normals[vertex * 3 + 1] = normal.y; normals[vertex * 3 + 2] = normal.z;
                for (const [name, size, source] of this.sources) { const to = array(name); for (let c = 0; c < size; c++) to[vertex * size + c] = this.sample(source, x, z, c); }
                vertex++;
            }
    }
    /** Vertex numbers of the tile's triangles, slot by slot. */
    triangles(slot: number, visit: (a: number, b: number, c: number) => void) {
        const n = this.data.subdivisions, offset = slot * this.perTile;
        for (let iz = 0; iz < n; iz++)
            for (let ix = 0; ix < n; ix++) { const a = offset + iz * (n + 1) + ix, b = a + 1, c = a + n + 1, d = c + 1; visit(a, c, b); visit(b, c, d); }
    }
}
/** Take the coarse triangles away wherever a refined tile covers them. */
export function* uncoverBanks(terrain: THREE.Mesh, data: BankTerrain, size: number): Steps<void> {
    const source = terrain.geometry, coarsePos = source.getAttribute('position'), kept: number[] = [], original = source.index!.array;
    for (let i = 0; i < original.length; i += 3) {
        if ((i & 0x3fff) === 0) yield i / original.length;
        const a = original[i], b = original[i + 1], c = original[i + 2], x = (coarsePos.getX(a) + coarsePos.getX(b) + coarsePos.getX(c)) / 3, z = (coarsePos.getZ(a) + coarsePos.getZ(b) + coarsePos.getZ(c)) / 3;
        if (!bankTileAt(data, x, z, size))
            kept.push(a, b, c);
    }
    source.setIndex(kept);
}
export type BankRayQueries = { queries: number; lastTileCandidates: number; lastTriangleTests: number };
/** Picking reads the tiles themselves, whether or not they are drawn. `skip` leaves out triangles under a completed cut. */
export function bankRaycast(mesh: THREE.Mesh, data: BankTerrain, size: number, rayQueries: BankRayQueries, skip: (tile: number, triangle: number, x: number, z: number) => boolean) {
    const boxes = data.tiles.map(t => new THREE.Box3(new THREE.Vector3(t.x * data.tileSize - size / 2, Math.min(...t.heights) - .001, t.z * data.tileSize - size / 2), new THREE.Vector3((t.x + 1) * data.tileSize - size / 2, Math.max(...t.heights) + .001, (t.z + 1) * data.tileSize - size / 2)));
    const n = data.subdivisions, inverse = new THREE.Matrix4(), ray = new THREE.Ray(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3(), faceNormal = new THREE.Vector3(), edge = new THREE.Vector3();
    const corner = (out: THREE.Vector3, t: number, ix: number, iz: number) => { const tile = data.tiles[t]; out.set(Math.fround((tile.x + ix / n) * data.tileSize - size / 2), Math.fround(tile.heights[iz * (n + 1) + ix]), Math.fround((tile.z + iz / n) * data.tileSize - size / 2)); };
    mesh.raycast = (caster, hits) => {
        rayQueries.queries++; rayQueries.lastTileCandidates = 0; rayQueries.lastTriangleTests = 0; inverse.copy(mesh.matrixWorld).invert(); ray.copy(caster.ray).applyMatrix4(inverse);
        for (let t = 0; t < boxes.length; t++) {
            if (!ray.intersectsBox(boxes[t])) continue;
            rayQueries.lastTileCandidates++;
            for (let i = 0; i < n * n * 2; i++) {
                const cell = i >> 1, ix = cell % n, iz = (cell - ix) / n, second = i & 1, first = t * (n + 1) ** 2 + iz * (n + 1) + ix;
                corner(a, t, second ? ix + 1 : ix, iz); corner(b, t, ix, iz + 1); corner(c, t, ix + 1, second ? iz + 1 : iz);
                if (skip(t, i, (a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3)) continue;
                rayQueries.lastTriangleTests++;
                if (!ray.intersectTriangle(a, b, c, true, hit)) continue;
                const point = hit.clone().applyMatrix4(mesh.matrixWorld), distance = point.distanceTo(caster.ray.origin);
                if (distance < caster.near || distance > caster.far) continue;
                faceNormal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize();
                hits.push({ distance, point, object: mesh, faceIndex: t * n * n * 2 + i, face: { a: second ? first + 1 : first, b: first + n + 1, c: second ? first + n + 2 : first + 1, normal: faceNormal.clone(), materialIndex: 0 } });
            }
        }
    };
}
/** Re-sample the coarse painted colours (season, biome) into bank vertices [from,to), for the painterly look, whose shader does not read the baked colour texture on fine
 * tiles. All three channels share a triangle: start at its right-angle corner and walk the two legs, preserving the original interpolation order. */
export function repaintBanks(positions: ArrayLike<number>, out: { [i: number]: number }, source: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, segs: number, size: number, from: number, to: number) {
    const rgb = 'isInterleavedBufferAttribute' in source || source.normalized ||
        source.itemSize !== 3 || !(source.array instanceof Float32Array) ? null : source.array;
    const stride = segs + 1;
    for (let i = from * 3, end = to * 3; i < end; i += 3) {
        const px = Math.max(0, Math.min(segs, (positions[i] / size + .5) * segs));
        const pz = Math.max(0, Math.min(segs, (positions[i + 2] / size + .5) * segs));
        const ix = Math.min(segs - 1, Math.floor(px)), iz = Math.min(segs - 1, Math.floor(pz));
        let u = px - ix, v = pz - iz, a = iz * stride + ix, dx = 1, dz = stride;
        if (u + v > 1) {
            a += stride + 1;
            dx = -1; dz = -stride;
            u = 1 - u; v = 1 - v;
        }
        if (rgb) {
            const j = a * 3, k = (a + dx) * 3, l = (a + dz) * 3;
            for (let ch = 0; ch < 3; ch++) {
                const base = rgb[j + ch];
                out[i + ch] = base + (rgb[k + ch] - base) * u + (rgb[l + ch] - base) * v;
            }
        } else {
            for (let ch = 0; ch < 3; ch++) {
                const base = source.getComponent(a, ch);
                out[i + ch] = base + (source.getComponent(a + dx, ch) - base) * u +
                    (source.getComponent(a + dz, ch) - base) * v;
            }
        }
    }
}
/** One merged sparse ground mesh with every refined tile. Actual completed cuts take priority, including
 * raycasting and shadows; no duplicate coincident surfaces remain underneath. The game itself draws banks through KnownBanks (knownBanks.ts), which
 * makes the same tiles only where somebody has been. */
export class BankTerrainLayer {
    readonly rayQueries: BankRayQueries = { queries: 0, lastTileCandidates: 0, lastTriangleTests: 0 };
    mesh!: THREE.Mesh;
    private data!: BankTerrain;
    private fullIndices!: Uint32Array;
    private cuts: unknown;
    private cutSignature = "";
    private count = -1;
    private active!: Uint8Array;
    private coarseColor!: THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
    private segments!: number;
    private worldSize!: number;
    constructor(terrain: THREE.Mesh, g: Game, decorate?: Decorate) {
        const writer = new BankTileWriter(terrain, g), data = this.data = writer.data, tiles = data.tiles.length, geometry = writer.geometry(tiles), indices: number[] = [];
        this.coarseColor = terrain.geometry.getAttribute('color');
        this.segments = g.world.segs;
        this.worldSize = g.world.size;
        for (let t = 0; t < tiles; t++) { writer.write(t, geometry, t); writer.triangles(t, (a, b, c) => { indices.push(a, b, c); }); }
        geometry.setIndex(indices);
        { const extra = decorate?.(geometry); if (extra) drainSteps(extra); }
        geometry.computeBoundingSphere();
        this.fullIndices = Uint32Array.from(indices);
        this.active = new Uint8Array(indices.length / 3).fill(1);
        this.mesh = new THREE.Mesh(geometry, terrain.material);
        this.mesh.name = 'terrain-refined-banks';
        this.mesh.receiveShadow = true;
        bankRaycast(this.mesh, data, g.world.size, this.rayQueries, (t, i) => !this.active[t * data.subdivisions ** 2 * 2 + i]);
        drainSteps(uncoverBanks(terrain, data, g.world.size));
        this.sync(g);
    }
    sync(g: Game) { const records = g.state.excavations, count = records?.length || 0; if (records === this.cuts && count === this.count)
        return; this.cuts = records; this.count = count;
        // Worker presentation replaces the immutable list even without new physical cuts.
        const signature = (records || []).map(c=>[c.id,c.x,c.z,c.w,c.d,c.depth].join(',')).join(';');
        if (signature === this.cutSignature) return;
        this.cutSignature = signature;
        if (!count) {
        this.active.fill(1);
        this.mesh.geometry.setIndex(new THREE.BufferAttribute(this.fullIndices, 1));
        return;
    } const cuts = excavationTerrain(g), positions = this.mesh.geometry.getAttribute('position'), kept: number[] = []; for (let i = 0; i < this.fullIndices.length; i += 3) {
        const a = this.fullIndices[i], b = this.fullIndices[i + 1], c = this.fullIndices[i + 2], x = (positions.getX(a) + positions.getX(b) + positions.getX(c)) / 3, z = (positions.getZ(a) + positions.getZ(b) + positions.getZ(c)) / 3, key = Math.floor((z + g.world.size / 2) / cuts.tileSize) * cuts.width + Math.floor((x + g.world.size / 2) / cuts.tileSize);
        const keep = !cuts.tiles.has(key);
        this.active[i / 3] = keep ? 1 : 0;
        if (keep)
            kept.push(a, b, c);
    } this.mesh.geometry.setIndex(kept); }
    repaint() {
        const geo = this.mesh.geometry, positions = geo.getAttribute('position').array, color = geo.getAttribute('color') as THREE.BufferAttribute;
        repaintBanks(positions, color.array, this.coarseColor, this.segments, this.worldSize, 0, positions.length / 3);
        color.needsUpdate = true;
    }
    dispose() { this.mesh.geometry.dispose(); }
}
