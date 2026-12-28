// C2 civs-landing: the new people has a new name, an outland language, real carried stores; total goods and people are
// conserved apart from the arriving party; on a pangaea map it walks in from the edge, on an archipelago it comes by
// sea; every landing is preceded by its rumour one season earlier; the player's answers move only real goods and people.
import test from 'node:test';import assert from 'node:assert/strict';
import {seeded,world,rivals,run} from './civs-fixture.mjs';
import {landArrival,arrivalGround} from '../src/game/civs/landing.ts';
import {ARRIVAL_BEHAVIOURS,answerArrival,BEHAVIOUR_RULES} from '../src/game/civs/behaviour.ts';
import {seasonCheck,tickCivs} from '../src/game/civs/runtime.ts';
import {ARRIVAL_RULES} from '../src/game/civs/arrivals.ts';
import {distance,OUTLAND_FLOOR} from '../src/game/languages/distance.ts';
import {MAP_STOCKS} from '../src/game/languages/schema.ts';

const goods=(g,skip)=>g.state.tribes.filter(t=>t.id!==skip).reduce((n,t)=>n+t.food+t.wood+t.stone+t.copper+t.iron,0);
const people=(g,skip)=>g.state.units.filter(u=>u.hp>0&&u.team!==skip).length;
let P;const pangaea=()=>P??=seeded(21,()=>world(2));

test('a land seekers party lands on foot on a pangaea map: new name, outland language, real stores, conserved world',()=>{
 const g=pangaea(),s=g.state,names=s.tribes.map(t=>t.name),n0=s.tribes.length;
 const g0=goods(g),p0=people(g);
 const res=landArrival(g,{id:7,at:s.time-450,side:'e',kind:'landSeekers',lands:s.time});
 assert.ok(res,'landed');assert.equal(res.team,n0,'appended below the cap');assert.equal(res.reused,false);assert.equal(res.byFoot,true);
 const t=g.tribe(res.team),b=ARRIVAL_BEHAVIOURS.landSeekers;
 assert.ok(!names.includes(t.name),`new name ${t.name}`);assert.equal(t.alive,true);
 assert.deepEqual({food:t.food,wood:t.wood,stone:t.stone,copper:t.copper},b.stores,'what the party carries');
 assert.equal(res.people.length,b.workers+b.fighters);assert.equal(people(g,res.team),p0,'nobody else changed');
 assert.equal(goods(g,res.team),g0,'nothing taken from anyone');
 assert.ok(s.buildings.some(x=>x.team===res.team&&x.type==='townhall'&&x.hp>0),'a hall');
 const L=s.languages,lang=L.langs.find(l=>l.id===L.byTeam[String(res.team)]);
 assert.ok(lang&&lang.stock>=MAP_STOCKS,'an outland stock');
 for(const other of L.langs)if(other.id!==lang.id&&other.stock<MAP_STOCKS)assert.ok(distance(lang,other)>=OUTLAND_FLOOR,'far from every map language');
 const rec=s.civs.records.find(r=>r.team===res.team);assert.equal(rec.origin,'outland');assert.equal(rec.kind,'landSeekers');assert.equal(rec.phase,'arriving');assert.ok(rec.offer.until>s.time);
 assert.ok(s.rulers.societies[String(res.team)],'a rulers record of its own');
 assert.ok(s.skins.slots[String(res.team)],'a look of its own');
});

test('answers: host moves their people and stores to the player (conserved); a second answer is refused',()=>{
 const g=pangaea(),s=g.state,team=s.tribes.length-1,t=g.tribe(team);
 const hall=s.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0);
 if(!hall){const c=g.campOf(0);for(const r of [8,14,20,30])for(let i=0;i<16;i++){if(s.buildings.some(b=>b.team===0&&b.type==='townhall'))break;const a=i/16*Math.PI*2;g.placeBuilding('townhall',c.x+Math.cos(a)*r,c.z+Math.sin(a)*r,0);}for(const b of s.buildings)if(b.team===0)b.build=1;}
 g.popCap=team=>team===0?999:Object.getPrototypeOf(g).popCap.call(g,team);
 const total=goods(g),all=s.units.filter(u=>u.hp>0).length,theirs=s.units.filter(u=>u.team===team&&u.hp>0).length;
 const r=answerArrival(g,team,'host');assert.equal(r.ok,true,r.reason);
 assert.equal(s.units.filter(u=>u.team===team&&u.hp>0).length,0,'all of them joined');
 assert.equal(s.units.filter(u=>u.hp>0).length,all,'people conserved');assert.ok(theirs>0);
 assert.ok(Math.abs(goods(g)-total)<1e-6,'goods conserved');assert.ok(t.food<1e-6&&t.wood===0);
 assert.ok(s.languages.speakers.some(x=>x.lang===s.languages.byTeam[String(team)]),'their speech comes with them');
 assert.equal(answerArrival(g,team,'grant').ok,false);
});

test('raiders by sea come ashore on an archipelago; paying them off moves real goods and stands them down',()=>{seeded(31,()=>{
 const g=world(3,{layout:'archipelago',warm:90}),s=g.state;
 const res=landArrival(g,{id:9,at:s.time-450,side:'s',kind:'seaRaiders',lands:s.time});
 assert.ok(res,'landed');assert.equal(res.byFoot,false);const t=g.tribe(res.team);
 assert.equal(t.hostile,true);assert.equal(g.isFoe(0,res.team),true);
 const p=g.tribe(0);p.food=Math.max(p.food,200);p.wood=Math.max(p.wood,100);
 const total=goods(g),pf=p.food,tf=t.food;
 const r=answerArrival(g,res.team,'payOff');assert.equal(r.ok,true,r.reason);
 assert.equal(t.hostile,false);assert.ok(Math.abs(goods(g)-total)<1e-6,'conserved');
 assert.ok(Math.abs((pf-p.food)-BEHAVIOUR_RULES.payOff.food)<1e-6&&Math.abs((t.food-tf)-BEHAVIOUR_RULES.payOff.food)<1e-6);
});});

test('every landing is preceded by its rumour at least one season earlier, and the runtime lands it',()=>{
 const g=pangaea(),s=g.state,c=s.civs;c.rumours=[];
 let rumour=null;for(let k=0;k<60&&!rumour;k++){s.time+=ARRIVAL_RULES.seasonSeconds;rumour=seasonCheck(g);}
 assert.ok(rumour,'a rumour is written within sixty seasons');assert.ok(rumour.lands-rumour.at>=ARRIVAL_RULES.seasonSeconds);
 const before=s.tribes.filter(t=>t.alive).length,arrivals=c.arrivals;
 s.time=rumour.lands-1;tickCivs(g,.5);assert.equal(c.arrivals,arrivals,'not before its time');
 s.time=rumour.lands+.1;tickCivs(g,.2);
 assert.equal(c.arrivals,arrivals+1);assert.ok(!c.rumours.some(r=>r.id===rumour.id),'the rumour is spent');
 const landed=c.records.find(r=>r.arrivalId===rumour.id);
 if(landed){assert.equal(landed.kind,rumour.kind);assert.equal(s.tribes.filter(t=>t.alive).length,before+1);}
 run(g,5);
});

test('occupied territory is not available to an independent arrival',()=>seeded(41,()=>{
 const g=world(4,{warm:0});g.territory.fill(0);
 const home=g.campOf(0);const test=arrivalGround(g);
 assert.equal(test(home.x,home.z),false);
 assert.equal(test(-360,100),false);
 assert.equal(test(360,-100),false);
}));

test('the buttons themselves: every answer on the realm card reaches the game as an accepted kind of command, also from an older report',async()=>{
 const {realmView}=await import('../src/game/realm/view.ts');const {isEngineDispatchCommand,applyEngineCommand}=await import('../src/game/engineDispatch.ts');const {wholeOptionId}=await import('../src/game/civs/behaviour.ts');
 for(const b of Object.values(ARRIVAL_BEHAVIOURS))for(const o of b.options)assert.ok(isEngineDispatchCommand({kind:'settlement-decision',option:wholeOptionId('civs:arrival:5',o.id)}),o.id);
 const g=pangaea(),s=g.state,res=landArrival(g,{id:70,at:s.time-450,side:'w',kind:'landSeekers',lands:s.time});assert.ok(res);s.realm??=undefined;
 if(!s.realm)return;const row=realmView(g).reports.find(r=>r.options?.some(o=>o.id===`civs:${res.team}:host`));assert.ok(row,'the card shows whole answers');
 g.popCap=team=>team===0?999:Object.getPrototypeOf(g).popCap.call(g,team);const r=applyEngineCommand(g,{kind:'settlement-decision',option:`civs:${res.team}:host`});assert.equal(r.accepted,true,r.reason);assert.equal(s.units.filter(u=>u.team===res.team&&u.hp>0).length,0,'they moved in');
});
