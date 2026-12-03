// SAVE3: a society founded after the world was made (landing, breakaway) must satisfy every per-tribe record validator with NO repair, now and after it has lived a while.
import test from 'node:test';
import assert from 'node:assert/strict';
import {seeded,world,run} from './civs-fixture.mjs';
import {landArrival} from '../src/game/civs/landing.ts';
import {Game} from '../src/game/sim.ts';
import {foundSocietyFromBreakaway} from '../src/game/societyBreakaway.ts';
import {gameSnapshot,validateGameSnapshotForWrite,decodeGame,validateGameSnapshotForWriteRepairing} from '../src/game/persistence.ts';
const snap=g=>JSON.parse(JSON.stringify(gameSnapshot(g)));
const noRepair=(g,label)=>{const raw=snap(g);try{validateGameSnapshotForWrite(raw);}catch(e){assert.fail(label+': rejected by '+e.reason);}
 const w=console.warn;console.warn=()=>{};try{assert.equal(validateGameSnapshotForWriteRepairing(raw).length,0,label);}finally{console.warn=w;}decodeGame(raw);};
test('landing societies (every arrival kind) validate with no repair, at once and after living',()=>{
 seeded(21,()=>{const g=world(2);
  let id=7;for(const kind of ['landSeekers','tradersPost','exiles','seaRaiders','veteransColony']){const res=landArrival(g,{id:id++,at:g.state.time-450,side:'e',kind,lands:g.state.time});if(!res)continue;noRepair(g,'landing '+kind);}
  run(g,90);noRepair(g,'landing after 90 s');});
});
test('a breakaway society validates with no repair, in a world with and without parent survival',()=>{
 for(const [seed,ver] of [[5,10],[7,21]]){
  const g=new Game();g.reset(seed,ver,{rulersVersion:2});g.enterIsland();
  const home=g.state.buildings.find(b=>b.team===1&&b.type==='townhall')??g.makeBld('townhall',g.campOf(1).x,g.campOf(1).z,1);if(!g.state.buildings.includes(home))g.state.buildings.push(home);
  const hall=g.makeBld('townhall',home.x+160,home.z,1),house=g.makeBld('hut',hall.x+8,hall.z+8,1);g.state.buildings.push(hall,house);
  for(let i=0;i<6;i++){const u=g.spawnUnit('worker',hall.x+i,hall.z+3,1);u.homeHall=hall.id;u.order='hold';}
  (g.state.communities??=[]).push({hall:hall.id,team:1,name:'Far Hearth',founded:0,emptySince:null,status:'thriving'});
  const n=foundSocietyFromBreakaway(g,hall.id);assert.equal(n,g.state.tribes.length-1);noRepair(g,'breakaway v'+ver);
  for(let i=0;i<60;i++)g.step(.34);noRepair(g,'breakaway after 20 s v'+ver);
 }
});
