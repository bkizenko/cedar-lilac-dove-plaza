// Loads every visual GLB with three.js: node tools/visual/check_glb.mjs
import {readFileSync,readdirSync} from 'node:fs';import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';import {Box3} from 'three';
const root=new URL('../../assets/visual/',import.meta.url).pathname;let ok=0,bad=0;
for(const d of ['stone-age','farm'])for(const f of readdirSync(root+d)){if(!f.endsWith('.glb'))continue;const b=readFileSync(`${root}${d}/${f}`);
 try{const g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');const n=[];g.scene.traverse(o=>{if(o.isMesh){n.push(o);const a=o.geometry.attributes;if(!a.color||!a.normal)throw Error('missing colour or normal');for(const x of a.position.array)if(!Number.isFinite(x))throw Error('bad number');}});const lods=new Set();g.scene.traverse(o=>{const m=/_LOD(\d)/.exec(o.name);if(m)lods.add(m[1]);});const y=new Box3().setFromObject(g.scene).min.y;if(lods.size!==3||y<-.3)throw Error(`lods ${lods.size} lowest ${y}`);ok++;}catch(e){bad++;console.log(f,e.message);}}
console.log(`loaded ${ok}, failed ${bad}`);process.exit(bad?1:0);
