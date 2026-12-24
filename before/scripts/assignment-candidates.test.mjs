import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {WorkBoard,beginFoodDemandTick,endFoodDemandTick} from '../src/game/settlement.ts';
import {foodGuardActive} from '../src/game/foodGuard.ts';
import {populate} from './population-fixture.mjs';

test('overlapping timber districts keep source order across 32-bit boundaries and clear for the next worker',()=>{
 const board=new WorkBoard();
 const nodes=Array.from({length:131},(_,i)=>({id:i+1,x:i%2?1:400,z:1}));
 const snap={nodes,incl:new Uint8Array(nodes.length).fill(1),mark:new Uint32Array(Math.ceil(nodes.length/32))};
 const g={state:{buildings:[{team:1,type:'lumber',x:0,z:0},{team:1,type:'townhall',x:0,z:0}]},
  campOf:()=>({x:0,z:0}),finished:()=>true};
 const expected=nodes.flatMap((_,i)=>i%2?[i]:[]);
 for(const i of [31,32,63,64,127,130]){
  snap.incl[i]=0;
  const actual=board.candidateTrees(g,{team:1},snap,()=>[],()=>[]);
  assert.deepEqual(actual,expected.filter(n=>n!==i));
  assert.ok(snap.mark.every(n=>n===0));
  snap.incl[i]=1;
 }
 g.state.buildings=[];g.campOf=()=>({x:400,z:0});
 assert.deepEqual(board.candidateTrees(g,{team:1},snap,()=>[],()=>[]),nodes.flatMap((_,i)=>i%2?[]:[i]));
});
function village(t){
 const random=Math.random;t.after(()=>{Math.random=random;});
 const g=new Game();populate(g,100);
 const u=g.state.units[0];
 g.state.units=[u];g.state.buildings=[g.state.buildings[0]];g.state.forage=[];
 Object.assign(u,{x:0,z:40,order:'idle',node:null,job:'food',jobLock:true,workCheckAt:0});
 return {g,u};
}
test('marked trees and remote lumber sites keep their place alongside the local forest',t=>{
 const {g,u}=village(t);foodGuardActive(g);
 const nodes=Array.from({length:68},(_,i)=>({id:i+1,x:[0,250,-300,400][i%4],z:u.z}));
 const snap={nodes,incl:new Uint8Array(nodes.length).fill(1),mark:new Uint32Array(3)};
 g.chopMarks.add(nodes[63].id);g.chopMarks.add(nodes[32].id);
 const lumber=()=>[{x:250,z:u.z},{x:0,z:u.z}];
 assert.deepEqual(g.workBoard.candidateTrees(g,u,snap,lumber,()=>[]),nodes.flatMap((_,i)=>i%4<2||i===63?[i]:[]));
 g.chopMarks.clear();
 assert.deepEqual(g.workBoard.candidateTrees(g,u,snap,()=>[],()=>[]),nodes.flatMap((_,i)=>i%4===0?[i]:[]));
});
test('bank fishing still respects normal and emergency reach and distant cornerstones',t=>{
 const {g,u}=village(t);
 const fish={id:g.id(),kind:'fish',x:100,z:u.z,y:4,amount:240,maxAmt:240,regenT:0,rich:1,scale:1};
 g.state.fish=[fish];
 const check=(x,expected)=>{
  fish.x=x;u.order='idle';u.node=null;u.workCheckAt=0;
  g.rebuildWalk();g.workBoard.reset();beginFoodDemandTick(g);
  try{g.workBoard.assign(g,u);}finally{endFoodDemandTick(g);}
  assert.equal(u.node===fish,expected,x+' m '+u.workReason);
 };
 check(100,true);check(101,false);
 Object.assign(g.tribe(0),{food:0,foodLots:{}});g.state.laborPolicy='food';g.state.autoWorkEnabled=true;u.jobLock=false;
 check(200,true);check(201,false);
 g.state.buildings.push(g.makeBld('cornerstone',240,54,0));
 check(240,true);
});
