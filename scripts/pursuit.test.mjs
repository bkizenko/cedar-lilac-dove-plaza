import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';import {chasing,PURSUIT} from '../src/game/pursuit.ts';
const run=(g,s)=>{for(let t=0;t<s;t+=.05){g.state.paused=false;g.step(.05);}};
import {run as advance} from './helpers/age-buildings.mjs';
import {chaseHook} from '../src/game/pursuitHook.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {dutyOf} from '../src/game/guardDuty.ts';
import {UNITS} from '../src/game/constants.ts';
import {tooFarToChase,withdrawFighters} from '../src/game/battle.ts';
import {acceptPrisonerSurrender,presentPrisonerGuard,releasePrisoner} from '../src/game/captivity.ts';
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

test('a named pursuer escorts both captives then resumes the original work after Continue',()=>{
 let {g,hall,people:[u]}=town(0,2,1);
 const actor=u.id;
 g.state.raidWar=1;g.tribe(3).alive=true;
 Object.assign(g.tribe(0),{spears:1,blades:0,bows:0,wood:0});
 g.state.trees=[{id:g.id(),kind:'tree',x:13,z:48,y:4,amount:38,maxAmt:38,regenT:0,rich:1,scale:1,felledAt:g.state.time}];
 ground(g);g.dayPhase=()=>.5;
 g.clearSelect();g.selectEntity(u);g.assignJob('wood');
 assert.equal(g.callToArms(),1);g.clearSelect();
 assert.equal(u.called?.job,'wood');
 assert.equal(u.called?.jobLock,true);
 const foe=g.spawnUnit('spearman',hall.x+38,hall.z+17,3);
 foe.seaRaid={x:hall.x+160,z:hall.z+90,goalX:hall.x,goalZ:hall.z,phase:'retreat',thinkAt:0,departAt:0};
 foe.order='hold';
 advance(g,5,()=>chaseHook.of(g,u)===foe.id&&Math.hypot(u.x-hall.x,u.z-hall.z)>13);
 assert.ok(!u.emergency,'the named pursuer is available for a new duty');
 const guard=g.spawnUnit('spearman',u.x+3,u.z+2,0);
 guard.order='hold';guard.stationOnArrival=true;
 const captives=[g.spawnUnit('worker',guard.x+2,guard.z,1),g.spawnUnit('worker',guard.x+2,guard.z+1,1)];
 for(const captive of captives){
  delete captive.maturesAt;
  assert.equal(acceptPrisonerSurrender(g,captive).accepted,true);
 }
 for(const captive of captives){
  const result=g.guardPrisoner(captive.id,actor);
  assert.ok(result.accepted,result.reason);
 }
 assert.equal(chaseHook.of(g,u),undefined);
 assert.equal(foe.hp>0,true);
 advance(g,65,()=>captives.every(c=>c.prisoner?.phase==='custody'));
 assert.equal(g.tribe(0).spears,0);
 const raw=encodeGame(g);validateGameSnapshotForWrite(raw);g=decodeGame(raw);
 ground(g);g.dayPhase=()=>.5;
 const lookup=id=>g.state.units.find(p=>p.id===id);
 u=lookup(actor);
 const [first,last]=captives.map(c=>lookup(c.id));
 const replacement=lookup(guard.id);
 assert.ok(replacement&&!replacement.militia);
 assert.equal(presentPrisonerGuard(g,first)?.id,actor);
 assert.equal(presentPrisonerGuard(g,last)?.id,actor);
 const retreating=lookup(foe.id);
 if(retreating)retreating.hp=0;
 g.clearSelect();g.selectEntity(replacement);g.issueMove(last.x+3,last.z+2);g.clearSelect();
 advance(g,70,()=>Math.hypot(replacement.x-last.x,replacement.z-last.z)<8);
 const transferred=g.guardPrisoner(last.id,replacement.id);
 assert.ok(transferred.accepted,transferred.reason+' '+JSON.stringify({order:replacement.order,emergency:replacement.emergency,escort:replacement.escortId,job:replacement.job}));
 assert.equal(u.escortId,undefined);
 run(g,50);
 assert.equal(presentPrisonerGuard(g,first)?.id,actor,'a second live assignment still owns the guard');
 assert.equal(u.militia,true);
 assert.equal(u.reserve,undefined);
 assert.equal(g.tribe(0).spears,0);
 const returns=[];
 g.observeDefenseKit=(action,p,store)=>{if(action==='return'&&p.id===actor)return()=>returns.push(store.id);};
 assert.equal(releasePrisoner(g,first.id),true);
 const receipt=()=>g.state.simulationEvents?.recent.find(e=>e.actorId===actor&&e.kind==='cargo_delivered'&&e.resource==='wood');
 try{advance(g,200,receipt);}catch(error){
  error.message+=' '+JSON.stringify({order:u.order,job:u.job,jobLock:u.jobLock,called:u.called,militia:u.militia,reserve:u.reserve?.type,stock:g.tribe(0).spears,reason:u.workReason,tree:g.state.trees[0],food:g.tribe(0).food,home:u.homeHall,x:u.x,z:u.z,wood:g.tribe(0).wood,carry:u.carry,events:g.state.simulationEvents?.recent.filter(e=>e.actorId===actor),connected:g.workBoard.connected(g,u.x,u.z,13,48)});
  throw error;
 }
 assert.equal(receipt().storeId,hall.id);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 assert.equal(u.type,'worker');assert.equal(u.militia,false);
 assert.equal(u.reserve,undefined);
 assert.equal(g.tribe(0).spears,1);
 assert.deepEqual(returns,[hall.id]);
 assert.equal(replacement.type,'spearman');assert.equal(replacement.militia,false);
 assert.equal(presentPrisonerGuard(g,last)?.id,replacement.id);
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('pursuit custody',JSON.stringify({actor,wood:receipt().amount,store:receipt().storeId,returns,spears:g.tribe(0).spears,guard:replacement.id,remaining:last.id}));
});

function outerPursuit(){
 const {g,hall,people:[u]}=town(0,2,1);
 g.state.raidWar=1;g.tribe(3).alive=true;
 Object.assign(g.tribe(0),{spears:1,blades:0,bows:0,wood:0});
 g.state.trees=[{id:g.id(),kind:'tree',x:13,z:48,y:4,amount:38,maxAmt:38,regenT:0,rich:1,scale:1,felledAt:g.state.time}];
 ground(g);g.dayPhase=()=>.5;
 g.clearSelect();g.selectEntity(u);g.assignJob('wood');
 assert.equal(g.callToArms(),1);g.clearSelect();
 assert.equal(g.tribe(0).spears,0);
 Object.assign(u,{x:hall.x+47,z:hall.z+8});g.invalidateRoute(u);
 const foe=g.spawnUnit('spearman',hall.x+72,hall.z+8,3);
 assert.equal(withdrawFighters(g,[foe],'order',{x:hall.x+155,z:hall.z+8}),1);
 advance(g,18,()=>Math.hypot(foe.x-hall.x,foe.z-hall.z)>75&&chaseHook.of(g,u)===foe.id&&tooFarToChase(g,u,foe));
 assert.equal(u.emergency,undefined);
 assert.equal(u.order,'attack');
 return {g,hall,u,foe};
}

test('a foot pursuit beyond the village radius survives Continue and returns the finite loan on stand-down',()=>{
 const {g,hall,u,foe}=outerPursuit();
 const snapshot=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(snapshot);
 const invalid=structuredClone(snapshot);
 invalid.state.units.find(o=>o.id===u.id).pursuit.since=g.state.time+10;
 assert.throws(()=>validateGameSnapshotForWrite(invalid),/invalid pursuit/);
 const resumed=decodeGame(snapshot);ground(resumed);resumed.dayPhase=()=>.5;
 const actor=resumed.state.units.find(o=>o.id===u.id);
 const opponent=resumed.state.units.find(o=>o.id===foe.id);
 assert.equal(actor.target?.id,foe.id);
 assert.deepEqual(actor.pursuit,snapshot.state.units.find(o=>o.id===u.id).pursuit);
 const point={x:actor.x,z:actor.z};
 const checkpoint={radius:Math.hypot(foe.x-hall.x,foe.z-hall.z),gap:Math.hypot(u.x-foe.x,u.z-foe.z),time:g.state.time};
 run(g,.35);run(resumed,.35);
 assert.deepEqual(resumed.simulationErrors,[]);
 console.log('outer pursuit Continue',JSON.stringify({...checkpoint,live:chaseHook.of(g,u),loaded:chaseHook.of(resumed,actor),liveOrder:u.order,loadedOrder:actor.order}));
 assert.equal(chaseHook.of(g,u),foe.id);
 assert.equal(chaseHook.of(resumed,actor),opponent.id);
 assert.ok(Math.hypot(actor.x-point.x,actor.z-point.z)>0);
 assert.equal(actor.called?.job,'wood');
 resumed.standDown();
 resumed.clearSelect();resumed.selectEntity(actor);resumed.assignJob('wood');resumed.clearSelect();
 const returns=[];
 resumed.observeDefenseKit=(action,p,store)=>{if(action==='return'&&p.id===actor.id)return()=>returns.push(store.id);};
 const receipt=()=>resumed.state.simulationEvents?.recent.find(e=>e.actorId===actor.id&&e.kind==='cargo_delivered'&&e.resource==='wood');
 advance(resumed,220,receipt);
 assert.equal(receipt().storeId,hall.id);
 assert.equal(resumed.tribe(0).spears,1);
 assert.deepEqual(returns,[hall.id]);
 assert.equal(actor.jobLock,true);
 assert.equal(actor.type,'worker');
 assert.equal(chaseHook.of(resumed,actor),undefined);
 validateGameSnapshotForWrite(encodeGame(resumed));
 console.log('outer pursuit return',JSON.stringify({wood:receipt().amount,returns}));
});

test('a legacy attack and a newer same-target Attack do not inherit pursuit ownership',()=>{
 const {g,u,foe}=outerPursuit();
 const legacy=JSON.parse(JSON.stringify(encodeGame(g)));
 delete legacy.state.units.find(p=>p.id===u.id).pursuit;
 validateGameSnapshotForWrite(legacy);
 const legacyGame=decodeGame(legacy);ground(legacyGame);
 const legacyActor=legacyGame.state.units.find(p=>p.id===u.id);
 run(legacyGame,.35);
 assert.equal(chaseHook.of(legacyGame,legacyActor),undefined);

 const result=applyEngineCommand(g,{kind:'attack',unitIds:[u.id],targetId:foe.id,targetKind:'unit'});
 assert.ok(result.accepted,result.reason);
 assert.equal(u.target?.id,foe.id);
 assert.equal(u.pursuit,undefined);
 const commanded=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSnapshotForWrite(commanded);
 const reloaded=decodeGame(commanded);ground(reloaded);
 const actor=reloaded.state.units.find(p=>p.id===u.id);
 assert.equal(actor.target?.id,foe.id);
 run(reloaded,.35);
 assert.equal(chaseHook.of(reloaded,actor),undefined);
});
