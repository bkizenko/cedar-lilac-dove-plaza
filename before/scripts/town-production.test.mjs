import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {reviewTowns,townNeeds} from '../src/game/settlements/localWork.ts';
import {seasonSecondsOf} from '../src/game/calendarPacing.ts';
import {ensurePolicy} from '../src/game/realm/policy.ts';

function village(){
 const f=realmFixture({request:{realmVersion:1},charter:'town',farResidents:8});
 const {g,far}=f;
 g.state.time=2;g.state.autoWorkEnabled=false;g.state.raidT=1e9;g.state.weatherT=1e9;
 g.exploredAt=()=>true;const t=g.tribe(0);t.cultivated=[];t.seeds=0;
 const scope={kind:'village',hallId:far.id};
 return {...f,t,scope};
}

test('town pays for a field in spring and sends a named resident to actually sow it',()=>{
 const {g,t,farPeople,capPeople,rec}=village();
 t.wood=0;t.stone=0;t.cultivated=['grain'];t.seeds=4;rec().speciality='fields';
 reviewTowns(g);const field=g.state.buildings.at(-1);
 assert.equal(field.type,'farm');assert.equal(t.seeds,0);assert.equal(t.wood,0);
 assert.ok(farPeople.some(u=>u.order==='gather'&&u.node===field));
 assert.ok(!capPeople.some(u=>u.node===field));
 for(let i=0;i<250&&!field.crop.planted;i++){g.state.paused=false;g.step(.2);}
 assert.ok(field.crop.planted>0,'seed paid and work performed');assert.equal(g.state.autoWorkEnabled,false);
});

test('a winter hearth can be built below 25 logs with real stone and no stealing paid or held residents',()=>{
 const {g,farPeople,capPeople,t}=village();
 g.state.time=3*seasonSecondsOf(g.state)+2;t.wood=4;t.stone=4;t.cultivated=['grain'];t.seeds=4;
 farPeople[0].jobLock=true;farPeople[1].selected=true;farPeople[2].productionProjectId=9;
 farPeople[3].stationOnArrival=true;farPeople[4].itemCargo={clay:4};
 reviewTowns(g);const hearth=g.state.buildings.at(-1);
 assert.equal(hearth.type,'hearth');assert.equal(t.wood,0);assert.equal(t.stone,0);assert.equal(t.seeds,4);
 assert.equal(hearth.plannedCost,undefined);
 assert.ok(farPeople.slice(5).some(u=>u.buildOrder===hearth.id));
 assert.ok([...farPeople.slice(0,5),...capPeople].every(u=>!u.buildOrder));
 reviewTowns(g);assert.equal(g.state.buildings.length,4);
});

test('crafts take real clay and a steward budget into account, with no unfunded projects',()=>{
 const {g,t,rec,scope,far}=village();
 rec().speciality='crafts';t.items={clay:4};t.wood=16;t.stone=8;
 const policy=ensurePolicy(g.state.realm,scope);policy.reserves.wood=16;policy.spendCap.wood=8;
 reviewTowns(g);assert.equal(g.state.buildings.length,3);assert.equal(t.wood,16);
 policy.reserves.wood=8;policy.spendCap.wood=3;
 reviewTowns(g);assert.equal(g.state.buildings.length,3);assert.equal(t.wood,16);
 policy.spendCap.wood=8;
 reviewTowns(g);const shop=g.state.buildings.at(-1);
 assert.equal(shop.type,'potter');assert.equal(t.items.clay,4);assert.equal(t.wood,8);assert.equal(t.stone,6);
 assert.equal(policy.spent.res.wood,8);assert.equal(policy.spent.res.stone,2);
 assert.ok(!townNeeds(g,far,[far,shop],policy).some(n=>n.type==='potter'));
});

test('timber towns put a staffed camp by a known stand, not a hut for residents who already have beds',()=>{
 const {g,t,rec,far,farPeople}=village();rec().speciality='timber';
 for(let i=0;i<6;i++)g.state.trees.push({kind:'tree',x:far.x+47+i*2,z:far.z+5,amount:60,maxAmt:60,id:g.id(),y:4,scale:1,rich:1,regenT:0});
 for(const u of farPeople){u.order='gather';u.job='wood';u.node=g.state.trees[0];}
 const before=t.wood;reviewTowns(g);const lumber=g.state.buildings.at(-1);
 assert.equal(lumber.type,'lumber');assert.equal(before-t.wood,16);
 assert.ok(g.state.trees.filter(n=>Math.hypot(n.x-lumber.x,n.z-lumber.z)<14).length>=4);
 assert.ok(farPeople.some(u=>u.buildOrder===lumber.id||u.sitePreparationId===lumber.id));
});
