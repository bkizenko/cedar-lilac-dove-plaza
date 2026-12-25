// Families cross the water in ships that are really there, with timber and food from home, and raise a town on the other shore.
import test from 'node:test';import assert from 'node:assert/strict';
import {launchRiverboat} from '../src/game/boats.ts';
import {setOutBySea,shoreBy,seeksShore,freeShips} from '../src/game/settlements/overseas.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {ensureSettlementsState} from '../src/game/settlements/index.ts';
import {isDependent} from '../src/game/settlement.ts';
import {channel} from './helpers/channel-villages.mjs';

/** The channel world, with the far bank west of the other village seen by team 1's sailors and nobody living there. */
function world({boats=1}={}){
 const g=channel(),cell=g.world.size/32,half=g.world.size/2,cells=new Set();
 for(let x=-330;x<=-100;x+=10)for(let z=-20;z<=140;z+=10)cells.add(Math.floor((z+half)/cell)*32+Math.floor((x+half)/cell));
 const m=g.state.rivalKnowledge.find(m=>m.team===1);if(m)m.cells=[...new Set([...m.cells,...cells])];else g.state.rivalKnowledge.push({team:1,cells:[...cells]});
 g.state.buildings=g.state.buildings.filter(b=>b.team!==0||b.type!=='townhall');g.state.buildings.push(g.makeBld('townhall',300,-200,0));
 for(let i=0;i<boats;i++)assert.ok(launchRiverboat(g,g.state.buildings.find(b=>b.team===1&&b.type==='dock')));
 return g;
}
const SITE={x:-180,z:70};
const go=(g,seconds,until)=>{const end=g.state.time+seconds;while(g.state.time<end&&!until()){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);};
const adults=(g,n)=>g.state.units.filter(u=>u.team===1&&!isDependent(g,u)).slice(0,n);
function settleOut(g,n=3){
 const crew=adults(g,n),wood=g.tribe(1).wood,out=setOutBySea(g,1,crew,SITE);assert.ok(out.went.length>=2,out.why);
 g.tribe(1).wood-=20;const u=out.went[0];Object.assign(u.foundingJourney,{leader:true,timber:20});u.carry=20;u.carryType='wood';return{out,wood};
}

test('a beach that our sailors saw is a way; ground nobody saw is none',()=>{
 const g=world();assert.ok(shoreBy(g,1,SITE));assert.equal(shoreBy(g,1,{x:330,z:300}),null);
});
test('settlers go down to the ship, cross, and found a town with the timber they brought',()=>{
 const g=world(),{out}=settleOut(g),b=g.state.boats[0],ids=out.went.map(u=>u.id);
 assert.equal(freeShips(g,1).length,0,'the ship is spoken for from the first moment');
 let wet=false;go(g,900,()=>{wet||=ids.every(id=>g.state.units.find(u=>u.id===id)?.boat?.phase==='aboard');return g.state.buildings.some(x=>x.team===1&&x.type==='townhall'&&x.z>8);});
 assert.ok(wet,'all of them were aboard together');
 const hall=g.state.buildings.find(x=>x.team===1&&x.type==='townhall'&&x.z>8);assert.ok(hall,'a hall stands on the far shore');
 assert.ok(!g.workBoard.connected(g,0,-20,hall.x+4,hall.z+6),'no dry way leads there');
 assert.ok(b.hp>0&&Math.hypot(b.x-hall.x,b.z)<120&&b.z>-8,'the ship lies off the new shore');
 go(g,900,()=>g.finished(hall));assert.ok(g.finished(hall),'they build it themselves');
});
test('no ship, nobody goes: one is asked for and the timber stays at home',()=>{
 const g=world({boats:0}),out=setOutBySea(g,1,adults(g,3),SITE);assert.equal(out.went.length,0);assert.ok(out.why);assert.ok(g.state.units.every(u=>!u.foundingJourney));
});
test('a ship lost on the way takes the plan with it, and those who live go back to work',()=>{
 const g=world(),{out}=settleOut(g),ids=out.went.map(u=>u.id);go(g,600,()=>out.went.every(u=>u.foundingJourney?.ship?.sailed!==undefined));
 go(g,3,()=>false);g.state.boats[0].hp=0;go(g,400,()=>g.state.units.filter(u=>ids.includes(u.id)&&u.hp>0).every(u=>!u.foundingJourney));
 assert.ok(g.state.units.filter(u=>ids.includes(u.id)&&u.hp>0).every(u=>!u.foundingJourney));
});
test('a save made at sea opens at sea, and the voyage goes on',()=>{
 const g=world();settleOut(g);go(g,600,()=>g.state.units.some(u=>u.foundingJourney?.ship?.sailed!==undefined));
 const h=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.ok(h.state.units.some(u=>u.foundingJourney?.ship?.sailed!==undefined&&u.boat));
 h.world=g.world;h.clockState=g.clockState;h.rebuildWalk(); // the shaped channel is no part of a save
 go(h,600,()=>h.state.buildings.some(b=>b.team===1&&b.type==='townhall'&&b.z>8));assert.ok(h.state.buildings.some(b=>b.team===1&&b.type==='townhall'&&b.z>8));
});

test('the player: a town for which no dry ground is left is founded across the water by the families themselves',()=>{
 const g=world(),s=g.state;for(const u of s.units)if(u.team===1)u.team=0;for(const b of s.buildings)if(b.team===1)b.team=0;s.boats[0].team=0;s.buildings=s.buildings.filter(b=>!(b.type==='townhall'&&b.x===300));
 ensureSettlementsState(s);Object.assign(g.tribe(0),{wood:900,food:900});g.exploredAt=()=>true;const crew=s.units.filter(u=>u.team===0&&u.z<0&&u.x>0).slice(0,3),out=setOutBySea(g,0,crew,SITE);assert.equal(out.went.length,3,out.why);
 go(g,900,()=>s.buildings.some(b=>b.team===0&&b.type==='townhall'&&b.z>8));const hall=s.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.z>8);
 assert.ok(hall,out.went.map(u=>u.workReason).join(' / '));assert.ok(out.went.every(u=>!u.foundingJourney));go(g,900,()=>g.finished(hall));assert.ok(g.finished(hall));
});
