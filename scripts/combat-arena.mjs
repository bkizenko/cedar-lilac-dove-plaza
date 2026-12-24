/** Headless combat arena: equal-cost groups of every fighter type on flat ground, both ways round.
 * It drives the game's own orders, movement, strikes, arrows, formations and nerve; it leaves out food, weather and diplomacy.
 *   node --experimental-strip-types --no-warnings --import ./scripts/game-loader.mjs scripts/combat-arena.mjs [--trials=4] [--budget=520] [--age=4] [--types=a,b] [--json=/tmp/x.json] [--only=matrix|orders|numbers]
 * win = the other side is dead or has broken and run. */
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {UNITS} from '../src/game/constants.ts';
import {declareSocietyHostility} from '../src/game/societyRelations.ts';
import {enableCombatDoctrine,assignFormation,tickFormations} from '../src/game/combatDoctrine.ts';
import {mulberry32} from '../src/game/rng.ts';
const battle=await import('../src/game/battle.ts').catch(()=>null); // absent in old versions, so before/after use one script
export const TYPES=['spearman','archer','swordsman','hoplite','pikeman','cavalry','arquebusier','rifleman','fieldGun','tank'];
/** One plain cost: food and wood count one, metal counts for the digging and smelting behind it. */
export const costOf=t=>{const d=UNITS[t];return d.food+d.wood+d.stone+3*(d.copper||0)+5*(d.iron||0);};
export const countFor=(t,budget)=>Math.max(2,Math.round(budget/costOf(t)));
let shared;
export function field(){
 // One flat world is made once and reused: making a world costs more than a fight.
 if(!shared){shared=new Game();shared.reset(777,3);shared.enterIsland();shared.world.heights.fill(4);shared.world.rivers=[];shared.world.features=[];}
 const g=shared;g.paths.clear();g.state.projectiles=[];g.state.formations=[];g.state.units=[];g.state.rivalMissions=[];
 g.state.buildings=[g.makeBld('townhall',0,58,0),g.makeBld('townhall',-70,-30,1),g.makeBld('townhall',130,-30,2)];
 for(const b of g.state.buildings){b.build=1;b.hp=b.maxHp;}
 g.state.regions=[];g.state.conflict='quiet';g.state.weather='clear';g.state.paused=false;g.state.time+=1000;g.vision.fill(2);
 for(const k of ['trees','stones','copper','iron','forage','fish','wildlife'])g.state[k]=[];
 g.rebuildWalk();enableCombatDoctrine(g);declareSocietyHostility(g,1,2);return g;
}
const alive=us=>us.filter(u=>u.hp>0&&!u.prisoner).length;
/** Who still holds the field: not down, taken or running, and not driven off it earlier (they live, and rally far away). */
const drivenOff=new WeakSet();
const standing=us=>{for(const u of us)if(u.rout)drivenOff.add(u);return us.filter(u=>u.hp>0&&!u.prisoner&&!drivenOff.has(u)).length;};
export function stepField(g,units,dt=.1,flip=false){
 g.state.time+=dt;g.navBudget=4;if('directBudget' in g)g.directBudget=48;
 const list=flip?[...units].reverse():units;
 for(const u of list){if(u.hp<=0)continue;u.vx=0;u.vz=0;if(battle?.battleAI(g,u,dt))continue;g.combatAI(u,dt);}
 g.separate(dt);tickFormations(g,dt);battle?.tickBattle(g,dt);g.updateProjectiles(dt);
}
export function fight({left,right,leftCount,rightCount,seed=1,age=4,gap=26,limit=90,setup,kind='line'}){
 const prev=Math.random;Math.random=mulberry32(seed*7919+13);
 try{
  const g=field();for(const t of [1,2]){g.tribe(t).age=age;g.tribe(t).alive=true;}
  const swap=seed%2===0,make=(type,n,team,x,dir)=>Array.from({length:n},(_,i)=>{const u=g.spawnUnit(type,x+dir*(Math.floor(i/12)*2+Math.random()),(i%12-Math.min(11,n-1)/2)*2+Math.random()*.4,team);u.militia=true;u.facing=dir<0?Math.PI/2:-Math.PI/2;return u;});
  const A=make(left,leftCount,swap?2:1,-gap/2,-1),B=make(right,rightCount,swap?1:2,gap/2,1);
  const march=(us,x)=>{assignFormation(g,us,x,0,false,kind);for(const u of us){u.order='attackmove';u.tx=x;u.tz=u.z;u.attackDestination={x,z:u.z};}};
  march(A,gap/2);march(B,-gap/2);setup?.(g,A,B);
  const t0=g.state.time;let end=limit,blows=0,ready=0,still=0;const all=A.concat(B);
  for(let i=0;i<limit*10;i++){
   stepField(g,all,.1,i%2===1);
   if(i%5===0)for(const u of all)if(u.hp>0&&!u.rout&&UNITS[u.type].range<8){ready++;if(u.target&&u.target.hp>0&&g.attackDistance(u,u.target)<=u.range+(u.target.r||.5)+.35)blows++;}
   // Both sides have drawn apart and stopped: that fight is over, and nobody won it.
   still=all.some(u=>u.hp>0&&!u.prisoner&&!u.rout&&(u.order==='attack'||u.order==='attackmove'))?0:still+.1;if(still>5){end=g.state.time-t0;break;}
   if(!standing(A)||!standing(B)){end=g.state.time-t0;break;}
  }
  const a=standing(A),b=standing(B);
  return{win:a&&!b?1:b&&!a?0:.5,lostA:1-alive(A)/A.length,lostB:1-alive(B)/B.length,seconds:end,engaged:ready?blows/ready:1,A,B,g};
 }finally{Math.random=prev;}
}
export function matchup(left,right,{trials=4,budget=520,age}={}){
 const years=age??Math.max(UNITS[left].age,UNITS[right].age,1),rows=[];
 for(let s=1;s<=trials;s++)rows.push(fight({left,right,gap:Math.max(26,UNITS[left].range+8,UNITS[right].range+8),leftCount:countFor(left,budget),rightCount:countFor(right,budget),seed:s,age:years}));
 const avg=f=>rows.reduce((n,r)=>n+f(r),0)/rows.length;
 return{left,right,counts:[countFor(left,budget),countFor(right,budget)],win:avg(r=>r.win),lostA:avg(r=>r.lostA),lostB:avg(r=>r.lostB),seconds:avg(r=>r.seconds),engaged:avg(r=>r.engaged)};
}
/** Seconds from a player's click until each fighter has visibly moved. */
export function orderDelay(count=40,kind='move'){
 const prev=Math.random;Math.random=mulberry32(99);
 try{
  const g=field(),us=Array.from({length:count},(_,i)=>{const u=g.spawnUnit(i%4===3?'archer':'spearman',-30+Math.floor(i/8)*1.6,(i%8)*1.6-6,0);u.militia=true;u.order='hold';u.stationOnArrival=true;return u;});
  const foe=g.spawnUnit('spearman',20,0,3);foe.order='hold';
  g.clearSelect();for(const u of us)g.selectEntity(u,true);
  if(kind==='attack')g.issuePlayerAttack(foe);else g.issueMove(20,0,kind==='attackmove');
  const start=us.map(u=>[u.x,u.z]),first=us.map(()=>null);
  for(let i=1;i<=60;i++){stepField(g,us);us.forEach((u,k)=>{if(first[k]===null&&Math.hypot(u.x-start[k][0],u.z-start[k][1])>.15)first[k]=i*.1;});}
  g.clearSelect();const done=first.map(n=>n??6);return{kind,count,mean:done.reduce((a,b)=>a+b,0)/count,worst:Math.max(...done)};
 }finally{Math.random=prev;}
}
const pct=n=>`${Math.round(n*100)}%`;
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const arg=(k,d)=>process.argv.find(a=>a.startsWith(`--${k}=`))?.slice(k.length+3)??d,only=arg('only','all'),started=performance.now();
 const trials=Number(arg('trials',4)),budget=Number(arg('budget',520)),age=arg('age',null),types=arg('types',TYPES.join(',')).split(',');
 const out={matrix:[],orders:[],numbers:[]};
 if(only==='all'||only==='matrix')for(let i=0;i<types.length;i++)for(let j=i+1;j<types.length;j++){
  const r=matchup(types[i],types[j],{trials,budget,...(age?{age:Number(age)}:{})});out.matrix.push(r);
  console.log(`${r.left} x${r.counts[0]} vs ${r.right} x${r.counts[1]}`.padEnd(40),`wins ${pct(r.win).padStart(4)}  dead ${pct(r.lostA).padStart(4)}/${pct(r.lostB).padStart(4)}  ${r.seconds.toFixed(0).padStart(3)}s  in reach ${pct(r.engaged)}`);
 }
 if(only==='all'||only==='orders')for(const kind of ['move','attackmove','attack']){const r=orderDelay(40,kind);out.orders.push(r);console.log(`order ${kind.padEnd(10)} 40 people: first step after ${r.mean.toFixed(2)}s on average, ${r.worst.toFixed(1)}s at worst`);}
 if(only==='all'||only==='numbers')for(const [a,b] of [[10,10],[15,10],[20,10],[30,10]]){
  const rows=Array.from({length:trials},(_,i)=>fight({left:'spearman',right:'spearman',leftCount:a,rightCount:b,seed:i+1,age:2})),avg=f=>rows.reduce((n,r)=>n+f(r),0)/rows.length;
  const r={a,b,win:avg(r=>r.win),lostA:avg(r=>r.lostA),lostB:avg(r=>r.lostB),seconds:avg(r=>r.seconds)};out.numbers.push(r);
  console.log(`${a} spears vs ${b} spears`.padEnd(40),`wins ${pct(r.win)}  dead ${pct(r.lostA)}/${pct(r.lostB)}  ${r.seconds.toFixed(0)}s`);
 }
 const file=arg('json',null);if(file)writeFileSync(file,JSON.stringify(out,null,1));
 console.log(`(${((performance.now()-started)/1000).toFixed(1)}s of real time)`);
}
