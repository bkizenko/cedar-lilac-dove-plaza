import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {breadCapacity,breadExpansionNeed} from '../src/game/foodCapacity.ts';
import {hearthBacklog} from '../src/game/cerealProcessing.ts';
import {reviewLocalCraft,townNeeds} from '../src/game/settlements/localWork.ts';

const setup=()=>{
 const f=realmFixture({request:{realmVersion:1},charter:'town',farResidents:24});
 const {g,far}=f,t=g.tribe(0);g.state.autoWorkEnabled=false;g.exploredAt=()=>true;
 Object.assign(t,{food:2500,foodLots:{provisions:500,grain:2000},items:{flour:80},wood:300,stone:200});
 t.survival??={};t.survival.waterLiters=200;
 const add=(type,x,z)=>{const b=g.makeBld(type,x,z,0);g.state.buildings.push(b);return b;};
 const mill=add('grindingStone',far.x+12,far.z+8),oven=add('oven',far.x-12,far.z+8),hearth=add('hearth',far.x-10,far.z-12);g.rebuildWalk();
 return {...f,t,add,mill,oven,hearth};
};
test('grain stock requests bread capacity instead of redundant hearths',()=>{
 const {g,t,mill,oven}=setup();
 const before=breadCapacity(g,0,[mill,oven]);assert.ok(before.milling>0&&before.baking>0);
 assert.equal(hearthBacklog(g),0);
 assert.equal(breadExpansionNeed(g),'oven','accumulated flour first');
 t.items.flour=0;assert.equal(breadExpansionNeed(g),'grindingStone','then feed the ovens');
 t.foodLots.fish=100;t.food+=100;assert.equal(hearthBacklog(g),100);
 mill.w*=2;assert.ok(breadCapacity(g,0,[mill,oven]).milling>before.milling);
});
test('autonomous local kitchens reserve parallel real oven batches instead of hearth bread',()=>{
 const {g,t,far,farPeople,capPeople,oven,hearth}=setup();
 const before=t.items.flour;
 reviewLocalCraft(g,far,[oven,hearth],farPeople.slice(),undefined);
 const jobs=g.state.production.projects.filter(p=>p.phase!=='complete');
 assert.equal(jobs.filter(p=>p.workplace===oven.id).length,2);
 assert.ok(jobs.every(p=>p.workplace!==hearth.id));
 assert.ok(jobs.every(p=>farPeople.some(u=>u.id===p.actorId)));
 assert.ok(!capPeople.some(u=>u.productionProjectId));
 assert.equal(t.items.flour,before-8);
});
test('town growth requests grain milling from local fields, not retired threshing floors',()=>{
 const {g,t,far,add}=setup();t.cultivated=['grain'];t.seeds=100;
 const farm=add('farm',far.x+25,far.z+25);farm.cropType='grain';
 const needs=townNeeds(g,far,[far,farm]);
 assert.ok(needs.some(n=>n.type==='grindingStone'));
 assert.ok(!needs.some(n=>n.type==='threshingFloor'));
});
