import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {foodGuardActive,invalidateFoodGuard} from '../src/game/foodGuard.ts';
import {populate} from './population-fixture.mjs';

function village(t){
 const original=Math.random;t.after(()=>{Math.random=original;});
 const g=new Game();populate(g,100);
 const u=g.state.units[0],board=g.workBoard;
 g.state.units=[u];g.state.buildings=[g.state.buildings[0]];
 const food=(x,kind='forage')=>({kind,id:g.id(),x,z:50,y:4,amount:80,maxAmt:80,rich:1,scale:1,regenT:0});
 g.state.forage=Array.from({length:72},(_,i)=>food(-420+i));
 Object.assign(u,{z:50,y:4,jobLock:true,job:'food'});
 g.rebuildWalk();board.reset();
 function choose(x){
  board.occupancy.clear();
  Object.assign(u,{x,order:'idle',node:null,workCheckAt:0,searchJob:undefined});
  board.assign(g,u);
  return u.node;
 }
 return {g,u,board,food,choose};
}

test('neighbours sharing a food list still use exact reach, live amounts and source order',t=>{
 const {g,board,food,choose}=village(t);
 const left=food(-101),right=food(99);
 g.state.forage.push(left,right);
 assert.equal(choose(-49),left);
 const list=board.tasks.get(0);
 assert.ok(list.length>=64);
 assert.equal(choose(-1),left);
 assert.equal(choose(0),right);
 left.amount=0;
 assert.equal(choose(-1),right);
 right.amount=0;
 assert.equal(choose(-1),null);
 assert.equal(board.tasks.get(0),list);
});

test('urgent range and a new task list both take effect for the same worker',t=>{
 const {g,u,board,food,choose}=village(t);
 const far=food(200,'fish');g.state.fish=[far];
 assert.equal(choose(0),null);
 const original=board.tasks.get(0);
 Object.assign(g.tribe(0),{food:0,foodLots:{}});
 Object.assign(g.state,{laborPolicy:'food',autoWorkEnabled:true});
 Object.assign(u,{jobLock:false,hunger:65});
 invalidateFoodGuard(g);foodGuardActive(g);
 assert.equal(choose(0),far);
 assert.equal(board.tasks.get(0),original);
 assert.equal(choose(-1),null);
 g.state.fish=[];const nearby=food(12);g.state.forage.push(nearby);
 board.invalidateTasks();
 assert.equal(choose(0),nearby);
 assert.notEqual(board.tasks.get(0),original);
});

test('a completed cornerstone extends access immediately, and moving prey remains live',t=>{
 const {g,board,food,choose}=village(t);
 const far=food(240),deer={id:g.id(),species:'deer',hp:30,maxHp:30,x:201,z:50,y:4};
 g.state.forage.push(far);g.state.wildlife=[deer];
 assert.equal(choose(0),null);
 const original=board.tasks.get(0);
 deer.x=100;assert.equal(choose(0),deer);
 deer.x=101;assert.equal(choose(0),null);
 const stone=g.makeBld('cornerstone',240,63,0);
 g.state.buildings.push(stone);
 assert.equal(choose(0),far);
 stone.hp=0;
 assert.equal(choose(0),null);
 assert.equal(board.tasks.get(0),original);
});
