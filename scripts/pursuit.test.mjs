import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';import {chasing,PURSUIT} from '../src/game/pursuit.ts';
const run=(g,s)=>{for(let t=0;t<s;t+=.05){g.state.paused=false;g.step(.05);}};
import {run as advance} from './helpers/age-buildings.mjs';
import {chaseHook} from '../src/game/pursuitHook.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {dutyOf} from '../src/game/guardDuty.ts';
import {UNITS} from '../src/game/constants.ts';
const flight=(n,men)=>{const f=town(0,1,24),{g,hall}=f;g.started=true;g.banner=()=>{};g.state.raidWar=1;const party=[];for(let i=0;i<men;i++){const u=g.spawnUnit('spearman',hall.x+8+i%6,hall.z+10+Math.floor(i/6)*1.5,0);u.order='idle';party.push(u);}
 const foes=[];for(let i=0;i<n;i++){const e=g.spawnUnit('spearman',hall.x+22+i,hall.z+20,3);e.seaRaid={x:hall.x+160,z:hall.z+90,phase:'retreat'};e.order='hold';foes.push(e);}return{...f,party,foes};};
test('called-up villagers run after beaten raiders, a few more than flee and not the whole village',()=>{
 const {g,party}=flight(2,14);for(const u of party){u.type='worker';u.range=UNITS.worker.range;u.militia=true;}run(g,3);const n=chasing(g,0),want=Math.ceil(2*PURSUIT.share)+PURSUIT.more;assert.ok(n>=2&&n<=want,`${n} chase, at most ${want}`);
});
test('soldiers all go after beaten raiders and catch them',()=>{
 const {g,party,foes}=flight(2,14);run(g,3);const n=chasing(g,0);assert.ok(n>=8,`${n} chase`);
 const start=foes.map(e=>e.hp);run(g,60);assert.ok(foes.some((e,i)=>e.hp<=0||e.prisoner||e.hp<start[i]),'reached them');assert.ok(party.filter(u=>u.hp>0).length>10);
});
test('nobody is sent after an empty field, and the chase ends with the last of them',()=>{
 const {g,foes}=flight(1,8);run(g,3);assert.ok(chasing(g,0)>=1);for(const e of foes)e.hp=0;run(g,3);assert.equal(chasing(g,0),0);
});

function ground(g){
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.waterBodies=[];g.world.waterfalls=[];
 g.world.waterHeights=undefined;g.world.ecology=undefined;
 for(const obj of [...g.state.units,...g.state.buildings])obj.y=4;
 g.rebuildWalk();g.vision.fill(2);g.revealMap=true;
}

for(const order of ['physical return','reserve','patrol'])test(`an existing pursuit yields to ${order}`,()=>{
 let {g,hall,people:[u]}=town(0,2,1);
 const actor=u.id;
 g.state.raidWar=1;g.tribe(3).alive=true;
 Object.assign(g.tribe(0),{spears:1,blades:0,bows:0,wood:0});
 g.state.trees=[{id:g.id(),kind:'tree',x:-12,z:34,y:4,amount:38,maxAmt:38,regenT:0,rich:1,scale:1,felledAt:g.state.time}];
 ground(g);
 g.clearSelect();g.selectEntity(u);g.assignJob('wood');
 assert.equal(g.callToArms(),1);
 g.clearSelect();
 assert.equal(u.type,'spearman');
 const foe=g.spawnUnit('spearman',hall.x+38,hall.z+17,3);
 foe.seaRaid={x:hall.x+160,z:hall.z+90,goalX:hall.x,goalZ:hall.z,phase:'retreat',thinkAt:0,departAt:0};
 foe.order='hold';
 advance(g,5,()=>chaseHook.of(g,u)===foe.id&&Math.hypot(u.x-hall.x,u.z-hall.z)>13);
 assert.equal(g.tribe(0).spears,0);
 if(order==='physical return'){
  g.standDown();
  assert.ok(u.demobilizing);
  g.selectEntity(u);g.assignJob('wood');g.clearSelect();
 }else{
  const response=applyEngineCommand(g,{kind:'soldier-life',unitIds:[actor],order:order==='reserve'?'stand-down':'patrol'});
  assert.ok(response.accepted,response.reason);
  if(order==='reserve'){g.selectEntity(u);g.assignJob('wood');g.clearSelect();}
 }
 const snapshot=order==='patrol'?null:JSON.parse(JSON.stringify(encodeGame(g)));
 if(snapshot)validateGameSnapshotForWrite(snapshot);
 run(g,1.2);
 const observed={order,assigned:u.order,chase:chaseHook.of(g,u),job:u.job,stock:g.tribe(0).spears,foeAlive:foe.hp>0};
 console.log('pursuit cancellation',JSON.stringify(observed));
 assert.ok(observed.foeAlive);
 assert.equal(observed.chase,undefined,'the old chase loses ownership while the raider is still alive');
 assert.notEqual(u.target?.id,foe.id);
 if(order==='patrol'){
  assert.equal(dutyOf(g,u)?.kind,'patrol');
  assert.equal(u.type,'spearman');
  assert.equal(g.tribe(0).spears,0);
  return;
 }
 g=decodeGame(snapshot);ground(g);
 u=g.state.units.find(p=>p.id===actor);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 const returns=[];
 g.observeDefenseKit=(action,p,store)=>{if(action==='return'&&p.id===actor)return()=>returns.push(store.id);};
 const receipt=()=>g.state.simulationEvents?.recent.find(e=>e.actorId===actor&&e.kind==='cargo_delivered'&&e.resource==='wood');
 advance(g,220,receipt);
 assert.equal(receipt().storeId,hall.id);
 assert.deepEqual(returns,order==='reserve'?[]:[hall.id]);
 assert.equal(u.type,'worker');
 assert.equal(g.tribe(0).spears,order==='reserve'?0:1);
 assert.equal(u.reserve?.type,order==='reserve'?'spearman':undefined);
 assert.equal(chaseHook.of(g,u),undefined);
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('pursuit work',JSON.stringify({order,wood:receipt().amount,store:receipt().storeId,spears:g.tribe(0).spears,reserve:u.reserve?.type}));
});

test('actual stock borrowers share the pursuit limit',()=>{
 const {g,hall,people}=town(0,2,8);
 g.state.raidWar=1;g.tribe(3).alive=true;
 Object.assign(g.tribe(0),{spears:people.length,blades:0,bows:0});
 for(const u of people)delete u.maturesAt;
 ground(g);g.clearSelect();
 assert.equal(g.callToArms(),people.length);
 assert.ok(people.every(u=>u.type==='spearman'&&u.militia));
 assert.equal(g.tribe(0).spears,0);
 const foe=g.spawnUnit('spearman',hall.x+30,hall.z+14,3);
 foe.seaRaid={x:hall.x+160,z:hall.z+90,goalX:hall.x,goalZ:hall.z,phase:'retreat',thinkAt:0,departAt:0};
 foe.order='hold';
 run(g,1.2);
 const selected=people.filter(u=>chaseHook.of(g,u)===foe.id);
 const cap=Math.ceil(PURSUIT.share)+PURSUIT.more;
 console.log('actual stock pursuit',JSON.stringify({borrowed:people.length,chasing:selected.length,cap}));
 assert.equal(selected.length,cap);
});
