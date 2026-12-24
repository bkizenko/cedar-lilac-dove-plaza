import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {reviewVolunteers} from '../src/game/settlements/volunteers.ts';
import {surveyTarget} from '../src/game/settlements/scoutRoute.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
const send=g=>applyEngineCommand(g,{kind:'send-settlers'});
function fixture(){
 const f=realmFixture({capResidents:8,farResidents:3});
 const {g,capPeople}=f;
 g.vision.fill(0);g.state.autoWorkEnabled=false;g.state.time=800;delete g.state.fullAutonomy;
 for(const u of capPeople)u.order='idle';
 capPeople[0].jobLock=true;capPeople[1].selected=true;
 return f;
}
test('manual one-off survey works before crowding with Auto off, dispatches one named explorer and cancels without a hall charge',()=>{
 const {g,cap,capPeople}=fixture();
 const wood=g.tribe(0).wood;
 assert.ok(isEngineDispatchCommand({kind:'send-settlers'}));
 const r=send(g);assert.ok(r.accepted,r.reason);
 const p=g.state.settlements.parties?.find(p=>p.survey);assert.ok(p,r.reason);
 assert.ok(p.members.includes(p.scoutId));assert.ok(!p.members.includes(capPeople[0].id)&&!p.members.includes(capPeople[1].id));
 const u=g.state.units.find(x=>x.id===p.scoutId);
 assert.ok(u.expedition||u.exploreAfterDelivery);const target=surveyTarget(g,u);
 assert.ok(Math.hypot(target.x-cap.x,target.z-cap.z)>220);
 assert.equal(send(g).accepted,false);assert.equal(g.tribe(0).wood,wood);
 reviewVolunteers(g);assert.equal(g.state.buildings.filter(b=>b.type==='townhall').length,2);
 const copy=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 const q=copy.state.settlements.parties.find(p=>p.survey);assert.equal(q.scoutId,u.id);assert.equal(q.approved,'town');
 assert.ok(applyEngineCommand(copy,{kind:'recall-settlers'}).accepted);
 assert.equal(copy.state.settlements.parties?.some(p=>p.survey)??false,false);
 assert.equal(copy.tribe(0).wood,wood);
});
test('known viable frontier sends the families straight to one funded town, without a camera target',()=>{
 const {g,cap}=fixture();g.vision.fill(2);
 const s=g.state;
 s.buildings.push(g.makeBld('well',-272,318,0));
 for(const [kind,x] of [['tree',-240],['forage',-213]])s[kind==='tree'?'trees':kind].push({kind,id:g.id(),x,z:318,y:4,amount:30,maxAmt:30,rich:1,regenT:0,scale:1});
 g.rebuildWalk();
 const r=send(g);assert.ok(r.accepted,r.reason);
 const sites=s.buildings.filter(b=>b.type==='townhall'&&!g.finished(b));assert.equal(sites.length,1,r.reason);
 assert.ok(Math.hypot(cap.x-sites[0].x,cap.z-sites[0].z)>=220);
 assert.ok(s.units.filter(u=>u.homeHall===sites[0].id).length>=2);
 assert.equal(s.settlements.halls.find(h=>h.hall===sites[0].id).charter,'town');
 assert.equal(send(g).accepted,false);
});
