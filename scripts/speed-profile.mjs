// Cost of Game.step by map size with the same people at home. CPU time of this thread, so a busy machine does not distort it.
// usage: node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/speed-profile.mjs <size> [people] [warmSteps] [steps] [top]
import {speedWorld,run,counts} from './speed-world.mjs';
import {encodeGame} from '../src/game/persistence.ts';
import {SimulationPhaseProfile} from '../src/game/simulationPhaseProfile.ts';
import {createHash} from 'node:crypto';
import {Session} from 'node:inspector/promises';
const [,,sizeArg='1040',peopleArg='90',warmArg='120',stepsArg='240',topArg='0']=process.argv;
let clock=0;performance.now=()=>(clock+=.002);
const cpu=()=>{const c=process.threadCpuUsage?.()??process.cpuUsage();return (c.user+c.system)/1000;};
const b0=cpu(),g=speedWorld(+sizeArg,+peopleArg);const made=cpu()-b0;
run(g,+warmArg);
const p=new SimulationPhaseProfile(cpu);p.enabled=true;
const sums=new Map(),step=g.step.bind(g);let worst=0,session;
if(+topArg){session=new Session();session.connect();await session.post('Profiler.enable');await session.post('Profiler.setSamplingInterval',{interval:300});await session.post('Profiler.start');}
const t0=g.state.time,c0=cpu();
for(let i=0;i<+stepsArg;i++){
 clock+=16;const s=cpu();if(g.state.encounter)run(g,0);p.reset();step(1/30,p);worst=Math.max(worst,cpu()-s);
 for(const r of p.report().phases)sums.set(r.phase,(sums.get(r.phase)||0)+r.meanMs*r.samples);
}
const ms=(cpu()-c0)/+stepsArg;
const out={size:+sizeArg,...counts(g),makeMs:Math.round(made),msPerStep:+ms.toFixed(2),worstMs:+worst.toFixed(1),simSeconds:Math.round(g.state.time-t0),
 phases:Object.fromEntries([...sums].map(([k,v])=>[k,+(v/+stepsArg).toFixed(2)]).sort((a,b)=>b[1]-a[1])),errors:g.simulationErrors.length,heapMb:Math.round(process.memoryUsage().heapUsed/1048576),
 hash:createHash('sha1').update(JSON.stringify(encodeGame(g))).digest('hex').slice(0,12)};
console.log(JSON.stringify(out));
if(session){
 const {profile}=await session.post('Profiler.stop');const nodes=new Map(profile.nodes.map(n=>[n.id,n]));
 const name=n=>(n.callFrame.url.split('/').at(-1)||'rt')+':'+(n.callFrame.functionName||'anon')+':'+(n.callFrame.lineNumber+1);
 const self=new Map(),incl=new Map();
 const walk=(n,seen)=>{const k=name(n),own=n.hitCount||0;self.set(k,(self.get(k)||0)+own);const nx=new Set(seen).add(k);let t=own;for(const c of n.children||[])t+=walk(nodes.get(c),nx);if(!seen.has(k))incl.set(k,(incl.get(k)||0)+t);return t;};
 const total=walk(profile.nodes[0],new Set());
 for(const [label,m] of [['self',self],['inclusive',incl]]){console.log(label);for(const [k,v] of [...m].sort((a,b)=>b[1]-a[1]).slice(0,+topArg))console.log('  '+(ms*v/total).toFixed(2)+' ms  '+k);}
}
