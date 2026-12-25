// Clean timing on GitHub: grow a real world for a while, then profile it. Lines that start with "pass " come back through qtest.
import {speedWorld,run,counts} from './speed-world.mjs';
import {encodeGame} from '../src/game/persistence.ts';
import {SimulationPhaseProfile} from '../src/game/simulationPhaseProfile.ts';
import {createHash} from 'node:crypto';
import {Session} from 'node:inspector/promises';
export async function measure(size,people,marks,steps=300,topN=45){
 let clock=0;performance.now=()=>(clock+=.002);
 const cpu=()=>{const c=process.threadCpuUsage?.()??process.cpuUsage();return (c.user+c.system)/1000;};
 const say=o=>console.log('pass '+(typeof o==='string'?o:JSON.stringify(o)));
 const c0=cpu(),g=speedWorld(size,people);const made=cpu()-c0;let at=0;
 for(const mark of marks){
  const w0=cpu();for(;at<mark;at++){clock+=16;run(g,1);}const grow=cpu()-w0;
  const p=new SimulationPhaseProfile(cpu);p.enabled=true;const sums=new Map();let worst=0;
  const session=new Session();session.connect();await session.post('Profiler.enable');await session.post('Profiler.setSamplingInterval',{interval:250});await session.post('Profiler.start');
  const s0=cpu();for(let i=0;i<steps;i++,at++){clock+=16;const s=cpu();p.reset();run(g,0);g.step(1/30,p);worst=Math.max(worst,cpu()-s);for(const r of p.report().phases)sums.set(r.phase,(sums.get(r.phase)||0)+r.meanMs*r.samples);}
  const ms=(cpu()-s0)/steps,{profile}=await session.post('Profiler.stop');session.disconnect();
  say({size,at,simTime:Math.round(g.state.time),...counts(g),makeMs:Math.round(made),growMsPerStep:+(grow/Math.max(1,mark)).toFixed(2),msPerStep:+ms.toFixed(2),worstMs:+worst.toFixed(1),
   phases:Object.fromEntries([...sums].map(([k,v])=>[k,+(v/steps).toFixed(2)]).sort((a,b)=>b[1]-a[1]).slice(0,12)),errors:g.simulationErrors.length,heapMb:Math.round(process.memoryUsage().heapUsed/1048576),
   hash:createHash('sha1').update(JSON.stringify(encodeGame(g))).digest('hex').slice(0,12)});
  const nodes=new Map(profile.nodes.map(n=>[n.id,n])),name=n=>(n.callFrame.url.split('/').at(-1)||'rt')+':'+(n.callFrame.functionName||'anon')+':'+(n.callFrame.lineNumber+1),self=new Map(),incl=new Map();
  const walk=(n,seen)=>{const k=name(n),own=n.hitCount||0;self.set(k,(self.get(k)||0)+own);const nx=new Set(seen).add(k);let t=own;for(const c of n.children||[])t+=walk(nodes.get(c),nx);if(!seen.has(k))incl.set(k,(incl.get(k)||0)+t);return t;};
  const total=walk(profile.nodes[0],new Set()),top=(m,n)=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>(ms*v/total).toFixed(2)+' '+k).join(' | ');
  if(topN){say('self '+top(self,topN));say('incl '+top(incl,topN*2));}
 }
}
