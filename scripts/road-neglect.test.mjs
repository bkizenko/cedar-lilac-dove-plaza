import test from 'node:test';import assert from 'node:assert/strict';import {town} from './helpers/future.mjs';
const {neglectedRoads,ROAD_NEGLECT}=await import('../src/game/forces/roads.ts');const {addDrawnCorridor}=await import('../src/game/routeWear.ts');
test('a road breaks up when nobody is left to keep it, and not before',()=>{
 const {g}=town(0,4);const h=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');const line=[];for(let i=0;i<=20;i++)line.push(h.x+10+i*4,h.z+12);
 const c=addDrawnCorridor(g,line,0);assert.ok(c);c.surface={v:1,team:0,progress:5,need:5};g.state.time+=ROAD_NEGLECT.years*1800*3;
 assert.equal(neglectedRoads(g),0,'a town keeps its road');h.hp=0;for(const b of g.state.buildings)if(b.type==='townhall')b.hp=0;
 c.last=g.state.time;assert.equal(neglectedRoads(g),0,'people still walk it');c.last=g.state.time-ROAD_NEGLECT.years*1800-1;assert.equal(neglectedRoads(g),1);assert.equal(c.surface,undefined);
});
