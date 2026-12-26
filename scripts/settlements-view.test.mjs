// S4: pure view models for the Halls panel: hall rows, party offers, hall decisions, claims, gaps, founding card, badge. Null/empty without state.settlements.
import test from 'node:test';import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {reviewVolunteers,VOLUNTEER_RULES} from '../src/game/settlements/volunteers.ts';
import {settlementsView,settlementsBadge,hallRows,partyOffers,claimLines,gapLines,foundingView,termLines,allegianceBand,claimStandingOf,compassOf,whereOf,recommendedCharter,STAGE_LABEL} from '../src/game/settlements/view.ts';
import {CLAIM_RULES} from '../src/game/settlements/frontierClaim.ts';

const crowded=()=>{const f=realmFixture({capResidents:13,farResidents:4,request:{rulersVersion:2}});f.g.state.time=1000;for(const u of f.capPeople)u.order='idle';return f;};

test('absent state.settlements: nothing is returned, so nothing renders',()=>{
 const {g}=realmFixture();delete g.state.settlements;
 assert.equal(settlementsView(g),null);assert.equal(settlementsBadge(g),null);assert.deepEqual(hallRows(g),[]);assert.deepEqual(partyOffers(g),[]);
 assert.deepEqual(claimLines(g),[]);assert.deepEqual(gapLines(g),[]);assert.equal(foundingView(g,{x:0,z:0}),null);
});

test('pure helpers: bands, bearings, standings, terms sorted with levers',()=>{
 assert.equal(allegianceBand(80),'secure');assert.equal(allegianceBand(40),'wavering');assert.equal(allegianceBand(15),'strained');assert.equal(allegianceBand(0),'failing');
 assert.equal(compassOf({x:0,z:0},{x:10,z:0}),'east');assert.equal(compassOf({x:0,z:0},{x:0,z:-10}),'north');assert.equal(whereOf({x:0,z:0},{x:3,z:4}).text,'right here');assert.equal(whereOf({x:0,z:0},{x:0,z:100}).text,'100 m south');
 assert.equal(claimStandingOf({holds:true,strength:.9}),'held');assert.equal(claimStandingOf({holds:false,strength:.3,thinSince:5}),'thin');assert.equal(claimStandingOf({holds:false,strength:.6}),'contested');
 assert.equal(claimStandingOf({holds:false,strength:.2,thinSince:1,pressedAt:2}),'pressed');
 const t=termLines({terms:[{id:'dues',value:-4},{id:'governor',value:12},{id:'bread',value:0},{id:'wrongs',value:-9}]},7,'hunger');
 assert.deepEqual(t.map(x=>x.id),['governor','wrongs','dues']);assert.ok(t.every(x=>(x.kind==='hold'||x.lever.length>0)&&x.size>0&&x.size<=1));assert.equal(t[1].kind,'pull');assert.match(t[1].text,/starved/);assert.ok(t.every(x=>!/[0-9]/.test(x.text)),'pictures and words, no sums');
});

test('hall rows: capital first without allegiance, crowded line, tracked hall bar, stage line, speciality options',()=>{
 const {g,cap,far,rec}=crowded();rec().allegiance=40;rec().terms=[{id:'dues',value:-14},{id:'governor',value:8}];rec().stage='restive';
 const rows=hallRows(g);assert.equal(rows[0].hall,cap.id);assert.equal(rows[0].capital,true);assert.equal(rows[0].allegiance,null);assert.equal(rows[0].speciality,null);
 assert.equal(rows[0].crowded,true);assert.match(rows[0].crowdedLine,/^Crowded: 13 of 13/);
 const r=rows.find(x=>x.hall===far.id);assert.equal(r.allegiance,40);assert.equal(r.band,'wavering');assert.equal(r.stageLabel,STAGE_LABEL.restive);assert.match(r.stageLine,/grumble/);
 assert.equal(r.terms[0].id,'dues');assert.ok(r.speciality.options.length>=8);assert.equal(r.speciality.id,null);assert.equal(r.crowded,false);
 rec().speciality='metal';assert.equal(hallRows(g).find(x=>x.hall===far.id).speciality.id,'metal');assert.match(hallRows(g).find(x=>x.hall===far.id).specialityLine,/15% faster/);
});

test('party offers: named people, reason, expiry, every answer; "elsewhere" disabled when no room',()=>{
 const {g,cap}=crowded();reviewVolunteers(g);
 const offers=partyOffers(g);assert.equal(offers.length,1);const o=offers[0];
 assert.equal(o.hall,cap.id);assert.equal(o.motive,'land');assert.match(o.reason,/ask leave to found a hearth/);assert.ok(o.people>=2);assert.ok(o.expiresIn===VOLUNTEER_RULES.expirySeconds);
 assert.deepEqual(o.options.map(x=>x.choice),['found-colony','found-town','found-daughter','elsewhere','refuse']);
 assert.ok(o.options.every(x=>x.id.startsWith('settlements-party:')&&x.label.length>0));
 assert.ok(o.options.find(x=>x.choice==='elsewhere'),'a land party may be housed elsewhere');
 // exile parties never offer to house elsewhere
 g.state.settlements.parties[0].motive='exile';assert.ok(!partyOffers(g)[0].options.some(x=>x.choice==='elsewhere'));
 assert.equal(settlementsView(g).pending,1);assert.deepEqual(settlementsBadge(g),{pending:1,alarms:0});
});

test('hall decision: shown for autonomous and breakaway with the report options, not for loyal or expired',()=>{
 const {g,far,rec}=crowded();rec().stage='breakaway';rec().allegiance=0;rec().decision={reportId:99,expiresAt:g.state.time+200};
 let d=hallRows(g).find(x=>x.hall===far.id).decision;assert.ok(d);assert.equal(d.stage,'breakaway');assert.equal(d.expiresIn,200);
 assert.deepEqual(d.options.map(o=>o.choice),['recognise','tribute','coerce','concede']);assert.ok(d.options.every(o=>o.id===`settlements:${far.id}:${o.choice}`));
 assert.equal(settlementsView(g).decisions.length,1);assert.equal(settlementsBadge(g).pending,1);
 g.state.time+=300;assert.equal(hallRows(g).find(x=>x.hall===far.id).decision,null,'expired');
 rec().stage='loyal';rec().decision={reportId:1,expiresAt:g.state.time+50};assert.equal(hallRows(g).find(x=>x.hall===far.id).decision,null);
});

test('claims: held, thin, pressed are named with guards and cause; pressed first',()=>{
 const {g,far}=crowded();g.state.time=2000;
 g.state.tribes[1].name='Krau';
 const c=(site,o)=>({site,kind:'hall',rival:1,x:far.x,z:far.z,since:0,strength:.9,guards:4,needed:4,first:true,holds:true,...o});
 g.state.settlements.claims=[c(1,{}),c(2,{holds:false,strength:.3,guards:1,thinSince:1900}),c(3,{holds:false,strength:.2,guards:0,thinSince:1000,pressedAt:1500}),c(4,{holds:true,toll:6})];
 const l=claimLines(g);assert.deepEqual(l.map(x=>x.standing),['pressed','thin','held','held']);
 assert.match(l[0].text,/0 of 4 guards/);assert.match(l[1].text,/Thin for 2 min; at 5 min/);assert.match(l[2].text,new RegExp(`within ${CLAIM_RULES.blockMeters} m`));assert.match(l[3].text,/Tolls so far: 6 wood/);
 assert.equal(l[2].rival,'Krau');assert.equal(settlementsView(g).alarms,1);
});

test('gaps: open and closed marks with counts and a position',()=>{
 const {g}=crowded();g.state.tribes[1].name='Krau';
 g.state.settlements.gaps=[{key:'0:1',team:1,x:0,z:100,gap:700,at:10,turnedBack:2},{key:'0:2',team:2,x:0,z:-100,gap:650,at:5,turnedBack:1,closedAt:50,completed:3}];
 const l=gapLines(g);assert.equal(l[0].open,true);assert.match(l[0].text,/No shelter for 700 m on the road to Krau: 2 caravans turned back/);
 assert.equal(l[1].open,false);assert.match(l[1].text,/3 caravans have crossed/);assert.match(l[0].where.text,/m /);
 assert.equal(settlementsBadge(g).alarms,1);
});

test('founding card view: every charter with allegiance and stage, one recommended, party note, suggested speciality, placement issue',()=>{
 const {g}=crowded();const v=foundingView(g,{x:-260,z:140});assert.ok(v);
 assert.deepEqual(v.charters.map(c=>c.charter),['colony','town','outpost','daughter']);
 const d=v.charters.find(c=>c.charter==='daughter');assert.equal(d.tracked,false);assert.equal(d.allegiance,null);assert.match(d.summary,/independent/);
 for(const c of v.charters.filter(x=>x.tracked)){assert.ok(c.allegiance>=0&&c.allegiance<=100);assert.ok(c.band);}
 assert.equal(v.charters.filter(c=>c.recommended).length,1);assert.equal(v.charters.find(c=>c.recommended).charter,recommendedCharter(v.charters.map(c=>({charter:c.charter,tracked:c.tracked,allegiance:c.allegiance??0}))));
 assert.ok(v.party.people>0);assert.match(v.party.note,/people set out/);assert.ok(v.speciality.label.length>0);assert.ok(Array.isArray(v.why));
 assert.ok(v.none===null||typeof v.none==='string');assert.equal(typeof v.where.text,'string');
 const hit=foundingView(g,{x:-260,z:0});assert.ok(hit.issue===null||typeof hit.issue==='string');
});
