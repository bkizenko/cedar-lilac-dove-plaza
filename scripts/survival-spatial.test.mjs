import test from 'node:test';import assert from 'node:assert/strict';
import {survivalHousingIndex,sheltered,garmentRoofCovered} from '../src/game/survivalNeeds.ts';
const housing=(id,x,z,type='hut',w=7,d=7,team=0)=>({id,x,z,type,w,d,team,hp:100,build:1});
const game=buildings=>({state:{buildings},finished:b=>b.hp>0&&b.build>=1});
test('indexed warmth and roof cover preserve exact results across hundreds of buildings, ties, ownership and indoor exceptions',()=>{
 const buildings=Array.from({length:400},(_,i)=>housing(i+1,(i%20-10)*17,(Math.floor(i/20)-10)*17,['hut','house','farm','keep','townhall'][i%5],6+i%8,7+i%3,i%3));
 buildings.push(housing(410,-1,0),housing(411,1,0,'house'),housing(412,950,950,'house',1000,1000),housing(413,950,950,'house',7,7));
 const g=game(buildings),index=survivalHousingIndex(g);
 for(let i=0;i<1000;i++){
  const u={x:(i*37%200)-100,z:(i*61%200)-100,team:i%3,r:.5,shelterId:i%17===0?413:undefined,housingUse:i%29===0?{buildingId:411}:undefined};
  assert.equal(sheltered(g,u,index),sheltered(g,u));assert.equal(garmentRoofCovered(g,u,index),garmentRoofCovered(g,u));
 }
 const u={x:0,z:0,team:0,r:.5,shelterId:413};assert.equal(sheltered(g,u,index)?.id,413,'explicit shelter is still recognized beyond nearby housing');
 buildings.at(-1).hp=0;assert.equal(sheltered(g,u,index),sheltered(g,u),'destroyed housing excluded without making a second index');
});
