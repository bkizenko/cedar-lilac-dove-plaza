import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {beginFoodDemandTick,endFoodDemandTick} from '../src/game/settlement.ts';
import {populate} from './population-fixture.mjs';

function village(t){
 const random=Math.random;
 t.after(()=>{Math.random=random;});
 const g=new Game();populate(g,100);
 const u=g.state.units[0];
 g.state.units=[u];g.state.forage=[];g.state.buildings=[g.state.buildings[0]];
 Object.assign(u,{x:0,z:40,order:'idle',node:null,job:'food',jobLock:true,workCheckAt:0});
 g.rebuildWalk();g.workBoard.reset();
 return {g,u};
}
function assign(g,u){
 u.workCheckAt=0;
 beginFoodDemandTick(g);
 try{g.workBoard.assign(g,u);}
 finally{endFoodDemandTick(g);}
}
test('fully explored assignments bypass empty searches only within the current slice',t=>{
 const {g,u}=village(t);
 const search=g.findExploreTarget.bind(g);
 let calls=0;
 g.findExploreTarget=actor=>{calls++;return search(actor);};
 assign(g,u);
 assert.equal(calls,0);assert.equal(u.order,'idle');
 g.workBoard.assign(g,Object.assign(u,{workCheckAt:0}));
 assert.equal(calls,1,'outside the step the live resolver runs');
 g.vision.fill(0);
 assign(g,u);
 assert.equal(calls,2);assert.equal(u.order,'explore');
});
test('a fresh fog grid invalidates the shortcut even during a slice',t=>{
 const {g,u}=village(t);
 beginFoodDemandTick(g);
 try{
   g.workBoard.assign(g,u);
   assert.equal(u.order,'idle');
   g.vision=new Uint8Array(g.vision.length);
   u.workCheckAt=0;g.workBoard.assign(g,u);
   assert.equal(u.order,'explore');
 }finally{endFoodDemandTick(g);}
});
test('Lab reveal still runs the ordinary search resolver',t=>{
 const {g,u}=village(t);
 g.testMode=true;g.revealMap=true;g.updateVision(0);
 const search=g.findExploreTarget.bind(g);
 let calls=0;
 g.findExploreTarget=actor=>{calls++;return search(actor);};
 assign(g,u);assert.equal(calls,1);assert.equal(u.order,'idle');
});
for(const [x,cornerstone,urgent,allowed] of [[100,false,false,true],[101,false,false,false],[135,true,false,true],[135,false,true,true],[201,false,true,false]]){
 test('patch at '+x+'m, cornerstone '+cornerstone+', emergency '+urgent,t=>{
   const {g,u}=village(t);
   if(urgent){
    Object.assign(g.tribe(0),{food:0,foodLots:{}});
    g.state.laborPolicy='food';g.state.autoWorkEnabled=true;
    u.jobLock=false;
   }
   const patch={id:g.id(),kind:'forage',x,z:u.z,y:4,amount:240,maxAmt:240,regenT:0,rich:1,scale:1};
   g.state.forage.push(patch);
   if(cornerstone)g.state.buildings.push(g.makeBld('cornerstone',x,54,0));
   g.rebuildWalk();g.workBoard.reset();
   assign(g,u);
   assert.equal(u.node===patch,allowed,u.workReason);
 });
}
