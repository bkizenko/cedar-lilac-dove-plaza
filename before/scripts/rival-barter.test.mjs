import {endowSettlementSites} from './helpers/endowed-settlement-sites.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {dispatchRivalBarter,settleRivalBarter,rivalTradeReserve} from '../src/game/rivalTrade.ts';
import {visitorAI} from '../src/game/visitors.ts';
import {scoutKnowledge,scoutAI} from '../src/game/scouting.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
function fixture(){
 const g=new Game();g.reset(345);delete g.state.rivalCompetence;g.enterIsland();g.world.heights.fill(4);g.state.buildings=[g.makeBld('townhall',0,0,1),g.makeBld('townhall',70,0,2)];g.state.units=[];
 for(const team of [1,2])for(let i=0;i<6;i++)g.spawnUnit('worker',(team-1)*70+8+i,10,team);
 Object.assign(g.tribe(1),{wood:0,stone:160,food:1500,age:0,hostile:false,alive:true});
 Object.assign(g.tribe(2),{wood:200,stone:0,food:1500,age:0,hostile:false,alive:true});
 g.state.weather='clear';g.rebuildWalk();g.clockState=()=>({period:'Afternoon'});return g;
}
function contact(g){scoutKnowledge(g,{team:1,x:70,z:0});endowSettlementSites(g,1,2);}
function totals(g,k){return [1,2].reduce((s,t)=>s+g.tribe(t)[k],0)+g.state.units.filter(u=>u.carryType===k).reduce((s,u)=>s+u.carry,0);}
function drive(g,u,seconds){for(let i=0;i<seconds*10;i++){g.state.time+=.1;g.navBudget=10;visitorAI(g,u,.1);if(!u.visit)break;}}
test('a known rival receives a real offer, exchanges locally and the trader carries materials home',()=>{
 const g=fixture();contact(g);const wood=totals(g,'wood'),stone=totals(g,'stone');assert.equal(dispatchRivalBarter(g,1),true);
 const u=g.state.units.find(u=>u.visit);assert.equal(u.visit.team,2);assert.equal(u.visit.wanted,'wood');assert.equal(u.carryType,'stone');assert.equal(u.carry,32);assert.equal(g.tribe(1).wood,0);assert.equal(g.tribe(1).stone,128);
 assert.equal(settleRivalBarter(g,u),false,'there is no exchange before the physical meeting');
 let exchanged=false;for(let i=0;i<900;i++){g.state.time+=.1;g.navBudget=10;visitorAI(g,u,.1);if(u.visit?.phase==='return'){exchanged=true;break;}}
 assert.equal(exchanged,true);assert.equal(u.carryType,'wood');assert.ok(u.carry>0);assert.equal(g.tribe(1).wood,0);assert.equal(g.tribe(2).stone,32);assert.equal(totals(g,'wood'),wood);assert.equal(totals(g,'stone'),stone);
 const returnAmount=u.carry;drive(g,u,100);assert.equal(u.visit,undefined);assert.equal(u.carry,0);assert.equal(g.tribe(1).wood,returnAmount);assert.equal(totals(g,'wood'),wood);assert.equal(totals(g,'stone'),stone);
});
test('unknown partners and insufficient surplus do not dispatch a trader',()=>{
 const g=fixture();assert.equal(dispatchRivalBarter(g,1),false);contact(g);g.state.time+=121;g.tribe(1).stone=32;g.tribe(1).food=1;assert.equal(dispatchRivalBarter(g,1),false);assert.ok(g.state.units.every(u=>!u.visit));
});
test('an empty seller refuses on arrival and the original cargo returns without duplication',()=>{
 const g=fixture();contact(g);g.tribe(2).wood=0;assert.equal(dispatchRivalBarter(g,1),true,'departure does not read remote stock');const u=g.state.units.find(u=>u.visit);
 drive(g,u,180);assert.equal(u.visit,undefined);assert.equal(g.tribe(1).stone,160);assert.equal(g.tribe(1).wood,0);assert.equal(g.tribe(2).stone,0);
});
test('saved and interrupted rival shipments preserve ownership; forged destinations are rejected',()=>{
 const g=fixture();contact(g);assert.equal(dispatchRivalBarter(g,1),true);const u=g.state.units.find(u=>u.visit),raw=encodeGame(g),r=decodeGame(raw),v=r.state.units.find(p=>p.id===u.id);
 assert.deepEqual(v.visit,u.visit);assert.equal(totals(r,'stone'),totals(g,'stone'));v.stuckT=9;visitorAI(r,v,.1);assert.equal(v.visit,undefined);assert.equal(v.order,'return');assert.equal(v.carry,32);
 const bad=encodeGame(g);bad.state.units.find(p=>p.id===u.id).visit.team=1;assert.throws(()=>decodeGame(bad));
});
test('recall cancels a rival shipment without exchanging away its carried offer',()=>{
 const g=fixture();contact(g);dispatchRivalBarter(g,1);const u=g.state.units.find(u=>u.visit);g.interruptMission(u);u.recalled=true;u.stationOnArrival=false;
 for(let i=0;i<300;i++){g.state.time+=.1;g.navBudget=10;g.workerAI(u,.1);if(!u.recalled)break;}
 assert.equal(u.carry,0);assert.equal(g.tribe(1).stone,160);assert.equal(g.tribe(2).stone,0);
});
test('a returning scout retains a homeward order when blocked rather than becoming a lost idle worker',()=>{
 const g=fixture(),u=g.state.units[0];u.scout={legs:5,returning:true};u.stuckT=18;scoutAI(g,u,.1);
 assert.equal(u.scout,undefined);assert.equal(u.recalled,true);assert.equal(u.stationOnArrival,false);assert.equal(u.order,'return');
});

test('a stranded empty trader keeps a homeward mission and returns to work after reaching shelter',()=>{
 const g=fixture(),u=g.state.units[0];u.visit={phase:'outbound',wait:0,team:2,wanted:'wood'};u.carry=0;u.carryType=null;u.stuckT=9;
 visitorAI(g,u,.1);assert.equal(u.visit,undefined);assert.equal(u.recalled,true);assert.equal(u.order,'return');assert.equal(u.stationOnArrival,false);
 const r=decodeGame(encodeGame(g)),v=r.state.units.find(p=>p.id===u.id);assert.equal(v.recalled,true);
 // Continue on the original flat test landscape; saved real terrain is covered separately.
 for(let i=0;i<500&&u.recalled;i++){g.navBudget=10;g.state.time+=.1;g.workerAI(u,.1);}
 assert.equal(u.recalled,undefined);assert.equal(u.order,'idle');
});

test('traders target reachable frontages instead of the blocked center of a hall',()=>{
 const g=fixture();contact(g);assert.equal(dispatchRivalBarter(g,1),true);const u=g.state.units.find(u=>u.visit);
 visitorAI(g,u,.1);const hall=g.state.buildings.find(b=>b.team===2);
 assert.ok(Math.hypot(u.tx-hall.x,u.tz-hall.z)>hall.w*.4);assert.equal(g.walkable(u.tx,u.tz),true);
});

test('rivals choose a reachable canoe carrier when the first workers cannot cross the river',()=>{
 const g=fixture();
 g.height=(x,z)=>Math.abs(x-35)<12?g.world.waterY-2:Math.abs(x-35)<24?g.world.waterY+(Math.abs(x-35)-12)/3:4;
 g.rebuildWalk();contact(g);
 const people=g.state.units.filter(u=>u.team===1),sailor=people.at(-1);sailor.haulage='canoe';
 assert.equal(g.interactionSpot(people[0],g.state.buildings[1]),null);
 assert.ok(g.interactionSpot(sailor,g.state.buildings[1]));
 const before=totals(g,'stone');assert.equal(dispatchRivalBarter(g,1),true);
 assert.equal(sailor.visit.team,2);assert.equal(people[0].visit,undefined);assert.equal(totals(g,'stone'),before);
 drive(g,sailor,180);assert.equal(sailor.visit,undefined);assert.ok(g.tribe(1).wood>0);
});

test('rival barter preserves direct orders, animal taming and tribute assignments',()=>{
 const g=fixture();contact(g);
 const people=g.state.units.filter(u=>u.team===1);
 people[0].jobLock=true;people[1].buildOrder=123;people[2].tamingWork={animal:999,progress:0};
 people[3].tributeJourney={team:2};
 assert.equal(dispatchRivalBarter(g,1),false);assert.ok(people.every(u=>!u.visit));
});

test('refused offers become remembered only when the trader physically brings the report home',()=>{
 const g=fixture();contact(g);g.tribe(2).wood=0;
 assert.equal(dispatchRivalBarter(g,1),true);const u=g.state.units.find(u=>u.visit);
 for(let i=0;i<900&&u.visit?.phase!=='return';i++){g.state.time+=.1;g.navBudget=10;visitorAI(g,u,.1);}
 assert.equal(u.visit.phase,'return');assert.equal(g.state.rivalTradeRefusals,undefined);
 drive(g,u,100);assert.equal(u.visit,undefined);
 assert.equal(g.state.rivalTradeRefusals?.length,1);
 const report=g.state.rivalTradeRefusals[0];assert.equal(report.wanted,'wood');assert.equal(report.offered,'stone');
 g.tribe(1).food=rivalTradeReserve(g,1,'food');
 g.state.time+=121;assert.equal(dispatchRivalBarter(g,1),false,'do not repeat the same known refusal when no alternative surplus exists');
 const copy=decodeGame(encodeGame(g));assert.deepEqual(copy.state.rivalTradeRefusals,g.state.rivalTradeRefusals);
 g.state.time+=901;assert.equal(dispatchRivalBarter(g,1),true,'old information expires as markets change');
 const bad=encodeGame(copy);bad.state.rivalTradeRefusals[0].time=bad.state.time+1;assert.throws(()=>decodeGame(bad));
});

test('successful exchanges do not generate a refusal report',()=>{
 const g=fixture();contact(g);dispatchRivalBarter(g,1);const u=g.state.units.find(u=>u.visit);
 drive(g,u,180);assert.equal(u.visit,undefined);assert.equal(g.state.rivalTradeRefusals,undefined);
});


test('a remembered refusal redirects the next shipment to another surplus and completes a real exchange',()=>{
 const g=fixture();contact(g);
 g.state.rivalTradeRefusals=[{team:1,partner:2,wanted:'wood',offered:'stone',time:g.state.time}];
 g.tribe(2).stone=500;g.tribe(2).food=1;
 const food=totals(g,'food'),wood=totals(g,'wood'),stone=totals(g,'stone');
 assert.equal(dispatchRivalBarter(g,1),true);
 const u=g.state.units.find(u=>u.visit);assert.equal(u.carryType,'food');assert.equal(u.visit.wanted,'wood');
 assert.equal(g.tribe(1).wood,0,'no remote stock or payment');
 drive(g,u,180);assert.equal(u.visit,undefined);assert.ok(g.tribe(1).wood>0);
 assert.equal(totals(g,'food'),food);assert.equal(totals(g,'wood'),wood);assert.equal(totals(g,'stone'),stone);
});
