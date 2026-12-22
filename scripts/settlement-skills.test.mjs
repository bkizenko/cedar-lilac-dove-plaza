import test from 'node:test';
import assert from 'node:assert/strict';
import {settlementCraftRate,recordSettlementBatch,settlementSkillCard,LOCAL_CRAFT_BONUS} from '../src/game/settlementSkills.ts';
import {Game} from '../src/game/sim.ts';
import {beginProduction,productionIssue,productionAI,PRODUCTION_RECIPES} from '../src/game/production.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {sanitizeSettlementsState} from '../src/game/settlements/schema.ts';
import {xpCap} from '../src/game/skills.ts';

function fixture(){
 const g=new Game();g.reset(1,14,{size:1040,layout:"pangaea"});g.enterIsland();
 g.world.heights.fill(4);g.vision.fill(2);
 Object.assign(g.state,{buildings:[],units:[],time:240,weather:'clear',autoWorkEnabled:false});
 Object.assign(g.tribe(0),{food:300,foodLots:{provisions:300},wood:100,items:{clay:24}});
 if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=100;
 const add=(type,x,z=0)=>{const b=g.makeBld(type,x,z,0);g.state.buildings.push(b);return b;};
 const home=add('townhall',0),remote=add('townhall',110),a=add('hearth',12),b=add('hearth',100);
 const u=g.spawnUnit('worker',6,0,0);u.homeHall=home.id;u.order='hold';g.rebuildWalk();
 return{g,home,remote,a,b,u};
}
test('a real delivered batch teaches the workplace town only, through save/reload',()=>{
 const {g,home,remote,a,b,u}=fixture();
 const show=()=>settlementSkillCard(g,home.id);
 assert.ok(show().natural);assert.deepEqual(show().rows,[]);assert.equal(home.localPractice,undefined);
 assert.equal(beginProduction(g,'formClayHand',a.id,u.id),true,productionIssue(g,'formClayHand',a.id));
 const project=g.state.production.projects.at(-1);
 for(let i=0;i<1800&&project.phase!=='complete';i++){
  assert.equal(home.localPractice,undefined);g.state.time+=.1;g.navBudget=40;productionAI(g,u,.1);
 }
 assert.equal(project.phase,'complete');
 assert.equal(g.tribe(0).items.greenware,PRODUCTION_RECIPES.formClayHand.outputs.greenware);
 assert.equal(show().rows[0].id,'pottery');assert.equal(show().rows[0].batches,1);
 assert.ok(settlementCraftRate(g,a,'fireClayHand')>1);
 assert.equal(settlementCraftRate(g,a,'cookFish'),1);
 assert.equal(settlementCraftRate(g,b,'formClayHand'),1);assert.equal(remote.localPractice,undefined);
 const saved=decodeGame(encodeGame(g));assert.deepEqual(settlementSkillCard(saved,home.id),show());
});
test('local rate is bounded, ignores distant and hostile jobs, and strips damaged optional records',()=>{
 const {g,home,remote,a,b}=fixture();
 for(let i=0;i<50;i++)recordSettlementBatch(g,0,b.id,'formClayHand',200);
 assert.equal(remote.localPractice.pottery.xp,xpCap('pottery'));
 assert.ok(settlementCraftRate(g,b,'formClayHand')<=1+LOCAL_CRAFT_BONUS);
 assert.equal(settlementCraftRate(g,a,'formClayHand'),1);
 recordSettlementBatch(g,1,a.id,'formClayHand',100);assert.equal(home.localPractice,undefined);
 b.x=444;recordSettlementBatch(g,0,b.id,'formClayHand',100);
 assert.equal(remote.localPractice.pottery.batches,50);
 home.localPractice={pottery:{xp:NaN,batches:3},smithing:{xp:1e8,batches:5},fake:{xp:8,batches:0}};
 a.localPractice={pottery:{xp:100,batches:2}};
 sanitizeSettlementsState(g.state);assert.equal(a.localPractice,undefined);
 assert.deepEqual(home.localPractice,{smithing:{xp:xpCap('smithing'),batches:5}});
});
