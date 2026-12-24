import {decodeGame,encodeGame} from '../src/game/persistence.ts';
import {seedRandom,run,counts} from './speed-world.mjs';
import {SimulationPhaseProfile} from '../src/game/simulationPhaseProfile.ts';
import {createHash} from 'node:crypto';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {Session} from 'node:inspector/promises';
export async function old(name,rounds=[[40,80],[280,200]],topN=60){
 let clock=0;performance.now=()=>(clock+=.002);const cpu=()=>{const c=process.threadCpuUsage?.()??process.cpuUsage();return (c.user+c.system)/1000;},say=o=>console.log('pass '+(typeof o==='string'?o:JSON.stringify(o)));
 seedRandom();const g=decodeGame(JSON.parse(gunzipSync(readFileSync(`scripts/speed-old-${name}.json.gz`))));g.checkVictory=()=>{};g.state.paused=false;g.state.speed=16;g.setAutoWork(true);
 const nameOf=n=>(n.callFrame.url.split('/').at(-1)||'rt')+':'+(n.callFrame.functionName||'anon')+':'+(n.callFrame.lineNumber+1);
 for(const [warm,steps] of rounds){for(let i=0;i<warm;i++){clock+=16;run(g,1);}
  const p=new SimulationPhaseProfile(cpu);p.enabled=true;const sums=new Map();let worst=0;const session=new Session();session.connect();await session.post('Profiler.enable');await session.post('Profiler.setSamplingInterval',{interval:250});await session.post('Profiler.start');
  const c0=cpu();for(let i=0;i<steps;i++){clock+=16;const s=cpu();p.reset();run(g,0);g.step(1/30,p);worst=Math.max(worst,cpu()-s);for(const r of p.report().phases)sums.set(r.phase,(sums.get(r.phase)||0)+r.meanMs*r.samples);}
  const ms=(cpu()-c0)/steps,{profile}=await session.post('Profiler.stop');session.disconnect();
  say({size:g.world.size,name,simTime:Math.round(g.state.time),...counts(g),growMsPerStep:0,msPerStep:+ms.toFixed(2),worstMs:+worst.toFixed(1),phases:Object.fromEntries([...sums].map(([k,v])=>[k,+(v/steps).toFixed(2)]).sort((a,b)=>b[1]-a[1]).slice(0,12)),errors:g.simulationErrors.length,heapMb:Math.round(process.memoryUsage().heapUsed/1048576),hash:createHash('sha1').update(JSON.stringify(encodeGame(g))).digest('hex').slice(0,16)});
  const nodes=new Map(profile.nodes.map(n=>[n.id,n])),self=new Map(),incl=new Map();const walk=(n,seen)=>{const k=nameOf(n),own=n.hitCount||0;self.set(k,(self.get(k)||0)+own);const nx=new Set(seen).add(k);let t=own;for(const c of n.children||[])t+=walk(nodes.get(c),nx);if(!seen.has(k))incl.set(k,(incl.get(k)||0)+t);return t;};
  const total=walk(profile.nodes[0],new Set()),top=(m,n)=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>(ms*v/total).toFixed(2)+' '+k).join(' | ');say('self '+top(self,topN));say('incl '+top(incl,topN*3));}
}
