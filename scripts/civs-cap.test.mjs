// C2 civs-cap: the society cap of 8 holds for successors and for arrivals; a dead slot is reused only through a clean
// reset after its grace window, and the new people in it share nothing with the old one.
import test from 'node:test';import assert from 'node:assert/strict';
import {seeded,world,rivals,run,extraHall,settle,wipeOut} from './civs-fixture.mjs';
import {successorStates} from '../src/game/civs/successors.ts';
import {landArrival,openSlots,reusableSlots} from '../src/game/civs/landing.ts';
import {ARRIVAL_RULES} from '../src/game/civs/arrivals.ts';

let W;const fixture=()=>W??=seeded(51,()=>world(6));
/** Another living people (the room is counted in the living, whatever the length of the list). */
const filler=(g,i)=>({...g.state.tribes[1],id:i,name:'Neighbour '+i,alive:true,fallenT:0});

test('successors stop at the cap of 8',()=>{seeded(52,()=>{
 const g=fixture(),s=g.state,R=rivals(g).find(id=>s.buildings.some(b=>b.team===id&&b.type==='townhall'&&b.hp>0));
 const cap=s.buildings.find(b=>b.team===R&&b.type==='townhall'&&b.hp>0);for(const u of s.units)if(u.team===R&&u.hp>0)u.homeHall=cap.id;settle(g,R,cap,3);
 const a=extraHall(g,R,90),b=extraHall(g,R,150);assert.ok(a&&b);settle(g,R,a,5);settle(g,R,b,5);run(g,35);
 while(s.tribes.length<7)s.tribes.push(filler(g,s.tribes.length));
 const res=successorStates(g,R);
 assert.equal(res.successors.length,1);assert.equal(res.refused.length,1);assert.equal(s.tribes.length,8);
});});

test('arrivals: none while the land is full; a fall makes room, and after its grace the dead place is reset and reused',()=>{seeded(53,()=>{
 const g=fixture(),s=g.state;while(s.tribes.length<8||openSlots(g)>0)s.tribes.push(filler(g,s.tribes.length));
 const full=s.tribes.length;assert.equal(openSlots(g),0);assert.equal(landArrival(g,{id:61,at:s.time,side:'w',kind:'exiles',lands:s.time}),null,'nobody lands on a full land');assert.equal(s.tribes.length,full);
 const live=rivals(g).filter(id=>g.tribe(id).alive&&s.tribes[id].peaceTerm!=='annexation'&&s.units.some(u=>u.team===id&&u.hp>0));
 const D=live[0];assert.ok(D!==undefined);
 const oldName=g.tribe(D).name,oldLang=s.languages.byTeam[String(D)];
 wipeOut(g,D);assert.equal(g.tribe(D).alive,false);
 assert.equal(s.civs.records.find(r=>r.team===D)?.phase,'collapsed','the fall closes its record at once');
 assert.equal(openSlots(g),1,'a fallen people leaves room for one');assert.deepEqual(reusableSlots(g),[],'its own place is not taken inside the grace window');
 s.time+=ARRIVAL_RULES.graceSeconds+1;
 assert.deepEqual(reusableSlots(g),[D]);
 const res=landArrival(g,{id:62,at:s.time-450,side:'w',kind:'landSeekers',lands:s.time});
 assert.ok(res,'landed');assert.equal(res.team,D);assert.equal(res.reused,true);assert.equal(s.tribes.length,full);
 assert.notEqual(g.tribe(D).name,oldName);assert.notEqual(s.languages.byTeam[String(D)],oldLang);
 const rec=s.civs.records.filter(r=>r.team===D);assert.equal(rec.length,1);assert.equal(rec[0].origin,'outland');
 assert.ok(s.units.filter(u=>u.team===D&&u.hp>0).length>0);
 if(s.ruins?.enabled)assert.ok(s.ruins.sites.some(x=>x.kind==='village'&&x.team===-1),'the old halls stand as unowned ruins');
 assert.ok(!s.ruins||!s.ruins.sites.some(x=>x.team===D),'no ruin is credited to the new people');
});});
