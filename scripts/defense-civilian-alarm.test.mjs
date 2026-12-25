import test from 'node:test';
import assert from 'node:assert/strict';
import {armFromStock} from '../src/game/armingCall.ts';
import {demobilizationAI,finishStandDown,queueStandDown} from '../src/game/demobilization.ts';
import {village} from './one-auto-world.mjs';
import {Game} from '../src/game/sim.ts';
import {callVillageDefense,raiseAttackAlarm,activeRaider, tickVillageDefense, visibleLandDefenseThreat, emergencyResponse} from '../src/game/defense.ts';

test('an unarmed camp water carrier leaves a recall alone, an attack or a rearmed guard raises the alarm',()=>{
  const g=new Game();
  g.reset(7,16,{size:1040,layout:'archipelago'});
  g.enterIsland();
  const home=g.campOf(0);
  g.state.units=[];
  g.state.buildings=[];
  const fisher=g.spawnUnit('worker',home.x+5,home.z-3,0);
  const guard=g.spawnUnit('spearman',home.x-3,home.z-3,3);
  const support={version:1,actorId:guard.id,campId:123,started:0,damage:guard.dmg,range:guard.range,rof:guard.rof};
  Object.assign(guard,{type:'worker',order:'hold',campSupport:support,militia:false});
  Object.assign(fisher,{carry:3,carryType:'food',carryFood:'fish'});
  g.vision.fill(2);
  g.soundRecall();
  for(const order of ['hold','move','return']){
    guard.order=order;
    g.state.time+=1;
    tickVillageDefense(g);
    assert.equal(activeRaider(g,guard),false);
    assert.equal(visibleLandDefenseThreat(g,guard),false);
    assert.equal(emergencyResponse(g,fisher,.1),false);
    assert.equal(fisher.emergency,undefined);
    assert.equal(fisher.recalled,true);
    assert.equal(fisher.carry,3);
  }
  for(const order of ['attack','attackmove']){
    guard.order=order;
    assert.equal(activeRaider(g,guard),true);
    assert.equal(visibleLandDefenseThreat(g,guard),true);
  }
  Object.assign(guard,{type:'spearman',order:'hold',homeCamp:support.campId});
  delete guard.campSupport;
  assert.equal(activeRaider(g,guard),true);
  assert.equal(visibleLandDefenseThreat(g,guard),true);
  g.state.time+=1;
  tickVillageDefense(g);
  assert.ok(fisher.emergency);
  assert.equal(fisher.carry,3);
});

function handoff(team=0){
 const {g,crew,tribe,hall}=village(team);
 const u=crew[0];
 Object.assign(u,{x:0,z:36,homeHall:hall.id,job:'food',jobLock:true});
 Object.assign(tribe,{spears:1,blades:0,bows:0});
 assert.ok(armFromStock(g,u));
 u.emergency={job:'food',jobLock:true,autoArmed:true,until:g.state.time,defending:true};
 g.vision.fill(2);
 assert.ok(g.buildingWorkReached(u,hall));
 assert.equal(tribe.spears,0);
 return {g,u,tribe};
}

const visitors={
 carrier:{team:3,type:'worker',campSupport:{campId:124}},
 scout:{team:3,seaRaid:{phase:'raid',plan:{intent:'scout'}}},
 trader:{team:1,caravanArmed:true,carry:2,carryType:'wood'},
 envoy:{team:1,envoy:{kind:'peace',team:0}},
 yielding:{team:1,contactSurrender:{team:0,until:99999}},
 messenger:{team:1,societyMissionId:36},
};
function visitor(g,kind){
 const {team,type='spearman',...fields}=visitors[kind];
 g.tribe(team).hostile=true;
 const e=g.spawnUnit(type,7,36,team);
 Object.assign(e,fields,{order:'move'});
 if(kind==='messenger')g.state.rivalMissions=[{id:36,kind:'peace',partner:0,team,phase:'contact',actors:[{id:e.id,lastX:e.x,lastZ:e.z}]}];
 assert.ok(g.isFoe(0,team));
 return e;
}
for(const kind of Object.keys(visitors)){
 test('automatic handoff at a hall beside a visitor · '+kind,()=>{
  const {g,u,tribe}=handoff();
  const e=visitor(g,kind);
  tickVillageDefense(g);
  emergencyResponse(g,u,.1);
  assert.ok(u.demobilizing,'the expired alarm releases the defender');
  demobilizationAI(g,u,.1);
  assert.equal(u.militia,false);
  assert.equal(u.type,'worker');
  assert.equal(u.job,'food');
  assert.equal(u.jobLock,true);
  assert.equal(tribe.spears,1);
  assert.equal(finishStandDown(g,u),false);
  assert.equal(tribe.spears,1);
  assert.equal(e.order,'move');
 });
 test('an attack blocks weapon return until it stops · '+kind,()=>{
  const {g,u,tribe}=handoff();
  const e=visitor(g,kind);
  queueStandDown(g,u,true);
  for(const order of ['attack','attackmove']){
   Object.assign(e,{order,target:u});
   assert.equal(finishStandDown(g,u),false);
   assert.equal(tribe.spears,0);
   assert.ok(u.militia);
  }
  e.order='hold';e.target=null;
  assert.ok(finishStandDown(g,u));
  assert.equal(tribe.spears,1);
 });
}

test('safe conduct is specific to its recipient, and a second hostile still blocks return',()=>{
 const {g,u,tribe}=handoff();
 const e=visitor(g,'envoy');
 queueStandDown(g,u,true);
 e.envoy={kind:'peace',team:2};
 assert.equal(finishStandDown(g,u),false);
 e.envoy.team=0;
 const guard=g.spawnUnit('spearman',8,36,3);
 guard.order='hold';
 assert.equal(finishStandDown(g,u),false);
 guard.hp=0;
 assert.ok(finishStandDown(g,u));
 assert.equal(tribe.spears,1);
});

test('a rival defender can return its spear while a scout passes',()=>{
 const {g,u,tribe}=handoff(1);
 const scout=visitor(g,'scout');
 assert.ok(g.isFoe(1,scout.team));
 queueStandDown(g,u,true);
 assert.equal(finishStandDown(g,u),true);
 assert.equal(tribe.spears,1);
});

for(const phase of ['outbound','waiting','return']){
 test('a visiting carrier keeps the peace with its host during a distant conflict · '+phase,()=>{
  const {g,u:host}=handoff();
  host.emergency=undefined;host.order='hold';host.target=null;
  const trader=visitor(g,'trader');
  trader.militia=true;
  trader.visit={phase,wait:0};
  trader.order=phase==='waiting'?'hold':'move';
  const original=trader.order;
  assert.equal(emergencyResponse(g,trader,.1),false);
  assert.equal(trader.emergency,undefined);
  assert.equal(trader.order,original);
  assert.equal(trader.carry,2);
  assert.equal(trader.visit.phase,phase);
  host.order='attack';host.target=trader;
  assert.ok(emergencyResponse(g,trader,.1));
  assert.equal(trader.target?.id,host.id);
 });
}

test('a visiting carrier can defend against a third party without attacking the host',()=>{
 const {g,u:host}=handoff();
 host.emergency=undefined;host.order='hold';host.target=null;
 const trader=visitor(g,'trader');
 trader.militia=true;
 trader.visit={phase:'waiting',wait:0};
 const raider=g.spawnUnit('spearman',15,36,3);
 raider.order='attack';raider.target=trader;
 assert.ok(emergencyResponse(g,trader,.1));
 assert.equal(trader.target?.id,raider.id);
 assert.equal(trader.carry,2);
});

test('another casualty and a village alarm do not conscript a returning visitor against the host',()=>{
 const {g,u:host}=handoff();
 const trader=visitor(g,'trader');
 trader.visit={phase:'return',wait:0};
 trader.militia=true;
 const other=g.spawnUnit('worker',12,36,1);
 host.emergency=undefined;host.order='attack';host.target=other;
 callVillageDefense(g,trader,[host],false,1);
 assert.equal(trader.emergency,undefined);
 raiseAttackAlarm(g,other,0);
 assert.equal(trader.emergency,undefined);
 assert.equal(trader.order,'move');
 assert.equal(trader.carry,2);
});
