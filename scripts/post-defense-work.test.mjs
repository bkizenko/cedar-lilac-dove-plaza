import test from 'node:test';
import assert from 'node:assert/strict';
import {withdrawingRaider} from '../src/game/demobilization.ts';
import {Game} from '../src/game/sim.ts';
import {UNITS} from '../src/game/constants.ts';
import {DEFENSE_RULES,callVillageDefense,soundDefenseHorn} from '../src/game/defense.ts';
import {reachedSupplyDrop,supplyApproach} from '../src/game/campAnchor.ts';
import {village} from './one-auto-world.mjs';
import {enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
import {assignGuardDuty,dutyOf} from '../src/game/guardDuty.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {initializeSurvival,waterDropFor} from '../src/game/survivalNeeds.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {acceptPrisonerSurrender,presentPrisonerGuard,releasePrisoner} from '../src/game/captivity.ts';
import {CAPTIVE_DEALINGS_RULES,custodySeconds,integrateCaptive} from '../src/game/captiveDealings.ts';
import {CALLED_RULES,tickCalledUp} from '../src/game/calledUp.ts';
import {createRaidPlan} from '../src/game/raidIntent.ts';
import {passiveRaidScout,peacefulVisit} from '../src/game/defenseVisitors.ts';

function scenario(name,fn){test(name,()=>{const old=Math.random;let seed=74451;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};try{fn();}finally{Math.random=old;}});}
function fixture(auto=false){
 const g=new Game();g.reset(123456,2);g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;
 g.state.units=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.buildings=[g.makeBld('townhall',0,30,0)];const hall=g.state.buildings[0];
 for(const k of ['trees','forage','stones','copper','iron','fish','wildlife'])g.state[k]=[];
 Object.assign(g.state,{autoWorkEnabled:auto,fullAutonomy:false,weather:'clear',weatherT:10000,visitorTimer:900,raidT:10000,birthT:10000,calamityT:10000,conflict:'quiet',paused:false,contacts:[],encounter:undefined});
 for(const t of g.state.tribes)t.thinkT=10000;
 Object.assign(g.tribe(0),{food:1000,foodLots:{provisions:1000},wood:0,stone:0,spears:1,bows:0,blades:0});if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=100;
 g.vision.fill(2);g.dayPhase=()=>.5;g.rebuildWalk();
 const tree={id:g.id(),kind:'tree',x:15,z:38,y:4,amount:500,maxAmt:500,regenT:0,rich:1,scale:1};g.state.trees=[tree];
 const u=g.spawnUnit('worker',0,36,0);u.y=4;u.homeHall=hall.id;u.order='hold';g.clearSelect();g.selectEntity(u);
 return {g,u,hall,tree};
}
function step(g,seconds,done=()=>false){const end=g.state.time+seconds;while(g.state.time<end&&!done()){g.step(.1);assert.deepEqual(g.simulationErrors,[]);if(g.state.ended||g.state.paused)break;}return done();}
function info(g,u){return JSON.stringify({t:g.state.time,type:u.type,militia:u.militia,hunt:u.huntOnly,job:u.job,lock:u.jobLock,order:u.order,emergency:u.emergency,demob:u.demobilizing,x:u.x,z:u.z,hp:u.hp,carry:u.carry,wood:g.tribe(u.team).wood,spears:g.tribe(u.team).spears,reason:u.workReason});}
// A lone defender faces an already hurt raider who can still fight.
// Require a fresh hit and a real withdrawal or death before testing work.
function raider(g,x=10,z=36){
 const e=g.spawnUnit('spearman',x,z,3);e.y=4;e.hp=e.maxHp*.44;e.order='move';
 e.seaRaid={x:96,z,goalX:0,goalZ:30,phase:'raid',thinkAt:0,departAt:g.state.time+480};
 g.updateVision();return e;
}
const repelled=e=>e.hp<e.maxHp*.42&&(e.hp<=0||withdrawingRaider(e));

for(const [source,alarm] of [['stock','horn'],['reserve','horn'],['reserve','direct hit']])scenario(`alarm near call expiry keeps ${source} weapon custody after ${alarm} and Continue`,()=>{
 const {g:opening,u:resident,hall}=fixture();
 if(source==='reserve'){
  assert.equal(opening.callToArms(),1);
  assert.equal(applyEngineCommand(opening,{kind:'soldier-life',order:'stand-down',unitIds:[resident.id]}).accepted,true);
  assert.ok(resident.reserve);assert.equal(opening.tribe(0).spears,0);
 }
 opening.assignJob('food');
 const berries={id:opening.id(),kind:'forage',x:9,z:43,y:4,amount:80,maxAmt:80,regenT:0,rich:1,scale:1};
 opening.state.forage=[berries];opening.workBoard.reset();
 assert.equal(opening.callToArms(),1);
 assert.equal(resident.called?.foodRole,true);assert.equal(opening.tribe(0).spears,0);
 opening.clearSelect();
 step(opening,CALLED_RULES.waitSeconds-1);
 assert.ok(resident.called&&resident.militia,info(opening,resident));
 const launch=g=>{
  const snapshot=encodeGame(g);validateGameSnapshotForWrite(snapshot);
  const continued=decodeGame(snapshot);continued.state.paused=false;
  continued.world.heights.fill(4);continued.world.rivers=[];continued.world.features=[];continued.dayPhase=()=>.5;continued.rebuildWalk();
  return continued;
 };
 delete opening.state.fullAutonomy;
 const alerted=launch(opening);
 const before=alerted.state.units.find(person=>person.id===resident.id);
 const enemy=raider(alerted,before.x+6,before.z);
 enemy.order='attack';enemy.target=before;
 if(alarm==='horn')soundDefenseHorn(alerted,hall.id);
 else alerted.applyCombatDamage(enemy.team,before,2,enemy.id);
 assert.ok(before.emergency);assert.equal(before.target,enemy);
 const g=launch(alerted);
 const u=g.state.units.find(person=>person.id===resident.id);
 const attacker=g.state.units.find(person=>person.id===enemy.id);
 assert.equal(u.target,attacker);assert.equal(u.militia,true);assert.equal(g.tribe(0).spears,0);
 const returned=[];
 g.observeDefenseKit=(action,actor,store)=>()=>{if(action==='return'&&actor.id===u.id)returned.push({id:store.id,time:g.state.time});};
 assert.ok(step(g,40,()=>repelled(attacker)),info(g,u));
 assert.deepEqual(returned,[]);assert.equal(g.tribe(0).spears,0);
 const receipt=()=>g.state.simulationEvents?.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='food');
 assert.ok(step(g,175,()=>!!receipt()),info(g,u));
 assert.equal(receipt().storeId,hall.id);assert.ok(receipt().amount>0);
 assert.equal(u.job,'food');assert.equal(u.jobLock,true);assert.equal(u.foodRole,true);
 if(source==='stock'){
  assert.equal(g.tribe(0).spears,1,`the loan must reach the hall; reserve=${u.reserve?.type}`);
  assert.equal(u.reserve,undefined);
  assert.equal(returned.length,1);assert.equal(returned[0].id,hall.id);assert.ok(returned[0].time<receipt().timeSeconds);
 }else{
  assert.equal(g.tribe(0).spears,0);assert.equal(u.reserve?.type,'spearman');assert.deepEqual(returned,[]);
 }
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('alarm near call expiry',JSON.stringify({source,alarm,foodAt:receipt().timeSeconds,food:receipt().amount,spears:g.tribe(0).spears,returned}));
});

scenario('a visible withdrawing raider does not hold the quiet caller away from delivered timber through Continue',()=>{
 const {g:opening,u:resident,hall}=fixture();
 opening.assignJob('wood');assert.equal(opening.callToArms(),1);opening.clearSelect();
 opening.revealMap=true;
 step(opening,16);
 assert.equal(resident.order,'hold');assert.ok(resident.called?.told);assert.equal(resident.emergency,undefined);
 const enemy=raider(opening,resident.x,resident.z+67);
 enemy.speed=.035;
 enemy.seaRaid.x=enemy.x;enemy.seaRaid.z=enemy.z+100;
 enemy.seaRaid.departAt=opening.state.time;
 assert.ok(step(opening,3,()=>withdrawingRaider(enemy)),info(opening,resident));
 assert.ok(enemy.hp>0);assert.equal(enemy.order,'move');assert.equal(enemy.target,null);
 delete opening.state.fullAutonomy;
 const save=encodeGame(opening);validateGameSnapshotForWrite(save);
 const g=decodeGame(save);
 g.state.paused=false;g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.dayPhase=()=>.5;g.revealMap=true;g.rebuildWalk();g.updateVision();
 const u=g.state.units.find(person=>person.id===resident.id),runner=g.state.units.find(person=>person.id===enemy.id);
 const distance=()=>Math.hypot(u.x-runner.x,u.z-runner.z);
 assert.ok(withdrawingRaider(runner)&&g.visibleAt(runner.x,runner.z)&&distance()<CALLED_RULES.foeMeters);
 const started=g.state.time;
 const receipt=()=>g.state.simulationEvents?.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.ok(step(g,CALLED_RULES.waitSeconds+12,()=>!u.militia),
  JSON.stringify({order:u.order,reason:u.workReason,since:u.called?.since,now:g.state.time,dist:distance(),withdrawing:withdrawingRaider(runner)}));
 const releasedAt=g.state.time;
 assert.ok(withdrawingRaider(runner)&&runner.hp>0&&g.visibleAt(runner.x,runner.z)&&distance()<CALLED_RULES.foeMeters);
 assert.ok(step(g,155,()=>!!receipt()),info(g,u));
 assert.equal(receipt().storeId,hall.id);assert.ok(receipt().amount>0);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);assert.equal(u.called,undefined);
 assert.equal(g.tribe(0).spears,0);assert.equal(u.reserve?.type,'spearman');
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('withdrawal quiet review',JSON.stringify({actor:u.id,raider:runner.id,hall:hall.id,started,releasedAt,wood:receipt().amount,deliveredAt:receipt().timeSeconds}));
});

for(const kind of ['scout','caravan'])scenario(`quiet callers resume timber beside a passive ${kind} after Continue and still wait for its attack`,()=>{
 const {g:opening,u:resident,hall}=fixture();
 opening.assignJob('wood');assert.equal(opening.callToArms(),1);opening.clearSelect();
 opening.revealMap=true;step(opening,16);
 assert.equal(resident.order,'hold');assert.ok(resident.called?.told);
 const x=resident.x,z=resident.z+67;
 const contact=kind==='scout'?raider(opening,x,z):opening.spawnUnit('spearman',x,z,1);
 if(kind==='scout'){
  const plan=createRaidPlan(opening,opening.id(),1,1,contact.id);
  assert.equal(plan.intent,'scout');
  Object.assign(contact.seaRaid,{x,z:z+100,goalX:x,goalZ:z-15,plan});
 }else{
  opening.tribe(1).alive=true;opening.makeHostile(1);
  Object.assign(contact,{militia:true,caravanArmed:true,carry:2,carryType:'wood',visit:{phase:'return',wait:0}});
 }
 delete contact.maturesAt;
 contact.y=4;contact.speed=.035;contact.order='move';contact.target=null;
 delete opening.state.fullAutonomy;
 const save=encodeGame(opening);validateGameSnapshotForWrite(save);
 const g=decodeGame(save);
 g.state.paused=false;g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.dayPhase=()=>.5;g.revealMap=true;g.rebuildWalk();g.updateVision();
 const u=g.state.units.find(person=>person.id===resident.id),v=g.state.units.find(person=>person.id===contact.id);
 const passive=()=>kind==='scout'?passiveRaidScout(v):peacefulVisit(g,v,0);
 assert.ok(g.isFoe(0,v.team)&&g.visibleAt(v.x,v.z)&&passive());
 assert.ok(Math.hypot(u.x-v.x,u.z-v.z)<CALLED_RULES.foeMeters);
 g.state.time=u.called.since+CALLED_RULES.waitSeconds+1;
 const attackedAt=g.state.time;
 v.order='attackmove';v.target=u;
 assert.equal(passive(),false);
 tickCalledUp(g,()=>0);
 assert.equal(u.militia,true);assert.equal(u.called?.since,attackedAt);assert.equal(g.tribe(0).spears,0);
 g.state.time+=CALLED_RULES.waitSeconds+1;
 v.order='move';v.target=null;
 assert.ok(passive());
 tickCalledUp(g,()=>0);
 assert.equal(u.militia,false,JSON.stringify({kind,actor:u.id,since:u.called?.since,now:g.state.time,order:v.order,dist:Math.hypot(u.x-v.x,u.z-v.z)}));
 const receipt=()=>g.state.simulationEvents?.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.ok(step(g,155,()=>!!receipt()),info(g,u));
 assert.equal(receipt().storeId,hall.id);assert.ok(receipt().amount>0);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);assert.equal(u.reserve?.type,'spearman');assert.equal(g.tribe(0).spears,0);
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('quiet contact review',JSON.stringify({kind,actor:u.id,contact:v.id,hall:hall.id,wood:receipt().amount,deliveredAt:receipt().timeSeconds}));
});

scenario('quiet hall Arm locals is an actual temporary muster and returns the manual wood worker to delivered timber',()=>{
 const {g,u,hall,tree}=fixture();g.assignJob('wood');assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 assert.equal(applyEngineCommand(g,{kind:'arm-town',hall:hall.id,empire:false}).accepted,true);
 assert.ok(step(g,25,()=>u.militia),info(g,u));assert.equal(g.tribe(0).spears,0);const before=tree.amount;
 assert.ok(step(g,125,()=>!u.militia&&!u.emergency&&(u.carry>0||g.tribe(0).wood>0)),info(g,u));
 assert.ok(step(g,125,()=>g.tribe(0).wood>0),info(g,u));
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);assert.equal(g.tribe(0).spears,1);assert.ok(tree.amount<before);
 console.log('quiet local',info(g,u));
});
scenario('temporary worker hunter actually fights a raiding actor, returns weapon, and restores hunting through repeated alarms',()=>{
 const {g,u,hall}=fixture();g.assignJob('hunt');assert.equal(u.huntOnly,true);assert.equal(u.jobLock,true);
 for(let wave=0;wave<2;wave++){
  const e=raider(g);if(wave===1)g.state.raidCampaign={active:true,adults:1,buildings:1,loss:0,people:[u.id],sites:[hall.id]};soundDefenseHorn(g,hall.id);assert.ok(step(g,30,()=>repelled(e)),info(g,u));
  assert.ok(step(g,95,()=>!u.militia&&!u.emergency&&!u.demobilizing),info(g,u));assert.equal(g.tribe(0).spears,1);
  if(wave===1)assert.equal(g.state.raidCampaign.active,false);
  assert.equal(u.job,'food');assert.equal(u.jobLock,true);assert.equal(u.huntOnly,true);console.log('hunter wave',wave+1,info(g,u));
 }
});
scenario('designated patrol remains armed after actual sea campaign ends',()=>{
 const {g,u,hall}=fixture();enableCombatDoctrine(g);g.callToArms();assert.equal(u.militia,true);
 assert.equal(assignGuardDuty(g,u.id,'patrol',u.x,u.z).accepted,true);const e=raider(g);
 g.state.raidCampaign={active:true,adults:1,buildings:1,loss:0,people:[u.id],sites:[hall.id]};soundDefenseHorn(g,hall.id);
 assert.ok(step(g,40,()=>repelled(e)),info(g,u));assert.ok(step(g,90,()=>!g.state.raidCampaign.active&&!u.emergency),info(g,u));
 step(g,15);assert.equal(u.militia,true,info(g,u));assert.equal(dutyOf(g,u)?.kind,'patrol');assert.equal(g.tribe(0).spears,0);
});

scenario('quiet Arm empire temporarily musters two inhabited halls without staying armed in Auto',()=>{
 const {g,u,hall}=fixture(true),second=g.makeBld('townhall',160,30,0);g.state.buildings.push(second);g.rebuildWalk();
 const v=g.spawnUnit('worker',160,36,0);v.homeHall=second.id;v.y=4;v.order='hold';g.tribe(0).spears=2;
 assert.equal(applyEngineCommand(g,{kind:'arm-town',hall:hall.id,empire:true}).accepted,true);
 assert.ok(step(g,30,()=>u.militia&&v.militia),JSON.stringify([info(g,u),info(g,v)]));assert.equal(g.tribe(0).spears,0);
 assert.ok(step(g,100,()=>!u.militia&&!u.emergency&&!v.militia&&!v.emergency),JSON.stringify([info(g,u),info(g,v)]));
 assert.equal(g.tribe(0).spears,2);assert.equal(u.type,'worker');assert.equal(v.type,'worker');
 console.log('two hall quiet muster',info(g,u),info(g,v));
});

function strandedDefender(){
 const {g,u,hall}=fixture();
 g.assignJob('wood');
 assert.equal(applyEngineCommand(g,{kind:'arm-town',hall:hall.id,empire:false}).accepted,true);
 assert.ok(step(g,25,()=>u.militia),info(g,u));
 const barracks=g.makeBld('barracks',28,36,0);
 const store=g.makeBld('warehouse',0,12,0);
 g.state.buildings.push(store,g.makeBld('townhall',-70,30,0),g.makeBld('barracks',12,30,1),barracks);
 // Split the two towns with a flooded channel and lose the near hall and store.
 g.height=x=>x < -20 && x > -42 ? -6 : 4;
 hall.hp=0;store.hp=0;g.rebuildWalk();
 assert.ok(!g.workBoard.connected(g,u.x,u.z,-70,42));
 assert.ok(g.interactionSpot(u,barracks));
 assert.ok(step(g,90,()=>u.demobilizing),info(g,u));
 assert.equal(g.tribe(0).spears,0);
 return {g,u,barracks};
}

scenario('after the local store falls, a stranded defender walks to a friendly barracks to return the spear',()=>{
 const {g,u,barracks}=strandedDefender();
 assert.ok(step(g,40,()=>!u.militia),info(g,u));
 assert.ok(g.buildingWorkReached(u,barracks),info(g,u));
 assert.equal(g.tribe(0).spears,1);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 const rebuilt=g.makeBld('warehouse',0,12,0);
 g.state.buildings.push(rebuilt);g.rebuildWalk();
 assert.ok(step(g,145,()=>g.tribe(0).wood>0),info(g,u));
 assert.equal(g.tribe(0).spears,1);
 console.log('barracks return and timber delivery',info(g,u));
});

scenario('the barracks cannot receive timber and a blocked carrier recovers when a new store opens',()=>{
 const {g,u}=strandedDefender();
 u.carry=7;u.carryType='wood';
 step(g,12);
 assert.equal(u.carry,7);assert.equal(g.tribe(0).wood,0);
 assert.equal(u.militia,true);assert.equal(g.tribe(0).spears,0);
 assert.match(u.workReason,/no reachable/);
 const store=g.makeBld('warehouse',0,12,0);
 g.state.buildings.push(store);g.rebuildWalk();
 assert.ok(step(g,45,()=>!u.militia),info(g,u));
 assert.ok(g.buildingWorkReached(u,store));
 assert.equal(u.carry,0);assert.equal(g.tribe(0).wood,7);
 assert.equal(g.tribe(0).spears,1);assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
});

scenario('a stranded defender carries water to the reachable barracks and returns the same spear after Continue',()=>{
 const {g:opening,u:resident,barracks}=strandedDefender();
 initializeSurvival(opening);opening.tribe(0).survival.waterLiters=100;
 delete opening.state.fullAutonomy;
 resident.waterWork={sourceX:-30,sourceZ:30,bankX:-18,bankZ:30,phase:'returning',progressSeconds:0,liters:5,paused:true};
 const snapshot=encodeGame(opening);validateGameSnapshotForWrite(snapshot);
 const g=decodeGame(snapshot);g.state.paused=false;
 // Continue regenerates the seeded map. Reapply the fixture's authored channel
 // while leaving the restored defender, cargo, buildings and stock intact.
 g.height=opening.height;g.world.rivers=[];g.world.features=[];g.rebuildWalk();
 const u=g.state.units.find(person=>person.id===resident.id),store=g.state.buildings.find(site=>site.id===barracks.id);
 assert.ok(!g.workBoard.connected(g,u.x,u.z,-70,42));
 assert.equal(waterDropFor(g,u)?.drop.id,store.id);
 const delivered=()=>g.tribe(0).survival.waterDeliveredLiters;
 const state=()=>JSON.stringify({unit:JSON.parse(info(g,u)),carriedWater:u.waterWork?.liters,waterDelivered:delivered()});
 assert.ok(step(g,45,()=>!u.militia),state());
 assert.ok(g.buildingWorkReached(u,store),state());
 assert.equal(u.waterWork,undefined);assert.equal(delivered(),5);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);assert.equal(g.tribe(0).spears,1);
 const arrivedAt=g.state.time;
 const rebuilt=g.makeBld('warehouse',0,12,0);g.state.buildings.push(rebuilt);g.rebuildWalk();
 const receipt=()=>g.state.simulationEvents?.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.ok(step(g,165,()=>!!receipt()),state());
 assert.equal(receipt().storeId,rebuilt.id);
 assert.equal(delivered(),5);assert.equal(g.tribe(0).spears,1);
 console.log(JSON.stringify({arrivedAt,water:delivered(),spears:g.tribe(0).spears,wood:receipt().amount,woodAt:receipt().timeSeconds}));
});

scenario('a barracks captured on the walk back never receives the spear',()=>{
 const {g,u,barracks}=strandedDefender();
 assert.ok(step(g,8,()=>u.x>3),info(g,u));
 assert.equal(u.militia,true);
 const foreignStock=g.tribe(1).spears;
 barracks.team=1;
 step(g,10);
 assert.match(u.workReason,/no reachable/);
 assert.equal(g.tribe(1).spears,foreignStock);assert.equal(g.tribe(0).spears,0);
 assert.equal(u.militia,true);
 const replacement=g.makeBld('barracks',0,15,0);
 g.state.buildings.push(replacement);g.rebuildWalk();
 assert.ok(step(g,45,()=>!u.militia),info(g,u));
 assert.ok(g.buildingWorkReached(u,replacement));
 assert.equal(g.tribe(0).spears,1);assert.equal(g.tribe(1).spears,foreignStock);
});

function returningWoodcutter(auto=false){
 const {g,u,hall}=fixture(auto);
 g.assignJob('wood');
 // Intercept beyond the store so a second order can arrive on the walk back.
 const first=raider(g,30);
 g.state.raidCampaign={active:true,adults:1,buildings:1,loss:0,people:[u.id],sites:[hall.id]}; soundDefenseHorn(g,hall.id);
 assert.ok(step(g,60,()=>repelled(first)&&u.demobilizing),info(g,u));
 assert.equal(g.tribe(0).spears,0);
 assert.equal(g.state.raidCampaign.active,false);
 assert.ok(!g.buildingWorkReached(u,hall),info(g,u));
 return {g,u,hall};
}

scenario('a refused fully staffed Iron seam leaves a former defender delivering locked Wood',()=>{
 const {g,u,hall}=returningWoodcutter();
 assert.ok(step(g,90,()=>!u.militia&&u.order==='gather'&&u.node?.kind==='tree'),info(g,u));
 assert.equal(g.tribe(0).spears,1);assert.equal(g.tribe(0).wood,0);
 const tree=u.node;
 g.tribe(0).age=2;
 const ore={id:g.id(),kind:'iron',x:tree.x+8,z:tree.z,y:4,amount:10,maxAmt:10,regenT:0,rich:1,scale:1};
 g.state.iron=[ore];
 for(const offset of [-1,1]){
  const miner=g.spawnUnit('worker',ore.x+offset,ore.z,0);
  delete miner.maturesAt;
  Object.assign(miner,{homeHall:hall.id,job:'iron',jobLock:true,order:'gather',node:ore});
 }
 g.clearSelect();g.selectEntity(u);
 assert.equal(g.issueGather(ore),0);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);assert.equal(u.node,tree);
 delete g.state.fullAutonomy;
 const snapshot=encodeGame(g);validateGameSnapshotForWrite(snapshot);
 const restored=decodeGame(snapshot);restored.state.paused=false;
 restored.world.heights.fill(4);restored.world.rivers=[];restored.world.features=[];restored.dayPhase=()=>.5;restored.rebuildWalk();
 const sameWorker=restored.state.units.find(person=>person.id===u.id);
 const receipt=()=>restored.state.simulationEvents?.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.ok(step(restored,160,()=>!!receipt()),info(restored,sameWorker));
 assert.equal(receipt().storeId,hall.id);assert.equal(restored.tribe(0).spears,1);
 assert.equal(sameWorker.job,'wood');assert.equal(sameWorker.jobLock,true);
 console.log(JSON.stringify({worker:u.id,wood:receipt().amount,spears:restored.tribe(0).spears,store:receipt().storeId}));
});

scenario('a former defender keeps delivering locked Wood when another resident fills the last Iron place',()=>{
 const {g,u,hall}=returningWoodcutter();
 assert.ok(step(g,90,()=>!u.militia&&u.order==='gather'&&u.node?.kind==='tree'),info(g,u));
 assert.equal(g.tribe(0).spears,1);
 const tree=u.node;
 g.tribe(0).age=2;
 const ore={id:g.id(),kind:'iron',x:tree.x+8,z:tree.z,y:4,amount:10,maxAmt:10,regenT:0,rich:1,scale:1};
 g.state.iron=[ore];
 const newcomer=g.spawnUnit('worker',ore.x-1,ore.z,0),miner=g.spawnUnit('worker',ore.x+1,ore.z,0);
 for(const person of [newcomer,miner])delete person.maturesAt;
 Object.assign(miner,{homeHall:hall.id,job:'iron',jobLock:true,order:'gather',node:ore});
 g.state.units=[newcomer,...g.state.units.filter(person=>person!==newcomer)];
 g.clearSelect();g.selectEntity(newcomer,true);g.selectEntity(u,true);
 assert.equal(g.issueGather(ore),1);
 assert.equal(newcomer.node,ore);assert.equal(miner.node,ore);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);assert.equal(u.node,tree);
 delete g.state.fullAutonomy;
 const snapshot=encodeGame(g);validateGameSnapshotForWrite(snapshot);
 const restored=decodeGame(snapshot);restored.state.paused=false;
 restored.world.heights.fill(4);restored.world.rivers=[];restored.world.features=[];restored.dayPhase=()=>.5;restored.rebuildWalk();
 const sameWorker=restored.state.units.find(person=>person.id===u.id);
 const receipt=()=>restored.state.simulationEvents?.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.ok(step(restored,160,()=>!!receipt()),info(restored,sameWorker));
 assert.equal(receipt().storeId,hall.id);assert.equal(restored.tribe(0).spears,1);
 assert.equal(sameWorker.job,'wood');assert.equal(sameWorker.jobLock,true);
 console.log(JSON.stringify({worker:u.id,wood:receipt().amount,spears:restored.tribe(0).spears,store:receipt().storeId}));
});

scenario('a temporary prisoner guard keeps the loan through Continue and delivers wood after release',()=>{
 const {g:opening,u:resident,hall}=returningWoodcutter();
 const escort=opening.spawnUnit('spearman',resident.x+1,resident.z+2,0);
 const captive=opening.spawnUnit('worker',escort.x+1,escort.z+1,1);
 const second=opening.spawnUnit('worker',escort.x+2,escort.z+1,1);
 escort.y=captive.y=second.y=4;escort.order=captive.order=second.order='hold';
 assert.equal(acceptPrisonerSurrender(opening,captive).accepted,true);
 assert.equal(acceptPrisonerSurrender(opening,second).accepted,true);
 assert.equal(captive.prisoner.guardId,escort.id);
 assert.equal(opening.guardPrisoner(captive.id,resident.id).accepted,true);
 assert.equal(opening.guardPrisoner(second.id,resident.id).accepted,true);
 assert.ok(step(opening,40,()=>captive.prisoner?.phase==='custody'&&second.prisoner?.phase==='custody'),info(opening,resident));
 assert.equal(captive.prisoner.guardId,resident.id);
 assert.equal(applyEngineCommand(opening,{kind:'assign-job',job:'food'},{selectedUnitIds:[resident.id]}).accepted,false);
 assert.equal(resident.reserve,undefined);assert.equal(resident.militia,true);assert.equal(resident.job,'wood');
 assert.equal(opening.tribe(0).spears,0);

 delete opening.state.fullAutonomy;
 const snapshot=encodeGame(opening);validateGameSnapshotForWrite(snapshot);
 const g=decodeGame(snapshot);g.state.paused=false;
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.dayPhase=()=>.5;g.rebuildWalk();
 const u=g.state.units.find(person=>person.id===resident.id);
 const prisoner=g.state.units.find(person=>person.id===captive.id);
 const troop=g.state.units.find(person=>person.id===escort.id);
 step(g,12);
 assert.equal(prisoner.prisoner.phase,'custody');assert.equal(prisoner.prisoner.guardId,u.id);
 assert.match(u.workReason,/Guarding prisoners/);assert.equal(u.militia,true);
 assert.equal(g.tribe(0).spears,0);
 // Releasing the last person attached clears the shortcut, while the first
 // prisoner still depends on this guard's presence and weapon.
 assert.equal(releasePrisoner(g,second.id),true);
 assert.equal(u.escortId,undefined);
 g.standDown();step(g,5);
 assert.equal(prisoner.prisoner.guardId,u.id);
 assert.match(u.workReason,/Guarding prisoners/);assert.equal(g.tribe(0).spears,0);
 const releasedAt=g.state.time;
 assert.equal(releasePrisoner(g,prisoner.id),true);
 assert.ok(step(g,145,()=>g.tribe(0).wood>0),info(g,u));
 const receipt=g.state.simulationEvents.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.ok(receipt);assert.equal(receipt.storeId,hall.id);
 assert.equal(u.militia,false);assert.equal(g.tribe(0).spears,1);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);assert.equal(troop.type,'spearman');
 console.log(JSON.stringify({releasedAt,woodAt:receipt.timeSeconds,wood:receipt.amount,spears:g.tribe(0).spears}));
});
for(const [name,interruption] of [
 ['a replacement guard keeps custody while the former defender regains Work and delivers timber after Continue',null],
 ['distant relief keeps the other prisoner guarded when its first destination is released','release'],
 ['staggered relief survives release of the prisoner already transferred','release after handoff'],
 ['staggered relief from an older Continue survives death of the prisoner already transferred','death after handoff'],
 ['distant relief answers a renewed raid and finishes both handoffs after Continue','raid'],
 ['distant relief answers a direct hit beyond the village alarm and finishes both handoffs after Continue','outlying hit'],
])scenario(name,()=>{
 const {g:opening,u:resident,hall}=returningWoodcutter();
 const troop=opening.spawnUnit('spearman',resident.x+1,resident.z+2,0);
 const first=opening.spawnUnit('worker',troop.x+1,troop.z+1,1);
 const last=opening.spawnUnit('worker',troop.x+2,troop.z+1,1);
 troop.y=first.y=last.y=4;troop.order=first.order=last.order='hold';
 for(const captive of [first,last])assert.equal(acceptPrisonerSurrender(opening,captive).accepted,true);
 for(const captive of [first,last])assert.equal(opening.guardPrisoner(captive.id,resident.id).accepted,true);
 assert.ok(step(opening,45,()=>[first,last].every(captive=>captive.prisoner?.phase==='custody')),info(opening,resident));

 // This troop took the original surrender at close range. Walk it to a real
 // distant post first so relief must approach through the simulation.
 const raidOffset={'raid':53,'outlying hit':82}[interruption];
 const afterHandoff=interruption==='release after handoff'||interruption==='death after handoff';
 const post={x:hall.x+(raidOffset??42),z:hall.z+15};
 assert.ok(opening.walkable(post.x,post.z)&&opening.workBoard.connected(opening,troop.x,troop.z,post.x,post.z));
 opening.clearSelect();opening.selectEntity(troop);opening.issueMove(post.x,post.z);opening.clearSelect();
 assert.ok(step(opening,35,()=>troop.order==='hold'&&Math.hypot(troop.x-post.x,troop.z-post.z)<2),info(opening,troop));
 assert.ok([first,last].every(captive=>presentPrisonerGuard(opening,captive)?.id===resident.id));

 const initialDistance=Math.hypot(last.x-troop.x,last.z-troop.z);
 assert.ok(initialDistance>18);
 const [initialRelief,latestRelief]=afterHandoff?[first,last]:[last,first];
 assert.equal(opening.guardPrisoner(initialRelief.id,troop.id).accepted,true);
 assert.equal(initialRelief.prisoner.reliefGuardId,troop.id);
 assert.equal(presentPrisonerGuard(opening,initialRelief)?.id,resident.id);
 step(opening,1);
 assert.equal(presentPrisonerGuard(opening,latestRelief)?.id,resident.id);
 assert.equal(opening.tribe(0).spears,0);
 assert.equal(opening.guardPrisoner(latestRelief.id,troop.id).accepted,true);

 let intruder,alarmAt;
 if(raidOffset){
  step(opening,1);
  assert.equal(troop.workReason,'Walking to relieve prisoner guard');
  intruder=raider(opening,troop.x+4,troop.z);
  assert.ok(Math.hypot(intruder.x-resident.x,intruder.z-resident.z)>35);
  const distanceToHall=Math.hypot(troop.x-hall.x,troop.z-hall.z);
  assert.equal(distanceToHall>DEFENSE_RULES.localMobilizationMetres,interruption==='outlying hit');
  intruder.order='attack';intruder.target=troop;
  const hp=troop.hp;
  opening.applyCombatDamage(intruder.team,troop,2,intruder.id);
  assert.ok(troop.hp<hp);
  assert.equal(troop.target,intruder);
  assert.equal(troop.order,'attack');
  assert.ok(troop.emergency,'a hit must pause relief so the recruited guard can defend');
  assert.ok(!resident.emergency);
  alarmAt=opening.state.time;
 }

 delete opening.state.fullAutonomy;
 assert.equal(presentPrisonerGuard(opening,first)?.id,resident.id);
 const continueRelief=source=>{
  const snapshot=encodeGame(source);validateGameSnapshotForWrite(snapshot);
  const continued=decodeGame(snapshot);continued.state.paused=false;
  continued.world.heights.fill(4);continued.world.rivers=[];continued.world.features=[];continued.dayPhase=()=>.5;continued.rebuildWalk();
  return continued;
 };
 let g=continueRelief(opening);
 const lookup=id=>g.state.units.find(person=>person.id===id);
 let u=lookup(resident.id),guard=lookup(troop.id);
 const captives=[lookup(first.id),lookup(last.id)];
 g.clearSelect();g.selectEntity(u);
 assert.equal(g.snapshot().workerSelected,0,'custody still owns the defender while relief is distant');
 assert.equal(captives[0].prisoner.reliefGuardId,guard.id);
 assert.ok(captives.every(captive=>presentPrisonerGuard(g,captive)?.id===u.id));
 if(interruption==='release'){
  assert.equal(guard.escortId,captives[0].id);
  assert.equal(releasePrisoner(g,captives[0].id),true);
  assert.equal(captives[0].prisoner.phase,'released');
  assert.equal(captives[0].team,captives[0].prisoner.originTeam);
  assert.equal(guard.escortId,captives[1].id);
  assert.equal(captives[1].prisoner.reliefGuardId,guard.id);
  assert.equal(presentPrisonerGuard(g,captives[1])?.id,u.id);
 }
 const attacker=intruder&&lookup(intruder.id);
 let guarded=captives.filter(captive=>captive.prisoner.phase==='custody');
 const reliefFrom={x:guard.x,z:guard.z};
 let firstHandoffAt;
 if(afterHandoff){
  let [pending,transferred]=captives;
  assert.equal(guard.escortId,transferred.id);
  assert.ok(step(g,30,()=>presentPrisonerGuard(g,transferred)?.id===guard.id),info(g,guard));
  assert.equal(transferred.prisoner.guardId,guard.id);
  assert.equal(transferred.prisoner.reliefGuardId,undefined);
  assert.ok(Math.hypot(guard.x-transferred.x,guard.z-transferred.z)<=18);
  assert.equal(presentPrisonerGuard(g,pending)?.id,u.id,'another prisoner is still waiting');
  assert.equal(pending.prisoner.reliefGuardId,guard.id);
  assert.equal(g.tribe(0).spears,0);
  firstHandoffAt=g.state.time;
  if(interruption==='death after handoff'){
   // Older code left the pointer on the now-transferred prisoner.
   guard.escortId=transferred.id;
   g=continueRelief(g);
   u=lookup(resident.id);guard=lookup(troop.id);
   pending=lookup(first.id);transferred=lookup(last.id);
   assert.equal(guard.escortId,transferred.id);
  }else{
   assert.equal(guard.escortId,pending.id);
  }
  if(interruption==='release after handoff'){
   assert.equal(g.releasePrisoner(transferred.id),true);
   assert.equal(transferred.prisoner.phase,'released');
  }else{
   g.applyCombatDamage(3,transferred,transferred.maxHp*3);
   assert.equal(transferred.hp,0);
  }
  assert.equal(presentPrisonerGuard(g,pending)?.id,u.id);
  assert.equal(guard.escortId,pending.id,JSON.stringify({firstHandoffAt,remaining:pending.id,ended:transferred.id}));
  assert.equal(pending.prisoner.reliefGuardId,guard.id);
  g=continueRelief(g);
  u=lookup(resident.id);guard=lookup(troop.id);
  guarded=[lookup(first.id)];
  assert.equal(guard.escortId,first.id);
  assert.equal(guarded[0].prisoner.reliefGuardId,guard.id);
  assert.equal(presentPrisonerGuard(g,guarded[0])?.id,u.id);
 }
 let repelledAt;
 if(attacker){
  assert.equal(guard.target,attacker);
  assert.ok(guard.emergency);
  assert.equal(guard.escortId,captives[0].id);
  assert.ok(guarded.every(captive=>captive.prisoner.reliefGuardId===guard.id));
  assert.ok(step(g,25,()=>{
   for(const captive of guarded){
    assert.equal(presentPrisonerGuard(g,captive)?.id,u.id);
    assert.equal(captive.prisoner.reliefGuardId,guard.id);
    assert.equal(captive.prisoner.unguardedSeconds,0);
   }
   assert.equal(g.tribe(0).spears,0);
   return repelled(attacker);
  }),JSON.stringify({guard:JSON.parse(info(g,guard)),attacker:JSON.parse(info(g,attacker))}));
  repelledAt=g.state.time;
 }
 const returns=[];
 g.observeDefenseKit=(action,p,store)=>{if(action==='return'&&p.id===u.id)return()=>returns.push({storeId:store.id,time:g.state.time});};
 assert.equal(u.militia,true);assert.equal(g.tribe(0).spears,0);
 const observedAt=g.state.time;
 const handoffs=new Map();
 assert.ok(step(g,raidOffset?65:45,()=>{
  for(const captive of guarded){
   assert.equal(captive.prisoner.phase,'custody');
   assert.equal(captive.prisoner.unguardedSeconds,0);
   const present=presentPrisonerGuard(g,captive);
   assert.ok(present?.id===u.id||present?.id===guard.id,'a prisoner has a present guard throughout relief');
   if(present?.id===u.id){
    assert.equal(u.militia,true);
    assert.equal(g.tribe(0).spears,0);
    assert.deepEqual(returns,[]);
   }else if(!handoffs.has(captive.id)){
    assert.ok(!guard.emergency);
    const distance=Math.hypot(guard.x-captive.x,guard.z-captive.z);
    assert.ok(distance<=18);
    handoffs.set(captive.id,{at:g.state.time,distance});
   }
  }
  return handoffs.size===guarded.length;
 }),JSON.stringify({resident:JSON.parse(info(g,u)),guard:JSON.parse(info(g,guard)),escort:guard.escortId,
  prisoners:guarded.map(captive=>({x:captive.x,z:captive.z,state:captive.prisoner})),handoffs:[...handoffs.values()]}));
 assert.ok(Math.hypot(guard.x-reliefFrom.x,guard.z-reliefFrom.z)>4);
 assert.ok(step(g,175,()=>g.tribe(0).wood>0),info(g,u));
 assert.equal(returns.length,1);assert.equal(returns[0].storeId,hall.id);
 assert.ok(returns[0].time>=Math.max(...Array.from(handoffs.values(),handoff=>handoff.at)));
 const receipt=g.state.simulationEvents.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.ok(receipt);assert.equal(receipt.storeId,hall.id);assert.ok(receipt.timeSeconds>returns[0].time);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);assert.equal(u.militia,false);assert.equal(g.tribe(0).spears,1);
 assert.equal(guard.type,'spearman');assert.equal(guard.militia,false);assert.equal(guard.demobilizing,undefined);
 for(const captive of guarded){assert.equal(captive.prisoner.phase,'custody');assert.equal(captive.prisoner.reliefGuardId,undefined);assert.equal(presentPrisonerGuard(g,captive)?.id,guard.id);}
 if(interruption==='death after handoff')assert.equal(g.state.conflictJournal.recent.filter(event=>event.kind==='prisoner_death'&&event.actorId===last.id).length,1);
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('distant custody relief',JSON.stringify({interruption,initialDistance,alarmAt,repelledAt,firstHandoffAt,observedAt,handoffs:[...handoffs.values()],
  spearReturnAt:returns[0].time,woodAt:receipt.timeSeconds,wood:receipt.amount,spears:g.tribe(0).spears,guarded:guarded.length}));
});
scenario('a newer Move cancels distant relief without removing the existing guard',()=>{
 const {g,u,hall}=returningWoodcutter();
 delete g.state.fullAutonomy;
 const captor=g.spawnUnit('spearman',u.x+1,u.z+2,0);
 const captive=g.spawnUnit('worker',captor.x+1,captor.z+1,1);
 captor.y=captive.y=4;captor.order=captive.order='hold';
 assert.equal(acceptPrisonerSurrender(g,captive).accepted,true);
 assert.equal(g.guardPrisoner(captive.id,u.id).accepted,true);
 assert.ok(step(g,45,()=>captive.prisoner?.phase==='custody'));
 const relief=g.spawnUnit('spearman',hall.x+42,hall.z+15,0);
 relief.y=4;relief.order='hold';
 assert.ok(Math.hypot(relief.x-captive.x,relief.z-captive.z)>18);
 const result=g.guardPrisoner(captive.id,relief.id);
 assert.ok(result.accepted,result.reason);
 assert.equal(captive.prisoner.reliefGuardId,relief.id);
 assert.equal(presentPrisonerGuard(g,captive)?.id,u.id);
 g.clearSelect();g.selectEntity(relief);g.issueMove(hall.x+70,hall.z+32);g.clearSelect();
 assert.ok(step(g,5,()=>captive.prisoner?.reliefGuardId===undefined));
 assert.ok(step(g,20,()=>Math.hypot(relief.x-(hall.x+70),relief.z-(hall.z+32))<3));
 assert.equal(presentPrisonerGuard(g,captive)?.id,u.id);
 assert.equal(captive.prisoner.phase,'custody');
 assert.equal(u.militia,true);
 assert.equal(g.tribe(0).spears,0);
 validateGameSnapshotForWrite(encodeGame(g));
});

scenario('a temporary escort returns the spear and delivers timber after the last prisoner dies in transit',()=>{
 const {g:opening,u:resident,hall}=returningWoodcutter();
 const troop=opening.spawnUnit('spearman',resident.x+1,resident.z+2,0);
 const first=opening.spawnUnit('worker',troop.x+1,troop.z+1,1);
 const last=opening.spawnUnit('worker',troop.x+2,troop.z+1,1);
 troop.y=first.y=last.y=4;troop.order=first.order=last.order='hold';
 for(const captive of [first,last])assert.equal(acceptPrisonerSurrender(opening,captive).accepted,true);
 for(const captive of [first,last])assert.equal(opening.guardPrisoner(captive.id,resident.id).accepted,true);
 assert.equal(releasePrisoner(opening,first.id),true);
 assert.equal(last.prisoner.phase,'escorting');
 assert.equal(presentPrisonerGuard(opening,last)?.id,resident.id);
 assert.equal(resident.escortId,last.id);
 assert.equal(opening.tribe(0).spears,0);
 opening.applyCombatDamage(2,last,last.maxHp*3);
 assert.equal(last.hp,0);
 const deaths=g=>g.state.conflictJournal.recent.filter(row=>row.kind==='prisoner_death').map(row=>row.actorId);
 assert.deepEqual(deaths(opening),[last.id]);

 delete opening.state.fullAutonomy;
 const snapshot=encodeGame(opening);validateGameSnapshotForWrite(snapshot);
 const g=decodeGame(snapshot);g.state.paused=false;
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.dayPhase=()=>.5;g.rebuildWalk();
 const u=g.state.units.find(person=>person.id===resident.id);
 assert.equal(u.militia,true);assert.equal(g.tribe(0).spears,0);
 const deathAt=g.state.time;
 assert.ok(step(g,175,()=>g.tribe(0).wood>0),info(g,u));
 const receipt=g.state.simulationEvents.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.ok(receipt);assert.equal(receipt.storeId,hall.id);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);assert.equal(u.militia,false);assert.equal(g.tribe(0).spears,1);
 assert.deepEqual(deaths(g),[last.id]);
 console.log(JSON.stringify({deathAt,woodAt:receipt.timeSeconds,wood:receipt.amount,spears:g.tribe(0).spears}));
});
scenario('a temporary guard keeps the loan through staggered integration and delivers timber after Continue',()=>{
 const {g:opening,u:resident,hall}=returningWoodcutter();
 const troop=opening.spawnUnit('spearman',resident.x+1,resident.z+2,0);
 const first=opening.spawnUnit('worker',troop.x+1,troop.z+1,1);
 const last=opening.spawnUnit('worker',troop.x+2,troop.z+1,1);
 troop.y=first.y=last.y=4;troop.order=first.order=last.order='hold';
 opening.state.buildings.push(opening.makeBld('hut',-14,30,0));opening.rebuildWalk();
 for(const captive of [first,last])assert.equal(acceptPrisonerSurrender(opening,captive).accepted,true);
 for(const captive of [first,last])assert.equal(opening.guardPrisoner(captive.id,resident.id).accepted,true);
 const captureIds=[first.id,last.id],required=CAPTIVE_DEALINGS_RULES.integrateAfterSeconds;
 assert.ok(step(opening,45,()=>[first,last].every(captive=>captive.prisoner?.phase==='custody')),info(opening,resident));
 assert.match(integrateCaptive(opening,last.id).reason,/more time/);
 assert.ok(step(opening,required+5,()=>captureIds.every(id=>custodySeconds(opening,id)>=required)),info(opening,resident));
 assert.equal(opening.tribe(0).spears,0);

 const continueGame=source=>{
  const snapshot=encodeGame(source);validateGameSnapshotForWrite(snapshot);
  const game=decodeGame(snapshot);game.state.paused=false;
  game.world.heights.fill(4);game.world.rivers=[];game.world.features=[];game.dayPhase=()=>.5;game.rebuildWalk();
  return game;
 };
 delete opening.state.fullAutonomy;
 const held=continueGame(opening);
 const older=held.state.units.find(person=>person.id===first.id);
 const guard=held.state.units.find(person=>person.id===resident.id);
 assert.ok(captureIds.every(id=>custodySeconds(held,id)>=required));
 // The first horn is a control: the guard still has the shortcut to
 // the most recently assigned prisoner.
 soundDefenseHorn(held,hall.id);
 assert.equal(guard.emergency,undefined);
 assert.equal(integrateCaptive(held,last.id).accepted,true);
 assert.equal(guard.escortId,undefined);
 assert.equal(presentPrisonerGuard(held,older)?.id,resident.id);
 // Integration removed the shortcut, but the other prisoner still has
 // their real guard. An empty horn must not send that guard on a watch.
 soundDefenseHorn(held,hall.id);
 const quietAlarm=!!guard.emergency;
 step(held,42);
 assert.equal(older.prisoner?.phase,'custody',JSON.stringify({quietAlarm,guard:JSON.parse(info(held,guard)),prisoner:older.prisoner}));
 assert.equal(quietAlarm,false);
 assert.equal(presentPrisonerGuard(held,older)?.id,resident.id);
 assert.equal(guard.militia,true);assert.equal(held.tribe(0).spears,0);
 const integration=integrateCaptive(held,first.id);
 assert.equal(integration.accepted,true,integration.reason);
 const integratedAt=held.state.time;

 const g=continueGame(held),u=g.state.units.find(person=>person.id===resident.id);
 assert.equal(u.militia,true);assert.equal(g.tribe(0).spears,0);
 assert.ok(step(g,175,()=>g.state.simulationEvents?.recent.some(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood')),info(g,u));
 const receipt=g.state.simulationEvents.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.equal(receipt.storeId,hall.id);assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 assert.equal(u.militia,false);assert.equal(g.tribe(0).spears,1);
 for(const id of captureIds){
  const person=g.state.units.find(person=>person.id===id);
  assert.ok(person.hp>0);assert.equal(person.team,0);assert.equal(person.prisoner,undefined);
  assert.equal(g.state.captiveDealings.integrations.filter(row=>row.unitId===id&&row.originTeam===1).length,1);
 }
 console.log(JSON.stringify({integratedAt,woodAt:receipt.timeSeconds,wood:receipt.amount,spears:g.tribe(0).spears}));
});
scenario('after a renewed raid and Continue, a final prisoner escape preserves the temporary guard’s saved job',()=>{
 const {g:opening,u:resident,hall}=returningWoodcutter();
 const escort=opening.spawnUnit('spearman',resident.x+1,resident.z+2,0);
 const captive=opening.spawnUnit('worker',escort.x+1,escort.z+1,1);
 escort.y=captive.y=4;escort.order=captive.order='hold';
 assert.equal(acceptPrisonerSurrender(opening,captive).accepted,true);
 assert.equal(opening.guardPrisoner(captive.id,resident.id).accepted,true);
 assert.ok(step(opening,40,()=>captive.prisoner?.phase==='custody'),info(opening,resident));
 assert.equal(captive.prisoner.guardId,resident.id);
 const intruder=raider(opening,resident.x+4,resident.z);
 intruder.order='attack';intruder.target=resident;
 assert.ok(step(opening,7,()=>resident.emergency&&resident.target===intruder),info(opening,resident));
 assert.equal(opening.tribe(0).spears,0);

 delete opening.state.fullAutonomy;
 const snapshot=encodeGame(opening);validateGameSnapshotForWrite(snapshot);
 const g=decodeGame(snapshot);g.state.paused=false;
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.dayPhase=()=>.5;g.rebuildWalk();
 const u=g.state.units.find(person=>person.id===resident.id);
 const prisoner=g.state.units.find(person=>person.id===captive.id);
 const attacker=g.state.units.find(person=>person.id===intruder.id);
 assert.ok(step(g,45,()=>repelled(attacker)&&!u.emergency),info(g,u));
 assert.ok(step(g,5,()=>u.workReason==='Guarding prisoners in custody'),info(g,u));
 assert.equal(prisoner.prisoner.phase,'custody');assert.equal(prisoner.prisoner.guardId,u.id);
 assert.equal(u.militia,true);assert.equal(g.tribe(0).spears,0);
 // Author the end of an unguarded interval. The prisoner escapes during
 // their own actor turn, after the guard has already taken theirs.
 assert.ok(step(g,2,()=>Math.floor(g.state.time+.1)>Math.floor(g.state.time)));
 u.x=prisoner.x+24;u.z=prisoner.z;g.invalidateRoute(u);
 prisoner.prisoner.unguardedSeconds=29.95;
 g.step(.1);assert.deepEqual(g.simulationErrors,[]);
 assert.equal(prisoner.prisoner.phase,'released');
 const releasedAt=g.state.time;
 assert.ok(step(g,175,()=>g.tribe(0).wood>0),info(g,u));
 const receipt=g.state.simulationEvents.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.ok(receipt);assert.equal(receipt.storeId,hall.id);
 assert.equal(u.militia,false);assert.equal(g.tribe(0).spears,1);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 console.log(JSON.stringify({releasedAt,woodAt:receipt.timeSeconds,wood:receipt.amount,spears:g.tribe(0).spears}));
});
scenario('after a casualty during a nearby second raid the guard resumes custody and then civilian work',()=>{
 const {g:opening,u:resident,hall}=returningWoodcutter();
 const troop=opening.spawnUnit('spearman',resident.x+1,resident.z+2,0);
 const survivor=opening.spawnUnit('worker',troop.x+1,troop.z+1,1);
 const casualty=opening.spawnUnit('worker',troop.x+2,troop.z+1,1);
 troop.y=survivor.y=casualty.y=4;troop.order=survivor.order=casualty.order='hold';
 for(const captive of [survivor,casualty])assert.equal(acceptPrisonerSurrender(opening,captive).accepted,true);
 for(const captive of [survivor,casualty])assert.equal(opening.guardPrisoner(captive.id,resident.id).accepted,true);
 assert.ok(step(opening,45,()=>[survivor,casualty].every(captive=>captive.prisoner?.phase==='custody')),info(opening,resident));
 assert.equal(resident.escortId,casualty.id);
 const intruder=raider(opening,resident.x+4,resident.z);
 intruder.order='attack';intruder.target=resident;
 assert.ok(step(opening,7,()=>resident.emergency&&resident.target===intruder&&!repelled(intruder)),info(opening,resident));
 opening.applyCombatDamage(intruder.team,casualty,casualty.maxHp*3);
 assert.equal(casualty.hp,0);
 assert.equal(resident.target,intruder);assert.equal(resident.escortId,undefined);
 assert.equal(survivor.prisoner.guardId,resident.id);assert.equal(opening.tribe(0).spears,0);

 delete opening.state.fullAutonomy;
 const snapshot=encodeGame(opening);validateGameSnapshotForWrite(snapshot);
 const g=decodeGame(snapshot);g.state.paused=false;
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.dayPhase=()=>.5;g.rebuildWalk();
 const find=id=>g.state.units.find(person=>person.id===id);
 const u=find(resident.id),prisoner=find(survivor.id),attacker=find(intruder.id);
 assert.ok(u.emergency);assert.equal(u.target,attacker);
 assert.ok(step(g,29,()=>repelled(attacker)&&!u.emergency&&presentPrisonerGuard(g,prisoner)?.id===u.id),info(g,u));
 assert.equal(prisoner.prisoner.phase,'custody');assert.equal(g.tribe(0).spears,0);
 const recoveredAt=g.state.time;
 assert.equal(releasePrisoner(g,prisoner.id),true);
 const receipt=()=>g.state.simulationEvents?.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.ok(step(g,175,()=>!!receipt()),info(g,u));
 assert.equal(receipt().storeId,hall.id);assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 assert.equal(u.militia,false);assert.equal(g.tribe(0).spears,1);
 assert.equal(g.state.conflictJournal.recent.filter(row=>row.kind==='prisoner_death'&&row.actorId===casualty.id).length,1);
 console.log(JSON.stringify({recoveredAt,woodAt:receipt().timeSeconds,wood:receipt().amount,spears:g.tribe(0).spears}));
});
scenario('a distant automatic alarm and subsequent blow keep the remaining prisoner guarded after partial release',()=>{
 const {g,u,hall}=returningWoodcutter();
 const troop=g.spawnUnit('spearman',u.x+1,u.z+2,0);
 const survivor=g.spawnUnit('worker',troop.x+1,troop.z+1,1);
 const other=g.spawnUnit('worker',troop.x+2,troop.z+1,1);
 troop.y=survivor.y=other.y=4;troop.order=survivor.order=other.order='hold';
 for(const captive of [survivor,other])assert.equal(acceptPrisonerSurrender(g,captive).accepted,true);
 for(const captive of [survivor,other])assert.equal(g.guardPrisoner(captive.id,u.id).accepted,true);
 assert.ok(step(g,45,()=>[survivor,other].every(captive=>captive.prisoner?.phase==='custody')),info(g,u));
 assert.equal(releasePrisoner(g,other.id),true);
 assert.equal(u.escortId,undefined);assert.equal(presentPrisonerGuard(g,survivor)?.id,u.id);

 const offset=Math.hypot(u.x-hall.x,u.z-hall.z);
 assert.ok(offset>3);
 const dx=(hall.x-u.x)/offset,dz=(hall.z-u.z)/offset;
 const attacker=raider(g,hall.x+46*dx,hall.z+46*dz);
 troop.x=attacker.x-4*dx;troop.z=attacker.z-4*dz;g.invalidateRoute(troop);
 attacker.order='attack';attacker.target=troop;g.updateVision();
 assert.ok(Math.hypot(troop.x-u.x,troop.z-u.z)>45);
 assert.ok(step(g,2,()=>troop.emergency?.rush&&troop.target===attacker),info(g,troop));
 assert.equal(u.emergency,undefined,info(g,u));
 // Close the fight to the other edge of the strike alarm. Both fighters
 // are still outside the custody guard's nearby-threat radius.
 troop.x=u.x+40*dx;troop.z=u.z+40*dz;g.invalidateRoute(troop);
 attacker.x=troop.x+1.5*dx;attacker.z=troop.z+1.5*dz;g.invalidateRoute(attacker);
 const hp=troop.hp;
 g.applyCombatDamage(attacker.team,troop,1,attacker.id);
 assert.ok(troop.hp<hp);
 assert.equal(u.emergency,undefined,info(g,u));
 assert.equal(presentPrisonerGuard(g,survivor)?.id,u.id);
 assert.ok(step(g,30,()=>repelled(attacker)),info(g,troop));
 assert.equal(survivor.prisoner.phase,'custody');assert.equal(presentPrisonerGuard(g,survivor)?.id,u.id);
 assert.equal(g.tribe(0).spears,0);assert.equal(u.militia,true);
 assert.equal(releasePrisoner(g,survivor.id),true);
 const receipt=()=>g.state.simulationEvents?.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.ok(step(g,175,()=>!!receipt()),info(g,u));
 assert.equal(receipt().storeId,hall.id);assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 assert.equal(u.militia,false);assert.equal(g.tribe(0).spears,1);assert.equal(troop.type,'spearman');
 console.log(JSON.stringify({woodAt:receipt().timeSeconds,wood:receipt().amount,spears:g.tribe(0).spears}));
});
scenario('a guard struck directly beyond the alarm radius responds, resumes custody and returns to work',()=>{
 const {g:opening,u:resident,hall}=returningWoodcutter();
 const troop=opening.spawnUnit('spearman',resident.x+1,resident.z+2,0);
 const survivor=opening.spawnUnit('worker',troop.x+1,troop.z+1,1);
 const other=opening.spawnUnit('worker',troop.x+2,troop.z+1,1);
 troop.y=survivor.y=other.y=4;troop.order=survivor.order=other.order='hold';
 for(const captive of [survivor,other])assert.equal(acceptPrisonerSurrender(opening,captive).accepted,true);
 for(const captive of [survivor,other])assert.equal(opening.guardPrisoner(captive.id,resident.id).accepted,true);
 assert.ok(step(opening,45,()=>[survivor,other].every(captive=>captive.prisoner?.phase==='custody')),info(opening,resident));
 assert.equal(releasePrisoner(opening,other.id),true);
 assert.equal(resident.escortId,undefined);
 const gun=opening.spawnUnit('fieldGun',resident.x+38,resident.z,3);
 troop.x=gun.x-4;troop.z=gun.z;opening.invalidateRoute(troop);
 gun.y=4;gun.order='attack';gun.target=resident;opening.updateVision();
 assert.ok(opening.attackDistance(gun,resident)<gun.range);
 assert.ok(opening.visibleAt(gun.x,gun.z));
 assert.equal(presentPrisonerGuard(opening,survivor)?.id,resident.id);
 const hp=resident.hp;
 opening.applyCombatDamage(gun.team,resident,1,gun.id);
 assert.ok(resident.hp<hp);assert.ok(resident.emergency,info(opening,resident));
 assert.equal(resident.target?.id,gun.id,info(opening,resident));assert.equal(survivor.prisoner.guardId,resident.id);

 delete opening.state.fullAutonomy;
 const snapshot=encodeGame(opening);validateGameSnapshotForWrite(snapshot);
 const g=decodeGame(snapshot);g.state.paused=false;
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.dayPhase=()=>.5;g.rebuildWalk();
 const find=id=>g.state.units.find(person=>person.id===id);
 const u=find(resident.id),prisoner=find(survivor.id),attacker=find(gun.id);
 assert.ok(u.emergency);assert.equal(u.target?.id,attacker.id);assert.equal(g.tribe(0).spears,0);
 // Remove the shooter from the vicinity to end this controlled attack.
 Object.assign(attacker,{x:180,z:180,tx:190,tz:180,order:'move',target:null});
 g.invalidateRoute(attacker);
 assert.ok(step(g,29,()=>presentPrisonerGuard(g,prisoner)?.id===u.id),info(g,u));
 assert.equal(prisoner.prisoner.phase,'custody');assert.equal(g.tribe(0).spears,0);
 const resumedAt=g.state.time;
 assert.equal(releasePrisoner(g,prisoner.id),true);
 const receipt=()=>g.state.simulationEvents?.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='wood');
 assert.ok(step(g,175,()=>!!receipt()),info(g,u));
 assert.equal(receipt().storeId,hall.id);assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 assert.equal(u.militia,false);assert.equal(g.tribe(0).spears,1);
 console.log(JSON.stringify({resumedAt,woodAt:receipt().timeSeconds,wood:receipt().amount,spears:g.tribe(0).spears}));
});
function rivalLoan(){
 const {g:opening,crew:[resident],hall,store,tribe,node}=village(1,{people:1,wood:0,stone:0});
 delete opening.state.fullAutonomy;
 opening.state.campSites=opening.state.campSites.filter(site=>site.team===0);
 opening.state.conflict='balanced';opening.state.paused=false;opening.dayPhase=()=>.5;
 initializeSurvival(opening);
 tribe.stoneStage=0;tribe.spears=1;tribe.bows=0;tribe.blades=0;tribe.survival.waterLiters=100;
 node('trees','tree',13,43,500,{rich:1,scale:1});
 const frontage=supplyApproach(opening,resident,hall);assert.ok(frontage);
 Object.assign(resident,{x:frontage.x,z:frontage.z,job:'wood',jobLock:true});
 const first=raider(opening,30,36);first.order='attack';first.target=resident;
 assert.equal(callVillageDefense(opening,hall,[first],false,1).ready,1);
 assert.equal(resident.emergency?.autoArmed,true,info(opening,resident));assert.equal(tribe.spears,0);
 assert.ok(step(opening,35,()=>repelled(first)),info(opening,resident));
 return {opening,resident,hall,store,tribe};
}
scenario('a rival defender without custody returns one spear and delivers fresh timber',()=>{
 const {opening:g,resident:u,hall,store,tribe}=rivalLoan();
 const playerSpears=g.tribe(0).spears,returns=[];
 g.observeDefenseKit=(action,actor,drop)=>()=>{
  if(action==='return'&&actor.id===u.id)returns.push({team:drop.team,id:drop.id,stock:tribe.spears});
 };
 const receipt=()=>g.state.simulationEvents?.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.team===1&&row.resource==='wood');
 assert.ok(step(g,190,()=>!!receipt()),info(g,u));
 assert.equal(returns.length,1);
 assert.equal(returns[0].team,1);
 assert.equal(returns[0].stock,1);
 assert.ok([hall.id,store.id].includes(returns[0].id));
 assert.ok([hall.id,store.id].includes(receipt().storeId));
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);assert.equal(u.militia,false);
 assert.equal(g.tribe(0).spears,playerSpears);
 console.log('rival ordinary return',JSON.stringify({weapon:returns[0],wood:receipt().amount,store:receipt().storeId}));
});
scenario('a rival guard keeps custody through a distant automatic alarm and resumes the saved work after Continue',()=>{
 const {opening,resident,hall,store,tribe}=rivalLoan();
 // A single step at either cache can start and finish stand-down. Separate
 // the already-armed defender from both stores before the natural calm.
 assert.equal(resident.emergency?.autoArmed,true);
 resident.x=-42;resident.z=39;opening.invalidateRoute(resident);
 assert.equal(reachedSupplyDrop(opening,resident,1),undefined);
 assert.ok([hall,store].every(cache=>!!supplyApproach(opening,resident,cache)));
 assert.ok(step(opening,30,()=>resident.demobilizing),info(opening,resident));
 assert.equal(reachedSupplyDrop(opening,resident,1),undefined);
 assert.equal(tribe.spears,0);
 const near=opening.spawnUnit('spearman',resident.x+1,resident.z+2,1);
 const survivor=opening.spawnUnit('worker',near.x+1,near.z+1,2);
 const other=opening.spawnUnit('worker',near.x+2,near.z+1,2);
 near.y=survivor.y=other.y=4;near.order=survivor.order=other.order='hold';
 for(const captive of [survivor,other])assert.equal(acceptPrisonerSurrender(opening,captive,1).accepted,true);
 for(const captive of [survivor,other])assert.equal(opening.guardPrisoner(captive.id,resident.id).accepted,true);
 assert.ok(step(opening,45,()=>[survivor,other].every(captive=>captive.prisoner?.phase==='custody')),info(opening,resident));
 assert.equal(releasePrisoner(opening,other.id),true);
 assert.equal(resident.escortId,undefined);
 const offset=Math.hypot(resident.x-hall.x,resident.z-hall.z);assert.ok(offset>1);
 const dx=(hall.x-resident.x)/offset,dz=(hall.z-resident.z)/offset;
 const second=raider(opening,hall.x+46*dx,hall.z+46*dz);
 Object.assign(near,{x:second.x-4*dx,z:second.z-4*dz,standingGuard:true});
 opening.invalidateRoute(near);second.order='attack';second.target=near;
 assert.ok(step(opening,18,()=>near.emergency?.defending&&near.target===second),
  JSON.stringify({guard:JSON.parse(info(opening,near)),attacker:JSON.parse(info(opening,second)),distance:Math.hypot(resident.x-second.x,resident.z-second.z)}));
 assert.equal(resident.emergency,undefined,info(opening,resident));
 assert.equal(presentPrisonerGuard(opening,survivor)?.id,resident.id);
 assert.equal(tribe.spears,0);

 // The version-2 flat fixture opts into rival planning for the alarm.
 // World options belong to newer terrain saves.
 delete opening.state.worldOptions;
 const snapshot=encodeGame(opening);validateGameSnapshotForWrite(snapshot);
 const g=decodeGame(snapshot);g.state.paused=false;
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.dayPhase=()=>.5;g.rebuildWalk();
 const find=id=>g.state.units.find(person=>person.id===id);
 const u=find(resident.id),prisoner=find(survivor.id),attacker=find(second.id);
 const returned=[];
 g.observeDefenseKit=(action,actor,store)=>()=>{if(action==='return'&&actor.id===u.id)returned.push({team:store.team,id:store.id,stock:g.tribe(actor.team).spears});};
 const playerSpears=g.tribe(0).spears;
 assert.equal(presentPrisonerGuard(g,prisoner)?.id,u.id);
 assert.ok(step(g,30,()=>repelled(attacker)),info(g,find(near.id)));
 assert.equal(presentPrisonerGuard(g,prisoner)?.id,u.id);assert.equal(g.tribe(1).spears,0);
 assert.deepEqual(returned,[]);
 assert.equal(releasePrisoner(g,prisoner.id),true);
 const receipt=()=>g.state.simulationEvents?.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.team===1&&row.resource==='wood');
 assert.ok(step(g,175,()=>!!receipt()),JSON.stringify({guard:JSON.parse(info(g,u)),rivalWood:g.tribe(1).wood,rivalSpears:g.tribe(1).spears,returned}));
 assert.equal(returned.length,1);assert.equal(returned[0].team,1);
 assert.ok([hall.id,store.id].includes(returned[0].id));assert.equal(returned[0].stock,1);
 assert.ok([hall.id,store.id].includes(receipt().storeId));
 assert.equal(u.militia,false);assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 assert.equal(g.tribe(1).spears,1);assert.equal(g.tribe(0).spears,playerSpears);
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('rival alarm return',JSON.stringify({woodAt:receipt().timeSeconds,wood:receipt().amount,store:receipt().storeId,returned}));
});
scenario('called Food specialist keeps the saved role through custody and delivers food after Continue',()=>{
 const {g:opening,u:resident,hall}=fixture();
 const berries={id:opening.id(),kind:'forage',x:9,z:43,y:4,amount:80,maxAmt:80,regenT:0,rich:1,scale:1};
 opening.state.forage=[berries];opening.workBoard.reset();
 opening.assignJob('food');
 assert.equal(resident.foodRole,true);
 assert.equal(opening.callToArms(),1);
 assert.equal(resident.called?.foodRole,true);
 assert.equal(opening.tribe(0).spears,0);
 const captive=opening.spawnUnit('worker',resident.x+1,resident.z+1,1);
 delete captive.maturesAt;captive.y=4;captive.order='hold';
 assert.equal(acceptPrisonerSurrender(opening,captive).accepted,true);
 assert.equal(captive.prisoner.guardId,resident.id);
 assert.equal(resident.demobilizing,true);
 assert.equal(resident.job,'food');assert.equal(resident.jobLock,true);
 assert.equal(resident.foodRole,true,'custody must retain the saved Food specialization');
 assert.ok(step(opening,45,()=>captive.prisoner?.phase==='custody'),info(opening,resident));
 assert.equal(opening.tribe(0).spears,0);

 delete opening.state.fullAutonomy;
 const snapshot=encodeGame(opening);validateGameSnapshotForWrite(snapshot);
 const g=decodeGame(snapshot);g.state.paused=false;
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.dayPhase=()=>.5;g.rebuildWalk();
 const u=g.state.units.find(person=>person.id===resident.id);
 const prisoner=g.state.units.find(person=>person.id===captive.id);
 assert.equal(u.foodRole,true);
 step(g,8);
 assert.equal(presentPrisonerGuard(g,prisoner)?.id,u.id);
 assert.equal(u.militia,true);assert.equal(g.tribe(0).spears,0);
 const returned=[];
 g.observeDefenseKit=(action,actor,store)=>()=>{if(action==='return'&&actor.id===u.id)returned.push(store.id);};
 assert.equal(releasePrisoner(g,prisoner.id),true);
 const receipt=()=>g.state.simulationEvents?.recent.find(row=>row.kind==='cargo_delivered'&&row.actorId===u.id&&row.resource==='food');
 assert.ok(step(g,175,()=>!!receipt()),info(g,u));
 assert.equal(receipt().storeId,hall.id);assert.ok(receipt().amount>0);
 assert.ok(g.tribe(0).foodLots.berries>0);
 assert.deepEqual(returned,[hall.id]);assert.equal(g.tribe(0).spears,1);
 assert.equal(u.job,'food');assert.equal(u.jobLock,true);assert.equal(u.foodRole,true);
 assert.equal(u.militia,false);assert.equal(u.reserve,undefined);
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('Food specialist after custody',JSON.stringify({foodAt:receipt().timeSeconds,food:receipt().amount,spears:g.tribe(0).spears,returned}));
});
scenario('a second attack during weapon return keeps one spear in use and the original timber job in Auto',()=>{
 const {g,u}=returningWoodcutter(true);
 const second=raider(g,u.x+4,u.z);
 second.order='attack';second.target=u;
 assert.ok(step(g,5,()=>u.emergency&&u.target===second),info(g,u));
 assert.equal(u.militia,true);assert.equal(g.tribe(0).spears,0);
 assert.ok(step(g,40,()=>repelled(second)),info(g,u));
 assert.ok(step(g,180,()=>g.tribe(0).wood>0),info(g,u));
 assert.equal(u.militia,false);assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 assert.equal(g.tribe(0).spears,1);
 console.log('second attack',info(g,u));
});
scenario('changing work on the way home keeps the spear until arrival, then actually delivers food',()=>{
 const {g,u,hall}=returningWoodcutter();
 const berries={id:g.id(),kind:'forage',x:9,z:43,y:4,amount:80,maxAmt:80,regenT:0,rich:1,scale:1};
 g.state.forage=[berries];g.workBoard.reset();
 const change=applyEngineCommand(g,{kind:'assign-job',job:'food'},{selectedUnitIds:[u.id]});
 assert.equal(change.accepted,true,JSON.stringify(change));
 const hud=g.snapshot();
 assert.equal(hud.workerSelected,1);assert.equal(hud.militiaSelected,1);assert.equal(hud.job,'food');
 assert.equal(u.militia,true);assert.equal(u.demobilizing,true);assert.equal(g.tribe(0).spears,0);
 assert.equal(u.job,'food');assert.equal(u.jobLock,true);
 assert.ok(step(g,40,()=>!u.militia),info(g,u));
 assert.ok(g.buildingWorkReached(u,hall));
 assert.equal(g.tribe(0).spears,1);
 assert.ok(step(g,175,()=>g.tribe(0).foodLots.berries>0),info(g,u));
 assert.ok(berries.amount<80);assert.equal(u.job,'food');assert.equal(g.tribe(0).wood,0);
 console.log('changed job',info(g,u),'berries delivered',g.tribe(0).foodLots.berries);
});

scenario('during an alarm the newest civilian job survives a renewed attack and a rejected iron order',()=>{
 const {g,u,hall}=fixture();
 g.assignJob('wood');
 soundDefenseHorn(g,hall.id);
 assert.ok(step(g,20,()=>u.emergency?.autoArmed),info(g,u));
 const assign=job=>applyEngineCommand(g,{kind:'assign-job',job},{selectedUnitIds:[u.id]});
 assert.equal(assign('stone').accepted,true);
 assert.equal(assign('iron').accepted,false);
 assert.equal(u.emergency.job,'stone');assert.equal(u.job,'stone');
 assert.equal(assign('food').accepted,true);
 assert.equal(u.emergency.job,'food');assert.equal(u.foodRole,true);
 const e=raider(g);
 assert.ok(step(g,40,()=>repelled(e)),info(g,u));
 assert.ok(step(g,60,()=>!u.militia&&!u.emergency),info(g,u));
 assert.equal(u.job,'food');assert.equal(u.jobLock,true);assert.equal(u.foodRole,true);
 assert.equal(g.tribe(0).spears,1);
});
scenario('mixed Auto order releases only civilian locks and does not divert standing patrols',()=>{
 const {g,u}=returningWoodcutter();
 enableCombatDoctrine(g);
 const guard=g.spawnUnit('spearman',-5,39,0);guard.militia=true;
 assert.equal(assignGuardDuty(g,guard.id,'patrol',guard.x,guard.z).accepted,true);
 const worker=g.spawnUnit('worker',-8,39,0);worker.job='stone';worker.jobLock=true;
 const trained=g.spawnUnit('worker',-14,39,0);
 Object.assign(trained,{militia:true,range:UNITS.spearman.range,jobLock:true,order:'hold'});
 assert.equal(applyEngineCommand(g,{kind:'assign-job',job:'food'},{selectedUnitIds:[u.id,guard.id]}).accepted,true);
 assert.equal(u.job,'food');assert.equal(u.reserve,undefined);
 assert.equal(dutyOf(g,guard)?.kind,'patrol');assert.equal(guard.reserve,undefined);
 const selection={selectedUnitIds:[u.id,worker.id,guard.id,trained.id]};
 assert.equal(applyEngineCommand(g,{kind:'assign-job',job:'auto'},selection).accepted,true);
 assert.equal(g.snapshot().workerSelected,2);
 assert.equal(g.state.autoWorkEnabled,true);
 assert.equal(worker.jobLock,false);assert.equal(u.jobLock,false);
 assert.equal(trained.jobLock,true);assert.equal(trained.order,'hold');assert.equal(trained.militia,true);
 assert.equal(u.militia,true);assert.equal(u.demobilizing,true);
 assert.ok(step(g,35,()=>!u.militia),info(g,u));
 assert.equal(dutyOf(g,guard)?.kind,'patrol');assert.equal(guard.militia,true);
 assert.equal(g.tribe(0).spears,1);
});

scenario('changing a temporary hunter to logging keeps the Work tab through a second alarm',()=>{
 const {g,u}=returningWoodcutter();
 const assign=job=>applyEngineCommand(g,{kind:'assign-job',job},{selectedUnitIds:[u.id]});
 assert.equal(assign('hunt').accepted,true);
 assert.equal(g.snapshot().job,'hunt');
 const e=raider(g,u.x+4,u.z);e.order='attack';e.target=u;
 assert.ok(step(g,5,()=>u.emergency&&u.target===e),info(g,u));
 assert.equal(g.snapshot().workerSelected,1);assert.equal(assign('wood').accepted,true);
 assert.equal(u.huntOnly,false);assert.equal(u.emergency.job,'wood');
 assert.equal(g.tribe(0).spears,0);
 assert.ok(step(g,180,()=>repelled(e)&&g.tribe(0).wood>0),info(g,u));
 assert.equal(u.militia,false);assert.equal(g.tribe(0).spears,1);
});

scenario('a village priority change during combat preserves the woodcutter’s individual job through weapon return',()=>{
 const {g,u,hall,tree}=fixture();
 g.assignJob('wood');
 const before=tree.amount;
 const e=raider(g,20);
 soundDefenseHorn(g,hall.id);
 assert.ok(step(g,20,()=>u.emergency?.autoArmed&&u.target===e),info(g,u));
 assert.equal(u.emergency.jobLock,true);
 assert.equal(g.tribe(0).spears,0);
 g.setLaborPriority('food');
 assert.equal(g.state.laborPolicy,'food');
 assert.equal(u.target,e);
 assert.ok(step(g,40,()=>repelled(e)),info(g,u));
 assert.ok(step(g,60,()=>!u.militia&&!u.emergency&&!u.demobilizing),info(g,u));
 assert.equal(g.tribe(0).spears,1);
 console.log('after village focus',info(g,u));
 assert.equal(u.job,'wood');
 assert.equal(u.jobLock,true);
 assert.ok(step(g,150,()=>g.tribe(0).wood>0),info(g,u));
 assert.ok(tree.amount<before);
 assert.equal(g.tribe(0).spears,1);
 console.log('delivered after village focus',info(g,u));
});

scenario('a defender released to Auto follows the new village priority after returning the spear',()=>{
 const {g,u,hall}=fixture();
 g.assignJob('wood');
 const e=raider(g,20);
 soundDefenseHorn(g,hall.id);
 assert.ok(step(g,20,()=>u.emergency?.autoArmed&&u.target===e),info(g,u));
 const berries={id:g.id(),kind:'forage',x:9,z:43,y:4,amount:80,maxAmt:80,regenT:0,rich:1,scale:1};
 g.state.forage=[berries];g.workBoard.reset();
 assert.ok(applyEngineCommand(g,{kind:'assign-job',job:'auto'},{selectedUnitIds:[u.id]}).accepted);
 g.setLaborPriority('food');
 assert.equal(u.emergency.jobLock,false);
 assert.equal(u.target,e);
 assert.ok(step(g,40,()=>repelled(e)),info(g,u));
 assert.ok(step(g,60,()=>!u.militia&&!u.emergency&&!u.demobilizing),info(g,u));
 assert.equal(g.tribe(0).spears,1);
 assert.ok(step(g,150,()=>g.tribe(0).foodLots.berries>0),info(g,u));
 assert.ok(berries.amount<80);
 assert.equal(u.jobLock,false);
 assert.equal(g.tribe(0).wood,0);
 console.log('delivered after Auto release',info(g,u),g.tribe(0).foodLots.berries);
});
