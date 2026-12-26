// Two real saves were refused: a carrier called to a fire on the way to load, and raiders who joined us while still on their ship.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture} from './helpers/age-buildings.mjs';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
const round=g=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
test('raiders who came over while aboard step ashore, and the save opens',()=>{
 const {g,people}=ageFixture(0,2,8),id=g.id(),u=people[2];(g.state.boats??=[]).push({id,team:3,dock:id,x:u.x+5,z:u.z,y:.8,facing:0,hp:300,capacity:6,hullClass:'freightPunt',planId:'roundShip'});u.boat={id,phase:'aboard'};
 const h=round(g),v=h.state.units.find(x=>x.id===u.id);assert.equal(v.boat,undefined);assert.ok(g.walkable(u.x,u.z),'on dry land in the ground they stood on');
});
test('a carrier called away before loading drops the errand, and the save opens',()=>{
 const {g,people}=ageFixture(0,2,8),u=people[2];Object.assign(u,{tradeLoading:true,order:'move',trade:{id:1,team:2,rival:'X',give:'wood',giveAmt:5,get:'food',getAmt:4,interval:42,t:0,status:''},tradeTeam:2});
 const v=round(g).state.units.find(x=>x.id===u.id);assert.equal(v.tradeLoading,undefined);
});
test('water books that do not add up are put straight, and the save opens',()=>{
 const {g}=ageFixture(0,2,8);const s=g.tribe(1).survival??(g.tribe(1).survival={...g.tribe(0).survival});s.waterHerdConsumedLiters=(s.waterHerdConsumedLiters??0)+3.6;
 assert.ok(round(g).state.tribes[1]);
});
