import {prepareFiniteRaid} from './finite-raid-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {withdrawingRaider} from '../src/game/demobilization.ts';
import {Game} from '../src/game/sim.ts';
import {emergencyResponse} from '../src/game/settlement.ts';
import {WEAPONS,beginWeaponWork} from '../src/game/warfare.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {droppedParcels} from '../src/game/stolenCargo.ts';
import {createHash} from 'node:crypto';
import {treeApproach} from '../src/game/treeApproach.ts';

// Match the fixed stream used by the successful before/after regression control.
// Keep it local to each scenario, including the async dynamic-import case.
function seededScenario(fn){return async(...args)=>{
 const previous=Math.random;let state=123456;
 Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 try{return await fn(...args);}finally{Math.random=previous;}
};}

function fixture(){
 const g=new Game();g.reset(123456,2);g.enterIsland();g.world.heights.fill(4);
 g.state.units=[];g.state.buildings=[g.makeBld('townhall',0,38,0)];
 for(const key of ['trees','forage','stones','copper','iron','fish','wildlife'])g.state[key]=[];
 g.state.encounter=undefined;g.state.contacts=[];g.state.weather='clear';g.state.weatherT=10000;g.state.conflict='quiet';g.state.paused=false;g.vision.fill(2);
 g.dayPhase=()=>.5;g.rebuildWalk();
 Object.assign(g.tribe(0),{food:150,wood:0,stone:20,spears:5,bows:0});
 const node=(kind,x)=>({id:g.id(),kind,x,z:48,y:4,amount:500,maxAmt:500,regenT:0,rich:1,scale:1});
 g.state.trees=[node('tree',15),node('tree',22)];g.state.forage=[node('forage',-15),node('forage',-22)];
 return g;
}
function worker(g,x=10){return g.spawnUnit('worker',x,48,0);}
function run(g,seconds){for(let i=0;i<seconds*10;i++)g.step(.1);}

test('village priorities respect direct jobs until released and reassign free workers without crowding',seededScenario(()=>{
 const g=fixture(),people=[worker(g),worker(g,11),worker(g,12),worker(g,13)];
 for(const [i,u] of people.entries())Object.assign(u,{order:'gather',node:g.state.trees[i%2],job:'wood',jobLock:true,workCheckAt:9999,stuckT:10,blockedTask:g.state.forage[0].id,retryWorkAt:9999});
 g.setLaborPriority('food');
 assert.ok(people.every((u,i)=>u.jobLock&&u.job==='wood'&&u.node===g.state.trees[i%2]));
 for(const u of people)u.selected=true;
 g.assignJob('auto');
 g.clearSelect();
 g.setLaborPriority('food');
 assert.ok(people.every(u=>u.job==='food'&&u.order==='gather'));
 assert.ok(people.every(u=>!u.jobLock&&u.stuckT===0&&!u.selected));
 for(const node of g.state.forage)assert.equal(people.filter(u=>u.node===node).length,2);
 // Non-emergency timber focus keeps some gatherers on their current trip.
 g.setLaborPriority('wood');
 const cutters=people.filter(u=>u.job==='wood'&&u.order==='gather');
 assert.ok(cutters.length>0&&cutters.length<people.length);
 assert.ok(people.every(u=>u.order==='gather'&&(u.job==='wood'?g.state.trees:g.state.forage).includes(u.node)));
 for(const node of [...g.state.trees,...g.state.forage])assert.ok(people.filter(u=>u.node===node).length<=2);
 run(g,180);assert.ok(g.tribe(0).wood>0,'one priority change produces delivered timber');
 g.setLaborPriority('food');const before=g.state.forage.reduce((n,p)=>n+p.amount,0);run(g,90);
 assert.ok(g.state.forage.reduce((n,p)=>n+p.amount,0)<before,'workers deliver old cargo then gather the new resource');
}));

test('paused crafting and recalled residents rejoin priorities without losing paid work or cargo',seededScenario(()=>{
 const g=fixture(),u=worker(g),v=worker(g,12);
 u.weaponWork={kind:'spear',progress:9,duration:72,workplace:g.state.buildings[0].id,paused:true};u.order='hold';
 Object.assign(v,{recalled:true,stationOnArrival:true,order:'move',carry:5,carryType:'wood'});
 g.setLaborPriority('food');assert.equal(u.job,'food');assert.equal(u.weaponWork.progress,9);assert.equal(u.weaponWork.paused,true);assert.equal(v.stationOnArrival,false);
 run(g,40);assert.equal(v.recalled,undefined);assert.notEqual(v.order,'hold');assert.equal(g.tribe(0).wood,5);assert.equal(u.weaponWork.progress,9);
 const restored=decodeGame(encodeGame(g));assert.equal(restored.state.units.find(p=>p.id===u.id).weaponWork.progress,9);
}));

function attackingRaider(g,x){
 const e=g.spawnUnit('spearman',x,48,3);
 e.hp=e.maxHp*.5;
 e.order='move';
 e.seaRaid={x:96,z:48,goalX:0,goalZ:38,phase:'raid',thinkAt:0,departAt:g.state.time+480};
 return e;
}
const beaten=e=>e.hp<e.maxHp*.42&&(e.hp<=0||withdrawingRaider(e)&&!e.carry);

test('idle armed civilians answer visible sea attacks on nearby buildings and actually fight',seededScenario(()=>{
 const g=fixture(),u=worker(g,10);u.selected=true;assert.equal(g.callToArms(),1);g.clearSelect();
 const hut=g.makeBld('hut',30,48,0);g.state.buildings.push(hut);g.rebuildWalk();
 const enemy=attackingRaider(g,36);
 const stock=g.tribe(0).spears;assert.equal(u.order,'hold');
 assert.equal(emergencyResponse(g,u,.1),true);assert.equal(u.target,enemy);
 run(g,35);assert.ok(beaten(enemy),JSON.stringify({hp:enemy.hp,phase:enemy.seaRaid?.phase,order:enemy.order}));assert.ok(u.hp>0);
 assert.equal(u.militia,false,'the defender automatically resumes civilian work after the raid');assert.equal(g.tribe(0).spears,stock+1,'the real weapon returns to storage once');
}));

test('loaded civilians defend before delivery then return cargo and emergency equipment exactly once',seededScenario(()=>{
 let g=fixture(),u=worker(g);
 const hall=g.state.buildings[0];
 g.state.autoWorkEnabled=false;
 const p=g.interactionSpot(u,hall);
 Object.assign(u,{x:p.x,z:p.z,order:'return',carry:5,carryType:'wood',job:'wood',jobLock:true});
 let enemy=attackingRaider(g,13);
 const actorId=u.id,enemyId=enemy.id;
 const stock=g.tribe(0).spears;
 const receipts=id=>(g.state.simulationEvents?.recent??[]).filter(e=>e.kind==='cargo_delivered'&&e.actorId===id&&e.resource==='wood');
 const reload=()=>{
  const raw=encodeGame(g);
  validateGameSnapshotForWrite(raw);
  g=decodeGame(raw);
  g.world.heights.fill(4);g.dayPhase=()=>.5;g.rebuildWalk();
  g.state.paused=false;
  u=g.state.units.find(person=>person.id===actorId);
  enemy=g.state.units.find(person=>person.id===enemyId);
 };
 run(g,.1);
 assert.equal(u.emergency?.autoArmed,true);
 assert.equal(u.target,enemy);
 assert.equal(u.carry,5);assert.equal(g.tribe(0).wood,0);
 assert.equal(g.tribe(0).spears,stock-1);
 run(g,1);
 const [bundle]=droppedParcels(g);
 assert.equal(u.carry,0);
 assert.equal(droppedParcels(g).length,1);
 assert.deepEqual([bundle.kind,bundle.amount,bundle.originalOwnerTeam],['wood',5,0]);
 assert.equal(bundle.claimedBy,undefined);
 assert.deepEqual(receipts(actorId),[]);assert.equal(g.tribe(0).wood,0);
 reload();
 assert.equal(droppedParcels(g)[0]?.id,bundle.id);
 assert.equal(u.emergency?.autoArmed,true);
 assert.equal(g.tribe(0).spears,stock-1);
 const until=(seconds,done)=>{
  const end=g.state.time+seconds;
  while(g.state.time<end&&!done()){g.step(.1);assert.deepEqual(g.simulationErrors,[]);}
  assert.ok(done(),JSON.stringify({at:g.state.time,actor:u.id,reason:u.workReason,hp:u.hp,order:u.order,stock:g.tribe(0).spears}));
 };
 until(60,()=>!u.emergency&&!u.militia);
 assert.ok(!enemy||beaten(enemy));
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 assert.equal(g.tribe(0).spears,stock);
 assert.equal(g.state.droppedCargo.ledger.depositedByOwner,0);
 const returnedAt=g.state.time;
 // A healthy available resident can fetch the bundle while its original
 // carrier keeps the locked Wood assignment and recovers from the fight.
 const helper=worker(g,9),helperId=helper.id;
 helper.order='idle';
 until(60,()=>helper.carry===5&&helper.cargoRecoveryId===helper.id);
 const pickedAt=g.state.time;
 assert.equal(g.state.droppedCargo.ledger.pickedUp,5);
 assert.equal(g.state.droppedCargo.ledger.depositedByOwner,0);
 reload();
 const carrier=g.state.units.find(person=>person.id===helperId);
 assert.deepEqual([carrier.carry,carrier.carryType], [5,'wood']);
 until(60,()=>receipts(helperId).length>0);
 assert.deepEqual(receipts(helperId).map(e=>[e.amount,e.storeId]),[[5,hall.id]]);
 const [recovered]=receipts(helperId);
 assert.equal(g.state.droppedCargo.ledger.depositedByOwner,5);
 assert.equal(g.tribe(0).wood,5);
 assert.equal(g.tribe(0).spears,stock);
 reload();
 assert.deepEqual(receipts(helperId),[recovered]);
 const extraHelperDeposits=[];
 g.observeUnloading=(unit,store)=>{
  if(unit.id===helperId&&unit.carryType==='wood')extraHelperDeposits.push(store);
 };
 until(180,()=>receipts(actorId).length>0);
 const [fresh]=receipts(actorId);
 assert.ok(fresh.amount>5);
 assert.equal(fresh.storeId,hall.id);
 assert.equal(g.tribe(0).wood,5+fresh.amount);
 run(g,10);
 assert.deepEqual(extraHelperDeposits,[]);
 assert.equal(g.state.droppedCargo.ledger.depositedByOwner,5);
 assert.equal(g.tribe(0).spears,stock);
 console.log('loaded defender timber',JSON.stringify({actorId,helperId,returnedAt,pickedAt,
  depositedAt:recovered.timeSeconds,freshAt:fresh.timeSeconds,fresh:fresh.amount,stock}));
}));

test('alarm does not reveal unseen invaders or recall a distant armed expedition',seededScenario(()=>{
 const g=fixture(),u=worker(g);u.selected=true;g.callToArms();const foe=g.spawnUnit('spearman',30,48,3);g.vision.fill(0);
 assert.equal(emergencyResponse(g,u,.1),false);assert.equal(u.emergency,undefined);
 g.vision.fill(2);u.x=150;assert.equal(emergencyResponse(g,u,.1),false);
 u.x=10;u.order='attackmove';u.tx=100;assert.equal(emergencyResponse(g,u,.1),false,'explicit attack orders retain control');
}));

test('a hidden camp guard cannot keep militia on alarm after contact breaks',seededScenario(()=>{
 const g=fixture(),u=worker(g);
 u.selected=true;assert.equal(g.callToArms(),1);g.clearSelect();
 const foe=g.spawnUnit('spearman',36,48,3);
 foe.order='hold';
 assert.ok(emergencyResponse(g,u,.1));
 assert.equal(u.target,foe);
 g.vision.fill(1); // remembered terrain, outside current sight
 g.state.time+=11;
 assert.equal(emergencyResponse(g,u,.1),false);
 assert.equal(u.emergency,undefined);
 assert.equal(u.target,null);
 assert.equal(u.demobilizing,true);
 assert.equal(u.recalled,true);
}));

test('an unseen nearby guard does not mask a visible raider',seededScenario(()=>{
 const g=fixture(),u=worker(g);
 u.selected=true;assert.equal(g.callToArms(),1);g.clearSelect();
 const hidden=g.spawnUnit('spearman',35,48,3),visible=g.spawnUnit('spearman',39,48,3);
 hidden.order=visible.order='hold';
 g.visibleAt=(x,z)=>x===visible.x&&z===visible.z;
 assert.ok(emergencyResponse(g,u,.1));
 assert.equal(u.target?.id,visible.id);
 assert.equal(u.order,'attack');
}));

test('raiders remain combat targets even when a legacy faction hostile flag is false',seededScenario(()=>{
 const g=fixture(),u=g.spawnUnit('spearman',10,48,0),foe=g.spawnUnit('spearman',12,48,3);g.tribe(3).hostile=false;u.order='idle';
 g.combatAI(u,.1);assert.equal(u.target,foe);assert.equal(u.order,'attack');
}));

test('new villages have five spears and two bows; cheaper recipes still spend real materials',seededScenario(()=>{
 const fresh=new Game();fresh.reset(123456,2);fresh.enterIsland();assert.equal(fresh.tribe(0).spears,5);assert.equal(fresh.tribe(0).bows,2);
 const g=fixture();worker(g);Object.assign(g.tribe(0),{wood:2,stone:1});const stock=g.tribe(0).spears;
 assert.equal(beginWeaponWork(g,'spear'),true);assert.equal(g.tribe(0).wood,0);assert.equal(g.tribe(0).stone,0);assert.equal(g.tribe(0).spears,stock);assert.equal(WEAPONS.bow.wood,3);
}));

test('first sight of hostile raiders warns without pausing combat or opening a trade greeting',seededScenario(async()=>{
 const {tickEncounters}=await import('../src/game/encounters.ts');const g=fixture(),u=worker(g);g.spawnUnit('spearman',u.x+5,u.z,3);
 tickEncounters(g);assert.equal(g.state.paused,false);assert.equal(g.state.encounter,undefined);assert.ok(g.state.contacts.includes(3));
}));

test('new village civilians repel a finite camp raid in the real simulation on two landscapes',seededScenario(()=>{
 for(const seed of [123456,98765]){
  const g=new Game();g.reset(seed,2);g.enterIsland();g.state.conflict='quiet';g.state.paused=false;
  g.state.units=g.state.units.filter(u=>u.team===0);const people=g.state.units.map(u=>u.id);
  prepareFiniteRaid(g);const random=Math.random;try{Math.random=()=>.2;g.spawnRaid();}finally{Math.random=random;}
  const raiders=g.state.units.filter(u=>u.team===3&&u.seaRaid);assert.equal(raiders.length,3,'since 3f70afe5 a raid party is never smaller than three');
  const repelled=new Set(),initialHP=raiders.map(u=>u.hp);
  for(let i=0;i<4000&&raiders.some(u=>u.hp>0&&!repelled.has(u.id))&&!g.state.paused;i++){
   g.step(.2);
   for(const u of raiders)if(u.seaRaid?.phase==='retreat'&&!u.carry&&u.order!=='attack'&&u.order!=='attackmove')repelled.add(u.id);
  }
  assert.equal(g.state.paused,false,`seed ${seed}: no greeting freezes a raid`);
  assert.ok(raiders.some((u,i)=>u.hp<initialHP[i]),'defenders engaged the invading party '+seed+' '+JSON.stringify(raiders.map(u=>[u.hp,u.seaRaid?.phase,u.seaRaid?.plan?.reason,u.workReason])));
  assert.ok(raiders.every(u=>u.hp<=0||repelled.has(u.id)),`seed ${seed}: raiders must fall or withdraw empty-handed; `+JSON.stringify(raiders.map(u=>({x:u.x,z:u.z,hp:u.hp,order:u.order,phase:u.seaRaid?.phase,carry:u.carry,stuck:u.stuckT}))));
  assert.ok(g.state.units.some(u=>people.includes(u.id)&&u.hp>0),'village survives the scout');
 }
}));

test('timber focus reaches known distant forests without crowding or revealing hidden trees',seededScenario(()=>{
 const g=fixture();g.state.trees.forEach((n,i)=>n.x=150+i*12);
 const people=[worker(g),worker(g,11),worker(g,12),worker(g,13)];
 g.setLaborPriority('wood');
 assert.ok(people.every(u=>u.order==='gather'&&u.node?.kind==='tree'));
 assert.equal(people.filter(u=>u.node===g.state.trees[0]).length,2);
 assert.equal(people.filter(u=>u.node===g.state.trees[1]).length,2);
 run(g,180);assert.ok(g.tribe(0).wood>0,'distant timber is physically delivered, not merely assigned');
 const unseen=fixture();unseen.state.trees.forEach(n=>n.x=160);unseen.vision.fill(0);const u=worker(unseen);
 unseen.setLaborPriority('wood');assert.notEqual(u.order,'gather');
}));

for(const seed of [1,42,123456])test(`distant timber reaches its camp after strict Continue on generated terrain ${seed}`,seededScenario(()=>{
 let g=new Game();
 g.reset(seed,14,{size:1040,layout:'pangaea',flowFieldVersion:1});g.enterIsland();
 const camp={...g.campOf(0)};
 const terrain=()=>createHash('sha256').update(Buffer.from(g.world.heights.buffer)).digest('hex');
 const nativeTerrain=terrain();
 const crew=g.state.units.filter(u=>u.team===0&&u.type==='worker').slice(0,4);
 assert.equal(crew.length,4);
 g.state.units=crew;g.state.wildlife=[];
 Object.assign(g.state,{autoWorkEnabled:true,weather:'clear',weatherT:10000,visitorTimer:900,
  raidT:10000,birthT:10000,calamityT:10000,conflict:'quiet',paused:false,encounter:undefined});
 for(const team of g.state.tribes)team.thinkT=10000;
 Object.assign(g.tribe(0),{food:3000,foodLots:{provisions:3000},wood:0,spears:0,bows:0});
 g.tribe(0).survival.waterLiters=100;
 g.dayPhase=()=>.5;g.rebuildWalk();
 for(const u of crew){delete u.maturesAt;u.order='idle';}
 const metres=tree=>Math.hypot(tree.x-camp.x,tree.z-camp.z);
 const reachable=g.state.trees.filter(tree=>metres(tree)>105&&metres(tree)<125&&tree.amount>40&&
  crew.every(u=>g.workBoard.connected(g,u.x,u.z,tree.x,tree.z)&&treeApproach(g,u,tree,2.55)));
 reachable.sort((a,b)=>metres(a)-metres(b));
 const first=reachable[0],second=first&&reachable.find(tree=>Math.hypot(tree.x-first.x,tree.z-first.z)>8);
 assert.ok(first&&second,'two actual distant stands have routes on unchanged generated terrain');
 g.state.trees=[first,second];g.rebuildWalk();
 for(const tree of [camp,first,second]){
  const cell=value=>Math.floor((value/g.world.size+.5)*g.fowW);
  g.vision[cell(tree.z)*g.fowW+cell(tree.x)]=1;
 }
 g.setLaborPriority('wood');
 assert.ok(crew.every(u=>u.order==='gather'&&u.node?.kind==='tree'));
 for(const tree of [first,second])assert.equal(crew.filter(u=>u.node===tree).length,2);
 const firstCut=new Map(),crewIds=new Set(crew.map(u=>u.id));
 g.observeGatheredLoad=u=>{
  if(crewIds.has(u.id)&&u.carryType==='wood'&&u.carry>0&&!firstCut.has(u.id))firstCut.set(u.id,g.state.time);
 };
 const until=(limit,done)=>{
  while(g.state.time<limit&&!done()){g.step(.1);assert.deepEqual(g.simulationErrors,[]);}
  assert.ok(done(),JSON.stringify({seed,time:g.state.time,crew:g.state.units.filter(u=>crewIds.has(u.id)).map(u=>[u.id,u.order,u.carry,u.workReason])}));
 };
 const retiring=()=>g.state.units.find(u=>crewIds.has(u.id)&&u.order==='return'&&u.carryType==='wood'&&u.carry>0);
 until(165,()=>!!retiring());
 const carrier=retiring(),amount=carrier.carry,departedAt=g.state.time;
 assert.ok(firstCut.get(carrier.id)<departedAt);
 assert.ok(Math.hypot(carrier.x-camp.x,carrier.z-camp.z)>80);
 const raw=encodeGame(g);validateGameSnapshotForWrite(raw);
 g=decodeGame(raw);g.state.paused=false;g.dayPhase=()=>.5;
 assert.equal(terrain(),nativeTerrain);
 const restored=g.state.units.find(u=>u.id===carrier.id);
 assert.deepEqual([restored.order,restored.carry,restored.carryType],['return',amount,'wood']);
 const deposits=new Map();
 g.observeUnloading=(u,drop)=>{
  if(!crewIds.has(u.id)||u.carryType!=='wood'||deposits.has(u.id))return;
  assert.equal(drop.team,0);
  assert.ok(Math.hypot(u.x-drop.x,u.z-drop.z)<5);
  deposits.set(u.id,{at:g.state.time,amount:u.carry});
 };
 until(235,()=>deposits.has(carrier.id)&&deposits.size>=2);
 assert.equal(deposits.get(carrier.id).amount,amount);
 assert.ok(g.state.simulationEvents.totals['cargo_delivered:0:wood']>=amount);
 assert.ok(g.tribe(0).wood>0);
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('generated timber receipt',JSON.stringify({seed,distances:[metres(first),metres(second)],
  firstCut:firstCut.get(carrier.id),departedAt,firstCarrier:carrier.id,deposits:[...deposits],stock:g.tribe(0).wood}));
}));


test('a distant finite camp dispatch sends no banner or horn',seededScenario(()=>{
 const g=new Game();g.reset(123456,2);g.enterIsland();
 prepareFiniteRaid(g);const banners=[],sounds=[];
 g.banner=message=>banners.push(message);
 g.onSfx=sound=>sounds.push(sound);
 g.spawnRaid();
 assert.ok(g.state.units.some(u=>u.team===3&&u.seaRaid));
 assert.deepEqual(banners,[]);
 assert.ok(!sounds.includes('horn'));
}));
