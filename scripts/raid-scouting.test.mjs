import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {coreStartOptions,DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {canScheduleSeaRaid} from '../src/game/raiders.ts';
import {withdrawingRaider} from '../src/game/demobilization.ts';
import {visibleRaiders} from '../src/ui/hearth/glanceReads.ts';

function village(){
 const g=new Game();
 const options=coreStartOptions({...DEFAULT_START_OPTIONS,seed:134,preset:'highland',size:1040});
 g.reset(134,21,newWorldArgs(options).request);
 g.enterIsland();
 const home=g.campOf(0),camp=g.state.buildings.find(b=>b.raiderCamp);
 assert.ok(camp&&Math.hypot(camp.x-home.x,camp.z-home.z)>=100);
 const hall=g.makeBld('townhall',home.x,home.z,0);
 g.state.buildings.push(hall);
 g.rebuildWalk();
 assert.ok(g.workBoard.connected(g,camp.x,camp.z,home.x,home.z));
 Object.assign(g.tribe(0),{spears:0,bows:0,blades:0});
 g.state.conflict='balanced';
 g.updateVision();
 return {g,hall,camp,guards:g.state.units.filter(u=>u.homeCamp===camp.id)};
}

test('native highland patrol scouts the village in person before a provisioned raid on an unarmed settlement',()=>{
 const {g,camp,hall,guards}=village();
 const ids=g.state.units.map(p=>p.id),food=g.tribe(3).food,water=g.tribe(3).survival.waterLiters;
 // Advance the real patrol, pathfinder and scheduler, isolating them from
 // wildlife and battles. Do not seed a report or call the dispatch function.
 g.state.time=465;
 g.state.raidT=115;
 let seen=false,reported=false,arrived=false;
 for(let i=0;i<2300&&!arrived;i++){
  g.state.time+=.2;g.navBudget=30;
  for(const p of guards)g.barbarianAI(p,.2);
  const scout=guards.find(p=>p.campReport);
  if(scout&&!seen){
   assert.ok(Math.hypot(scout.x-hall.x,scout.z-hall.z)<=22);
   assert.equal(camp.campEconomy,undefined);
   assert.ok(visibleRaiders(g).includes(scout),'the visible patrol triggers the Horn warning');
   assert.ok(withdrawingRaider(scout),'the lookout is heading home, villagers should not chase them to camp');
   assert.equal(withdrawingRaider({...scout,order:'attack'}),false);
   assert.equal(withdrawingRaider({...scout,carry:1}),false);
   seen=true;
  }
  if(!reported&&camp.campEconomy?.knownSites.length){
   assert.ok(seen);
   assert.ok(g.buildingWorkReached(guards[0],camp));
   reported=true;
  }
  g.tickRaiders(.2);
  if(g.state.time<714.8)assert.equal(g.state.raidWave,0);
  if(g.state.raidWave)arrived=guards.some(p=>p.campTrip&&Math.hypot(p.x-hall.x,p.z-hall.z)<24);
 }
 assert.ok(reported&&arrived);
 assert.equal(g.state.raidWave,1);
 assert.equal(guards.filter(p=>p.campTrip&&p.seaRaid.plan.intent==='loot').length,3);
 assert.equal(guards.filter(p=>p.homeCamp===camp.id).length,1);
 assert.deepEqual(g.state.units.map(p=>p.id),ids);
 assert.ok(g.tribe(3).food<food&&g.tribe(3).survival.waterLiters<water);
});

test('opening grace, quiet worlds and the absence of a returning patrol still protect a village',()=>{
 const {g}=village();
 g.state.time=599;assert.equal(canScheduleSeaRaid(g),false);
 g.state.time=600;assert.equal(canScheduleSeaRaid(g),true);
 g.state.difficulty='easy';assert.equal(canScheduleSeaRaid(g),false);
 g.state.difficulty='normal';g.state.conflict='quiet';g.state.time=2900;
 assert.equal(canScheduleSeaRaid(g),false);
 g.state.conflict='balanced';g.state.raidT=0;g.tickRaiders(.2);
 assert.equal(g.state.raidWave,0);
 assert.ok(g.state.units.every(p=>!p.campTrip));
});
