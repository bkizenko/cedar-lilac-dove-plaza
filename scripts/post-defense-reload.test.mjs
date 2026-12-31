import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {createHash} from 'node:crypto';
import {enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
import {protectedStandingService,standDownMilitia} from '../src/game/demobilization.ts';
import {UNITS} from '../src/game/constants.ts';
import {missionMayTargetCivilian} from '../src/game/conflictIntent.ts';

/** Most who are struck down in a fight now live, badly hurt, and run. That ends the attack as surely as a death. */
const beaten=e=>e.hp<=0||e.hp<=e.maxHp*.2&&(e.rout||e.order!=="attack");
const digest=g=>createHash('sha256').update(Buffer.from(g.world.heights.buffer)).digest('hex');
function drive(g,seconds,done=()=>false){const end=g.state.time+seconds;while(g.state.time<end&&!done()){g.step(.1);assert.deepEqual(g.simulationErrors,[]);if(g.state.ended||g.state.paused)break;}return done();}
const describe=(g,u)=>JSON.stringify({time:g.state.time,type:u.type,militia:u.militia,job:u.job,lock:u.jobLock,demob:u.demobilizing,emergency:u.emergency,order:u.order,reason:u.workReason,x:u.x,z:u.z,hp:u.hp,weapon:g.tribe(0).spears});
function native(t){const old=Math.random;let seed=70711;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};t.after(()=>{Math.random=old;});const g=new Game();g.reset(1,14,{size:1040,layout:'pangaea'});g.enterIsland();
 g.state.autoWorkEnabled=false;g.state.conflict='quiet';g.state.weather='clear';g.state.weatherT=10000;g.state.visitorTimer=900;g.state.raidT=10000;g.state.birthT=10000;g.state.calamityT=10000;for(const tr of g.state.tribes)tr.thinkT=10000;
 Object.assign(g.tribe(0),{food:1000,foodLots:{provisions:1000},spears:1,bows:0,blades:0});g.tribe(0).survival.waterLiters=100;
 g.state.contacts=[1,2,3];g.state.encounter=undefined;for(const u of g.state.units.filter(u=>u.team===0))u.order='hold';g.soundRecall();assert.ok(drive(g,40,()=>g.state.units.filter(a=>a.team===0).every(a=>!a.recalled)));return g;
}
function attackingRaider(g,defender,home){
 let point;
 for(let r=16;r<=24&&!point;r+=2)for(let a=0;a<48&&!point;a++){
  const x=home.x+Math.cos(a*Math.PI/24)*r,z=home.z+Math.sin(a*Math.PI/24)*r;
  if(g.visibleAt(x,z)&&g.walkable(x,z)&&g.workBoard.connected(g,defender.x,defender.z,x,z)&&
    !g.state.buildings.some(b=>g.solidBuilding(b)&&Math.abs(b.x-x)<b.w/2+2&&Math.abs(b.z-z)<b.d/2+2))point={x,z};
 }
 assert.ok(point,'reachable raid objective on generated terrain');
 const foe=g.spawnUnit('spearman',point.x,point.z,3);
 Object.assign(foe,{hp:12,maxHp:12,order:'attack',target:defender});
 assert.equal(missionMayTargetCivilian(g,defender,foe),true);
 g.updateVision();
 g.state.raidCampaign={active:true,adults:5,buildings:0,loss:0,people:g.state.units.filter(v=>v.team===0).map(v=>v.id),sites:[]};
 return foe;
}
function checkpoint(g){
 const raw=encodeGame(g);
 validateGameSnapshotForWrite(raw);
 return decodeGame(raw);
}
function assertFreshDelivery(g,u,resource){
 const start=g.state.time;
 let startedGathering;
 let receipt;
 assert.ok(drive(g,220,()=>{
  if(startedGathering===undefined&&u.order==='gather'&&u.node&&u.carry===0&&!u.militia&&!u.emergency)startedGathering=g.state.time;
  if(startedGathering===undefined)return false;
  receipt=g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.team===0&&e.actorId===u.id&&e.resource===resource&&e.amount>0&&e.timeSeconds>startedGathering);
  return !!receipt;
 }),describe(g,u));
 assert.ok(receipt.timeSeconds>start);
 console.log('strict replay delivery',JSON.stringify({actor:u.id,resource,amount:receipt.amount,at:receipt.timeSeconds,spears:g.tribe(0).spears}));
}

test('on native terrain, an actual post-raid marcher keeps the civilian job and weapon custody across strict reload with Auto enabled',t=>{
 let g=native(t);const home={...g.campOf(0)},terrain=digest(g);const adults=g.state.units.filter(v=>v.team===0&&v.type==='worker');
 g.clearSelect();for(const a of adults)a.selected=true;g.assignJob('wood');assert.ok(adults.every(a=>a.job==='wood'&&a.jobLock));
 // A quiet horn first allows actual cache collection, then a real intruder arrives.
 g.soundDefenseHorn();assert.ok(drive(g,35,()=>adults.some(a=>a.militia)),JSON.stringify(adults.map(a=>describe(g,a))));
 const u=adults.find(a=>a.militia),id=u.id;assert.equal(u.emergency?.autoArmed,true);
 const e=attackingRaider(g,u,home);g.soundDefenseHorn();
 assert.ok(drive(g,70,()=>beaten(e)&&u.demobilizing===true),describe(g,u));assert.equal(u.militia,true);assert.equal(u.job,'wood');assert.equal(g.tribe(0).spears,0);
 g=checkpoint(g);assert.equal(digest(g),terrain);const saved=g.state.units.find(v=>v.id===id);assert.equal(saved.demobilizing,true);assert.equal(saved.job,'wood');assert.equal(saved.jobLock,true);assert.equal(g.tribe(0).spears,0);
 g.state.paused=false;g.setAutoWork(true);g.clearSelect();
 assert.ok(drive(g,100,()=>!saved.militia&&!saved.demobilizing&&!saved.emergency),describe(g,saved));assert.equal(saved.type,'worker');assert.equal(saved.job,'wood');assert.equal(saved.jobLock,true);assert.equal(g.tribe(0).spears,1);assert.equal(digest(g),terrain);
 assertFreshDelivery(g,saved,'wood');
 assert.equal(g.tribe(0).spears,1);
});

test('manual stand-down does not strip a standing guard or an already trained early-age spear',t=>{
 const g=native(t);enableCombatDoctrine(g);const home=g.campOf(0);
 const guard=g.spawnUnit('spearman',home.x,home.z+6,0);guard.militia=true;guard.standingGuard=true;
 const trained=g.spawnUnit('worker',home.x+7,home.z,0);trained.militia=true;trained.range=UNITS.spearman.range;
 assert.equal(protectedStandingService(g,guard),true);assert.equal(protectedStandingService(g,trained),true);
 standDownMilitia(g);assert.equal(guard.militia,true);assert.equal(trained.militia,true);assert.equal(g.tribe(0).spears,1);assert.equal(guard.demobilizing,undefined);assert.equal(trained.demobilizing,undefined);
});

test('a new job selected during a return survives a strict save and reload without a second spear',t=>{
 const g=native(t),home=g.campOf(0);
 const u=g.state.units.find(a=>a.team===0&&a.type==='worker');
 g.clearSelect();g.selectEntity(u);g.assignJob('wood');
 g.soundDefenseHorn();
 assert.ok(drive(g,30,()=>g.state.units.some(a=>a.emergency?.autoArmed)));
 const defender=g.state.units.find(a=>a.emergency?.autoArmed);
 const foe=attackingRaider(g,defender,home);
 g.soundDefenseHorn();
 assert.ok(drive(g,70,()=>beaten(foe)&&defender.demobilizing===true),describe(g,defender));
 g.clearSelect();g.selectEntity(defender);g.assignJob('food');
 assert.equal(defender.job,'food');assert.equal(defender.demobilizing,true);
 const loaded=checkpoint(g),saved=loaded.state.units.find(v=>v.id===defender.id);
 assert.equal(saved.foodRole,true);assert.equal(saved.job,'food');assert.equal(saved.jobLock,true);
 assert.equal(loaded.tribe(0).spears,0);loaded.state.paused=false;
 assert.ok(drive(loaded,100,()=>!saved.militia&&!saved.demobilizing),describe(loaded,saved));
 assert.equal(saved.job,'food');assert.equal(saved.jobLock,true);assert.equal(saved.foodRole,true);
 assert.equal(loaded.tribe(0).spears,1);
 const beforeMeat=loaded.tribe(0).items?.rawMeat??0;
 assertFreshDelivery(loaded,saved,'food');
 assert.equal(saved.carry,0);
 assert.ok((loaded.tribe(0).items?.rawMeat??0)>beforeMeat,'the resumed hunt reaches actual storage');
 assert.equal(loaded.tribe(0).spears,1);
});

test('an unarmed hostile neighbour cannot pin a post-raid weapon return after reload',t=>{
 let g=native(t);
 const home={...g.campOf(0)};
 const adults=g.state.units.filter(v=>v.team===0&&v.type==='worker');
 g.clearSelect();
 for(const adult of adults)adult.selected=true;
 g.assignJob('wood');
 g.soundDefenseHorn();
 assert.ok(drive(g,35,()=>adults.some(a=>a.emergency?.autoArmed)));
 const defender=adults.find(a=>a.emergency?.autoArmed);
 const raider=attackingRaider(g,defender,home);
 g.soundDefenseHorn();
 assert.ok(drive(g,70,()=>beaten(raider)&&defender.demobilizing===true),describe(g,defender));
 assert.equal(defender.job,'wood');

 // Keep the neighbour outside the rival's close-combat reaction radius
 // while the defender walks into the camp's weapon return radius.
 const dx=defender.x-home.x,dz=defender.z-home.z;
 const nearby=Array.from({length:32},(_,i)=>{
  const angle=i*Math.PI/16;
  return {x:home.x+22*Math.cos(angle),z:home.z+22*Math.sin(angle)};
 }).find(p=>{
  const ahead=Math.max(0,Math.min(1,((p.x-home.x)*dx+(p.z-home.z)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(p.x-home.x-dx*ahead,p.z-home.z-dz*ahead)>18&&
   g.walkable(p.x,p.z)&&g.workBoard.connected(g,home.x,home.z,p.x,p.z);
 });
 assert.ok(nearby,'a reachable neighbour position opposite the return approach');
 const civilian=g.spawnUnit('worker',nearby.x,nearby.z,1);
 civilian.order='hold';
 g.tribe(1).hostile=true;
 g=checkpoint(g);
 g.state.paused=false;
 const saved=g.state.units.find(u=>u.id===defender.id);
 const neighbour=g.state.units.find(u=>u.id===civilian.id);
 const civilianHealth=neighbour.hp;
 assert.ok(g.isFoe(saved.team,neighbour.team));
 assert.equal(g.tribe(0).spears,0);
 const nonAttacking=()=>neighbour.type==='worker'&&!neighbour.militia&&!neighbour.emergency&&
  neighbour.order!=='attack'&&neighbour.order!=='attackmove'&&neighbour.hp===civilianHealth;
 let weaponReturn;
 g.observeDefenseKit=(action,actor,drop)=>{
  if(action==='return'&&actor.id===saved.id)return ()=>{
   assert.ok(nonAttacking()&&Math.hypot(saved.x-neighbour.x,saved.z-neighbour.z)<25);
   assert.equal(drop.team,saved.team);
   assert.equal(weaponReturn,undefined);
   weaponReturn=g.state.time;
  };
 };
 assert.ok(drive(g,45,()=>{
  assert.ok(nonAttacking(),describe(g,neighbour));
  return !saved.militia&&!saved.demobilizing;
 }),describe(g,saved));
 assert.ok(neighbour.hp>0&&Math.hypot(saved.x-neighbour.x,saved.z-neighbour.z)<25);
 assert.ok(weaponReturn!==undefined,'the actual stock handoff took place beside a passive hostile worker');
 assert.equal(saved.job,'wood');
 assert.equal(saved.jobLock,true);
 assert.equal(g.tribe(0).spears,1);
 assertFreshDelivery(g,saved,'wood');
 assert.equal(g.tribe(0).spears,1);
});
