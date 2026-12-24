import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {reviewAutomaticFoodProcessing} from '../src/game/cerealProcessing.ts';
import {foodInventory,readyFoodStock} from '../src/game/pantry.ts';
import {productionAI} from '../src/game/production.ts';

function towns(){
 const g=new Game();g.reset(42,10);g.enterIsland();
 Object.assign(g.state,{units:[],buildings:[],time:950,autoWorkEnabled:true,fullAutonomy:false,
  laborPolicy:'balanced',weather:'clear',campSites:[{team:0,x:0,z:30}]});
 g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];
 Object.assign(g.tribe(0),{wood:10,food:4,foodLots:{fish:4},items:{}});
 const far=g.makeBld('hearth',-108,30,0),near=g.makeBld('hearth',14,30,0);
 g.state.buildings=[g.makeBld('townhall',-120,30,0),g.makeBld('townhall',0,30,0),far,near];
 for(const b of g.state.buildings)b.y=4;
 g.rebuildWalk();g.vision.fill(2);
 const cook=g.spawnUnit('worker',0,36,0);
 Object.assign(cook,{order:'hold',jobLock:false,y:4,hunger:0});
 return {g,far,near,cook};
}

test('ordinary Auto uses a local hearth even when the distant one was built first',()=>{
 const {g,near,cook}=towns();
 assert.ok(reviewAutomaticFoodProcessing(g,0,cook.id));
 const [batch]=g.state.production.projects;
 assert.equal(batch.actorId,cook.id);
 assert.equal(batch.workplace,near.id);
 assert.equal(batch.recipe,'cookFish');
 assert.equal(foodInventory(g.tribe(0)).fish??0,0);
 assert.equal(g.tribe(0).wood,9);
 assert.equal(readyFoodStock(g.tribe(0)).units,0);
 for(let i=0;i<400&&batch.phase!=='complete';i++){
  g.state.time+=.2;g.navBudget=4;productionAI(g,cook,.2);
 }
 assert.equal(batch.phase,'complete');
 assert.equal(g.state.production.metrics.edibleFoodProduced,4);
});

test('a locked delivery worker cannot volunteer another cook, and an unfinished hearth is skipped',()=>{
 const {g,far,near,cook}=towns();
 const locked=g.spawnUnit('worker',0,36,0);
 Object.assign(locked,{order:'hold',jobLock:true,job:'wood',y:4});
 assert.equal(reviewAutomaticFoodProcessing(g,0,locked.id),false);
 assert.equal(foodInventory(g.tribe(0)).fish,4);
 near.build=.5;
 assert.ok(reviewAutomaticFoodProcessing(g,0,cook.id));
 const [batch]=g.state.production.projects;
 assert.equal(batch.actorId,cook.id);
 assert.equal(batch.workplace,far.id);
});
