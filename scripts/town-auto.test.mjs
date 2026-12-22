import {workerAuto} from '../src/game/settlements/localPolicy.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {reviewTowns,localAuto} from '../src/game/settlements/localWork.ts';
import {boundaries} from '../src/scene/hallBorders.ts';
const send=(g,cmd)=>{assert.ok(isEngineDispatchCommand(cmd));return applyEngineCommand(g,cmd,{selectedUnitIds:[]});};
test('nearest-hall borders stop at the third district',()=>{
 const edges=boundaries([{x:-30,z:0},{x:30,z:0},{x:0,z:30}],100);
 assert.equal(edges.length,3);assert.equal(edges[0].a.x,0);assert.equal(edges[0].b.z,0);
});
test('chartered town works with capital manual, pauses independently',()=>{
 const {g,far,cap,farPeople,capPeople}=realmFixture({request:{realmVersion:1},charter:'town'});
 g.exploredAt=()=>true;g.state.autoWorkEnabled=false;
 assert.ok(localAuto(g,far.id));assert.ok(!localAuto(g,cap.id));
 const toggle=enabled=>send(g,{kind:'town-auto',hall:far.id,enabled});
 assert.ok(toggle(false).accepted);
 g.state.autoWorkEnabled=true;assert.ok(!workerAuto(g,far.id));assert.ok(workerAuto(g,cap.id));g.state.autoWorkEnabled=false;
 reviewTowns(g);assert.equal(g.state.buildings.length,3);
 assert.ok(toggle(true).accepted);reviewTowns(g);assert.equal(g.state.buildings.length,4);
 assert.equal(g.state.autoWorkEnabled,false);assert.ok(farPeople.some(u=>u.buildOrder||u.sitePreparationId));assert.ok(!capPeople.some(u=>u.buildOrder));
});
test('dispatch starts a paid hall and the people actually finish it',()=>{
 const {g}=realmFixture({request:{realmVersion:1},capResidents:9,farResidents:2});
 g.exploredAt=()=>true;g.state.autoWorkEnabled=false;g.state.raidT=1e8;g.state.weatherT=1e8;
 const res=send(g,{kind:'found-town',charter:'town',x:-260,z:170});assert.ok(res.accepted,res.reason);
 const hall=g.state.buildings.find(b=>b.type==='townhall'&&b.z===170);assert.ok(hall);
 assert.ok(g.state.units.some(u=>u.homeHall===hall.id&&u.buildOrder===hall.id));
 for(let i=0;i<2000&&!g.finished(hall);i++){g.state.paused=false;g.step(.2);}
 assert.ok(g.finished(hall),JSON.stringify([hall.build,hall.plannedCost,g.state.units.filter(u=>u.homeHall===hall.id).map(u=>[u.order,u.x,u.z,u.workReason]),g.simulationErrors]));
 const report=g.state.realm.reports.find(r=>r.cause==='settlements:built'&&r.scope.hallId===hall.id);
 assert.deepEqual(report?.jump,{x:hall.x,z:hall.z});
 assert.match(report.text,/Auto Work on/);
 assert.equal(workerAuto(g,hall.id),true);
 assert.ok(boundaries(g.state.buildings.filter(b=>b.type==='townhall'&&g.finished(b)),520).length>=2);
});

import {offerLandParty,partyOptionId} from '../src/game/settlements/volunteers.ts';
import {hearthLedger} from '../src/game/settlements/hearthCap.ts';
test('a live settlement decision from Reports dispatches a party once',()=>{
 const {g,cap,capPeople}=realmFixture({capResidents:13,farResidents:4,request:{realmVersion:1}});
 g.state.time=1000;g.exploredAt=()=>true;for(const u of capPeople)u.order='idle';
 const p=offerLandParty(g,hearthLedger(g,0).find(h=>h.hall===cap.id),true);assert.ok(p);
 p.site={x:-260,z:170};
 const cmd={kind:'settlement-decision',option:partyOptionId(p.id,'found-town')};
 const result=send(g,cmd);assert.ok(result.accepted,result.reason);assert.equal(send(g,cmd).accepted,false);
 assert.equal(g.state.buildings.filter(b=>b.type==='townhall').length,3);
 assert.ok(!g.state.realm.reports.some(r=>r.id===p.reportId));
});
test('an unfunded site can replace its builder without taking the entire town off gathering',()=>{
 const {g,far,farPeople}=realmFixture({request:{realmVersion:1},charter:'town'});
 g.state.autoWorkEnabled=false;g.tribe(0).wood=0;
 const site=g.makeBld('hut',far.x-17,far.z,0);site.build=0;site.plannedCost={wood:20};g.state.buildings.push(site);
 reviewTowns(g);reviewTowns(g);
 assert.equal(farPeople.filter(u=>u.buildOrder===site.id).length,1);
 assert.equal(g.tribe(0).wood,0);
});
