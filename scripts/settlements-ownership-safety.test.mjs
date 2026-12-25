// S2: player secession is refused while any paid work or custody would be split (as breakaway-ownership-safety asserts for rivals),
// atomically, and the hall stays attached at breakaway and leaves at the first review after the obstacle is gone.
import test from 'node:test';import assert from 'node:assert/strict';
import {secedeHall} from '../src/game/settlements/secession.ts';
import {answerHallDecision} from '../src/game/settlements/decisions.ts';
import {reviewHall} from '../src/game/settlements/runtime.ts';
import {COMMITTED_TASKS} from '../src/game/workCommitments.ts';
import {realmFixture,strain} from './settlements-runtime-fixture.mjs';

test('paid work at the hall, owned assets and committed residents refuse secession atomically',()=>{
 const{g,far,hut,farPeople}=realmFixture();
 const checks=[
  ()=>{g.state.production={version:1,projects:[{id:900001,team:0,recipe:'cookMeat',workplace:far.id,actorId:null,phase:'paused'}],metrics:{}};return()=>delete g.state.production;},
  ()=>{g.state.livestock=[{team:0,pen:hut.id,x:hut.x,z:hut.z}];return()=>delete g.state.livestock;},
  ()=>{hut.sitePreparation={version:1};return()=>delete hut.sitePreparation;},
  ()=>{const u=farPeople[0],k=COMMITTED_TASKS[0];u[k]={paused:true,phase:'paused',workplace:far.id};return()=>delete u[k];},
  ()=>{farPeople[1].buildOrder=hut.id;return()=>delete farPeople[1].buildOrder;},
 ];
 for(const setup of checks){const restore=setup(),before=JSON.stringify(g.state);const r=secedeHall(g,far.id,'recognised');
  assert.equal(r.ok,false);assert.match(r.reason,/split|stays attached/);assert.equal(JSON.stringify(g.state),before,'nothing changed');restore();}
 assert.equal(secedeHall(g,far.id,'recognised').ok,true,'clean hall leaves');
});
test('a refused recognition stays attached at breakaway and leaves at the next review once the work is done',()=>{
 const{g,far,rec}=strain(realmFixture());
 rec().stage='breakaway';rec().allegiance=0;g.state.production={version:1,projects:[{id:900001,team:0,recipe:'cookMeat',workplace:far.id,actorId:null,phase:'paused'}],metrics:{}};
 const n=g.state.tribes.length,r=answerHallDecision(g,far.id,'recognise');assert.equal(r.ok,true);assert.equal(r.team,undefined);
 assert.equal(rec().secede,'recognised');assert.equal(g.state.buildings.find(b=>b.id===far.id).team,0);
 g.state.time+=200;let out=reviewHall(g,rec());assert.ok(!out.left,'still split');assert.equal(g.state.buildings.find(b=>b.id===far.id).team,0);
 delete g.state.production;g.state.time+=200;out=reviewHall(g,rec());assert.equal(out.left,true);
 assert.equal(g.state.buildings.find(b=>b.id===far.id).team,n);assert.equal(g.state.settlements.departed.at(-1).how,'recognised');
});
