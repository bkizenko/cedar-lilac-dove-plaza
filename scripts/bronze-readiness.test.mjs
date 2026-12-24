import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Game} from '../src/game/sim.ts';
import {AGE_COST} from '../src/game/constants.ts';
import {runExtensionTicks} from '../src/game/extensions.ts';
import {grantMethodInsight,addMethodHolder,methodWorking} from '../src/game/methods/index.ts';
import {buildingEraIssue} from '../src/game/methodGates.ts';
import {AgeReadiness} from '../src/ui/AgeReadiness.tsx';
const {KnowledgePanel}=await import('../src/ui/KnowledgePanel.tsx');

function fixture(methods){
 const g=new Game();g.reset(4242,10,methods?{methodsVersion:1}:undefined);g.enterIsland();
 g.world.heights.fill(4);g.state.units=[];g.state.buildings=[];
 for(const [i,type] of ['townhall','hut','farm','warehouse','workshop'].entries())g.state.buildings.push(g.makeBld(type,i*14,38,0));
 for(let i=0;i<AGE_COST[1].pop;i++)g.spawnUnit('worker',i%4,50+Math.floor(i/4),0);
 Object.assign(g.tribe(0),{food:2000,wood:2000,stone:2000,age:0,stoneStage:2});
 g.state.time=200;g.state.weather='clear';g.rebuildWalk();
 if(methods)runExtensionTicks(g,1);
 return g;
}
function learn(g,id){
 grantMethodInsight(g,0,id,1,'lesson');for(const u of g.state.units.slice(0,6))addMethodHolder(g,0,id,u.id,'lesson','taught');
 assert.ok(methodWorking(g,0,id));
}
const readiness=g=>renderToStaticMarkup(createElement(AgeReadiness,{engine:{game:g},hud:g.snapshot(),onAdvance(){}}));
const knowledge=g=>renderToStaticMarkup(createElement(KnowledgePanel,{engine:{game:g},expanded:true,advanceTo:{index:1,name:'Bronze'}}));
const metal=g=>{for(const type of ['kiln','forge'])g.state.buildings.push(g.makeBld(type,70+(type==='kiln'?14:0),38,0));learn(g,'metal.oreSmelting');learn(g,'metal.forgeHearth');};
test('Neolithic villages reach the Bronze Age by working metal, and need no orchard, vineyard, palisade or lookout',()=>{
 const g=fixture(true);
 const html=readiness(g);
 assert.match(html,/It comes when metal is worked at a forge/);
 assert.match(html,/Nothing is paid for an age/);
 assert.doesNotMatch(html,/watchtower|lookout|olive|vine|grape|pressing/i);
 assert.match(knowledge(g),/Counts for Bronze/);
 learn(g,'arms.spearDrill');assert.match(g.ageUpIssue(),/worked at a forge/);
 metal(g);assert.equal(g.ageUpIssue(),null);
 assert.equal(g.snapshot().canAge,true);g.tryAgeUp();assert.equal(g.state.pendingAge,true);
 g.commitAge(0,'econ');assert.equal(g.tribe(0).age,1);
 assert.match(buildingEraIssue(g,'watchtower'),/watchtower/i);assert.match(buildingEraIssue(g,'vineyard'),/vine/i);
});
test('old optional discoveries still count and unlock the same buildings',()=>{
 const g=fixture(true);learn(g,'field.orchard');learn(g,'build.lookout');assert.match(g.ageUpIssue(),/worked at a forge/);metal(g);
 assert.equal(g.ageUpIssue(),null);assert.equal(buildingEraIssue(g,'watchtower'),null);
 assert.equal(buildingEraIssue(g,'vineyard'),null);assert.doesNotMatch(knowledge(g),/timber lookout/i);
});
test('a legacy village has no method requirement or method filter',()=>{
 const g=fixture(false);assert.equal(g.state.methods,undefined);
 assert.doesNotMatch(readiness(g),/methods of your choice/);assert.doesNotMatch(knowledge(g),/Counts for Bronze/);
 assert.equal(g.ageUpIssue(),null);g.commitAge(0,'econ');assert.equal(g.tribe(0).age,1);
 assert.equal(buildingEraIssue(g,'watchtower'),null);assert.equal(buildingEraIssue(g,'vineyard'),null);
});
