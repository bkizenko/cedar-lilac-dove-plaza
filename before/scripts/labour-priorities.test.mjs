import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import * as labour from '../src/game/autoLabour.ts';

function fixture(){
 const g=new Game();g.reset(345,2);g.enterIsland();
 g.state.units=[];g.state.buildings=[];
 g.state.autoWorkEnabled=true;
 g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};
 const t=g.tribe(0);
 Object.assign(t,{wood:100,stone:10,food:1000,foodLots:{provisions:1000}});
 const people=Array.from({length:10},(_,i)=>{
  const p=g.spawnUnit('worker',i,0,0);
  Object.assign(p,{ageT:40000,maturesAt:undefined,order:'idle',jobLock:false});
  return p;
 });
 const plan=g.makeBld('barracks',15,0,0);
 plan.plannedCost={wood:60,stone:50};g.state.buildings.push(plan);
 return {g,t,people,u:people[0],plan};
}

test('one labour decision reads each construction plan and population once',()=>{
 const {g,u}=fixture();
 const buildings=g.state.buildings,popNow=g.popNow.bind(g);
 let lists=0,pops=0;
 Object.defineProperty(g.state,'buildings',{get(){lists++;return buildings;},configurable:true});
 g.popNow=team=>{pops++;return popNow(team);};
 const boost=labour.labourBoosts(g,u);
 assert.equal(boost.stone,labour.AUTO_LABOUR_RULES.boost);
 assert.deepEqual({lists,pops},{lists:1,pops:1});
});

test('a plan raises both stock targets but widens the crew only for the missing material',()=>{
 const {g,t,people,u,plan}=fixture();
 const other=g.makeBld('hut',25,0,0);
 other.plannedCost={wood:60,stone:40};
 g.state.buildings.push(other);
 for(const p of people.slice(1,4))Object.assign(p,{job:'wood',order:'gather'});
 for(const p of people.slice(4,7))Object.assign(p,{job:'stone',order:'gather'});
 assert.deepEqual(labour.siteNeeds(g),{wood:120,stone:90});
 const first=labour.labourPriorities(g,u);
 assert.ok(first.short);
 assert.equal(first.boost.wood,0);
 assert.equal(first.boost.stone,labour.AUTO_LABOUR_RULES.boost);
 t.stone=100;t.wood=0;
 const next=labour.labourPriorities(g,u);
 assert.equal(next.short,false);
 assert.equal(next.boost.wood,labour.AUTO_LABOUR_RULES.boost);
 assert.equal(next.boost.stone,0);
 plan.planPaused=true;other.hp=0;
 assert.deepEqual(labour.siteNeeds(g),{wood:0,stone:0});
 assert.equal(labour.labourPriorities(g,u).boost.wood,0);
});

test('urgent food, raw stock, player locks and world switches remain independent',()=>{
 const {g,u,t}=fixture();
 Object.assign(t,{wood:0,food:0,foodLots:{}});
 assert.equal(labour.labourPriorities(g,u).boost,null);
 Object.assign(t,{food:1000,foodLots:{fish:1000}});
 assert.equal(labour.fuelStarved(g),true);
 assert.equal(labour.labourPriorities(g,u).boost.wood,labour.AUTO_LABOUR_RULES.boost);
 u.jobLock=true;
 assert.deepEqual(labour.labourPriorities(g,u),{short:true,boost:null});
 u.jobLock=false;g.state.autoWorkEnabled=false;
 assert.equal(labour.labourPriorities(g,u),null);
 g.state.autoWorkEnabled=true;
 // The owner's standing rule: every people has the same Auto. The player's switch is the player's alone.
 g.state.autoWorkEnabled=false;assert.notEqual(labour.labourPriorities(g,{...u,team:1}),null);assert.equal(labour.labourPriorities(g,u),null);g.state.autoWorkEnabled=true;
 delete g.state.worldOptions.flowFieldVersion;
 assert.equal(labour.labourPriorities(g,u),null);
});

test('one more assigned miner caps the next choice, excluding the worker being reconsidered',()=>{
 const {g,u,people}=fixture();
 for(const p of people.slice(1,4))Object.assign(p,{job:'stone',order:'gather'});
 const boosted=()=>labour.labourPriorities(g,u).boost.stone;
 assert.ok(boosted()>0);
 Object.assign(people[4],{job:'stone',order:'gather'});
 assert.equal(boosted(),0);
 Object.assign(people[4],{order:'return'});
 Object.assign(u,{job:'stone',order:'gather'});
 assert.ok(boosted()>0);
});
