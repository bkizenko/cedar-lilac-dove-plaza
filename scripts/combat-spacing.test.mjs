import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {bracedFront, strikeRecovery, mountedApproach, skirmishStep} from '../src/game/combatSpacing.ts';
import {assignFormation, formationOf, tickFormations, enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
import {matchupModel} from '../src/game/combatView.ts';
import {declareSocietyHostility} from '../src/game/societyRelations.ts';

function field(){
 const g=new Game();
 g.reset(777,3);
 g.enterIsland();
 g.world.heights.fill(4);
 g.state.units=[];
 g.state.buildings=[];
 g.rebuildWalk();
 g.vision.fill(2);
 g.state.time=10;
 enableCombatDoctrine(g);
 declareSocietyHostility(g,0,1);
 return g;
}

test('an already ordered front keeps its neighbours and a single diagonal pursuit cannot turn the line',()=>{
 const g=field();
 const front=[0,1,2,3,4].map(i=>g.spawnUnit('spearman',40,44+i*2,0));
 const slots=assignFormation(g,front,60,48,false,'line');
 const group=formationOf(g,front[0]);
 for(const [i,u] of front.entries()){
  assert.ok(Math.abs(slots[i].oz+48-u.z)<.01);
  u.order='attackmove';u.tx=60;u.tz=u.z;
 }
 front[0].tx=40;front[0].tz=100;
 tickFormations(g,1.1);
 assert.ok(group.cohesion>.55);
 assert.ok(Math.sin(group.facing)>.9);
 const rider=g.spawnUnit('cavalry',43,48,1),s=front[2];
 assert.equal(bracedFront(g,s,rider),true);
 assert.ok(strikeRecovery(g,rider,s)>rider.rof);
 assert.ok(mountedApproach(g,rider,s,5)<1);
 assert.equal(mountedApproach(g,rider,s,20),1);
 assert.match(matchupModel(g,s.id,rider.id).reasons.join(' '),/Braced front/);
 rider.x=37;
 assert.equal(strikeRecovery(g,rider,s),rider.rof);
 rider.x=43;
 for(const change of [{cohesion:.1},{morale:.1},{kind:'loose'}]){
  const saved={...group};
  Object.assign(group,change);
  assert.equal(bracedFront(g,s,rider),false);
  Object.assign(group,saved);
 }
 delete g.state.combatDoctrine;
 assert.equal(strikeRecovery(g,rider,s),rider.rof);
});

test('a reloading archer yields ground to advancing melee only with space, without changing the order',()=>{
 const g=field();
 const a=g.spawnUnit('archer',40,48,0),s=g.spawnUnit('spearman',49,48,1);
 a.order=s.order='attack';a.target=s;s.target=a;
 g.combatAI(a,.1);
 assert.equal(g.state.projectiles.length,1);
 const x=a.x;
 g.combatAI(a,.1);
 assert.ok(a.x<x&&x-a.x<g.travelSpeed(s)*.1);
 assert.equal(a.target,s);
 assert.equal(a.order,'attack');
 assert.ok(a.cd>0&&a.cd<a.rof);
 assert.equal(g.state.projectiles.length,1);
 const d=g.attackDistance(a,s);
 assert.equal(skirmishStep(g,a,s,2,.1),false,'caught in melee');
 a.order='hold';
 assert.equal(skirmishStep(g,a,s,d,.1),false);
 a.order='attack';s.order='hold';
 assert.equal(skirmishStep(g,a,s,d,.1),false);
 s.order='attack';
 const next=a.x;
 g.canStep=()=>false;
 g.combatAI(a,.1);
 assert.equal(a.x,next,'blocked step cannot cross terrain');
});
