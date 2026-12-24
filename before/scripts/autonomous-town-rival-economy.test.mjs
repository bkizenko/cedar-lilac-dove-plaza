import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {reviewRivalFoodProcessing} from '../src/game/rivalFoodProcessing.ts';
import {townNeeds} from '../src/game/settlements/localWork.ts';

test('an established rival bakes real flour in its oven and pays the batch once',()=>{
 const {g,far,farPeople}=realmFixture({request:{realmVersion:1},charter:'town',farResidents:24});
 const own=[far,...farPeople];for(const x of own)x.team=1;
 for(const u of farPeople){u.order='hold';u.x=far.x+5;u.z=far.z;u.jobLock=false;}
 const t=g.tribe(1);Object.assign(t,{alive:true,animalProcessingVersion:1,food:1000,foodLots:{provisions:1000},items:{flour:24},wood:100,stone:100});t.survival.waterLiters=100;
 // Make a hall cache available beside the actual oven.
 const oven=g.makeBld('oven',far.x+10,far.z+10,1);oven.build=1;g.state.buildings.push(oven);
 g.rebuildWalk();g.state.time=30;
 const before=t.items.flour;
 assert.equal(reviewRivalFoodProcessing(g,1),true);
 const paid=g.state.production?.projects.find(p=>p.team===1&&p.workplace===oven.id);
 assert.ok(paid, 'The rival should pay a real bread batch at an existing oven');
 assert.match(paid.recipe,/^bakeBread/);assert.ok(t.items.flour<before);
 assert.ok(farPeople.some(u=>u.id===paid.actorId));
 assert.doesNotThrow(()=>reviewRivalFoodProcessing(g,1));
});

test('town plans new quarry when old seam and surrounding stone are exhausted',()=>{
 const {g,far}=realmFixture({request:{realmVersion:1},charter:'town',farResidents:12});
 g.exploredAt=()=>true;
 const depleted=g.makeBld('quarry',far.x-35,far.z,0);
 depleted.excavation={remaining:0,dug:80,quality:1};
 g.state.buildings.push(depleted);
 g.state.stones=[];
 for(let i=0;i<4;i++)g.state.stones.push({id:g.id(),kind:'stone',amount:80,maxAmt:80,x:far.x+42+i*2,z:far.z,y:4,scale:1,rich:1,regenT:0});
 const need=townNeeds(g,far,[far,depleted]).find(n=>n.type==='quarry');
 assert.ok(need);assert.ok(need.anchors.every(p=>p.x>far.x));
});
