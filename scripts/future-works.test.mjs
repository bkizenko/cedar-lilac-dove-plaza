// The great works of the Atomic, Information and Solar Ages: closed elsewhere, open to every people, and the dam really feeds the wire.
import test from 'node:test';import assert from 'node:assert/strict';
import {town,saved} from './helpers/future.mjs';
import * as D from '../src/game/wonderDefs.ts';
import {wonderFoundingIssue,setWonderFoundingEnabled} from '../src/game/wonderRules.ts';
import {wondersModel} from '../src/game/wonderPanelModel.ts';
import {wonderEffect} from '../src/game/wonderEffects.ts';
import {gridOf,powerAt} from '../src/game/ladder/power.ts';
import {WONDER_KINDS,CORE_OF} from '../src/scene/wonderKit.ts';
const WORKS=[['greatDam',8],['openArchive',9],['longClock',10]];
const stands=(f,family,x,z)=>{const r={id:f.g.id(),team:f.team,family,x,z,w:32,d:24,yaw:0,seed:1,progress:1,era:9,done:f.g.state.time};(f.g.state.wonders??=[]).push(r);f.g.state.time+=.5;return r;};
test('one great work for each age after the Electric, with a body to draw',()=>{
 assert.deepEqual(D.validRegistry(),[]);for(const[id,age]of WORKS){const d=D.wonderDef(id);assert.equal(d.minAge,age);assert.ok(d.ladderG&&d.kit&&WONDER_KINDS.includes(id)&&CORE_OF[id]);}
});
for(const[who,team]of[['the player',0],['a rival',1]]){
 test(`${who}: each opens with its own age, and not in a world without those ages`,()=>{
  for(const[id,age]of WORKS){const f=town(team,age-1),{g,t}=f;setWonderFoundingEnabled(g,true);assert.match(wonderFoundingIssue(g,team,id),/not reached the age/);t.age=age;assert.doesNotMatch(String(wonderFoundingIssue(g,team,id)),/age/);
   if(!team)assert.ok(wondersModel(g).rows.some(r=>r.id===id));delete g.state.ladderG;assert.match(wonderFoundingIssue(g,team,id),/no age after the Electric/);assert.ok(!wondersModel(g).rows.some(r=>r.id===id));}
 });
 test(`${who}: a dam lights the town with nothing to burn, less in a drought, and nothing once it has fallen`,()=>{
  const f=town(team,8),{g,t}=f,lamp=f.add('waterworks');Object.assign(t.items,{copperWire:40,coal:0,steamEngine:0,dynamo:0,motorFuel:0,engineSet:0});g.state.weather='clear';g.state.time+=.5;assert.equal(powerAt(g,lamp),0);
  const dam=stands(f,'greatDam',lamp.x+20,lamp.z);assert.equal(powerAt(g,lamp),1);assert.equal(gridOf(g,team).supply,16);g.state.weather='drought';assert.equal(gridOf(g,team).supply,6);g.state.weather='clear';
  const back=saved(g);assert.equal(gridOf(back,team).supply,16,'a save keeps it');dam.fallen=g.state.time;g.state.time+=.5;assert.equal(powerAt(g,lamp),0);
 });
 test(`${who}: the archive teaches and the long clock steadies the people`,()=>{
  const f=town(team,10),{g}=f;stands(f,'openArchive',60,60);stands(f,'longClock',-60,60);assert.ok(wonderEffect(g.state,team,'knowledge')>=.2-1e-9);assert.equal(wonderEffect(g.state,team,'concord'),8);
 });
}
