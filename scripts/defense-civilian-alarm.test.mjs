import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {activeRaider, tickVillageDefense, visibleLandDefenseThreat, emergencyResponse} from '../src/game/defense.ts';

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
