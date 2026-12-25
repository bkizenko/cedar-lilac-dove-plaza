// BT13-1: in a real browser new game (seed 178642132, Auto on) three Auto-laid fields stood at build 0 for 2000+ s behind a long walking detour; the planner kept counting them as yield and the village starved at 37 people.
// Shared-routes Auto worlds now: count only finished or young fields as food, keep reachable fields for next season, give up an unreachable pending field (seed back, spot remembered), place fields only on reachable ground.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {isStoneCamp,updateStoneStage} from '../src/game/stoneStages.ts';
import {liveFields} from '../src/game/foodPlan.ts';
import {reviewSitePreparations,pendingSitePreparation,abandonedFieldSpots,FIELD_SITE_RULES} from '../src/game/sitePreparation.ts';
import {findRivalFarmSpot} from '../src/game/rivalFarming.ts';
function seeded(seed,fn){const real=Math.random;let s=seed;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};try{return fn();}finally{Math.random=real;}}
function newGame(flow){const g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});
 g.reset(178642132,21,flow?{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1}:{preset:'random',size:1560,difficulty:'normal'});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};
 for(let i=0;i<40;i++){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);}g.setAutoWork(true);return g;}
function pendingField(g){
 // Field ageing starts after the home camp is established. Use the live
 // progression check so the test still pays for a real pending field.
 if(isStoneCamp(g.state)){
  const camp=g.campOf(0);
  g.state.buildings.push(g.makeBld('hut',camp.x-8,camp.z,0),g.makeBld('hearth',camp.x+8,camp.z,0));
  updateStoneStage(g,0);
  assert.equal(isStoneCamp(g.state),false);
 }
 const hall=g.state.buildings.find(b=>b.team===0&&(b.type==='townhall'||b.type==='hearth'))??g.campOf(0);g.tribe(0).seeds=500;g.tribe(0).cultivated=['tubers'];
 const trees=[...g.state.trees].filter(t=>t.amount>0&&g.exploredAt(t.x,t.z)).sort((p,q)=>Math.hypot(p.x-hall.x,p.z-hall.z)-Math.hypot(q.x-hall.x,q.z-hall.z)).slice(0,150);
 for(const t of trees){const n=g.state.buildings.length;
  if(!g.placeBuilding('farm',Math.round(t.x/2)*2,Math.round(t.z/2)*2,0)||g.state.buildings.length===n)continue;const b=g.state.buildings[g.state.buildings.length-1];if(b.sitePreparation&&pendingSitePreparation(b))return b;b.hp=0;}
 return null;}
test('BT13-1: an unfinished field counts as food only while young (shared-routes Auto); default worlds count every field',()=>seeded(7,()=>{
 const g=newGame(true);assert.equal(g.state.worldOptions?.flowFieldVersion,1);const b=pendingField(g);assert.ok(b,'a pending field site could be laid');
 const before=liveFields(g,0).length;assert.ok(liveFields(g,0).includes(b));
 b.sitePreparation.createdAt=g.state.time-FIELD_SITE_RULES.liveSeconds-10;
 assert.equal(liveFields(g,0).length,before-1,'an old unbuilt field no longer counts');
}));
test('BT13-1: a reachable old field waits for next season, then losing its route returns the seed and marks the spot',()=>seeded(7,()=>{
 const g=newGame(true);const b=pendingField(g);assert.ok(b,'a pending field site could be laid');
 const seeds=g.tribe(0).seeds;b.sitePreparation.createdAt=g.state.time-FIELD_SITE_RULES.maxAgeSeconds-5;
 reviewSitePreparations(g,true);
 // Dec 23 rule: age alone cannot cancel a reachable field.
 assert.ok(b.hp>0&&pendingSitePreparation(b),'reachable field waits');
 assert.equal(g.tribe(0).seeds,seeds);
 assert.equal(abandonedFieldSpots(g).length,0);
 const walk=g.walk.slice();
 try{
  g.walk.fill(0);
  g.state.time+=FIELD_SITE_RULES.checkSeconds+1;
  reviewSitePreparations(g,true);
 }finally{g.walk.set(walk);}
 assert.ok(b.hp<=0||!pendingSitePreparation(b),'field given up');
 assert.ok(g.tribe(0).seeds>seeds,'seed returned');
 assert.ok(abandonedFieldSpots(g).some(a=>a.x===b.x&&a.z===b.z));
 for(let i=0;i<10;i++){const s=findRivalFarmSpot(g,0,b.x,b.z);if(s)assert.ok(Math.hypot(s.x-b.x,s.z-b.z)>=FIELD_SITE_RULES.avoidMetres,'a new field keeps clear of the abandoned spot');}
}));
test('BT13-1: default worlds never give up a pending field',()=>seeded(7,()=>{
 const g=newGame(false);const b=pendingField(g);assert.ok(b,'a pending field site could be laid');
 b.sitePreparation.createdAt=g.state.time-FIELD_SITE_RULES.maxAgeSeconds-5;reviewSitePreparations(g,true);
 assert.ok(b.hp>0&&pendingSitePreparation(b));assert.equal(abandonedFieldSpots(g).length,0);
}));
