// Cost of Game.step in a saved world. usage: node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/speed-save.mjs <save.json> [warm] [steps] [top] [out.json]
import {decodeGame,encodeGame} from '../src/game/persistence.ts';
import {seedRandom,run,counts} from './speed-world.mjs';
import {SimulationPhaseProfile} from '../src/game/simulationPhaseProfile.ts';
import {createHash} from 'node:crypto';import {readFileSync,writeFileSync} from 'node:fs';import {Session} from 'node:inspector/promises';
const [,,file,warm='60',steps='120',top='0',out]=process.argv;let clock=0;performance.now=()=>(clock+=.002);
const cpu=()=>{const c=process.threadCpuUsage();return (c.user+c.system)/1000;};
seedRandom();const g=decodeGame(JSON.parse(readFileSync(file,'utf8')));if(!g)throw Error('save not readable');g.checkVictory=()=>{};g.state.paused=false;g.state.speed=16;g.setAutoWork(true);
for(let i=0;i<+warm;i++){clock+=16;run(g,1);}
const p=new SimulationPhaseProfile(cpu);p.enabled=true;const sums=new Map();let worst=0,session;
if(+top){session=new Session();session.connect();await session.post('Profiler.enable');await session.post('Profiler.setSamplingInterval',{interval:300});await session.post('Profiler.start');}
const c0=cpu();for(let i=0;i<+steps;i++){clock+=16;const s=cpu();p.reset();run(g,0);g.step(1/30,p);worst=Math.max(worst,cpu()-s);for(const r of p.report().phases)sums.set(r.phase,(sums.get(r.phase)||0)+r.meanMs*r.samples);}
const ms=(cpu()-c0)/+steps,profile=session&&(await session.post('Profiler.stop')).profile,text=JSON.stringify(encodeGame(g));
console.log(JSON.stringify({file:file.split('/').at(-1),size:g.world.size,t:Math.round(g.state.time),...counts(g),msPerStep:+ms.toFixed(2),worstMs:+worst.toFixed(1),phases:Object.fromEntries([...sums].map(([k,v])=>[k,+(v/+steps).toFixed(2)]).sort((a,b)=>b[1]-a[1])),errors:g.simulationErrors,hash:createHash('sha1').update(text).digest('hex').slice(0,16)}));
if(out)writeFileSync(out,text);
if(profile){const nodes=new Map(profile.nodes.map(n=>[n.id,n])),name=n=>(n.callFrame.url.split('/').at(-1)||'rt')+':'+(n.callFrame.functionName||'anon')+':'+(n.callFrame.lineNumber+1),self=new Map(),incl=new Map();
 const walk=(n,seen)=>{const k=name(n),own=n.hitCount||0;self.set(k,(self.get(k)||0)+own);const nx=new Set(seen).add(k);let t=own;for(const c of n.children||[])t+=walk(nodes.get(c),nx);if(!seen.has(k))incl.set(k,(incl.get(k)||0)+t);return t;};
 const total=walk(profile.nodes[0],new Set());for(const [label,m,n] of [['self',self,+top],['inclusive',incl,+top*2]]){console.log(label);for(const [k,v] of [...m].sort((a,b)=>b[1]-a[1]).slice(0,n))console.log('  '+(ms*v/total).toFixed(2)+' '+k);}}
