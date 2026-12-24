import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {applyHusbandryCommand} from '../src/game/husbandryCommands.ts';
// Controlled flat scenario: click-to-capture targets the exact selected animal,
// even when a nearer same-species animal exists and the pen is beyond the
// pen-side search radius.
function fixture(){
 const g=new Game();g.reset(42,2);g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;
 for(const k of ['trees','forage','stones','fish','wildlife'])if(Array.isArray(g.state[k]))g.state[k].length=0;
 g.vision.fill(2);g.state.time=100;
 const w=g.state.units.find(u=>u.team===0&&u.type==='worker');
 const pen=g.makeBld('pen',w.x+12,w.z,0);g.state.buildings.push(pen);g.rebuildWalk();
 const mk=(dx)=>({id:g.id(),species:'goat',x:w.x+dx,y:4,z:w.z+8,facing:0,vx:0,vz:0,wanderT:0,hp:20,maxHp:20,fly:0,scale:1});
 const near=mk(5),far=mk(260);g.state.wildlife.push(near,far);
 g.tribe(0).food=200;g.tribe(0).foodLots={provisions:200};w.selected=true;
 return {g,w,pen,near,far};
}
test('a clicked goat far from the pen is the animal the handler is sent to, not the nearest goat',()=>{
 const {g,w,pen,near,far}=fixture();
 const r=applyHusbandryCommand(g,{kind:'husbandry-order',penId:pen.id,action:'capture',species:'goat',animalId:far.id});
 assert.equal(r.accepted,true,r.reason);
 assert.equal(w.tamingWork?.animal,far.id);assert.notEqual(w.tamingWork?.animal,near.id);
});
test('animalId is only valid on a capture order and must be a positive id',()=>{
 const {g,pen}=fixture();
 for(const c of [{action:'care',animalId:3},{action:'capture',animalId:0},{action:'capture',animalId:'x'}])
  assert.equal(applyHusbandryCommand(g,{kind:'husbandry-order',penId:pen.id,...c}).accepted,false);
});
test('a refused capture alarms the wild animal so it bolts',()=>{
 const {g,w,pen,far}=fixture();
 far.beh={grp:far.id,st:'rest',until:0,sp:0,n:0,hab:1,alarmUntil:0,hunger:.5};
 assert.equal(applyHusbandryCommand(g,{kind:'husbandry-order',penId:pen.id,action:'capture',species:'goat',animalId:far.id}).accepted,true);
 const solo=w.tamingWork.trial.chance;
 assert.ok(solo>0);
 // Force the roll to fail and run the taming to completion.
 w.tamingWork.trial.roll=.999;w.tamingWork.trial.chance=.2;w.tamingWork.progress=59.9;w.x=far.x;w.z=far.z;
 g.state.paused=false;for(let i=0;i<10;i++)g.step(.2);
 assert.ok(far.beh.alarmUntil>g.state.time,'animal alarmed after refusing');
 assert.equal(g.state.livestock?.length||0,0);
});
