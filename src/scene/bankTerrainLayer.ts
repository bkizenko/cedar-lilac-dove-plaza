import { drainSteps, type Steps } from '../game/steps';
import * as THREE from 'three';
import type { Game } from '../game/sim';
import { sampleWorldHeight } from '../game/worldgen';
import { bankTileAt, type BankTerrain } from '../game/bankTerrain';
import { excavationTerrain } from '../game/excavation';
/** One merged sparse ground mesh. Actual completed cuts take priority, including
 * raycasting and shadows; no duplicate coincident surfaces remain underneath. */
export class BankTerrainLayer {
    readonly rayQueries = { queries: 0, lastTileCandidates: 0, lastTriangleTests: 0 };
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
    constructor(terrain: THREE.Mesh, g: Game, decorate?: (geometry: THREE.BufferGeometry) => void | Steps<void>, deferred = false) {
        if (!deferred) drainSteps(this.init(terrain, g, decorate));
    }
    /** Build in slices: yields a 0..1 progress fraction per tile. Same layer as the constructor makes. */
    static *build(terrain: THREE.Mesh, g: Game, decorate?: (geometry: THREE.BufferGeometry) => void | Steps<void>): Steps<BankTerrainLayer> { const layer = new BankTerrainLayer(terrain, g, decorate, true); yield* layer.init(terrain, g, decorate); return layer; }
    private *init(terrain: THREE.Mesh, g: Game, decorate?: (geometry: THREE.BufferGeometry) => void | Steps<void>): Steps<void> {
        this.data = g.world.bankTerrain!;
        const data = this.data, n = data.subdivisions, V = this.data.tiles.length * (this.data.subdivisions + 1) ** 2, positions = new Float32Array(V * 3), normals = new Float32Array(V * 3), colors = new Float32Array(V * 3), rock = new Float32Array(V), sand = new Float32Array(V), indices = new Uint32Array(this.data.tiles.length * this.data.subdivisions ** 2 * 6), source = terrain.geometry, coarsePos = source.getAttribute('position'), color = source.getAttribute('color'), rockSource = source.getAttribute('surfaceRock'), sandSource = source.getAttribute('surfaceSand');
        const sampleAttribute = (attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, x: number, z: number, channel: number) => { const segs = g.world.segs, px = Math.max(0, Math.min(segs, (x / g.world.size + .5) * segs)), pz = Math.max(0, Math.min(segs, (z / g.world.size + .5) * segs)), ix = Math.min(segs - 1, Math.floor(px)), iz = Math.min(segs - 1, Math.floor(pz)), fx = px - ix, fz = pz - iz, id = iz * (segs + 1) + ix, get = (i: number) => channel === 0 ? attr.getX(i) : channel === 1 ? attr.getY(i) : attr.getZ(i), a = get(id), b = get(id + 1), c = get(id + segs + 1), d = get(id + segs + 2); return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz); };
        this.coarseColor = color;
        this.segments = g.world.segs;
        this.worldSize = g.world.size;
        const height = (x: number, z: number) => sampleWorldHeight(g.world, x, z), normal = new THREE.Vector3();
        let tileNo = 0, vertex = 0, triangle = 0;
        for (const tile of data.tiles) {
            yield 0.7 * (tileNo++ / data.tiles.length);
            const offset = vertex;
            for (let iz = 0; iz <= n; iz++)
                for (let ix = 0; ix <= n; ix++) {
                    const x = (tile.x + ix / n) * data.tileSize - g.world.size / 2, z = (tile.z + iz / n) * data.tileSize - g.world.size / 2;
                    positions[vertex * 3] = x; positions[vertex * 3 + 1] = tile.heights[iz * (n + 1) + ix]; positions[vertex * 3 + 2] = z;
                    normal.set(height(x - .5, z) - height(x + .5, z), 1, height(x, z - .5) - height(x, z + .5)).normalize();
                    normals[vertex * 3] = normal.x; normals[vertex * 3 + 1] = normal.y; normals[vertex * 3 + 2] = normal.z;
                    colors[vertex * 3] = sampleAttribute(color, x, z, 0); colors[vertex * 3 + 1] = sampleAttribute(color, x, z, 1); colors[vertex * 3 + 2] = sampleAttribute(color, x, z, 2);
                    rock[vertex] = sampleAttribute(rockSource, x, z, 0);
                    sand[vertex] = sampleAttribute(sandSource, x, z, 0);
                    vertex++;
                }
            for (let iz = 0; iz < n; iz++)
                for (let ix = 0; ix < n; ix++) {
                    const a = offset + iz * (n + 1) + ix, b = a + 1, c = a + n + 1, d = c + 1;
                    indices[triangle++] = a; indices[triangle++] = c; indices[triangle++] = b; indices[triangle++] = b; indices[triangle++] = c; indices[triangle++] = d;
                }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('surfaceBank', new THREE.BufferAttribute(new Float32Array(V).fill(1), 1));
        geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('surfaceRock', new THREE.BufferAttribute(rock, 1));
        geometry.setAttribute('surfaceSand', new THREE.BufferAttribute(sand, 1));
        geometry.setIndex(new THREE.BufferAttribute(V >= 65535 ? indices : Uint16Array.from(indices), 1));
        yield 0.72;
        { const extra = decorate?.(geometry); if (extra && typeof (extra as Steps<void>).next === 'function') yield* extra as Steps<void>; }
        yield 0.8;
        geometry.computeBoundingSphere();
        this.fullIndices = indices.slice();
        this.active = new Uint8Array(indices.length / 3).fill(1);
        this.mesh = new THREE.Mesh(geometry, terrain.material);
        this.mesh.name = 'terrain-refined-banks';
        this.mesh.receiveShadow = true;
        const boxes = data.tiles.map(t => new THREE.Box3(new THREE.Vector3(t.x * data.tileSize - g.world.size / 2, Math.min(...t.heights) - .001, t.z * data.tileSize - g.world.size / 2), new THREE.Vector3((t.x + 1) * data.tileSize - g.world.size / 2, Math.max(...t.heights) + .001, (t.z + 1) * data.tileSize - g.world.size / 2))), inverse = new THREE.Matrix4(), ray = new THREE.Ray(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3(), faceNormal = new THREE.Vector3(), edge = new THREE.Vector3();
        this.mesh.raycast = (caster, hits) => { this.rayQueries.queries++; this.rayQueries.lastTileCandidates = 0; this.rayQueries.lastTriangleTests = 0; inverse.copy(this.mesh.matrixWorld).invert(); ray.copy(caster.ray).applyMatrix4(inverse); const p = this.mesh.geometry.getAttribute('position'), perTile = n * n * 6; for (let t = 0; t < boxes.length; t++) {
            if (!ray.intersectsBox(boxes[t]))
                continue;
            this.rayQueries.lastTileCandidates++;
            for (let i = t * perTile; i < (t + 1) * perTile; i += 3) {
                if (!this.active[i / 3])
                    continue;
                this.rayQueries.lastTriangleTests++;
                const ai = this.fullIndices[i], bi = this.fullIndices[i + 1], ci = this.fullIndices[i + 2];
                a.fromBufferAttribute(p, ai);
                b.fromBufferAttribute(p, bi);
                c.fromBufferAttribute(p, ci);
                if (!ray.intersectTriangle(a, b, c, true, hit))
                    continue;
                const point = hit.clone().applyMatrix4(this.mesh.matrixWorld), distance = point.distanceTo(caster.ray.origin);
                if (distance < caster.near || distance > caster.far)
                    continue;
                faceNormal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize();
                hits.push({ distance, point, object: this.mesh, faceIndex: i / 3, face: { a: ai, b: bi, c: ci, normal: faceNormal.clone(), materialIndex: 0 } });
            }
        } };
        const kept: number[] = [], original = source.index!.array;
        for (let i = 0; i < original.length; i += 3) {
            if ((i & 0x3fff) === 0) yield 0.8 + 0.2 * (i / original.length);
            const a = original[i], b = original[i + 1], c = original[i + 2], x = (coarsePos.getX(a) + coarsePos.getX(b) + coarsePos.getX(c)) / 3, z = (coarsePos.getZ(a) + coarsePos.getZ(b) + coarsePos.getZ(c)) / 3;
            if (!bankTileAt(data, x, z, g.world.size))
                kept.push(a, b, c);
        }
        source.setIndex(kept);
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
    /** Painterly look: the shader no longer reads the baked colour texture on fine tiles, so re-sample the coarse painted colours (season, snow,
     * biome) into the tile vertices whenever the coarse terrain is repainted, for all tiles or only vertices [from,to). Render-only. */
    repaint(from = 0, to = Infinity) {
        const geo = this.mesh.geometry;
        const positions = geo.getAttribute('position').array;
        const color = geo.getAttribute('color') as THREE.BufferAttribute;
        const out = color.array, source = this.coarseColor, segs = this.segments, size = this.worldSize;
        const rgb = 'isInterleavedBufferAttribute' in source || source.normalized ||
            source.itemSize !== 3 || !(source.array instanceof Float32Array) ? null : source.array;
        const stride = segs + 1;
        // All three channels share a triangle. Start at its right-angle corner
        // and walk the two legs, preserving the original interpolation order.
        for (let i = from * 3, end = Math.min(positions.length, to * 3); i < end; i += 3) {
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
        color.addUpdateRange(from * 3, Math.min(positions.length, to * 3) - from * 3);
        color.needsUpdate = true;
    }
    /** Vertex spans [from,to) of the tiles on land somebody has seen, ascending. */
    knownSpans: number[] = [];
    private knownTiles = new Uint8Array(0);
    /** Take in newly explored land; returns the vertex spans of the tiles that became drawable just now. */
    extend(knows: (x0: number, z0: number, x1: number, z1: number) => boolean): number[] {
        const tiles = this.data.tiles, per = (this.data.subdivisions + 1) ** 2, size = this.data.tileSize, half = this.worldSize / 2, added: number[] = [], all: number[] = [];
        if (this.knownTiles.length !== tiles.length) this.knownTiles = new Uint8Array(tiles.length);
        const push = (out: number[], i: number) => { if (out.length && out[out.length - 1] === i * per) out[out.length - 1] += per; else out.push(i * per, (i + 1) * per); };
        for (let i = 0; i < tiles.length; i++) {
            if (!this.knownTiles[i]) {
                const x = tiles[i].x * size - half, z = tiles[i].z * size - half;
                if (!knows(x, z, x + size, z + size)) continue;
                this.knownTiles[i] = 1; push(added, i);
            }
            push(all, i);
        }
        this.knownSpans = all;
        return added;
    }
    dispose() { this.mesh.geometry.dispose(); }
}
