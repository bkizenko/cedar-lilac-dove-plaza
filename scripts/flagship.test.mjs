// One ship leads each fleet; its loss hurts for a while.
import test from 'node:test';import assert from 'node:assert/strict';
import {isFlagship,flagshipOf,faltering,loading,FLAGSHIP,tickFlagships} from '../src/game/sea/flagship.ts';
const boat=(id,team,planId,x=0)=>({id,team,planId,x,z:0,hp:900,facing:0});
const world=boats=>{const said=[];return{said,state:{time:0,boats,units:[]},banner:t=>said.push(t)};};
const crew=g=>new Map(g.state.boats.map(b=>[b.id,[{id:b.id*10,type:'swordsman'}]]));
test('the strongest leads, near ships load faster, and her loss makes the fleet falter until another takes her place',()=>{
 const g=world([boat(1,0,'longship'),boat(2,0,'warGalley',20),boat(3,0,'gunShip',30),boat(4,0,'longship',500),boat(5,1,'longship')]);tickFlagships(g,crew(g));
 assert.ok(isFlagship(g,g.state.boats[2]));assert.equal(flagshipOf(g,1),undefined,'one ship is no fleet');
 assert.equal(loading(g,g.state.boats[0]),FLAGSHIP.load);assert.equal(loading(g,g.state.boats[3]),1,'too far off to see her signals');
 g.state.boats.splice(2,1);tickFlagships(g,crew(g));assert.ok(faltering(g,0));assert.equal(loading(g,g.state.boats[0]),FLAGSHIP.falter);assert.equal(g.said.length,1);
 g.state.time=FLAGSHIP.falterSeconds+1;tickFlagships(g,crew(g));assert.ok(!faltering(g,0));assert.ok(flagshipOf(g,0));});
test('the ship with the fleet commander aboard leads, strong or not',()=>{const g=world([boat(1,0,'longship'),boat(2,0,'gunShip')]);g.state.commanders={roster:[{kind:'fleet',status:'serving',team:0,unitId:10}]};tickFlagships(g,crew(g));assert.ok(isFlagship(g,g.state.boats[0]));});
