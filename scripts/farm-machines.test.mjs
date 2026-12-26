// Farm machines: few hands feed many only when machines, and what drives them, are really there. The same for every people.
import test from 'node:test';import assert from 'node:assert/strict';
import {town,run,work,saved} from './helpers/future.mjs';
import {machineOn,machinesAt,machinesWanted,handsOn,FARM_MACHINES,MACHINE_RULES} from '../src/game/eras/farmMachines.ts';
import {crop,farmWork} from '../src/game/settlement.ts';
import {fieldCrewSlots} from '../src/game/plots.ts';
const farms=(f,n)=>{const l=[];for(let i=0;i<n;i++)l.push(f.at('farm',-60-(i%4)*22,20+Math.floor(i/4)*22));return l;};
const sowSeconds=(f,b)=>{const u=f.people[0],c=crop(f.g,b);c.planted=0;let s=0;while(c.planted<1&&s<4000){u.node=b;farmWork(f.g,u,b,.1);s+=.1;}return s;};
for(const team of [0,1])test(`${team?'a rival':'the player'}: machines need fuel or beasts, and nothing comes from the age alone`,()=>{
 const f=town(team,8,30),{g,t}=f,l=farms(f,10);assert.equal(machinesAt(g,team).size,0,'no machine, no gain');
 g.state.time+=6;t.items.tractor=1;assert.equal(machinesAt(g,team).size,0,'a tractor without fuel stands still');g.state.time+=6;t.items.motorFuel=20;assert.equal(machinesAt(g,team).size,MACHINE_RULES.tractorFields);
 assert.ok(l.some(b=>machineOn(g,b)?.kind==='tractor'&&handsOn(g,b)===1&&fieldCrewSlots(b)>=3));assert.equal(machinesWanted(g,team,'tractor'),1);
 g.state.time+=6;t.items.robot=1;assert.equal([...machinesAt(g,team).values()].filter(m=>m.kind==='robot').length,MACHINE_RULES.robotFields);assert.equal(saved(g).tribe(team).items.tractor,1);
});
test('one driver sows as fast as eight by hand',()=>{
 const f=town(0,8,30),{g,t}=f,[b]=farms(f,1);g.state.time=(g.state.time||0)+1;const hand=sowSeconds(f,b);t.items.tractor=1;t.items.motorFuel=20;g.state.time+=6;const tractor=sowSeconds(f,b);assert.ok(Math.abs(hand/tractor-FARM_MACHINES.tractor.rate)<.6,`${hand.toFixed(0)} s by hand, ${tractor.toFixed(0)} s by tractor`);
});
test('both machines are built by real work',()=>{
 const f=town(0,8,30),{t}=f;f.power(2);f.add('ironworks');f.add('machineShop');f.add('warehouse');Object.assign(t.items,{pigIron:20,steel:20,engineSet:2});work(f,'buildReaper');work(f,'buildTractor');assert.equal(t.items.reaper,1);assert.equal(t.items.tractor,1);
});
