// Live scale test. All buildings of one surface draw in one call (BatchedMesh); detail is chosen per building by distance.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const $ = id => document.getElementById(id);
const rng = s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s)), ((s ^ s >>> 14) >>> 0) / 4294967296);
const SIZES = {Village: [60, 100], Town: [300, 1000], City: [1000, 3000]};
const QUALITY = {Low: {px: 1, shadow: 0, grass: 0, near: .6}, Medium: {px: 1.25, shadow: 1024, grass: 5000, near: 1}, High: {px: 1.75, shadow: 2048, grass: 14000, near: 1.5}};
const SEASONS = {Summer: {sun: '#ffe6c0', i: 4.3, az: -.9, el: .85, sky: '#a9bcc6', low: '#d8cdb4', snow: 0, leaf: '#ffffff', grass: '#ffffff', exp: 1.22},
  Autumn: {sun: '#ffcf94', i: 4.4, az: -1.15, el: .48, sky: '#a5b0b4', low: '#dcc39c', snow: 0, leaf: '#ffb45e', grass: '#f0d09a', exp: 1.1},
  Winter: {sun: '#ffe9d2', i: 3.3, az: -1.0, el: .42, sky: '#aebcc6', low: '#cfd3d4', snow: 1, leaf: '#a89a86', grass: '#c9bd9c', exp: 1.0},
  Rain: {sun: '#cfd6dc', i: 1.15, az: -.8, el: .8, sky: '#7f8a92', low: '#8b9296', snow: 0, wet: 1, leaf: '#d8dccb', grass: '#dfe6cc', exp: 1.12},
  Dusk: {sun: '#ff9a55', i: 2.6, az: -1.5, el: .13, sky: '#56607a', low: '#c98a62', snow: 0, leaf: '#e8dcc4', grass: '#e6d6b2', exp: 1.15}};
const VIEWS = {Close: 'close', Middle: 'play', Far: 'high'};
const state = {view: 'Middle', size: 'Town', season: 'Summer', q: 'Medium'};

const canvas = $('c');
const renderer = new T.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
renderer.toneMapping = T.AgXToneMapping; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(); scene.fog = new T.Fog('#b9c0bd', 130, 620);
const camera = new T.PerspectiveCamera(36, 1, .5, 1400);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.maxPolarAngle = 1.46; controls.minDistance = 7; controls.maxDistance = 330; controls.screenSpacePanning = false;
const sun = new T.DirectionalLight('#fff', 4), hemi = new T.HemisphereLight('#c9d6de', '#6a5b40', 1.1);
sun.castShadow = true; scene.add(sun, sun.target, hemi);

// ---------- ground shape
const lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; };
const fbm = (x, y, n = 4) => { let a = 1, s = 0, t = 0; for (let i = 0; i < n; i++) { s += a * vn(x, y); t += a; a *= .5; x = x * 2.03 + 17; y = y * 2.03 - 9; } return s / t; };
const riverZ = x => 0 + Math.sin(x * .011) * 26 + Math.sin(x * .027 + 1) * 9;
let townR = 80;
const riverAt = () => townR + 26;
function height(x, z) {
  const r = Math.hypot(x, z), out = sm(townR * .9, townR + 130, r), dr = Math.abs(z - riverAt() - riverZ(x));
  let h = fbm(x * .010, z * .010, lerp(1, 3.9, out) | 0) * lerp(1.1, 9, out) + fbm(x * .05, z * .05, 1) * .14;
  h += sm(190, 520, r) * (26 + 62 * Math.max(0, fbm(x * .006 + 3, z * .006, 5) + .35));
  h = lerp(-2.6, h, sm(5, 24, dr));
  return h;
}

// ---------- surface: snow and seasons are added to every material in the shader
const uni = {uSnow: {value: 0}, uWet: {value: 0}, uTime: {value: 0}};
function weather(m, extra) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow, uWet;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .38, uWet * .8); diffuseColor.rgb *= 1. - uWet * .42;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float up = inverseTransformDirection(normal, viewMatrix).y;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.85,.91), uSnow * smoothstep(.34,.72,up) * .93);`);
    extra?.(s);
  };
  return m;
}
const tl = new T.TextureLoader();
const tex = async (u, srgb = true) => { const t = await tl.loadAsync('a/' + u); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };

const KINDS = ['round_hut', 'hide_tent', 'brush_hut', 'bone_hut', 'raised_store', 'meat_rack', 'hide_rack', 'toolmaking_spot', 'tanning_yard', 'campfire', 'skull_pole', 'storage_tent'];
const RADIUS = {round_hut: 3.4, hide_tent: 2.6, brush_hut: 2.4, bone_hut: 3, raised_store: 2.6, meat_rack: 1.9, hide_rack: 1.6, toolmaking_spot: 2.6, tanning_yard: 3, campfire: 1.4, skull_pole: 1, storage_tent: 2.4};
const SURF = ['wood', 'thatch', 'hide', 'daub', 'rock', 'earth', 'plain', 'leaf'];
const geos = {}, mats = {}; let groundMat, waterMat, treeMat, leafMat, trunkMat, grassMat, folk, maps = {};

let done = 0, total = KINDS.length + 20; const tick = v => { done++; $('load').firstElementChild.style.setProperty('--p', Math.min(100, done / total * 100) + '%'); return v; };
async function load() {
  const L = new GLTFLoader();
  const names = ['wood', 'thatch', 'hide', 'daub', 'rock', 'earth', 'grass', 'suede', 'cloth', 'hair'];
  await Promise.all(names.map(async n => { maps[n] = {map: tick(await tex(n + '_base.jpg')), normalMap: tick(await tex(n + '_normal.jpg', false))}; }));
  for (const n of SURF) mats[n] = weather(new T.MeshStandardMaterial({vertexColors: true, roughness: .95, side: ['hide', 'thatch', 'leaf'].includes(n) ? T.DoubleSide : T.FrontSide, ...(maps[n] || {})}));
  await Promise.all(KINDS.map(async k => {
    const g = tick(await L.loadAsync('a/' + k + '.glb')); geos[k] = [{}, {}, {}];
    g.scene.traverse(o => {
      if (!o.isMesh) return; let p = o, lod = 0; while (p) { const q = /_LOD(\d)/.exec(p.name); if (q) { lod = +q[1]; break; } p = p.parent; }
      const n = o.material.name.replace('HW_', ''), b = o.geometry; if (!b.attributes.uv) b.setAttribute('uv', new T.BufferAttribute(new Float32Array(b.attributes.position.count * 2), 2));
      for (const a of Object.keys(b.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) b.deleteAttribute(a); geos[k][lod][n] = geos[k][lod][n] ? mergeGeometries([geos[k][lod][n], b]) : b;
    });
  }));
  const [spr, leaf, wn] = await Promise.all([tex('spruce.png'), tex('leaf.png'), tex('water_n.jpg', false)]);
  const sway = amp => s => { s.uniforms.uTime = uni.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
     #ifdef USE_INSTANCING
       float ph = instanceMatrix[3].x*.31+instanceMatrix[3].z*.17; transformed.xz += ${amp}*position.y*vec2(sin(uTime*1.3+ph+position.y*.4), cos(uTime*1.1+ph));
     #endif`); };
  const card = (map, amp, o = {}) => weather(new T.MeshStandardMaterial({map, alphaTest: .42, side: T.DoubleSide, roughness: 1, vertexColors: true, ...o}), sway(amp));
  treeMat = card(spr, '.006'); leafMat = card(leaf, '.008'); grassMat = weather(new T.MeshStandardMaterial({vertexColors: true, side: T.DoubleSide, roughness: 1}), sway('.10'));
  trunkMat = weather(new T.MeshStandardMaterial({...maps.wood, color: '#a08a78', roughness: 1}));
  waterMat = new T.MeshStandardMaterial({color: '#3d5a58', roughness: .13, metalness: .05, normalMap: wn, normalScale: new T.Vector2(.35, .35), transparent: true, opacity: .86}); wn.repeat.set(90, 7);
  groundMat = weather(new T.MeshStandardMaterial({map: maps.grass.map, normalMap: maps.grass.normalMap, roughness: 1, vertexColors: true}), s => {
    s.uniforms.tEarth = {value: maps.earth.map}; s.uniforms.tRock = {value: maps.rock.map}; s.uniforms.uTint = tint; s.uniforms.tDirt = dirtU; s.uniforms.uDR = dirtR;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 blend;varying vec2 vB;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=blend;vW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tEarth,tRock,tDirt;uniform vec3 uTint;uniform float uDR;varying vec2 vB;varying vec3 vW;')
      .replace('#include <map_fragment>', `vec2 u=vW.xz;
        vec3 g=mix(texture2D(map,u*.36).rgb,texture2D(map,u.yx*.083+.3).rgb,.42)*uTint*vec3(1.9,1.8,1.65);
        vec3 e=mix(texture2D(tEarth,u*.27).rgb,texture2D(tEarth,u.yx*.071).rgb,.38)*vec3(1.05,.96,.86);
        vec3 r=mix(texture2D(tRock,u*.11+vW.y*.05).rgb,texture2D(tRock,u.yx*.03).rgb,.5)*vec3(.86,.82,.76);
        vec2 dq=u/uDR*.5+.5;vec2 dt2=(abs(u.x)<uDR&&abs(u.y)<uDR)?texture2D(tDirt,dq).rg:vec2(0.);float dt=dt2.x;
        float k=smoothstep(.22,.70,max(vB.x,dt)+(g.g-.18)*-.9+(e.r-.2)*.7);
        diffuseColor.rgb*=mix(mix(g,e,k),r,smoothstep(.3,.75,vB.y))*(1.-.55*dt2.y);`);
  });
  folk = await loadFolk();
  waterMat.userData.n = wn;
}
// ---------- people: one walk baked per body, posed on the graphics chip, so a crowd costs a few draws
const FOLK_VERT = `uniform sampler2D uBones; uniform float uTime; attribute vec4 skin; attribute vec4 inst; uniform float uWet; uniform vec3 uCloth[9], uHair[6], uSkin[5];
mat4 bAt(float b, float f){ int y = int(mod(f, 32.)); int x = int(b + .5) * 3; vec4 A = texelFetch(uBones, ivec2(x, y), 0), B = texelFetch(uBones, ivec2(x + 1, y), 0), C = texelFetch(uBones, ivec2(x + 2, y), 0); return mat4(A.x, B.x, C.x, 0., A.y, B.y, C.y, 0., A.z, B.z, C.z, 0., A.w, B.w, C.w, 1.); }
mat4 folkM(){ float f = fract(uTime * inst.y + inst.x) * 32., k = fract(f), w = skin.z / 255.; f = floor(f); mat4 a = bAt(skin.x, f) * (1. - k) + bAt(skin.x, f + 1.) * k; if (w > .98) return a; return a * w + (bAt(skin.y, f) * (1. - k) + bAt(skin.y, f + 1.) * k) * (1. - w); }`;
// dye, hair and skin tones multiply the painted colours, so one body gives hundreds of different people
const tones = a => ({value: a.map(x => new T.Vector3(...x))});
const LOOKS = {uCloth: tones([[1, 1, 1], [.62, .56, .52], [1.18, 1.14, 1.05], [.92, .66, .50], [.60, .70, .62], [.55, .62, .74], [1.05, .90, .62], [.42, .38, .36], [.80, .78, .82]]), uHair: tones([[1, 1, 1], [.55, .52, .50], [1.7, 1.25, .85], [2.3, 1.75, 1.05], [1.25, .95, .75], [.8, .72, .66]]), uSkin: tones([[1, 1, 1], [1.22, 1.22, 1.25], [.80, .74, .70], [.58, .50, .46], [1.10, 1.02, .92]])};
function folkShader(m, bones) {
  m.onBeforeCompile = s => { s.uniforms.uBones = {value: bones}; s.uniforms.uTime = uni.uTime; s.uniforms.uWet = uni.uWet; Object.assign(s.uniforms, LOOKS);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + FOLK_VERT).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = mat3(folkM()) * objectNormal;').replace('#include <begin_vertex>', 'vec3 transformed = (folkM() * vec4(position, 1.)).xyz;').replace('#include <color_vertex>', `#include <color_vertex>
#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
 int look = int(inst.w + .5); vColor.rgb *= skin.w < .5 ? vec3(inst.z) : skin.w < 1.5 ? uCloth[look % 9] * inst.z : skin.w < 2.5 ? uHair[(look / 9) % 6] : uSkin[(look / 54) % 5]; vColor.rgb *= 1. - uWet * (skin.w > 2.5 ? .30 : .48);
#endif`); };
  m.customProgramCacheKey = () => 'folk' + m.type; return m;
}
async function loadFolk() {
  const J = await (await fetch('a/folk.json')).json(), raw = b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
  return J.people.map(P => { const w = new Float32Array(raw(P.walk)), bones = new T.DataTexture(w, J.bones.length * 3, P.frames, T.RGBAFormat, T.FloatType); bones.needsUpdate = true;
    const mat = {}, get = n => mat[n] ||= folkShader(new T.MeshStandardMaterial({vertexColors: true, roughness: .95, side: n === 'hair' || n === 'all' ? T.DoubleSide : T.FrontSide, ...(maps[n] || {})}), bones), depth = folkShader(new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, side: T.DoubleSide}), bones);
    return {depth, lods: P.lods.map((L, l) => L.map(q => { const g = new T.BufferGeometry(), p = new Int16Array(raw(q.p)), c = new Uint16Array(raw(q.c)), f = new Float32Array(p.length), k = new Float32Array(c.length); for (let i = 0; i < p.length; i++) { f[i] = p[i] / 8192; k[i] = c[i] / 65535 * 4; }
      g.setAttribute('position', new T.BufferAttribute(f, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(raw(q.r)), 3, true)); g.setAttribute('color', new T.BufferAttribute(k, 3)); if (q.u) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(raw(q.u)), 2)); g.setAttribute('skin', new T.BufferAttribute(new Uint8Array(raw(q.j)), 4)); g.setIndex(new T.BufferAttribute(new Uint16Array(raw(q.i)), 1)); return {g, m: get(l ? 'all' : q.m)}; }))}; });
}
const SOLID = new Set(['round_hut', 'hide_tent', 'brush_hut', 'bone_hut', 'storage_tent', 'raised_store']);
const dirtU = {value: null}, dirtR = {value: 1};
const tint = {value: new T.Color('#fff')};

// ---------- trees made of a few drawn cards
function cards(list, cen, dark = .45) {
  const p = [], n = [], u = [], c = [], ix = []; const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), v = new T.Vector3();
  for (const {o, d, up, w, h, bend = 0, t = 1} of list) {
    Y.copy(d).normalize(); X.crossVectors(Y, up).normalize(); Z.crossVectors(X, Y); const b = p.length / 3;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const f = j / 2; v.copy(o).addScaledVector(Y, h * f).addScaledVector(X, (i - .5) * w).addScaledVector(Z, -bend * f * f * h); p.push(v.x, v.y, v.z); u.push(i, f); v.sub(cen).normalize(); v.y += .35; v.normalize(); n.push(v.x, v.y, v.z); const k = lerp(dark, 1.15, f) * t; c.push(k, k, k); }
    ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4, b + 3, b + 5, b + 4);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
const V = (x, y, z) => new T.Vector3(x, y, z);
function spruceGeo(seed, tiers) {
  const r = rng(seed), l = []; for (let i = 0; i < tiers; i++) { const f = i / tiers, y = 1 + 8 * f, L = 3.2 * (1 - f) ** .8 + .5, m = Math.round(lerp(8, 4, f)); for (let k = 0; k < m; k++) { const a = (k + r() * .5 + i * .37) / m * 6.283; l.push({o: V(0, y, 0), d: V(Math.cos(a), .10 - .32 * (1 - f), Math.sin(a)), up: V(0, 1, 0), w: L * .92, h: L, bend: .16, t: .75 + .5 * r()}); } }
  for (let i = 0; i < 3; i++) { const a = i * 1.047 + .3; l.push({o: V(0, .7, 0), d: V(0, 1, 0), up: V(Math.cos(a), 0, Math.sin(a)), w: 4.7, h: 9.2, t: .8}); }
  l.push({o: V(0, 8, 0), d: V(0, 1, 0), up: V(1, 0, 0), w: 1, h: 2.3}, {o: V(0, 8, 0), d: V(0, 1, 0), up: V(0, 0, 1), w: 1, h: 2.3}); return cards(l, V(0, 3, 0));
}
function broadGeo(seed, n) {
  const r = rng(seed), l = [], cen = V(0, 4.3, 0); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.4 + r(), R = lerp(.55, 1, r()), d = V(q * Math.cos(a), y * .8 + .1, q * Math.sin(a)); const s = n > 20 ? 2.5 : 4; const c = V(d.x * 2.1 * R, 4.5 + d.y * 1.9 * R, d.z * 2.1 * R), dir = V(r() - .5, r() - .2, r() - .5).normalize(); l.push({o: c.clone().addScaledVector(dir, -s / 2), d: dir, up: d, w: s, h: s, t: lerp(.62, 1.15, (d.y + 1) / 2) * lerp(.85, 1.1, r())}); } return cards(l, cen, .85);
}
const bladeGeo = () => { const p = [], n = [], c = [], r = rng(9); for (let i = 0; i < 11; i++) { const a = r() * 6.28, d = r() * .3, x = d * Math.cos(a), z = d * Math.sin(a), b = r() * 6.28, h = .2 + r() * .34, l = r() * .24, w = .022, k = .55 + r() * .8; p.push(x - w * Math.cos(b), 0, z - w * Math.sin(b), x + w * Math.cos(b), 0, z + w * Math.sin(b), x + l * Math.sin(b), h, z - l * Math.cos(b)); for (let j = 0; j < 3; j++) { n.push(.1, 1, .1); const q = j < 2 ? .55 : 1.25; c.push(.235 * k * q, .245 * k * q, .105 * k * q); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; };
const crossGeo = (w, h) => cards([{o: V(0, .3, 0), d: V(0, 1, 0), up: V(1, 0, 0), w, h}, {o: V(0, .3, 0), d: V(0, 1, 0), up: V(0, 0, 1), w, h}], V(0, h * .3, 0), .5);

// ---------- build a town
let world = null; const dummy = new T.Object3D(), M = new T.Matrix4();
const MIX = [0, 1, 2, 2, 3, 3, 1, 4, 4, 4, 5, 6];
function build() {
  if (world) { scene.remove(world.g); world.free.forEach(x => x.dispose?.()); }
  const [N, NP] = SIZES[state.size], q = QUALITY[state.q], r = rng(77), g = new T.Group(), free = []; townR = N < 100 ? 44 : N < 500 ? 92 : 168;
  // streets: a square, spokes and rings
  const spokes = N < 100 ? 4 : N < 500 ? 7 : 11, rings = N < 100 ? [22] : N < 500 ? [26, 52, 76] : [28, 56, 84, 112, 140];
  const road = (x, z) => { const R = Math.hypot(x, z), a = Math.atan2(z, x) + fbm(x * .02, z * .02, 2) * .35; let d = R < 11 ? 0 : 99; const k = Math.abs(((a / 6.28318 * spokes) % 1 + 1.5) % 1 - .5) / spokes * 6.28318 * R; if (R < townR + 6) d = Math.min(d, k); const w = R + fbm(x * .03 + 5, z * .03, 2) * 5; for (const x of rings) d = Math.min(d, Math.abs(w - x)); return d; };
  const grid = new Map(), key = (x, z) => ((x + 500) / 8 | 0) * 1000 + ((z + 500) / 8 | 0), spots = [];
  const fits = (x, z, R) => { const cx = (x + 500) / 8 | 0, cz = (z + 500) / 8 | 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of grid.get((cx + i) * 1000 + cz + j) || []) if ((s.x - x) ** 2 + (s.z - z) ** 2 < (s.R + R + .35) ** 2) return false; return true; };
  const add = (k, x, z, ry, s = 1) => { const p = {k, x, z, y: height(x, z), ry, s, R: RADIUS[k] * s}; spots.push(p); const kk = key(x, z); (grid.get(kk) || grid.set(kk, []).get(kk)).push(p); };
  add('campfire', 0, 0, 0, 1.5); add('skull_pole', 5, -4, .5, 1.3);
  const pick = R => { const v = r(), e = R / townR; if (v < .52 - .12 * e) return 'round_hut'; if (v < .62) return 'hide_tent'; if (v < .69) return 'brush_hut'; if (v < .73) return 'bone_hut'; if (v < .82) return 'raised_store'; return ['meat_rack', 'hide_rack', 'toolmaking_spot', 'tanning_yard', 'campfire', 'storage_tent'][r() * 6 | 0]; };
  for (let t = 0; spots.length < N && t < N * 160; t++) { const R = Math.sqrt(r()) * (townR - 5), a = r() * 6.283, x = R * Math.cos(a), z = R * Math.sin(a), k = pick(R), s = lerp(.9, 1.12, r()), rad = RADIUS[k] * s, d = road(x, z); if (R < 12 || d < rad * .55 + 1.1 || !fits(x, z, rad)) continue; let ry = Math.atan2(-x, -z), best = 1e9; for (let i = 0; i < 12; i++) { const b = i / 12 * 6.283, D = road(x + Math.sin(b) * 4, z + Math.cos(b) * 4); if (D < best) { best = D; ry = b; } } add(k, x, z, ry + (r() - .5) * .3, s); }
  // one batch per surface
  const batches = {}, ids = {};
  for (const n of SURF) {
    let vc = 0, ic = 0, inst = 0; for (const k of KINDS) for (const l of geos[k]) if (l[n]) { vc += l[n].attributes.position.count; ic += l[n].index.count; } for (const s of spots) if (geos[s.k].some(l => l[n])) inst++;
    if (!vc || !inst) continue; const b = new T.BatchedMesh(inst, vc, ic, mats[n]); b.castShadow = b.receiveShadow = true; b.sortObjects = false; b.perObjectFrustumCulled = true; ids[n] = {}; for (const k of KINDS) ids[n][k] = geos[k].map(l => l[n] ? b.addGeometry(l[n]) : -1); batches[n] = b; g.add(b); free.push(b);
  }
  for (const s of spots) { dummy.position.set(s.x, s.y - .04, s.z); dummy.rotation.set(0, s.ry, 0); dummy.scale.setScalar(s.s); dummy.updateMatrix(); s.parts = []; for (const n in batches) { const G = ids[n][s.k]; if (G.every(i => i < 0)) continue; const id = batches[n].addInstance(G.find(i => i >= 0)); batches[n].setMatrixAt(id, dummy.matrix); s.parts.push([batches[n], id, G]); } s.lod = -1; }
  // ground
  const seg = 300, S = 1100, pg = new T.PlaneGeometry(2, 2, seg, seg); pg.rotateX(-Math.PI / 2); const pp = pg.attributes.position, bl = new Float32Array(pp.count * 2), col = new Float32Array(pp.count * 3);
  const dirt = (x, z) => { let w = sm(3.1, .7, road(x, z) + fbm(x * .3, z * .3, 2) * 1.3) * .95 * sm(townR + 10, townR - 4, Math.hypot(x, z)); const cx = (x + 500) / 8 | 0, cz = (z + 500) / 8 | 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of grid.get((cx + i) * 1000 + cz + j) || []) w = Math.max(w, sm(s.R * 1.35, s.R * .7, Math.hypot(s.x - x, s.z - z))); return w; };
  for (let i = 0; i < pp.count; i++) { let x = pp.getX(i), z = pp.getZ(i); x = Math.sign(x) * (Math.abs(x) * .34 + Math.abs(x) ** 3 * .66) * S / 2 ; z = Math.sign(z) * (Math.abs(z) * .34 + Math.abs(z) ** 3 * .66) * S / 2; const y = height(x, z); pp.setXYZ(i, x, y, z); const e = 2, sl = Math.hypot(height(x + e, z) - y, height(x, z + e) - y) / e, dr = Math.abs(z - riverAt() - riverZ(x)); bl[i * 2] = sm(17, 9, dr) * .9; bl[i * 2 + 1] = sm(.34, .75, sl) + sm(70, 105, y) * .5; const k = .86 + .24 * fbm(x * .02, z * .02, 3); col[i * 3] = k; col[i * 3 + 1] = k; col[i * 3 + 2] = k * .97; pg.attributes.uv.setXY(i, x * .36, -z * .36); }
  const DN = 720, DR = townR + 16, dd = new Uint8Array(DN * DN * 2); for (let j = 0; j < DN; j++) for (let i = 0; i < DN; i++) { const x = (i + .5) / DN * 2 * DR - DR, z = (j + .5) / DN * 2 * DR - DR, o = (j * DN + i) * 2; dd[o] = 255 * dirt(x, z); let sh = 0; const cx = (x + 500) / 8 | 0, cz = (z + 500) / 8 | 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const s of grid.get((cx + a) * 1000 + cz + b) || []) if (SOLID.has(s.k)) sh = Math.max(sh, sm(s.R * 1.45, s.R * .82, Math.hypot(s.x - x, s.z - z))); dd[o + 1] = 255 * sh; } const dt_ = new T.DataTexture(dd, DN, DN, T.RGFormat); dt_.magFilter = T.LinearFilter; dt_.minFilter = T.LinearMipmapLinearFilter; dt_.generateMipmaps = true; dt_.needsUpdate = true; dirtU.value = dt_; dirtR.value = DR; free.push(dt_);
  pg.setAttribute('blend', new T.BufferAttribute(bl, 2)); pg.setAttribute('color', new T.BufferAttribute(col, 3)); pg.computeVertexNormals(); const ground = new T.Mesh(pg, groundMat); ground.receiveShadow = true; g.add(ground); free.push(pg);
  const wg = new T.PlaneGeometry(1100, 90, 160, 1); wg.rotateX(-Math.PI / 2); const wp = wg.attributes.position; for (let i = 0; i < wp.count; i++) wp.setZ(i, wp.getZ(i) * .5 + riverAt() + riverZ(wp.getX(i))); const water = new T.Mesh(wg, waterMat); water.position.y = -1.25; water.receiveShadow = true; g.add(water); free.push(wg);
  // forest in stands
  const sp = [spruceGeo(1, 9), spruceGeo(2, 8)], br = [broadGeo(3, 40), broadGeo(4, 34)], trunk = new T.CylinderGeometry(.09, .24, 6, 6); trunk.translate(0, 2.8, 0); const far = [crossGeo(5.6, 9.6), crossGeo(5.4, 6.6)], trees = [];
  for (let t = 0; t < 26000 && trees.length < 4200; t++) { const R = lerp(townR + 8, 470, r() ** 1.35), a = r() * 6.283, x = R * Math.cos(a), z = R * Math.sin(a), y = height(x, z); if (Math.abs(z - riverAt() - riverZ(x)) < 21 || y > 78) continue; const den = fbm(x * .014 + 40, z * .014, 3); if (den < lerp(.12, -.22, sm(townR, 240, R)) + r() * .16) continue; const kind = fbm(x * .009 - 20, z * .009, 2) + y * .006 > .04 ? 0 : 1; trees.push({x, y, z, kind, v: r() * 2 | 0, s: lerp(.72, 1.35, r()), a: r() * 6.283, c: lerp(.78, 1.15, r())}); }
  const inst = (geo, mat, n, cast) => { const m = new T.InstancedMesh(geo, mat, Math.max(1, n)); m.count = 0; m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; g.add(m); free.push(m); return m; };
  const cap = trees.length, T0 = [sp.map(x => inst(x, treeMat, 900, true)), br.map(x => inst(x, leafMat, 900, true))], T1 = [inst(far[0], treeMat, cap, false), inst(far[1], leafMat, cap, false)], TT = inst(trunk, trunkMat, 1800, true);
  for (const m of [...T0.flat(), ...T1]) m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3).fill(1), 3);
  // palisade round the edge, with gaps at the roads
  const post = new T.CylinderGeometry(.16, .17, 3.1, 6); post.translate(0, 1.35, 0); { const p = post.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 2.8) { p.setX(i, p.getX(i) * .12); p.setZ(i, p.getZ(i) * .12); p.setY(i, 3.35); } post.computeVertexNormals(); } const np = Math.floor(6.283 * townR / .33), wall = inst(post, trunkMat, np, true); for (let i = 0; i < np; i++) { const a = i / np * 6.283, R = townR + 2 + fbm(Math.cos(a) * 2, Math.sin(a) * 2, 2) * 3, x = R * Math.cos(a), z = R * Math.sin(a); const A = Math.atan2(z, x) + fbm(x * .02, z * .02, 2) * .35; if (Math.abs(((A / 6.28318 * spokes) % 1 + 1.5) % 1 - .5) / spokes * 6.283 * R < 3) continue; dummy.position.set(x, height(x, z), z); dummy.rotation.set((r() - .5) * .08, r() * 6, (r() - .5) * .08); dummy.scale.set(1, lerp(.88, 1.1, r()), 1); dummy.updateMatrix(); wall.setMatrixAt(wall.count++, dummy.matrix); }
  // grass near the camera
  const gg = bladeGeo(), grass = q.grass ? inst(gg, grassMat, q.grass, false) : null;
  // people walk the streets
  const NPp = NP, walk = []; for (let i = 0; i < NPp; i++) { const sq = i < 36, ring = sq || r() < .5, R = sq ? lerp(4.2, 9.5, r()) : ring ? rings[r() * rings.length | 0] : 0; walk.push({ring, R, sp: (r() * spokes | 0) / spokes * 6.283, a: sq ? r() * 6.283 : r() * 6.283, d: r() * townR, v: lerp(1.05, 1.5, r()) * (r() < .5 ? 1 : -1), o: (r() + r() - 1) * (NPp > 500 ? 3.6 : 2.2), h: lerp(.94, 1.05, r()), k: MIX[r() * MIX.length | 0], ph: r(), t: lerp(.84, 1.08, r()), w: r() * 270 | 0}); }
  const PL = folk.map(F => F.lods.map((L, l) => { const cap = l ? NPp : Math.min(NPp, 60), mx = new T.InstancedBufferAttribute(new Float32Array(cap * 16), 16).setUsage(T.DynamicDrawUsage), da = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(T.DynamicDrawUsage);
    const ms = L.map(({g: geo, m}) => { const G = new T.BufferGeometry(); G.index = geo.index; Object.assign(G.attributes, geo.attributes); G.setAttribute('inst', da); const M = new T.InstancedMesh(G, m, 1); M.instanceMatrix = mx; M.count = 0; M.customDepthMaterial = F.depth; M.castShadow = l < 2; M.receiveShadow = true; M.frustumCulled = false; g.add(M); free.push(M); return M; }); return {ms, mx, da, n: 0, cap}; }));
  // ground heights on a grid, so a thousand people do not each work out the hills
  const HG = 420, hg = new Float32Array(HG * HG); for (let j = 0; j < HG; j++) for (let i = 0; i < HG; i++) hg[j * HG + i] = height(i - 210, j - 210);
  // smoke and flame
  const fires = spots.filter(s => s.k === 'campfire').slice(0, 24), smoke = inst(new T.PlaneGeometry(1, 1), smokeMat, fires.length * 7, false), flame = inst(flameGeo, flameMat, fires.length, false); smoke.receiveShadow = false; flame.renderOrder = 2; smoke.renderOrder = 3;
  scene.add(g); world = {g, free, spots, batches, trees, T0, T1, TT, grass, walk, PL, fires, smoke, flame, gx: 1e9, gz: 1e9, lx: 1e9, dirt, hg, HG, near: q.near};
  $('d').textContent = `${spots.length.toLocaleString()} buildings, ${NPp.toLocaleString()} people`;
}
const smokeMat = new T.ShaderMaterial({transparent: true, depthWrite: false, vertexShader: 'attribute float dummy;varying vec2 v;varying float a;void main(){v=uv;vec4 c=viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float s=length(instanceMatrix[0].xyz);a=instanceMatrix[1].x;c.xy+=position.xy*s;gl_Position=projectionMatrix*c;}', fragmentShader: 'varying vec2 v;varying float a;void main(){float d=length(v-.5)*2.;gl_FragColor=vec4(.72,.72,.71,a*smoothstep(1.,.1,d));}'});
const flameGeo = new T.PlaneGeometry(1.7, 1.7).translate(0, .78, 0);
const flameMat = new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: {uTime: uni.uTime}, vertexShader: 'varying vec2 v;varying float s;void main(){v=uv;s=instanceMatrix[3].x*3.1+instanceMatrix[3].z;vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float k=length(instanceMatrix[0].xyz);vec4 u=viewMatrix*vec4(0.,1.,0.,0.);c.xyz+=vec3(position.x,0.,0.)*k+u.xyz*position.y*k;c.z+=.25;gl_Position=projectionMatrix*c;}',
  fragmentShader: `uniform float uTime;varying vec2 v;varying float s;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec2 p=vec2((v.x-.5)*2.,v.y);float t=uTime*2.3+s;float a=n(vec2(p.x*2.6+s,p.y*3.-t*1.5)),b=n(vec2(p.x*6.,p.y*6.5-t*2.7)+s);p.x+=(a-.5)*.75*p.y+(b-.5)*.22*p.y;float w=.80*pow(1.-p.y,.9)*smoothstep(-.02,.14,p.y)*(.75+.5*n(vec2(s,t*.8)));float d=1.-abs(p.x)/max(w,.001);float m=smoothstep(0.,.45,d-(b*.95+a*.45)*p.y*1.55);float c=clamp(d*1.15-p.y*.75+b*.18,0.,1.);vec3 col=mix(vec3(.75,.10,.01),vec3(1.6,.55,.06),smoothstep(0.,.45,c));col=mix(col,vec3(2.1,1.35,.42),smoothstep(.45,.95,c));float al=m*.9;gl_FragColor=vec4(col*al,al*.55);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`}); const glow = new T.PointLight('#ff8a3a', 0, 34, 1.6); scene.add(glow);

// ---------- per frame
function lods() {
  const w = world, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, k = w.near; if (Math.hypot(cx - w.lx, cz - w.lz, cy - w.ly) < 1.5) return; w.lx = cx; w.ly = cy; w.lz = cz;
  for (const s of w.spots) { const d = Math.hypot(s.x - cx, s.y - cy, s.z - cz), l = d < 34 * k ? 0 : d < 105 * k ? 1 : 2; if (l === s.lod) continue; s.lod = l; for (const [b, id, G] of s.parts) { let i = G[l]; if (i < 0) { b.setVisibleAt(id, false); continue; } b.setVisibleAt(id, true); b.setGeometryIdAt(id, i); } }
  for (const m of [...w.T0.flat(), ...w.T1, w.TT]) m.count = 0; const lim = 95 * k;
  const c = new T.Color(); for (const t of w.trees) { const d = Math.hypot(t.x - cx, t.y - cy, t.z - cz); dummy.position.set(t.x, t.y - .1, t.z); dummy.rotation.set(0, t.a, 0); dummy.scale.setScalar(t.s); dummy.updateMatrix(); let m = d < lim ? w.T0[t.kind][t.v] : w.T1[t.kind]; if (m.count >= m.instanceMatrix.count) m = w.T1[t.kind]; else if (d < lim && w.TT.count < 1800) w.TT.setMatrixAt(w.TT.count++, dummy.matrix); if (m.count < m.instanceMatrix.count) { m.setColorAt(m.count, c.setRGB(t.c, t.c, t.c * .96)); m.setMatrixAt(m.count++, dummy.matrix); } }
  for (const m of [...w.T0.flat(), ...w.T1, w.TT]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  if (w.grass) { const f = V(0, 0, -1).applyQuaternion(camera.quaternion); const t = Math.min(60, Math.max(6, cy / Math.max(.12, -f.y))), fx = cx + f.x * t, fz = cz + f.z * t; if (Math.hypot(fx - w.gx, fz - w.gz) > 7) { w.gx = fx; w.gz = fz; const R = 52, st = R * 2 / Math.sqrt(w.grass.instanceMatrix.count); let n = 0; for (let i = Math.floor((fx - R) / st); i * st < fx + R; i++) for (let j = Math.floor((fz - R) / st); j * st < fz + R; j++) { const x = (i + hash(i, j)) * st, z = (j + hash(j, i + 9)) * st, dd = Math.hypot(x - fx, z - fz); if (dd > R || n >= w.grass.instanceMatrix.count || w.dirt(x, z) > .25) continue; const y = height(x, z); if (y < -.7) continue; dummy.position.set(x, y - .04, z); dummy.rotation.set(0, hash(i + 3, j) * 6.28, 0); dummy.scale.setScalar(lerp(.5, 1.25, hash(i, j + 5)) * sm(R, R * .7, dd)); dummy.updateMatrix(); w.grass.setMatrixAt(n++, dummy.matrix); } w.grass.count = n; w.grass.instanceMatrix.needsUpdate = true; } }
}
const rain = (() => { const n = 2600, p = new Float32Array(n * 6), r = rng(8); for (let i = 0; i < n; i++) { const x = r() * 60 - 30, y = r() * 26, z = r() * 60 - 30; p.set([x, y, z, x + .05, y + .75, z + .02], i * 6); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const m = new T.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {uTime: uni.uTime, uC: {value: new T.Vector3()}}, vertexShader: 'uniform float uTime;uniform vec3 uC;void main(){vec3 b=vec3(position.x,0.,position.z);float t=step(.5,float(gl_VertexID%2));float y0=position.y-t*.75;float y=mod(y0-uTime*17.-uC.y,26.)+t*.75;vec3 q=vec3(mod(b.x-t*.05-uC.x+30.,60.)-30.+t*.05,y-9.,mod(b.z-t*.02-uC.z+30.,60.)-30.);gl_Position=projectionMatrix*viewMatrix*vec4(q+uC,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(.80,.85,.90,.20);}'}); const o = new T.LineSegments(g, m); o.frustumCulled = false; o.visible = false; scene.add(o); return o; })();
const frustum = new T.Frustum(), ball = new T.Sphere(new T.Vector3(), 1.3);
function live(t, dt) {
  const w = world, cx = camera.position.x, cz = camera.position.z, cy = camera.position.y, {hg, HG} = w; for (const F of w.PL) for (const L of F) L.n = 0;
  frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let seen = 0;
  for (const p of w.walk) { let x, z, h; if (p.ring) { p.a += p.v * dt / p.R; const R = p.R + p.o; x = R * Math.cos(p.a); z = R * Math.sin(p.a); h = p.v > 0 ? -p.a : -p.a + Math.PI; } else { p.d += p.v * dt; if (p.d > townR - 4 || p.d < 9) { p.v *= -1; p.d = Math.min(townR - 4, Math.max(9, p.d)); } x = p.d * Math.cos(p.sp) - p.o * Math.sin(p.sp); z = p.d * Math.sin(p.sp) + p.o * Math.cos(p.sp); h = p.v > 0 ? Math.PI / 2 - p.sp : -Math.PI / 2 - p.sp; }
    const gx = x + 210, gz = z + 210, i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, a = j * HG + i, y = (hg[a] * (1 - fx) + hg[a + 1] * fx) * (1 - fz) + (hg[a + HG] * (1 - fx) + hg[a + HG + 1] * fx) * fz;
    ball.center.set(x, y + .9, z); if (!frustum.intersectsSphere(ball)) continue; seen++;
    const d = Math.hypot(x - cx, z - cz, y - cy), F = w.PL[p.k]; let l = d < 15 * w.near ? 0 : d < 42 * w.near ? 1 : d < 105 * w.near ? 2 : 3; if (l === 0 && F[0].n >= F[0].cap) l = 1; const L = F[l], n = L.n++, A = L.mx.array, o = n * 16, c = Math.cos(h) * p.h, s = Math.sin(h) * p.h;
    A[o] = c; A[o + 1] = 0; A[o + 2] = -s; A[o + 3] = 0; A[o + 4] = 0; A[o + 5] = p.h; A[o + 6] = 0; A[o + 7] = 0; A[o + 8] = s; A[o + 9] = 0; A[o + 10] = c; A[o + 11] = 0; A[o + 12] = x; A[o + 13] = y; A[o + 14] = z; A[o + 15] = 1; const D = L.da.array; D[n * 4] = p.ph; D[n * 4 + 1] = Math.abs(p.v) / (p.k === 4 ? 1.05 : 1.42); D[n * 4 + 2] = p.t; D[n * 4 + 3] = p.w; }
  for (const F of w.PL) for (const L of F) { for (const m of L.ms) m.count = L.n; if (L.n) for (const at of [L.mx, L.da]) { at.clearUpdateRanges(); at.addUpdateRange(0, L.n * at.itemSize); at.needsUpdate = true; } } w.seen = seen;
  let n = 0; w.fires.forEach((f, i) => { dummy.position.set(f.x, f.y + .1, f.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(f.s * .8); dummy.updateMatrix(); w.flame.setMatrixAt(i, dummy.matrix); for (let k = 0; k < 7; k++) { const a = (t * .13 + k / 7 + i * .31) % 1; M.identity(); const s = .7 + a * 4.2; M.elements[0] = s; M.elements[4] = .30 * Math.sin(a * 3.14) * (1 - a * .4); M.setPosition(f.x + a * 3.4 + Math.sin(a * 7 + i) * .4, f.y + 1 + a * 9, f.z - a * 1.2); w.smoke.setMatrixAt(n++, M); } }); w.smoke.count = n; w.flame.count = w.fires.length; w.smoke.instanceMatrix.needsUpdate = w.flame.instanceMatrix.needsUpdate = true;
  waterMat.userData.n.offset.x = t * .25; rain.material.uniforms.uC.value.copy(camera.position); uni.uTime.value = t;
  const S = SEASONS[state.season], L = V(Math.sin(S.az) * Math.cos(S.el), Math.sin(S.el), Math.cos(S.az) * Math.cos(S.el)), dist = camera.position.distanceTo(controls.target), half = Math.min(95, Math.max(24, dist * .72)), tx = half * 2 / (sun.shadow.mapSize.x || 1024); const c = controls.target; sun.target.position.set(Math.round(c.x / tx) * tx, 0, Math.round(c.z / tx) * tx); sun.position.copy(sun.target.position).addScaledVector(L, 170); const s = sun.shadow.camera; if (s.right !== half) { s.left = s.bottom = -half; s.right = s.top = half; s.near = 20; s.far = 380; s.updateProjectionMatrix(); }
  if (state.season === 'Dusk') { glow.position.set(0, 2.2 + world.spots[0].y, 0); glow.intensity = 78 + 14 * Math.sin(t * 9); } else glow.intensity = 0;
}
function season() {
  const S = SEASONS[state.season]; sun.color.set(S.sun); sun.intensity = S.i; hemi.color.set(S.sky); hemi.groundColor.set(S.low); hemi.intensity = S.wet ? 1.5 : state.season === 'Dusk' ? .42 : .48; uni.uSnow.value = S.snow; uni.uWet.value = S.wet || 0; rain.visible = !!S.wet; leafMat.color.set(S.leaf); treeMat.color.set(state.season === 'Dusk' ? '#ddd' : '#fff'); grassMat.color.set(S.grass); tint.value.set(S.grass); renderer.toneMappingExposure = S.exp; scene.fog.color.set(S.low).lerp(new T.Color(S.sky), .6);
  const sky = new T.Scene(), mk = new T.ShaderMaterial({side: T.BackSide, depthWrite: false, uniforms: {a: {value: new T.Color(S.sky)}, b: {value: scene.fog.color}, d: {value: V(Math.sin(S.az) * Math.cos(S.el), Math.sin(S.el), Math.cos(S.az) * Math.cos(S.el))}, s: {value: new T.Color(S.sun)}}, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b,d,s;varying vec3 p;void main(){vec3 n=normalize(p);vec3 c=mix(b,a*.82,smoothstep(0.,.55,n.y));c+=s*(.35*pow(max(dot(n,d),0.),24.)+.12*pow(max(dot(n,d),0.),4.));gl_FragColor=vec4(c,1.);}'}); const ball = new T.Mesh(new T.SphereGeometry(500, 32, 16), mk); sky.add(ball); const pm = new T.PMREMGenerator(renderer), rt = pm.fromScene(sky, 0, 1, 900); scene.environment = rt.texture; scene.environmentIntensity = .38; const cube = new T.WebGLCubeRenderTarget(256, {type: T.HalfFloatType}); new T.CubeCamera(1, 900, cube).update(renderer, sky); scene.background = cube.texture; pm.dispose();
}
function quality() { const q = QUALITY[state.q]; renderer.setPixelRatio(Math.min(devicePixelRatio, q.px)); renderer.shadowMap.enabled = q.shadow > 0; sun.castShadow = q.shadow > 0; if (q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; } sun.shadow.bias = -.0005; sun.shadow.normalBias = .06; for (const m of [...Object.values(mats), groundMat, waterMat, treeMat, leafMat, grassMat, trunkMat, ...folk.flatMap(F => F.lods.flat().map(x => x.m))]) m.needsUpdate = true; }
function view(kind) { const f = townR / 44; if (kind === 'street') { camera.position.set(-9, 5.2, 19); controls.target.set(2, 1.6, -4); } else if (kind === 'close') { camera.position.set(-8.5, 2.7, 9.5); controls.target.set(-.5, 1.15, 1); } else if (kind === 'high') { camera.position.set(-40 * f, 70 * f, 105 * f); controls.target.set(0, 0, 0); } else { camera.position.set(-19, 24, 41); controls.target.set(0, 0, 0); } if (world) { world.lx = 1e9; world.gx = 1e9; } }
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

let last = 0, acc = 0, cnt = 0, rec = null; const sleep = ms => new Promise(r => setTimeout(r, ms));
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); if (rec) rec.push(now - last); acc += now - last; cnt++; last = now; if (acc > 500) { $('f').textContent = Math.round(1000 * cnt / acc); acc = cnt = 0; }
  { const d = camera.position.distanceTo(controls.target); scene.fog.near = Math.max(130, d * 1.25); scene.fog.far = scene.fog.near + 520; }
  controls.update(); const lo = height(camera.position.x, camera.position.z) + 1.6; if (camera.position.y < lo) camera.position.y = lo; lods(); live(now / 1000, dt); renderer.render(scene, camera);
}
function buttons() { const mk = (id, o, key, f) => { $(id).replaceChildren(...Object.keys(o).map(k => { const b = document.createElement('button'); b.type = 'button'; b.textContent = k; b.setAttribute('aria-pressed', state[key] === k); b.onclick = () => { state[key] = k; f(); buttons(); }; return b; })); }; mk('size', SIZES, 'size', () => { build(); view(VIEWS[state.view]); }); mk('season', SEASONS, 'season', season); mk('view', VIEWS, 'view', () => view(VIEWS[state.view])); mk('q', QUALITY, 'q', () => { quality(); build(); }); }
async function test() {
  const go = $('go'), keep = {...state}, rows = []; go.disabled = true; if (document.hidden) return;
  for (const q of ['Medium', 'High']) for (const s of Object.keys(SIZES)) { state.q = q; state.size = s; quality(); build(); const row = [q, s]; for (const v in VIEWS) { state.view = v; view(VIEWS[v]); buttons(); $('msg').textContent = `Testing ${s.toLowerCase()}, ${v.toLowerCase()}…`; await sleep(1200); rec = []; await sleep(2500); const a = rec.sort((x, y) => x - y); rec = null; row.push(Math.round(1000 / (a[a.length >> 1] || 1000))); } rows.push(row); }
  Object.assign(state, keep); quality(); build(); view(VIEWS[state.view]); buttons(); go.disabled = false; $('msg').textContent = 'Frames per second. Send me these.'; const t = document.createElement('table'); t.innerHTML = '<tr><th>Quality</th><th>Size</th><th>Close</th><th>Middle</th><th>Far</th></tr>'; for (const r of rows) { const tr = t.insertRow(); for (const x of r) tr.insertCell().textContent = x; } $('res').replaceChildren(t); $('out').classList.add('done'); go.textContent = 'Test again'; window.__rows = rows;
}
await load(); quality(); season(); build(); view(); buttons(); resize(); addEventListener('resize', resize); $('go').onclick = test; $('load').remove(); requestAnimationFrame(t => { last = t; frame(t); });
window.__t = {state, build, view, season, quality, renderer, camera, controls, scene, get world() { return world; }};
