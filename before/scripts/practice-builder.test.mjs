import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {ensureMethodsState} from '../src/game/methods/index.ts';
import {ensureTeam} from '../src/game/methods/state.ts';
import {enableSkillModel,ensureRecord} from '../src/game/skillRuntime.ts';
import {practiceBuilder,labourPriorities,PRACTICE_BUILDER_RULES,AUTO_LABOUR_RULES} from '../src/game/autoLabour.ts';

function village(n=8){
 const g=new Game();g.reset(345,2);g.enterIsland();
 const s=g.state;s.units=[];s.buildings=[];s.autoWorkEnabled=true;
 s.worldOptions={...s.worldOptions,flowFieldVersion:1};
 Object.assign(g.tribe(0),{food:900,foodLots:{provisions:900},wood:0,stone:0});
 ensureMethodsState(s);const methods=ensureTeam(g,0);enableSkillModel(g);
 const people=Array.from({length:n},(_,i)=>{
  const u=g.spawnUnit('worker',i,0,0);
  Object.assign(u,{ageT:40000,order:'idle',maturesAt:undefined,jobLock:false});
  ensureRecord(g,u).x.building=[0,0,0,0,0];return u;
 });
 return {g,s,people,methods};
}

test('material staffing and training share one adult scan after counting population',()=>{
 const {g,s,people:[u]}=village();
 const units=s.units;
 let scans=0;
 Object.defineProperty(s,'units',{get(){scans++;return units;},configurable:true});
 const result=labourPriorities(g,u,()=>900);
 assert.equal(result.boost.build,PRACTICE_BUILDER_RULES.boost);
 assert.equal(result.boost.wood,AUTO_LABOUR_RULES.boost);
 assert.equal(scans,2);
});

test('same-tick mastery, injury, duty and eligibility changes take effect on the next selection',()=>{
 const {g,s,people:[a,b,c]}=village();
 s.units.reverse();
 assert.equal(practiceBuilder(g),a);
 b.skills.x.building[0]=10;
 assert.equal(practiceBuilder(g),a,'a small lead keeps the current trainee');
 b.skills.x.building[0]=280;
 assert.equal(practiceBuilder(g),b);
 b.hp=b.maxHp*.49;
 assert.equal(practiceBuilder(g),a);
 b.hp=b.maxHp*.5;
 assert.equal(practiceBuilder(g),b);
 for(const field of ['emergency','expedition','envoy','visit','scout','prisoner','militia']){
  b[field]=true;
  assert.equal(practiceBuilder(g),a,field);
  b[field]=undefined;
  assert.equal(practiceBuilder(g),b);
 }
 c.skills.x.building[0]=4000;
 assert.equal(practiceBuilder(g),null,'enough skill ends practice');
 c.skills.x.building[0]=0;
 assert.equal(practiceBuilder(g),b);
 s.autoWorkEnabled=false;
 assert.equal(practiceBuilder(g),null);
});

test('a learned lookout or fewer than four eligible adults still gives live material counts',()=>{
 const {g,s,people:[a,b,c,d],methods}=village(4);
 const boosts=()=>labourPriorities(g,a,()=>900).boost;
 assert.equal(boosts().build,PRACTICE_BUILDER_RULES.boost);
 d.maturesAt=s.time+1;
 assert.equal(boosts().build,0);
 d.maturesAt=s.time;
 assert.equal(boosts().build,PRACTICE_BUILDER_RULES.boost);
 methods[PRACTICE_BUILDER_RULES.method]={stage:'working'};
 Object.assign(b,{order:'gather',job:'wood'});
 Object.assign(c,{order:'gather',job:'stone'});
 assert.deepEqual(boosts(),{wood:0,stone:0,build:0});
 b.order='return';
 assert.equal(boosts().wood,AUTO_LABOUR_RULES.boost);
 delete methods[PRACTICE_BUILDER_RULES.method];
 assert.equal(boosts().build,PRACTICE_BUILDER_RULES.boost);
});

test('staffing counts emergency workers who cannot train and excludes the resident being reconsidered',()=>{
 const {g,people:[u,b,c]}=village();
 for(const p of [u,b,c])Object.assign(p,{order:'gather',job:'wood'});
 b.emergency=true;c.hp=c.maxHp*.4;
 const boost=()=>labourPriorities(g,u,()=>900).boost;
 assert.equal(boost().wood,0);
 c.order='return';
 assert.equal(boost().wood,AUTO_LABOUR_RULES.boost);
 assert.equal(boost().build,PRACTICE_BUILDER_RULES.boost);
});

test('no building record is zero in a skill world but legacy mastery still applies without skills',()=>{
 const {g,s,people:[u]}=village();
 delete u.skills;
 assert.equal(practiceBuilder(g),u);
 const model=s.skillModel;
 delete s.skillModel;
 assert.equal(practiceBuilder(g),null);
 assert.equal(labourPriorities(g,u,()=>900).boost.build,0);
 s.skillModel=model;
 assert.equal(practiceBuilder(g),u);
});
