import {Game} from '../src/game/sim.ts';
import {encodeGame} from '../src/game/persistence.ts';
import {populate} from './population-fixture.mjs';
import {Session} from 'node:inspector/promises';
import {performance} from 'node:perf_hooks';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const count=Number(process.argv[2]||800);
const g=new Game();
populate(g,count);
g.state.paused=false;
const advance=n=>{for(let i=0;i<n;i++)g.step(1/30);};
advance(60);
const session=new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.setSamplingInterval',{interval:500});
await session.post('Profiler.start');
const start=performance.now();
advance(210);
const wall=performance.now()-start;
const {profile}=await session.post('Profiler.stop');
session.disconnect();
assert.deepEqual(g.simulationErrors,[]);
const nodes=new Map(profile.nodes.map(n=>[n.id,n]));
const name=n=>(n.callFrame.url.split('/src/').at(-1).split('/').at(-1)||'runtime')+':'+(n.callFrame.functionName||'line '+(n.callFrame.lineNumber+1));
const self=new Map(),inclusive=new Map();
function walk(n,seen){
 const k=name(n),own=n.hitCount||0;
 self.set(k,(self.get(k)||0)+own);
 const next=new Set(seen).add(k);
 let total=own;
 for(const child of n.children||[])total+=walk(nodes.get(child),next);
 if(!seen.has(k))inclusive.set(k,(inclusive.get(k)||0)+total);
 return total;
}
const total=walk(profile.nodes[0],new Set());
const lines=new Map();
for(const n of nodes.values())for(const {line,ticks} of n.positionTicks||[]){
 const key=name(n)+':'+line;
 lines.set(key,(lines.get(key)||0)+ticks);
}
const top=m=>[...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,24).map(([k,n])=>[k,Math.round(1000*n/total)/10]);
console.log(JSON.stringify({count,wall,seconds:g.state.time,samples:total,lines:top(lines),self:top(self),inclusive:top(inclusive)},null,2));
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(encodeGame(g)),{flag:'wx'});
