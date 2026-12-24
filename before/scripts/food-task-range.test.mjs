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

function herd(t){
 const fixture=village(t),{g}=fixture;
 const deer=x=>({id:g.id(),species:'deer',hp:30,maxHp:30,x,z:50,y:4});
 const a=deer(270),b=deer(-270);
 g.state.wildlife=[a,b,...Array.from({length:72},(_,i)=>deer(350+i))];
 return {...fixture,a,b};
}

test('a herd entering and leaving reach between resident turns keeps source order and current visibility',t=>{
 const {g,board,a,b,choose}=herd(t);
 board.beginResidentTurns();
 assert.equal(choose(0),null);
 const list=board.tasks.get(0);
 assert.ok(board.preyBand?.cells.size);
 board.endResidentTurns();
 a.x=100;b.x=-100;
 board.beginResidentTurns();
 assert.equal(choose(0),a);
 const cache=board.preyBand;
 assert.equal(choose(-1),b);
 g.vision.fill(1);assert.equal(choose(0),null);
 g.vision.fill(2);assert.equal(choose(0),a);
 a.hp=0;assert.equal(choose(0),b);
 assert.equal(board.preyBand,cache);
 board.endResidentTurns();
 b.x=180;assert.equal(choose(0),null);
 b.x=70;assert.equal(choose(0),b);
 assert.equal(board.preyBand,undefined);
 assert.equal(board.tasks.get(0),list);
});

test('live prey search respects new cornerstones, food emergencies and replacement lists in the same turn',t=>{
 const {g,board,u,a,b,choose}=herd(t);
 a.x=200;
 board.beginResidentTurns();
 assert.equal(choose(0),null);
 const old=board.preyBand;
 const stone=g.makeBld('cornerstone',200,64,0);
 g.state.buildings.push(stone);
 assert.equal(choose(0),a);
 stone.hp=0;
 assert.equal(choose(0),null);
 Object.assign(g.tribe(0),{food:0,foodLots:{}});
 Object.assign(g.state,{laborPolicy:'food',autoWorkEnabled:true});
 Object.assign(u,{jobLock:false,hunger:65});
 invalidateFoodGuard(g);foodGuardActive(g);
 assert.equal(choose(0),a);
 assert.equal(choose(-1),null);
 b.x=40;g.state.wildlife.shift();board.invalidateTasks();
 assert.equal(choose(0),b);
 assert.notEqual(board.preyBand,old);
 board.endResidentTurns();
});

test('simulation releases the shared search before wildlife move',t=>{
 const {g,board}=village(t);
 let turns=0,moves=0;
 const start=board.beginResidentTurns.bind(board),move=g.tickWildlife.bind(g);
 board.beginResidentTurns=()=>{turns++;start();};
 g.tickWildlife=dt=>{moves++;assert.equal(board.inResidentTurns,false);return move(dt);};
 g.state.paused=false;
 g.step(1/30);
 assert.ok(turns>0);
 assert.equal(turns,moves);
 assert.equal(board.inResidentTurns,false);
 assert.deepEqual(g.simulationErrors,[]);
});
