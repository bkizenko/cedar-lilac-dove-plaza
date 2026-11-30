// P0.3 save hitch: main-thread cost and message size of one autosave snapshot, old path vs packed path.
// Times are medians of 15 runs; firstRun* is the cold first call.
// Run: node --import ./scripts/game-loader.mjs scripts/diagnostics/autosave-transport-cost.mjs [seed] [size]
// Node timings only (structuredClone / v8.serialize stand in for postMessage); browser frame time is not measured here.
import {serialize} from 'node:v8';
import {Game} from '../../src/game/sim.ts';
import {encodeGame,encodeGameForWorker} from '../../src/game/persistence.ts';
import {packSnapshot,unpackSnapshot} from '../../src/game/snapshotPacking.ts';
import {serializeStoredSave} from '../../src/game/storageCodec.ts';
const seed=Number(process.argv[2]??42),size=Number(process.argv[3]??1040),runs=15;
const g=new Game();g.reset(seed,18,{size,layout:'pangaea'});g.enterIsland();
for(let i=0;i<30;i++)g.update?.(0.1);
const median=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
const oldT={encode:[],clone:[]},newT={encode:[],pack:[],clone:[],unpack:[]};let oldBytes=0,newBytes=0,transferBytes=0,same=true;
for(let r=0;r<runs;r++){
 let t=performance.now();const a={...encodeGame(g),savedAt:1};oldT.encode.push(performance.now()-t);
 t=performance.now();structuredClone({id:1,phase:'serialize',snapshot:a});oldT.clone.push(performance.now()-t);oldBytes=serialize({snapshot:a}).length;
 t=performance.now();const raw={...encodeGameForWorker(g),savedAt:1};newT.encode.push(performance.now()-t);
 t=performance.now();const p=packSnapshot(raw);newT.pack.push(performance.now()-t);
 transferBytes=p.transfer.reduce((s,b)=>s+b.byteLength,0);newBytes=serialize({snapshot:p.snapshot,packed:p.packed}).length-transferBytes;
 t=performance.now();const msg=structuredClone({id:1,phase:'serialize',snapshot:p.snapshot,packed:p.packed},{transfer:p.transfer});newT.clone.push(performance.now()-t);
 t=performance.now();const back=unpackSnapshot(msg.snapshot,msg.packed);newT.unpack.push(performance.now()-t);
 if(r===0)same=serializeStoredSave(back)===serializeStoredSave(a);
}
const m=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,+median(v).toFixed(2)]));
const o=m(oldT),n=m(newT),cold=(t,keys)=>+keys.reduce((s,k)=>s+t[k][0],0).toFixed(2);
console.log(JSON.stringify({seed,size,trees:g.state.trees.length,forage:g.state.forage.length,wildlife:g.state.wildlife.length,jsonBytes:JSON.stringify(encodeGame(g)).length,
 old:{...o,mainThreadMs:+(o.encode+o.clone).toFixed(2),firstRunMainThreadMs:cold(oldT,['encode','clone']),copiedBytes:oldBytes},
 packed:{...n,mainThreadMs:+(n.encode+n.pack+n.clone).toFixed(2),firstRunMainThreadMs:cold(newT,['encode','pack','clone']),copiedBytesApprox:newBytes,transferredBytes:transferBytes,workerUnpackMs:n.unpack},
 storedBytesIdentical:same},null,1));
