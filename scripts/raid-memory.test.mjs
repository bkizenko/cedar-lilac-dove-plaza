import test from 'node:test';import assert from 'node:assert/strict';import {town} from './helpers/future.mjs';import {raidPush,struckAtHome,wrath,RAID_MEMORY} from '../src/game/raidMemory.ts';import {findable,knowsTown,FINDING} from '../src/game/bands/finding.ts';import {yearSecondsOf} from '../src/game/calendarPacing.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
test('a village remembers who struck it, hits them harder, wants to leave after many attacks, and forgets with the years',()=>{
 const {g,hall}=town(0,1,12);const u=g.state.units.find(u=>u.team===0);u.x=hall.x+5;u.z=hall.z+5;assert.equal(wrath(g,0,3),0);
 struckAtHome(g,u,3);assert.ok(wrath(g,0,3)>.3);assert.equal(wrath(g,0,1),0);assert.equal(raidPush(g,0),0,'one raid moves nobody');
 for(let i=0;i<8;i++){g.state.time+=RAID_MEMORY.apart+60;struckAtHome(g,u,3);}assert.equal(wrath(g,0,3),1);assert.ok(raidPush(g,0)>.4);
 const again=decodeGame(encodeGame(g));assert.ok(Math.abs(raidPush(again,0)-raidPush(g,0))<1e-6);g.state.time+=yearSecondsOf(g.state)*5;assert.ok(wrath(g,0,3)<.15);assert.equal(raidPush(g,0),0);
 u.x=hall.x+200;struckAtHome(g,u,2);assert.equal(wrath(g,0,2),0,'a fight far from home is no raid');});
test('a village by the shore is known to every band; one inland and high up is hard to find until somebody comes home and tells',()=>{
 const hall={id:77,team:0,x:0,z:0},high={id:78,team:0,x:0,z:300},g={state:{seed:5,time:100,buildings:[]},world:{waterY:0,waterBodies:[],size:1000},height:(x,z)=>z<-60?-3:z>200?30:4,waterAt:()=>0},band={id:4,known:[],jobs:[],dealings:[]};
 g.state.raiderBands={bands:[band,{id:5,known:[],jobs:[]}]};assert.equal(findable(g,hall),1);assert.ok(knowsTown(g,band,hall,{x:0,z:-900}));assert.ok(findable(g,high)<.03);
 let known=0;for(let i=0;i<40;i++){g.state.time=i*900+1;known+=knowsTown(g,band,high,{x:0,z:-900})?1:0;}assert.ok(known<=4,'found '+known);
 g.state.time=1e5;g.state.raiderBands.bands[1].known.push({hall:78,team:0,at:0,guard:1,got:1,lost:0,tries:1});assert.ok(knowsTown(g,band,high,{x:0,z:-900}),'the word goes round');});
