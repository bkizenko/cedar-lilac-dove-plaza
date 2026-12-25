// Does the page read the same from its copy as the world would say itself?
import test from 'node:test';import v8 from 'node:v8';import {readFileSync} from 'node:fs';
import {AwayWorld,WorldAway} from '../src/game/worldAway.ts';import {save} from './speed-wars.mjs';import {encodeGame,validateGameSave} from '../src/game/persistence.ts';import {speedWorld,run} from './speed-world.mjs';
const post=x=>v8.deserialize(v8.serialize(x)),say=o=>console.log('pass '+JSON.stringify(o));
const diff=(a,b,path,out,depth=0)=>{if(out.length>40)return;if(typeof a==='number'&&typeof b==='number'){if(Math.abs(a-b)>1e-3*Math.max(1,Math.abs(a)))out.push([path,a,b]);return;}if(a===b||a==null&&b==null)return;if(typeof a!=='object'||typeof b!=='object'||!a||!b||depth>7){out.push([path,String(JSON.stringify(a)).slice(0,70),String(JSON.stringify(b)).slice(0,70)]);return;}for(const k of new Set([...Object.keys(a),...Object.keys(b)]))diff(a[k],b[k],path+'.'+k,out,depth+1);};
for(const kind of ['new','town'])test(kind,async()=>{
 let g;if(kind==='new'){g=speedWorld(1040,30);for(let i=0;i<30;i++){run(g,0);g.step(1/30);}}else{g=save('town');for(let i=0;i<30;i++){run(g,0);g.step(1/30);}}g.state.speed=16;
 const toWorld=[],toPage=[],jobs=[];let clock=0;const world=new AwayWorld({post:m=>toPage.push(post(m))},f=>jobs.push(f),()=>clock),page=new WorldAway(g,m=>toWorld.push(post(m)));
 const idle=new Set();const beat=()=>{clock+=17;while(toPage.length){const m=toPage.shift();if(m.t==='failed')say({failed:m.message.slice(0,400)});page.receive(m);}page.touch();page.beat(1/30);if(page.lastAct.length)for(const k of page.lastAct)idle.add(k.replace(/\d{2,}/g,'#'));page.lastAct=[];while(toWorld.length)world.receive(toWorld.shift());if(jobs.length)jobs.shift()();};
 for(let i=0;i<6;i++)beat();for(let i=0;i<(kind==='new'?300:150);i++){beat();if(i%10===0){g.snapshot();}}
 say({kind,actsWithoutAPlayer:[...idle].slice(0,60)});let bad=0;for(let i=0;i<8;i++){for(let k=0;k<3+i;k++)beat();try{validateGameSave(JSON.parse(JSON.stringify(encodeGame(g))));}catch(e){bad++;say({kind,unsettledSave:String(e.message).slice(0,120)});}}say({kind,unsettledSavesBad:bad});g.state.paused=true;for(let i=0;i<12;i++)beat();const s=page.settle();for(let i=0;i<8;i++)beat();await s;
 const w=world.game,out=[];for(const [name,f] of Object.entries(await reads()))try{const a=f(w),b=f(g),o=[];diff(a,b,name,o);out.push(...o.slice(0,25));}catch(e){out.push([name,'threw',String(e).slice(0,160)]);}
 for(let i=0;i<out.length;i+=8)say({kind,world_page:out.slice(i,i+8)});say({kind,time:w.state.time,same:out.length===0});
});
async function reads(){const m=(p,n)=>import('../src/'+p).then(x=>x[n]);const R={hud:g=>{const {fps,...h}=g.snapshot();return h;}};
 const add=async(name,p,f)=>{try{const x=await import('../src/'+p);R[name]=g=>f(x,g);}catch(e){R[name]=()=>{throw Error('no module '+e.message.slice(0,80));};}};
 await add('routes','game/routeWear.ts',(x,g)=>x.routeCorridors(g).length);await add('stock','game/stockSnapshot.ts',(x,g)=>x.stockSnapshot(g));await add('survival','game/survivalNeeds.ts',(x,g)=>x.survivalStatus(g));
 await add('glance','ui/hearth/glanceReads.ts',(x,g)=>Object.fromEntries(Object.entries(x).filter(([,f])=>typeof f==='function'&&f.length===1).map(([k,f])=>{try{return[k,f(g)];}catch(e){return[k,'threw'];}})));
 await add('siege','game/siege.ts',(x,g)=>x.siegeView?.(g));await add('commit','game/villageWorkload.ts',(x,g)=>x.measureVillageWorkload?.(g));R.walk=g=>{let h=0;for(let i=0;i<g.walk.length;i++)h=(h*31+g.walk[i])%2147483647;return h;};R.pop=g=>[g.popNow(0),g.popCap(0),g.dayPhase(),g.isNight()];return R;}
