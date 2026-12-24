import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {beginSettlementDemographics,observeSettlementDemographics,recordSettlementBirth,recordSettlementDeath,settlementDemographicsFor,validSettlementDemographics} from '../src/game/settlementDemographics.ts';

const summary=(g,hall,team=hall.team)=>settlementDemographicsFor(g.state,hall.id,team);
function censusFixture(time=0){
 const hall={id:1,team:0,type:'townhall',hp:100,build:1,x:0,z:0,name:'A'};
 const rival={id:2,team:1,type:'townhall',hp:100,build:1,x:40,z:0,name:'B'};
 const g={state:{time,yearLength:600,nextId:100,buildings:[hall,rival],units:[],tribes:[{id:0},{id:1}]},finished:b=>b.hp>0&&b.build===1};
 return {g,hall,rival};
}
function observeFor(g,seconds){
 for(let i=0;i<seconds;i++){const before=g.state.time;g.state.time++;observeSettlementDemographics(g,before);}
}
const person=(id,home)=>({id,team:home.team,homeHall:home.id,type:'worker',hp:10});
test('legacy mid-year data is unknown; only completed observed years yield absolute annual counts for each society',()=>{
 const {g,hall,rival}=censusFixture(231);
 assert.equal(summary(g,hall).birthsPerYear,null);assert.equal(summary(g,hall).birthsThisYear,null);
 const corpse={...person(3,hall),hp:0};g.state.units.push(corpse);
 beginSettlementDemographics(g);assert.equal(corpse.demographyDeathRecorded,true);recordSettlementDeath(g,corpse);
 assert.equal(summary(g,hall).deathsThisYear,0);
 recordSettlementBirth(g,person(4,hall));observeFor(g,369);
 assert.equal(g.state.time,600);assert.equal(summary(g,hall).completedYears,0);assert.equal(summary(g,hall).birthsPerYear,null);
 recordSettlementBirth(g,person(5,hall));recordSettlementBirth(g,person(6,rival));recordSettlementBirth(g,person(7,rival));
 const u=person(8,rival);recordSettlementDeath(g,u);u.hp=0;recordSettlementDeath(g,u);recordSettlementDeath(g,u);
 observeFor(g,600);
 assert.deepEqual(summary(g,hall),{birthsPerYear:1,deathsPerYear:0,completedYears:1,observedFrom:231,birthsThisYear:0,deathsThisYear:0});
 assert.equal(summary(g,rival).birthsPerYear,2);assert.equal(summary(g,rival).deathsPerYear,1);assert.ok(validSettlementDemographics(g.state));
});
test('hall moves/rename keep identity; destroyed and captured halls do not pass a previous owner or incomplete year to the new owner',()=>{
 const {g,hall,rival}=censusFixture();beginSettlementDemographics(g);
 recordSettlementBirth(g,person(3,hall));observeFor(g,600);
 hall.name='Renamed';hall.x+=20;observeFor(g,10);assert.equal(summary(g,hall).birthsPerYear,1);
 hall.team=1;observeFor(g,1);assert.equal(summary(g,hall).birthsPerYear,null);recordSettlementBirth(g,person(4,hall));
 // Owner 0 regains the same hall later in the year: no full coverage.
 observeFor(g,20);hall.team=0;observeFor(g,1);observeFor(g,568);
 assert.equal(g.state.time,1200);assert.equal(summary(g,hall).completedYears,1);
 assert.equal(summary(g,hall,1).birthsPerYear,null);assert.equal(summary(g,rival).completedYears,2);
 const prior=g.state.time;rival.hp=0;g.state.time++;const u=person(7,rival);u.hp=0;recordSettlementDeath(g,u);
 observeSettlementDemographics(g,prior);g.state.buildings=g.state.buildings.filter(b=>b!==rival);
 assert.equal(summary(g,rival).deathsThisYear,1);assert.equal(summary(g,rival).completedYears,2);assert.ok(validSettlementDemographics(g.state));
});
test('skipped observation cannot imply a calendar year of zero events or pretend completed coverage',()=>{
 const {g,hall}=censusFixture();beginSettlementDemographics(g);
 observeFor(g,50);g.state.time=550;observeSettlementDemographics(g,50);observeFor(g,50);
 assert.equal(summary(g,hall).completedYears,0);assert.equal(summary(g,hall).birthsPerYear,null);
 observeFor(g,600);assert.equal(summary(g,hall).completedYears,1);assert.equal(summary(g,hall).birthsPerYear,0);
});
function nativeFixture(){
 const g=new Game();g.reset(4242,3);g.enterIsland();
 const hallFor=team=>{
  const current=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&g.finished(b));if(current)return current;
  const c=g.campOf(team),b=g.makeBld('townhall',c.x,c.z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;
 };
 const home=hallFor(0),foreign=hallFor(1);
 for(const hall of [home,foreign]){
  const t=g.tribe(hall.team);t.food=20000;t.foodLots={provisions:20000};
  for(let i=0;i<4;i++){const u=g.makeBld('hut',hall.x+15+i*6,hall.z+15,hall.team);u.build=1;g.state.buildings.push(u);}
  const adults=g.state.units.filter(u=>u.team===hall.team&&u.type==='worker'&&u.hp>0);
  if(adults.length<2){for(let i=adults.length;i<2;i++)adults.push(g.spawnUnit('worker',hall.x+8+i,hall.z+8,hall.team));}
  for(const u of adults)u.homeHall=hall.id;
 }
 g.rebuildWalk();return {g,home,foreign};
}
test('actual player and rival attemptBirth assign and count real children, and living departures never count as deaths',()=>{
 const {g,home,foreign}=nativeFixture();
 const old=Math.random;Math.random=()=>0.1;
 try{for(const h of [home,foreign]){
  const before=g.state.units.length;assert.ok(g.attemptBirth(g.tribe(h.team)),g.tribe(h.team).name);
  assert.equal(g.state.units.length,before+1);const child=g.state.units.at(-1);assert.equal(child.homeHall,h.id);assert.equal(summary(g,h).birthsThisYear,1);
  const moving=g.state.units.find(u=>u.team===h.team&&u.type==='worker'&&u.hp>0);
  recordSettlementDeath(g,moving);g.state.units=g.state.units.filter(u=>u!==moving);
  assert.equal(summary(g,h).deathsThisYear,0);
 }}finally{Math.random=old;}
});
test('native strict save retains old corpse witness and recorded new corpse exactly, plus actual sim death hook',()=>{
 let {g,home}=nativeFixture();const id=home.id,adults=g.state.units.filter(u=>u.team===0&&u.type==='worker');
 const old=adults[0];old.hp=0;beginSettlementDemographics(g);assert.equal(old.demographyDeathRecorded,true);
 const corpse=adults[1];corpse.hp=0;recordSettlementDeath(g,corpse);assert.equal(summary(g,home).deathsThisYear,1);
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSnapshotForWrite(raw);
 const damaged=structuredClone(raw);damaged.state.settlementDemographics.annual[0].births=-1;
 assert.throws(()=>validateGameSnapshotForWrite(damaged));
 const recovered=decodeGame(damaged);assert.equal(recovered.state.settlementDemographics,undefined,'invalid optional history is dropped only on load');
 assert.equal(recovered.popNow(0),g.popNow(0));assert.equal(recovered.state.time,g.state.time);
 const cloned=decodeGame(raw);home=cloned.state.buildings.find(b=>b.id===id);g=cloned;
 for(const u of g.state.units.filter(u=>u.hp<=0))recordSettlementDeath(g,u);
 assert.equal(summary(g,home).deathsThisYear,1);assert.ok(g.state.units.find(u=>u.id===corpse.id)?.demographyDeathRecorded);
 const next=g.state.units.find(u=>u.team===0&&u.type==='worker'&&u.hp>0);assert.ok(next);
 next.hp=0;next.homeHall=id;g.state.paused=false;g.step(.1);
 assert.equal(summary(g,home).deathsThisYear,2);assert.ok(!g.state.units.some(u=>u.id===next.id&&u.hp>0));
 assert.deepEqual(g.simulationErrors,[]);validateGameSnapshotForWrite(encodeGame(g));
});
