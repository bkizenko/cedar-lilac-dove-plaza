// C2 civs-successors: a collapsed two-hall society yields a successor society with a daughter language, through the
// breakaway executor (people, buildings and stores conserved); people with no hall left scatter as real refugees.
import test from 'node:test';import assert from 'node:assert/strict';
import {seeded,world,rivals,run,extraHall,settle} from './civs-fixture.mjs';
import {successorStates} from '../src/game/civs/successors.ts';
import {reviewTeam} from '../src/game/civs/runtime.ts';
import {nudgeSocietyRelation} from '../src/game/societyRelations.ts';

const goods=g=>g.state.tribes.reduce((n,t)=>n+t.food+t.wood+t.stone+t.copper+t.iron,0);
const alive=g=>g.state.units.filter(u=>u.hp>0).length;
function twoHalls(seed){
 const g=world(seed),s=g.state,R=rivals(g).find(id=>s.buildings.some(b=>b.team===id&&b.type==='townhall'&&b.hp>0));
 const cap=s.buildings.find(b=>b.team===R&&b.type==='townhall'&&b.hp>0);
 for(const u of s.units)if(u.team===R&&u.hp>0)u.homeHall=cap.id;
 settle(g,R,cap,3);const far=extraHall(g,R);assert.ok(far,'a second hall');settle(g,R,far,5);
 run(g,35); // the community records pick up the new hall
 return {g,R,cap,far};
}

test('a collapsing two-hall society: the far hall becomes a successor with a daughter language; conserved',()=>{seeded(41,()=>{
 const {g,R,far}=twoHalls(4),s=g.state,n0=s.tribes.length,p0=alive(g),g0=goods(g);
 const parentLang=s.languages.byTeam[String(R)];assert.ok(parentLang!==undefined);
 const res=successorStates(g,R);
 assert.equal(res.successors.length,1,JSON.stringify(res));const id=res.successors[0];
 assert.equal(id,n0);assert.equal(s.tribes.length,n0+1);
 assert.ok(s.units.filter(u=>u.team===id&&u.hp>0).length>=4,'the residents went with their hall');
 assert.equal(s.buildings.find(b=>b.id===far.id).team,id);
 assert.equal(alive(g),p0,'nobody spawned or lost');assert.ok(Math.abs(goods(g)-g0)<1e-6,'stores shared, not created');
 const L=s.languages,d=L.langs.find(l=>l.id===L.byTeam[String(id)]);assert.ok(d,'a language');assert.equal(d.parent,parentLang,'a daughter of the parent language');
 const rec=s.civs.records.find(r=>r.team===id);assert.equal(rec.origin,'successor');
 assert.ok(g.tribe(R).alive,'the rump keeps its capital');
});});

test('the review path: a society reviewed into collapse splits, scatters its homeless, and carries on declining',()=>{seeded(43,()=>{
 const {g,R,cap}=twoHalls(5),s=g.state;
 // the player is known and at peace, so the homeless may walk to the player's hall
 if(!s.buildings.some(b=>b.team===0&&b.type==='townhall')){const c=g.campOf(0);const h=g.makeBld('townhall',c.x,c.z,0);h.build=1;h.hp=h.maxHp;s.buildings.push(h);}
 nudgeSocietyRelation(g,R,0,{trust:.1});nudgeSocietyRelation(g,0,R,{trust:.1});
 for(const r of s.societyRelations)if(r.from===R&&r.to===0||r.from===0&&r.to===R)r.known=true; // they have met
 g.tribe(R).hostile=false;
 const homeless=settle(g,R,cap,2);for(const u of homeless)u.homeHall=undefined;
 // injected crisis: no food, a lost legitimacy, unrest; the record is already declining
 const t=g.tribe(R);t.food=0;t.foodLots={};
 const rec=s.civs.records.find(r=>r.team===R)??(reviewTeam(g,R),s.civs.records.find(r=>r.team===R));
 rec.phase='declining';rec.phaseSince=0;rec.peakHalls=6;
 const n0=s.tribes.length;
 const real=g.popCap.bind(g);g.popCap=team=>team===R?1:real(team); // crowding stress as well
 const out=reviewTeam(g,R);
 g.popCap=real;
 assert.ok(out.vigour<.12,`vigour ${out.vigour}`);
 assert.equal(s.tribes.length,n0+1,'a successor split off');
 assert.equal(out.phase,'declining','the rump carries on, declining');
 assert.ok(s.units.some(u=>u.refugee&&u.refugee.home===R),'the homeless walk away as refugees');
});});
