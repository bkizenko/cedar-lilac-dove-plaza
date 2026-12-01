// S1: projected Allegiance per charter, and the founding-card reason 'unclaimed land beside a rival' read from the border systems.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {projectAllegiance,projectAllCharters,frontierReasons,projectFoundingAt,PROJECT_RULES} from '../src/game/settlements/project.ts';
import {baseView} from './settlements-fixture.mjs';
const {charter:_c,...view}=baseView({legitimacy:50,routeMetres:300,residents:6});
const realm=(n,cap=2,free=0)=>({halls:Array.from({length:n},()=>({charter:'colony',residents:10})),capacity:cap,governorsFree:free});

test('summary names the largest terms and "no governor free"',()=>{
 const p=projectAllegiance(view,realm(2),'colony');
 assert.equal(p.tracked,true);assert.match(p.summary,/Overstretch -6/);assert.match(p.summary,/Distance -/);assert.match(p.summary,/no governor free/);
 assert.ok(p.top.length<=3&&p.top.length>0);assert.equal(p.othersLose,6);assert.equal(p.wouldBeBeyondCapacity,true);
 assert.ok(!/no governor free/.test(projectAllegiance(view,realm(2,2,1),'colony').summary));
});

test('inside capacity nothing is lost; beyond it every other hall loses 6 and the new hall feels it',()=>{
 const inside=projectAllegiance(view,realm(1),'colony'),beyond=projectAllegiance(view,realm(2),'colony');
 assert.equal(inside.othersLose,0);assert.equal(inside.wouldBeBeyondCapacity,false);assert.equal(inside.terms.find(t=>t.id==='overstretch').value,0);
 assert.equal(beyond.terms.find(t=>t.id==='overstretch').value,-6);assert.equal(Math.round((inside.allegiance-beyond.allegiance)*10)/10,6);
});

test('one projection per charter: town beats colony; daughter and a small outpost are untracked',()=>{
 const all=projectAllCharters(view,realm(2));assert.deepEqual(all.map(p=>p.charter),['colony','town','outpost','daughter']);
 const by=Object.fromEntries(all.map(p=>[p.charter,p]));
 assert.ok(by.town.allegiance>by.colony.allegiance);assert.equal(by.town.terms.find(t=>t.id==='charter').value,10);
 assert.equal(by.daughter.tracked,false);assert.equal(by.daughter.othersLose,0);assert.match(by.daughter.summary,/independent/);
 assert.equal(by.outpost.tracked,true);const small=projectAllegiance({...view,residents:4},realm(2),'outpost');assert.equal(small.tracked,false);assert.equal(small.othersLose,0);
});

test('the projected stage is the one warned step the first review would give',()=>{
 const bad=projectAllegiance({...view,routeMetres:900,legitimacy:0},realm(5),'colony');assert.equal(bad.stage,'restive');
 assert.equal(projectAllegiance({...view,legitimacy:100,governor:{quality:1,ambition:0}},realm(0,2,1),'town').stage,'loyal');
});

test('frontierReasons: unclaimed land beside a rival is reported; claimed land or no rival is not',()=>{
 const spot={x:0,z:0};
 const near=frontierReasons(spot,[],[{x:140,z:0,owner:2,name:'Krau'}]);
 assert.equal(near.length,1);assert.equal(near[0].id,'frontier-unclaimed');assert.match(near[0].text,/Unclaimed land beside a rival/);assert.match(near[0].text,/Krau/);assert.equal(near[0].rivalMeters,140);assert.equal(near[0].rival,2);
 const hot=frontierReasons(spot,[],[{x:90,z:0,owner:2}]);assert.equal(hot[0].id,'frontier-contested');assert.match(hot[0].text,/Unclaimed land beside a rival/);
 assert.deepEqual(frontierReasons(spot,[],[{x:300,z:0,owner:2}]),[]);
 assert.deepEqual(frontierReasons(spot,[],[]),[]);
 assert.deepEqual(frontierReasons(spot,[{x:60,z:0}],[{x:140,z:0,owner:2}]),[],'already inside someone\'s reach');
 assert.equal(frontierReasons(spot,[{x:PROJECT_RULES.claimReachMeters+1,z:0}],[{x:140,z:0,owner:2}]).length,1);
});

test('the adapter reads a worldgen-21 game without writing it, and reports a rival beside the spot',()=>{
 const g=new Game();g.reset(21,10,{settlementsVersion:1});g.enterIsland();
 const camp=g.campOf(0),hall=g.makeBld('townhall',camp.x,camp.z,0);g.state.buildings.push(hall);assert.ok(g.finished(hall));
 const spot={x:hall.x+200,z:hall.z};
 const quiet=projectFoundingAt(g,spot);assert.equal(quiet.projections.length,4);assert.ok(quiet.projections.every(p=>Number.isFinite(p.allegiance)));
 const owner=g.state.tribes.findIndex((t,i)=>i>0&&t);assert.ok(owner>0);
 (g.state.observedSettlements??=[]).push({version:1,observer:0,owner,siteId:999,x:spot.x+130,z:spot.z,observedAt:0,witnessId:0,active:true});
 const before=JSON.stringify(g.state);
 const p=projectFoundingAt(g,spot);
 assert.equal(JSON.stringify(g.state),before,'read-only');
 assert.equal(p.reasons.length,1);assert.equal(p.reasons[0].id,'frontier-unclaimed');assert.equal(p.rivalMeters,130);
 const colony=p.projections[0];assert.ok(colony.terms.find(t=>t.id==='frontier').value<0,'a fresh bare claim beside a rival is thin');
 assert.ok(colony.terms.find(t=>t.id==='distance').value<=0);
 // a claim of our own on the spot removes the reason
 const own=projectFoundingAt(g,{x:hall.x+10,z:hall.z});assert.deepEqual(own.reasons,[]);
 assert.deepEqual(projectFoundingAt(g,spot),p,'deterministic');
});
