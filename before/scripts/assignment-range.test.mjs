import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {foodGuardActive,foodGuardFresh,invalidateFoodGuard} from '../src/game/foodGuard.ts';
import {populate} from './population-fixture.mjs';

function village(t){
 const original=Math.random;t.after(()=>{Math.random=original;});
 const g=new Game();populate(g,100);
 const u=g.state.units[0];
 g.state.units=[u];g.state.buildings=[g.state.buildings[0]];g.state.forage=[];
 Object.assign(u,{x:0,z:50,y:4,order:'idle',jobLock:true,job:'food',node:null,workCheckAt:0});
 g.state.trees=[{kind:'tree',id:g.id(),x:10,z:50,y:4,amount:80,maxAmt:80,scale:1,rich:1,regenT:0}];
 g.rebuildWalk();g.workBoard.reset();
 return {g,u,board:g.workBoard};
}

test('locked food workers skip timber only after a local settlement has a fresh food guard',t=>{
 const {g,u,board}=village(t);
 g.state.settlements={capital:u.homeHall+1,halls:[{hall:u.homeHall}]};
 invalidateFoodGuard(g);
 const candidates=board.candidateTrees;
 let calls=0;
 board.candidateTrees=function(...args){calls++;return candidates.apply(this,args);};
 const assign=job=>{
  Object.assign(u,{order:'idle',job,searchJob:undefined,node:null,workCheckAt:0});
  board.assign(g,u);
 };
 assert.equal(foodGuardFresh(g),false);
 assign('food');
 assert.equal(calls,1);assert.equal(foodGuardFresh(g),true);
 assert.equal(u.node,null);
 assign('food');assert.equal(calls,1);assert.equal(u.node,null);
 assign('wood');assert.equal(calls,2);assert.equal(u.node,g.state.trees[0]);
});

test('moving game uses its current position and visibility between task refreshes',t=>{
 const {g,u,board}=village(t);
 const deer={id:g.id(),species:'deer',hp:30,maxHp:30,x:101,z:50,y:4};
 g.state.wildlife=[deer];
 const check=(x,expected)=>{
  deer.x=x;
  Object.assign(u,{order:'idle',node:null,searchJob:undefined,workCheckAt:0});
  board.assign(g,u);
  assert.equal(u.node===deer,expected,x+' m '+u.workReason);
  board.occupancy.clear();
 };
 check(101,false);
 const list=board.tasks.get(0);
 assert.ok(list.some(t=>t.node===deer));
 check(100,true);
 check(103,false);
 g.vision.fill(1);check(40,false);
 g.vision.fill(2);check(40,true);
 assert.equal(board.tasks.get(0),list);
 g.state.buildings.push(g.makeBld('cornerstone',240,63,0));g.rebuildWalk();board.reset();
 check(240,true);
});

test('emergency hunting keeps the 200 m boundary and same-score source order',t=>{
 const {g,u,board}=village(t);
 Object.assign(g.tribe(0),{food:0,foodLots:{}});
 Object.assign(g.state,{laborPolicy:'food',autoWorkEnabled:true});
 Object.assign(u,{jobLock:false,hunger:65});
 const first={id:g.id(),species:'deer',hp:30,maxHp:30,x:201,z:50,y:4};
 const second={...first,id:g.id(),x:-200};
 g.state.wildlife=[first,second];invalidateFoodGuard(g);foodGuardActive(g);
 board.assign(g,u);assert.equal(u.node,second);
 first.x=200;board.occupancy.clear();
 Object.assign(u,{order:'idle',node:null,workCheckAt:0});
 board.assign(g,u);assert.equal(u.node,first);
});
