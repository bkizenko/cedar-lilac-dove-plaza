// Owner, 2026-12-24: "all the animals that can go in a pen you should be able to find in the wild, but even on autonomous mode the pens really fall off. I've yet to see any grazing herds,
// and my current animal pen has only had 1 person there for years." The player on Auto and every other people run the same code (herds/auto.ts, husbandry.ts, grazing.ts).
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {initializeSurvival} from '../src/game/survivalNeeds.ts';
import {husbandryAI,tickHusbandry,penAnimals} from '../src/game/husbandry.ts';
import {tickAutoWool,woolBuildWanted,penPlan} from '../src/game/autoWool.ts';
import {bestKind,penWanted,kindWorth} from '../src/game/herds/auto.ts';
import {tickRivalHerding,rivalHerdOf} from '../src/game/rivalHerding.ts';
import {herdHunger} from '../src/game/penPolicy.ts';
import {newFleece} from '../src/game/sheep.ts';
import {insidePen} from '../src/game/penGeometry.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';

function village(team=0,people=12){
 const g=new Game();g.reset(345,2);g.enterIsland();const s=g.state;
 g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;
 for(const k of ['units','buildings','trees','stones','forage','fish','copper','iron','wildlife'])s[k]=[];
 Object.assign(s,{livestock:[],sheepVersion:1,autoWorkEnabled:true,time:1000,weather:'clear',worldOptions:{...s.worldOptions,flowFieldVersion:1}});
 if(team===0)s.campSites=[{team,x:0,z:0}];const t=g.tribe(team);t.alive=true;Object.assign(t,{wood:300,stone:60,food:900,foodLots:{provisions:900},items:{}});g.vision.fill(2);
 const add=(type,x,z)=>{const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;s.buildings.push(b);return b;};
 add('townhall',0,0);add('hearth',12,0);add('warehouse',-12,0);
 for(let i=0;i<people;i++){const u=g.spawnUnit('worker',-6+i,9,team);u.order='idle';u.ageT=40000;}
 initializeSurvival(g);t.survival.waterLiters=1e5;g.rebuildWalk();
 const wild=(species,n,x,z)=>Array.from({length:n},(_,i)=>{const a={id:g.id(),species,x:x+i*2,y:4,z,facing:0,vx:0,vz:0,wanderT:1e4,hp:4,maxHp:4,fly:0,scale:1,grazing:{x,z},...(species==='sheep'?{fleece:newFleece(2)}:{})};s.wildlife.push(a);return a;});
 // the real loop of people, planner and herd, without the rest of the world
 const run=(seconds,each)=>{const dt=.2;for(let i=0;i<seconds/dt;i++){s.time+=dt;g.navBudget=60;if(i%5===0)tickAutoWool(g,team);
  for(const u of s.units){if(husbandryAI(g,u,dt))continue;if(u.order==='move'){if(g.steer(u,dt)||Math.hypot(u.x-u.tx,u.z-u.tz)<1)u.order='idle';}}
  tickHusbandry(g,dt);t.food=Math.max(t.food,900);t.survival.waterLiters=1e5;each?.();}};
 return {g,s,t,add,wild,run,team};
}
for(const team of [0,1])test(`${team?'another people':'the player on Auto'}: twelve people with wild goats near want a pen, fetch a small herd, and it grows and grazes far from the fence with one keeper`,()=>{
 const f=village(team),{g,s}=f;f.wild('goat',8,60,-40);
 assert.ok(penWanted(g,team));assert.equal(woolBuildWanted(g,team),'pen');assert.equal(bestKind(g,team),'goat');
 const plan=penPlan(g,g.campOf(team),team);assert.ok(plan);const pen=f.add('pen',plan.x,plan.z);Object.assign(pen,{w:plan.w,d:plan.d,penPolicy:'surplus'});g.rebuildWalk();
 let out=0,far=0,most=0,home=0;
 f.run(1500,()=>{const herd=penAnimals(g,pen.id);most=Math.max(most,herd.length);if(pen.grazing?.phase==='grazing'){out=Math.max(out,herd.filter(a=>!insidePen(pen,a.x,a.z)).length);far=Math.max(far,Math.hypot(pen.grazing.x-pen.x,pen.grazing.z-pen.z));}
  if(g.isNight()&&herd.length&&herd.every(a=>insidePen(pen,a.x,a.z)))home++;});
 const herd=penAnimals(g,pen.id);
 assert.ok(most>=6,`herd reached ${most}`);assert.ok(herd.every(a=>a.team===team));assert.ok(out>=4,`${out} out at once`);assert.ok(far>7,`${far} m from the pen`);assert.ok(home>0,'in the pen at night');
 assert.ok(pen.pasture.feedDelivered>10,'hay came home');assert.deepEqual(g.simulationErrors??[],[]);
 const keepers=s.units.filter(u=>u.husbandryWork?.action==='care').length;assert.ok(keepers>=1&&keepers<=Math.ceil(herd.length/8)+1,`${keepers} keepers for ${herd.length}`);
 delete s.worldOptions;decodeGame(encodeGame(g));if(process.env.SHOW)console.log({team,most,out,far,now:herd.length,milk:f.t.foodLots?.milk,hay:pen.pasture.feedDelivered,grass:pen.grazing?.condition});
});
test('the hands leave an empty pen',()=>{
 const f=village(0),{g,s}=f,pen=f.add('pen',40,0);g.rebuildWalk();const u=s.units[0];Object.assign(u,{order:'hold',husbandryWork:{pen:pen.id,action:'care',phase:'pen',progress:0}});
 f.run(20);assert.equal(u.husbandryWork,undefined);
});
test('a herd that needs less than its keepers gives hands back, one that grows asks for more',()=>{
 const f=village(0,14),{g,s}=f,pen=f.add('pen',40,0);Object.assign(pen,{w:20,d:20,penPolicy:'keep'});g.rebuildWalk();
 const goat=i=>s.livestock.push({id:g.id(),species:'goat',x:36+i%8,y:4,z:i%5,facing:0,vx:0,vz:0,wanderT:9,fly:0,hp:4,maxHp:4,scale:1,adultScale:1,team:0,pen:pen.id,sex:'male',born:-9999,tamedAt:0,hunger:5,milk:0,pregnancy:0});
 for(let i=0;i<20;i++)goat(i);f.run(60);const care=()=>s.units.filter(u=>u.husbandryWork?.pen===pen.id&&!u.husbandryWork.paused).length;assert.equal(care(),3);
 s.livestock.splice(4);f.run(400);assert.equal(care(),1);
});
test('a thin larder takes the surplus and not the herd; people who starve may eat it',()=>{
 const f=village(0),{g,s}=f;f.t.food=20;f.t.foodLots={provisions:20};assert.ok(herdHunger(g,0)<=.35);for(const u of s.units)u.hunger=200;assert.ok(herdHunger(g,0)>.6);
});
test('sheep are worth more to people without warm clothes',()=>{
 const f=village(0),{g,s}=f,bare=kindWorth(g,0,'sheep');for(const u of s.units)u.garment={kind:'woolCoat',condition:1,wetness:0};const clothed=kindWorth(g,0,'sheep');assert.ok(bare>=clothed);
});
test('an older save: the flock another people had only as a number walks into its first pen, head for head',()=>{
 const f=village(1),{g,s}=f;s.rivalCompetence={version:1,profiles:{'1':{economy:.6,military:.5,diplomacy:.5,expansion:.5}},herds:{'1':{goat:0,sheep:5,nextTame:0,nextBreed:1e9,nextCull:1e9,last:s.time,milk:0,fodder:0,tamed:5,born:0,culled:0}}};
 tickRivalHerding(g,1);const waiting=rivalHerdOf(g,1);
 const pen=f.add('pen',40,0);g.rebuildWalk();tickRivalHerding(g,1);
 if(waiting){assert.equal(penAnimals(g,pen.id).length,5);assert.equal(rivalHerdOf(g,1),undefined);}
 else assert.fail('profile not read');
});

test('a person called away from a half-tamed animal goes back to it, or lets it go: the pen does not stay empty for years',()=>{
 for(const away of [false,true]){const f=village(0),{g,s}=f;f.wild('goat',6,70,0);const pen=f.add('pen',40,0);pen.penPolicy='surplus';g.rebuildWalk();
  let u;for(let i=0;i<400&&!u;i++){f.run(1);u=s.units.find(u=>u.tamingWork?.progress>10);}assert.ok(u,'taming began');
  g.interruptMission(u);assert.equal(u.tamingWork.paused,true);u.order='gather';u.job='wood';if(away)u.jobLock=true;
  f.run(400);assert.ok(penAnimals(g,pen.id).length>=1,`${away?'the player keeps that person at wood':'free again'}: ${penAnimals(g,pen.id).length} in the pen`);
  if(away)assert.equal(u.tamingWork,undefined);}
});
