import test from 'node:test';
import assert from 'node:assert/strict';
import {defenseTracker,defenseSnapshot} from './first-winter-defense.mjs';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';

const worker=(id=12,team=0)=>({id,team,type:'worker',hp:100,order:'hold'});
const armed=()=>({defending:true,autoArmed:true});
function fixture(...units){
 const log={nextSequence:1,recent:[]},state={time:0,units,raidWave:1,simulationEvents:log};
 const tracker=defenseTracker();
 const tick=()=>{state.time++;tracker.observe({state});};
 const deposit=(u,extra={})=>log.recent.push({kind:'cargo_delivered',sequence:log.nextSequence++,team:u.team,
  actorId:u.id,amount:8,timeSeconds:state.time+1,resource:'wood',...extra});
 return {tick,state,deposit,episodes:tracker.episodes};
}

test('a campaign sample distinguishes built gates, unfinished work, natural barriers and civilian holds',()=>{
 const g=new Game();g.reset(123456,3,{...FULL_HEARTHWILD_FLAGS});g.enterIsland();
 const s=g.state;
 s.units=[worker(),{...worker(13),maturesAt:s.time+80},{...worker(14),militia:true},
  {...worker(15),escortId:9},{...worker(16),standingGuard:true},{...worker(17),prisoner:true},
  {...worker(18),emergency:armed()},worker(19,1),{...worker(20),order:'gather'}];
 const gate=g.makeBld('gate',0,4,0),site=g.makeBld('palisade',4,4,0);site.build=.3;
 s.buildings=[gate,site,g.makeBld('palisade',0,0,1),g.makeBld('townhall',8,8,0)];
 s.mind={version:1,teams:{0:{agenda:[],reviewAt:20,ring:{cells:[
  {x:0,z:4,k:'g'},{x:4,z:4,k:'w'},{x:4,z:0,k:'n'},{x:0,z:0,k:'w'}]}}}};
 const before=JSON.stringify(s),r=defenseSnapshot(g,0);
 assert.deepEqual([r.natural,r.built,r.sites,r.gates,r.closed],[1,1,1,1,.5]);
 assert.deepEqual([r.temporary,r.freeHold,r.guards,r.gathering],[1,1,2,1]);
 assert.ok(r.belowPopulation&&r.belowCore);
 assert.ok(JSON.stringify(s)===before,'sampling must not change campaign state');
});

test('physical returns and the same adult’s deposit are separate milestones for player and rivals',()=>{
 for(const team of [0,2]){
  const u=worker(12,team),other=worker(13,team),f=fixture(u,other);
  u.emergency=armed();u.militia=true;f.tick();
  u.emergency.defending=false;f.tick();
  delete u.emergency;u.demobilizing=true;f.deposit(u);f.tick();
  const [e]=f.episodes;
  assert.equal(e.clear,undefined);assert.equal(e.returning,3);
  delete u.demobilizing;u.militia=false;u.order='gather';f.tick();
  assert.equal(e.clear,4);assert.equal(e.civilian,4);assert.equal(e.delivery,undefined);
  f.deposit(other);f.deposit(u,{amount:0});f.deposit(u,{team:5});f.deposit(u,{kind:'food_received'});f.tick();
  assert.equal(e.delivery,undefined);
  f.deposit(u);f.tick();f.deposit(u);f.tick();
  assert.deepEqual(e.delivery,{time:6,amount:8,resource:'wood'});
 }
});

test('renewed calls, capture and guard duty cannot be credited as a civilian delivery',()=>{
 const u=worker(),child={...worker(13),maturesAt:100,emergency:armed()},raider={...worker(14,3),emergency:armed()};
 const f=fixture(u,child,raider);
 u.emergency=armed();f.tick();delete u.emergency;u.standingGuard=true;f.deposit(u);f.tick();
 u.emergency=armed();f.tick();u.prisoner=true;f.tick();
 assert.equal(f.episodes.length,2);assert.equal(f.episodes[0].nextCall,3);
 assert.equal(f.episodes[0].atClear.guard,true);assert.equal(f.episodes[1].lost,4);
 assert.ok(f.episodes.every(e=>!e.civilian&&!e.delivery));
});

test('a missing cargo journal entry invalidates the observation',()=>{
 const f=fixture(worker());
 f.state.simulationEvents.nextSequence=2;
 assert.throws(f.tick,/Missing simulation event/);
});
