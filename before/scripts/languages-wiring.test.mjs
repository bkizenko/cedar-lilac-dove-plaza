// LX: wiring between the language, civ and settlement systems (gaps closed after L1-L3, C1-C2, S1-S2).
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {notifySocietyEvent} from '../src/game/extensions.ts';
import {distance,NEIGHBOUR_MAX,understanding,LEARN_GAINS} from '../src/game/languages/index.ts';
import {foundSocietyFromBreakaway} from '../src/game/societyBreakaway.ts';
import {quoteShipment} from '../src/game/barter.ts';
import {endowSettlementSites} from './helpers/endowed-settlement-sites.mjs';
import {world,meeting,setUnderstanding} from './languages-fixture.mjs';

test('worldgen-21 new game with languages and civs on: every society has a language, neighbour rule holds',()=>{
 const g=new Game();g.reset(21,21,{languagesVersion:1,civsVersion:1});g.enterIsland();
 const L=g.state.languages;assert.ok(L&&L.langs.length>=3,'languages exist');
 for(const c of g.world.camps)assert.notEqual(L.byTeam[String(c.team)],undefined,`team ${c.team} has a language`);
 const camps=g.world.camps,own=camps.find(c=>c.team===0);
 const near=camps.filter(c=>c.team!==0).reduce((b,c)=>Math.hypot(c.x-own.x,c.z-own.z)<Math.hypot(b.x-own.x,b.z-own.z)?c:b);
 const d=distance(L.langs.find(l=>l.id===L.byTeam['0']),L.langs.find(l=>l.id===L.byTeam[String(near.team)]));
 assert.ok(d<=NEIGHBOUR_MAX,`nearest rival distance ${d}`);
});
test('a breakaway society gets a daughter language of its parent',()=>{
 const g=new Game();g.reset(5,10,{rulersVersion:2,languagesVersion:1});g.enterIsland();
 const home=g.state.buildings.find(b=>b.team===1&&b.type==='townhall')??g.makeBld('townhall',g.campOf(1).x,g.campOf(1).z,1);if(!g.state.buildings.includes(home))g.state.buildings.push(home);
 const hall=g.makeBld('townhall',home.x+160,home.z,1);g.state.buildings.push(hall);
 for(let i=0;i<6;i++){const u=g.spawnUnit('worker',hall.x+i,hall.z+3,1);u.homeHall=hall.id;u.order='hold';}
 (g.state.communities??=[]).push({hall:hall.id,team:1,name:'Far Hearth',founded:0,emptySince:null,status:'thriving'});
 const L=g.state.languages,parent=L.byTeam['1'],n=g.state.tribes.length;
 assert.equal(foundSocietyFromBreakaway(g,hall.id),n);
 const d=L.langs.find(l=>l.id===L.byTeam[String(n)]);assert.ok(d,'daughter language assigned');assert.equal(d.parent,parent);
});
test('lesson, record and returned envoy raise familiarity with their causes; inert without languages',()=>{
 const g=world();const {speaker}=meeting(g,1);const id=setUnderstanding(g,1,0),L=g.state.languages,k=()=>L.known[String(id)]??0;
 for(const [kind,cause] of [['lesson','lesson'],['record','record']]){const b=k();notifySocietyEvent(g,{kind,team:0,other:1,unitId:speaker.id});assert.ok(Math.abs(k()-b-LEARN_GAINS[cause]*(1-b))<1e-9,cause);assert.equal(L.log.at(-1).cause,cause);}
 const b=k();notifySocietyEvent(g,{kind:'guestReturned',team:0,other:1,unitId:speaker.id});assert.ok(k()>b);assert.ok(L.speakers.some(s=>s.unitId===speaker.id&&s.lang===id));assert.equal(L.log.at(-1).cause,'guest');
 const off=world(false);assert.equal(off.state.languages,undefined);for(const kind of ['lesson','record','guestReturned'])notifySocietyEvent(off,{kind,team:0,other:1,unitId:1});assert.equal(off.state.languages,undefined);
});
test('contact trade terms are 20% worse at the Gestures tier, only with languages on',()=>{
 const mk=on=>{const g=new Game();g.reset(345,undefined,on?{languagesVersion:1}:{});g.enterIsland();g.world.heights.fill(4);g.state.buildings=[g.makeBld('townhall',0,0,0),g.makeBld('townhall',70,0,1)];g.state.units=[];
  for(let i=0;i<6;i++)g.spawnUnit('worker',78+i,10,1);Object.assign(g.tribe(1),{wood:200,stone:0,food:1500,age:0,hostile:false,alive:true,trust:0,tension:0});Object.assign(g.tribe(0),{wood:200,stone:200,food:500});
  g.spawnUnit('worker',4,4,0);endowSettlementSites(g,0,1);return g;};
 const off=mk(false),on=mk(true);
 const r0=quoteShipment(off,1,'stone','wood',40),r1=quoteShipment(on,1,'stone','wood',40),q0=r0.deal;
 assert.ok(q0&&r1.deal,`both quotes exist: ${r0.reason} / ${r1.reason}`);
 if(on.state.languages.byTeam['1']!==undefined){setUnderstanding(on,1,0);assert.equal(understanding(on,1).tier,'gestures');}
 const q1=quoteShipment(on,1,'stone','wood',40).deal;assert.ok(q1.getAmt<=Math.floor(q0.getAmt*0.8)+1&&q1.getAmt<q0.getAmt,`gestures ${q1.getAmt} vs ${q0.getAmt}`);
 setUnderstanding(on,1,1);const q2=quoteShipment(on,1,'stone','wood',40).deal;assert.equal(q2.getAmt,q0.getAmt,'fluent terms are unchanged');
});
