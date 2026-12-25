// Where the time goes: every step's cost, its phases, and what ran inside the dear ones. Real clock samples, faked game clock.
import {Session} from 'node:inspector/promises';
import {createHash} from 'node:crypto';import {existsSync,readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {decodeGame,encodeGame} from '../src/game/persistence.ts';
import {SimulationPhaseProfile} from '../src/game/simulationPhaseProfile.ts';
import {seedRandom,speedWorld,run,counts} from './speed-world.mjs';
let clock=0;performance.now=()=>(clock+=.002);
const cpu=()=>{const c=process.threadCpuUsage?.()??process.cpuUsage();return (c.user+c.system)/1000;},say=o=>console.log('pass '+(typeof o==='string'?o:JSON.stringify(o)));
const nameOf=n=>(n.callFrame.url.split('/').at(-1)||'rt').replace('.ts','')+':'+(n.callFrame.functionName||'anon'+n.callFrame.lineNumber);
const wall=()=>Number(process.hrtime.bigint()/1000n);
const digest=s=>createHash('sha1').update(JSON.stringify(s)).digest('hex').slice(0,12);
/** Run `steps` steps; report the mean, the spread, hot functions, and the dearest steps with what they did. */
export async function watch(label,g,steps,one,{top=40,dear=0,phases=true,hash=()=>digest(encodeGame(g))}={}){
 const p=new SimulationPhaseProfile(cpu);p.enabled=phases;const sums=new Map(),rows=[];let s;
 if(top){s=new Session();s.connect();await s.post('Profiler.enable');await s.post('Profiler.setSamplingInterval',{interval:300});await s.post('Profiler.start');}
 for(let i=0;i<steps;i++){clock+=16;p.reset();const w=wall(),c=cpu();one(g,phases?p:undefined);const ms=cpu()-c,ph=phases?p.report().phases.map(r=>[r.phase,r.meanMs*r.samples]):[];for(const [k,v] of ph)sums.set(k,(sums.get(k)||0)+v);rows.push({i,t:Math.round(g.state.time*10)/10,ms,w,e:wall(),ph});}
 const sorted=rows.map(r=>r.ms).sort((a,b)=>a-b),q=f=>+sorted[Math.min(sorted.length-1,Math.floor(sorted.length*f))].toFixed(1),mean=sorted.reduce((a,b)=>a+b,0)/steps;
 say({case:label,...counts(g),steps,mean:+mean.toFixed(2),median:q(.5),p95:q(.95),worst:q(1),over200:sorted.filter(m=>m>200).length,phases:Object.fromEntries([...sums].map(([k,v])=>[k,+(v/steps).toFixed(2)]).sort((a,b)=>b[1]-a[1]).slice(0,9)),errors:g.simulationErrors?.length,hash:hash()});
 if(!top)return;const {profile}=await s.post('Profiler.stop');s.disconnect();
 const nodes=new Map(profile.nodes.map(n=>[n.id,n])),par=new Map();for(const n of profile.nodes)for(const c of n.children||[])par.set(c,n.id);
 const chain=new Map(),chainOf=id=>{let c=chain.get(id);if(!c){c=[];for(let k=id;k!==undefined;k=par.get(k))c.push(nameOf(nodes.get(k)));chain.set(id,c);}return c;};
 const T=[];let t=profile.startTime;profile.samples.forEach((id,i)=>{t+=profile.timeDeltas[i];T.push([t,id,profile.timeDeltas[i]]);});
 const table=(from,to,ms,n)=>{const self=new Map(),incl=new Map();let all=0;for(const [t,id,d] of T){if(t<from||t>to)continue;all+=d;const c=chainOf(id);self.set(c[0],(self.get(c[0])||0)+d);for(const k of new Set(c))incl.set(k,(incl.get(k)||0)+d);}
  const f=m=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>(ms*v/(all||1)).toFixed(1)+' '+k).join(' | ');return [f(self),f(incl)];};
 const [a,b]=table(-Infinity,Infinity,mean,top);say('self '+a);say('incl '+table(-Infinity,Infinity,mean,top*2)[1]);
 const med=q(.5),odd=rows.filter(r=>r.ms>med+100).sort((x,y)=>y.ms-x.ms);if(dear){say({case:label+' dear steps',median:med,count:odd.length});
  for(const r of odd.slice(0,dear)){const base=[...sums].reduce((m,[k,v])=>m.set(k,v/steps),new Map());say({i:r.i,t:r.t,ms:Math.round(r.ms),over:r.ph.map(([k,v])=>[k,Math.round(v-(base.get(k)||0))]).filter(x=>x[1]>25).sort((x,y)=>y[1]-x[1]).slice(0,3)});say('  '+table(r.w,r.e,r.ms,34)[1]);}}
}
export function save(name){seedRandom();const g=decodeGame(JSON.parse(gunzipSync(readFileSync(`scripts/speed-old-${name}.json.gz`))));g.checkVictory=()=>{};g.state.paused=false;g.state.speed=16;g.setAutoWork(true);return g;}
export const live=(g,p)=>{run(g,0);g.step(1/30,p);};
export async function big(name,warm,steps,o){const g=save(name);for(let i=0;i<warm;i++){clock+=16;live(g);}await watch('save '+name,g,steps,live,o);}
export async function crowd(size,people,warm,steps,o){const g=speedWorld(size,people);for(let i=0;i<warm;i++){clock+=16;live(g);}await watch(`${size}, ${people} people`,g,steps,live,o);}
/** 200 against 200 on the battle page: its own field, its own step. */
export async function arena(n,seconds,o){seedRandom();const {arenaField,deploy,advanceMatch}=await import('../src/game/combatArena.ts');
 const g=arenaField({played:true}),side=type=>({type,count:48,formation:'line'}),m=deploy(g,side('spearman'),side('spearman'),{played:true});
 for(const [list,team] of [[m.a,0],[m.b,2]]){const first=[...list];for(let i=list.length;i<n;i++){const o=first[i%first.length],k=Math.floor(i/first.length),dir=team?1:-1,u=g.spawnUnit(o.type,o.x+dir*k*2.2,o.z,team);Object.assign(u,{hp:o.hp,maxHp:o.maxHp,dmg:o.dmg,range:o.range,militia:true,facing:o.facing,order:o.order,tx:o.tx,tz:o.tz,attackDestination:{...o.attackDestination},garment:{...o.garment}});u.y=g.height(u.x,u.z);list.push(u);}}
 g.state.paused=false;await watch(`battle page ${n} against ${n}`,g,seconds*20,()=>advanceMatch(m,.05),{phases:false,hash:()=>digest(g.state.units.map(u=>[u.id,u.x,u.z,u.hp,u.order])),...o});say({case:'battle page after',standing:[m.a.filter(u=>u.hp>0).length,m.b.filter(u=>u.hp>0).length],result:m.result});}
/** The same fight beside a village. */
export async function villageFight(n,speed,steps,o){const g=speedWorld(1040,60);for(let i=0;i<60;i++){clock+=16;live(g);}const home=g.campOf(0),foe=g.state.tribes.find(t=>t&&t.alive&&t.id!==0&&t.id!==3).id;g.makeHostile(foe);
 for(let s=0;s<2;s++)for(let i=0;i<n;i++){const x=home.x+(s?34:14)+Math.floor(i/20)*1.6*(s?1:-1),z=home.z+(i%20-9.5)*1.6,u=g.spawnUnit('spearman',x,z,s?foe:0);u.y=g.height(u.x,u.z);u.order='attackmove';u.tx=home.x+(s?0:40);u.tz=z;u.attackDestination={x:u.tx,z:u.tz};}
 g.state.speed=speed;await watch(`village fight ${n} against ${n}, ${speed}x`,g,steps,live,o);say({case:'village fight after',standing:[0,foe].map(t=>g.state.units.filter(u=>u.team===t&&u.type==='spearman'&&u.hp>0).length)});}
