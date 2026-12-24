import test from 'node:test';
import assert from 'node:assert/strict';
import {field} from './combat-arena.mjs';
import {Game} from '../src/game/sim.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {launchFrontierRaid,frontierArrivalAI,removeDepartedFrontierRaiders,RAIDER_CLANS,raidingClan} from '../src/game/frontierRaids.ts';
import {ensureFireState} from '../src/game/forces/fire.ts';
import {standsAndFights} from '../src/game/fightOrFlight.ts';
import {faunaSpec} from '../src/game/fauna.ts';
import {provokeFauna,tickMegafauna} from '../src/game/megafauna.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {toolArm} from '../src/game/toolWeapons.ts';

const seeded=(seed,run)=>{let r=seed;const o=Math.random;Math.random=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296;};try{return run();}finally{Math.random=o;}};
function raided(clan,seed=11){
 const g=new Game();g.reset(seed,2);g.enterIsland();const s=g.state;s.conflict='balanced';s.time=1000;s.raidT=1e9;s.units=s.units.filter(u=>u.team!==3);
 const home=g.campOf(0);for(let i=0;i<14;i++)g.spawnUnit('worker',home.x+4+i%5,home.z+4+Math.floor(i/5),0);g.tribe(0).food+=400;
 s.raidWave=4;while(raidingClan(s.seed,s.raidWave+1,1)!==clan)s.raidWave++;
 assert.ok(launchFrontierRaid(g));return {g,band:s.units.filter(u=>u.frontierArrival)};
}
test('a raiding band comes all the way in, strikes, and only then goes home',()=>seeded(11,()=>{
 for(const clan of [0,1,3]){
  const {g,band}=raided(clan),s=g.state,near=band.map(()=>1e9);let struck=false,turnedEarly=0;const early=new Set();
  for(let i=0;i<450&&band.some(u=>u.hp>0&&s.units.includes(u));i++){
   if(s.encounter)answerEncounter(g,'observe');s.raidT=1e9;g.step(.2);
   if(band.some(u=>u.hp<u.maxHp))struck=true;
   band.forEach((u,k)=>{near[k]=Math.min(near[k],Math.hypot(u.x-u.seaRaid.goalX,u.z-u.seaRaid.goalZ));if(!struck&&u.seaRaid.phase==='retreat'&&!early.has(k)){early.add(k);turnedEarly++;}});
  }
  assert.equal(turnedEarly,0,RAIDER_CLANS[clan].name+' turned before a blow');assert.ok(struck);
  assert.ok(near.filter(d=>d<30).length>=band.length*.8,near.map(Math.round).join());assert.deepEqual(g.simulationErrors,[]);
 }
}));
test('a band on its way out is never taken away while it can be seen',()=>seeded(11,()=>{
 const {g,band}=raided(0),u=band[0],a=u.frontierArrival;a.phase='depart';u.haulage='canoe';u.x=a.origin.x;u.z=a.origin.z;const see=g.visibleAt.bind(g);
 let far=Math.hypot(a.origin.x-a.landing.x,a.origin.z-a.landing.z);const first=far;
 g.visibleAt=(x,z)=>Math.hypot(x-a.landing.x,z-a.landing.z)<first+30;
 for(let i=0;i<300&&a.phase!=='gone';i++)frontierArrivalAI(g,u,.2);
 far=Math.hypot(u.x-a.landing.x,u.z-a.landing.z);assert.ok(a.phase==='gone'&&far>=first+20,`${far} from ${first}`);
 g.visibleAt=see;removeDepartedFrontierRaiders(g);assert.ok(!g.state.units.includes(u));
}));
test('people stand by default; alone against a warband they run; children never fight',()=>{
 for(const team of [0,1]){
  const g=field();g.state.buildings=[];const foes=Array.from({length:8},(_,i)=>{const u=g.spawnUnit('spearman',10+i,0,3);u.militia=true;return u;});
  const alone=g.spawnUnit('worker',0,0,team);assert.equal(standsAndFights(g,alone,foes),false);
  assert.equal(standsAndFights(g,g.spawnUnit('worker',0,1,team),foes.slice(0,1)),true,'one against one stands');
  g.state.time+=10;const folk=Array.from({length:14},(_,i)=>g.spawnUnit('worker',-3-i%4,i%5,team));
  g.state.time+=.1;assert.ok(folk.filter(u=>standsAndFights(g,u,foes)).length>=11,'a village stands');
  const child=folk[0];child.age=6;child.ageYears=6;child.bornAt=g.state.time;child.maturesAt=g.state.time+500;assert.equal(standsAndFights(g,child,foes.slice(0,1)),false);
 }
});
test('in a real raid villagers without weapons fight with the tools they hold',()=>seeded(11,()=>{
 const {g,band}=raided(1),s=g.state,t=g.tribe(0);t.spears=t.bows=t.blades=0;for(const k of ['bronzeBlade','ironBlade','steelBlade'])if(t.items)delete t.items[k];
 t.items??={};t.items.stoneAxe=30;const folk=s.units.filter(u=>u.team===0&&u.type==='worker');let fought=0,held=0;const seen=new Set();
 for(let i=0;i<350&&band.some(u=>u.hp>0&&s.units.includes(u));i++){if(s.encounter)answerEncounter(g,'observe');s.raidT=1e9;g.step(.2);
  for(const u of folk)if(u.hp>0&&u.order==='attack'&&!u.militia&&!seen.has(u.id)&&u.target?.kind==='unit'){const a=toolArm(u);if(a&&a.kind!=='hands'){held++;seen.add(u.id);}}
  fought=folk.filter(u=>u.workTools?.axe&&u.workTools.axe.left<420).length;}
 assert.ok(held>=6,`${held} fought with tools`);assert.ok(fought>=3,`${fought} axes wore`);assert.ok(band.some(u=>u.hp<u.maxHp));
}));
test('someone with an axe in hand stands against a boar; with empty hands they run; two peoples alike',()=>{
 const g=new Game();g.reset(4242,21,{preset:'continents',size:1560,difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.vision.fill(2);g.state.wildlife=[];
 const c0=g.campOf(0);let p=null;for(let i=0;i<400&&!p;i++){const a=i*2.4,d=60+i*.5,x=c0.x+Math.sin(a)*d,z=c0.z+Math.cos(a)*d;if(g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.6)p={x,z};}
 for(const team of [0,1])for(const axe of [true,false]){
  const u=g.spawnUnit('worker',p.x,p.z,team);u.x=p.x;u.z=p.z;u.order='idle';if(axe)u.workTools={axe:{id:'flintAxe',left:500}};
  const s=faunaSpec('boar'),c={id:g.id(),species:'boar',x:p.x+2,y:g.height(p.x,p.z),z:p.z,facing:0,vx:0,vz:0,wanderT:9,hp:s.hp,maxHp:s.hp,fly:0,scale:s.scale,grazing:{...p}};g.state.wildlife=[c];
  provokeFauna(g,c,u.id);g.state.time+=1;tickMegafauna(g,.5);
  if(axe){assert.match(u.workReason,/Standing against/);assert.ok(c.hp<c.maxHp,'the axe bites');assert.ok(u.workTools.axe.left<500,'and wears');}
  else assert.match(u.workReason,/Fleeing/);
  u.hp=0;g.state.megafauna.charges={};g.state.megafauna.calm={};
 }
});
test('a war band inside the village splits up: torches on roofs, riders through and out, and others fight',()=>seeded(11,()=>{
 const g=new Game();g.reset(11,2);g.enterIsland();const s=g.state;s.conflict='balanced';s.time=1000;s.raidT=1e9;s.units=s.units.filter(u=>u.team!==3);ensureFireState(s);s.raidWar=1;g.tribe(0).age=1;
 const home=g.campOf(0);for(let i=0;i<14;i++)g.spawnUnit('worker',home.x+4+i%8,home.z+4+Math.floor(i/8),0);
 s.raidWave=5;while(raidingClan(s.seed,s.raidWave+1,1)!==1||s.raidWave%2===0)s.raidWave++;
 assert.ok(launchFrontierRaid(g));const band=s.units.filter(u=>u.frontierArrival),fires=new Set(),seen=new Set();
 assert.ok(band.some(u=>u.type==='cavalry')&&!band[0].frontierArrival.sea,'some ride');
 for(const u of band)assert.ok(!g.visibleAt(u.x,u.z),'nobody appears in plain sight');
 for(let i=0;i<450&&band.some(u=>u.hp>0&&s.units.includes(u));i++){if(s.encounter)answerEncounter(g,'observe');s.raidT=1e9;g.step(.2);for(const f of s.fires.burning)fires.add(f.bid);for(const u of band)seen.add(u.workReason);}
 assert.ok(fires.size>=1,'something burns');for(const what of ['Running with a torch','Riding through','Riding them down'])assert.ok(seen.has(what),what);assert.deepEqual(g.simulationErrors,[]);
}));
test('a small village is mostly visited by thieves, who take food and leave its people alive',()=>seeded(5,()=>{
 let fierce=0;for(let w=1;w<=60;w++)if(['war','conquest'].includes(RAIDER_CLANS[raidingClan(9,w,20)].style))fierce++;assert.ok(fierce<=10&&fierce>0,`${fierce} of 60`);
 assert.ok(Array.from({length:60},(_,w)=>RAIDER_CLANS[raidingClan(9,w,80)].style).filter(x=>x==='war'||x==='conquest').length===24,'larger towns meet them all');
 const {g,band}=raided(0),s=g.state,folk=s.units.filter(u=>u.team===0);assert.ok(band.every(u=>u.seaRaid.plan.intent==='loot'));
 let i=0;for(;i<900&&band.some(u=>u.hp>0&&s.units.includes(u));i++){if(s.encounter)answerEncounter(g,'observe');s.raidT=1e9;g.step(.2);}
 assert.ok(i<900,'the band is gone within three minutes, nobody is left standing over a wounded raider');assert.ok(folk.filter(u=>u.hp<=0).length<=2,'few die');
}));
