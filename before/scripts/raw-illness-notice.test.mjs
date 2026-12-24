import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {consumeAndSpoilFood,EMERGENCY_RATIONS} from '../src/game/pantry.ts';
import {populate} from './population-fixture.mjs';

test('raw illness names the rations actually eaten and the next cooking step',t=>{
 const random=Math.random;t.after(()=>{Math.random=random;});
 const g=new Game();populate(g,100);
 const s=g.state,tribe=g.tribe(0),u=s.units.find(u=>u.team===0);
 s.units=[u];s.time=10;
 const hearth=g.makeBld('hearth',10,10,0);
 s.buildings.push(hearth);
 function eat({fish=0,meat=0,grain=0,provisions=0,wood=0,chaff=0,roll=0}){
  Object.assign(tribe,{food:fish+grain+provisions,foodLots:{fish,grain,provisions},items:{rawMeat:meat,chaff},wood});
  Object.assign(u,{hp:u.maxHp,sickUntil:undefined});
  s.banner='';s.bannerT=0;
  let draws=0;
  Math.random=()=>{draws++;return roll;};
  const deficit=consumeAndSpoilFood(g,0,1,1);
  assert.equal(tribe.wood,wood);
  assert.equal(tribe.items.chaff,chaff);
  if(s.banner){
   assert.equal(draws,1);
   assert.equal(s.bannerT,6);
   assert.equal(u.sickUntil,s.time+EMERGENCY_RATIONS.illnessSeconds);
   assert.equal(u.hp,Math.max(1,u.maxHp-u.maxHp*.12));
  }else{
   assert.equal(u.hp,u.maxHp);assert.equal(u.sickUntil,undefined);
  }
  return {notice:s.banner,deficit,draws};
 }
 hearth.team=1;
 assert.equal(eat({fish:20,meat:4}).notice,'Raw fish caused illness. Build a cooking hearth.');
 assert.equal(tribe.items.rawMeat,4);
 hearth.team=0;hearth.build=.4;
 assert.equal(eat({meat:4}).notice,'Raw meat caused illness. Finish the hearth.');
 hearth.build=1;
 const mixed=eat({fish:2,meat:2});
 assert.equal(mixed.notice,'Raw fish and meat caused illness. Bring fuel to the hearth.');
 assert.ok(mixed.deficit>=.6&&mixed.deficit<.601);
 assert.equal(tribe.items.rawMeat,0);
 assert.equal(tribe.food,0);
 assert.equal(eat({wood:1,meat:4}).notice,'Raw meat caused illness. Cook at the hearth.');
 tribe.survival??={};
 assert.equal(eat({fish:4,chaff:8}).notice,'Raw fish caused illness. Cook at the hearth.');
 hearth.hp=0;
 assert.equal(eat({fish:2}).notice,'Raw fish caused illness. Build a cooking hearth.');
 for(const meal of [{grain:20,fish:5},{provisions:20,meat:3}]){
  const safe=eat(meal);assert.equal(safe.draws,0);assert.equal(safe.notice,'');
 }
 const lucky=eat({meat:2,roll:.99});
 assert.equal(lucky.draws,1);assert.equal(lucky.notice,'');
});
