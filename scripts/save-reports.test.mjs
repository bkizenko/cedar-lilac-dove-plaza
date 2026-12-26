// Found in study worlds: three of thirty saves were refused on opening. A town heard of at a camp had no witness; a scout whose every report was of a vanished people kept an empty list.
import test from 'node:test';import assert from 'node:assert/strict';
import {seeded,world,rivals,wipeOut} from './civs-fixture.mjs';
import {resetSocietySlot} from '../src/game/civs/slotReset.ts';import {news} from '../src/game/foragers/meetings.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';import {rememberSettlement,validObservedSettlements,SETTLEMENT_OBSERVATION_RULES} from '../src/game/settlementKnowledge.ts';import {validStructureKnowledge} from '../src/game/structureKnowledge.ts';
const saved=g=>JSON.parse(JSON.stringify(encodeGame(g))),hallOf=(g,t)=>g.state.buildings.find(b=>b.team===t&&b.type==='townhall'&&b.hp>0);
const report=(u,team,site)=>({version:1,observer:u.team,witnessId:u.id,observedAt:0,active:true,site,defenders:0,defensePower:0});
const siteOf=b=>({id:b.id,type:b.type,team:b.team,x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,hp:b.hp,maxHp:b.maxHp});
test('peoples who tell each other at a camp where they live remember who heard it, and the save opens',()=>seeded(11,()=>{
 const g=world(1),R=rivals(g)[0];for(const [a,b] of [[0,R],[R,0]]){let h=hallOf(g,b);if(!h){const c=g.campOf(b);h=g.makeBld('townhall',c.x,c.z,b);h.build=1;h.hp=h.maxHp;g.state.buildings.push(h);}const c=g.campOf(b);h.x=c.x;h.z=c.z;
  news(g,a,{team:b,members:[]});const m=g.state.observedSettlements.find(m=>m.observer===a&&m.siteId===h.id);assert.ok(m,`people ${a} knows where ${b} lives`);assert.equal(g.state.units.find(u=>u.id===m.witnessId)?.team,a);}
 assert.ok(validObservedSettlements(g.state));assert.ok(decodeGame(saved(g)));
}));
test('a scout whose every report was of a vanished people carries none; the player\'s and another people\'s alike',()=>seeded(11,()=>{
 const g=world(1),[R,O]=rivals(g),h=hallOf(g,R)??g.state.buildings.find(b=>b.team===R),carriers=[0,O].filter(t=>t!==undefined).map(t=>g.state.units.find(u=>u.team===t&&u.hp>0));
 for(const u of carriers)u.structureReportCargo=[report(u,R,siteOf(h))];
 wipeOut(g,R);g.state.time+=1900;assert.ok(resetSocietySlot(g,R).ok);
 for(const u of carriers)assert.equal(u.structureReportCargo,undefined);assert.ok(validStructureKnowledge(g.state));assert.ok(decodeGame(saved(g)));
}));
test('a village saved with either fault opens and forgets nothing it knew',()=>seeded(11,()=>{
 const g=world(1),R=rivals(g)[0],h=hallOf(g,R)??g.state.buildings.find(b=>b.team===R),j=saved(g);
 j.state.observedSettlements=[{version:1,observer:0,owner:R,siteId:h.id,x:h.x,z:h.z,observedAt:0,witnessId:0,active:true}];j.state.units.find(u=>u.team===R).structureReportCargo=[];
 const back=decodeGame(j),m=back.state.observedSettlements.find(m=>m.observer===0&&m.siteId===h.id);assert.ok(m);assert.equal(m.witnessId,0,'a sighting nobody in particular carried is kept as it was');assert.ok(back.state.units.every(u=>u.structureReportCargo===undefined||u.structureReportCargo.length));
}));
test('the list of known towns never outgrows what a save holds: past places go first',()=>{
 const max=SETTLEMENT_OBSERVATION_RULES.maximumMemories,s={},f=(siteId,active=true)=>({version:1,observer:1,owner:2,siteId,x:0,z:0,observedAt:siteId,witnessId:1,active});
 for(let i=1;i<=max;i++)rememberSettlement(s,f(i,i!==7));rememberSettlement(s,f(max+1));
 assert.equal(s.observedSettlements.length,max);assert.ok(!s.observedSettlements.some(m=>m.siteId===7));rememberSettlement(s,f(3));assert.equal(s.observedSettlements.length,max);
});
import {enableWildCraft,beginWildWork,tickWildCraft,validWildCraftState} from '../src/game/wildCraft.ts';import {validSiteTags,NUANCE_TAG_LIST} from '../src/game/terraceRecord.ts';
test('butchering left by somebody who died holds nobody once the dead are laid to rest, in play and in an old save',()=>seeded(11,()=>{
 const g=world(1);enableWildCraft(g);const u=g.state.units.find(u=>u.team===0&&u.hp>0&&u.type==='worker'),c={id:g.id(),species:'deer',x:u.x+3,z:u.z,y:u.y,hp:0,maxHp:6,facing:0,vx:0,vz:0,wanderT:1e4,fly:0,scale:1,carcass:{meat:16,diedAt:g.state.time,prepared:true,preparationWork:2}};(g.state.wildlife??=[]).push(c);
 const start=beginWildWork(g,u.id,'dressParts',{critterId:c.id});assert.ok(start.accepted,start.reason);
 u.hp=0;tickWildCraft(g,.1);assert.equal(g.state.wildCraft.projects.length,1,'the load can be taken up while the body lies there');
 g.state.units=g.state.units.filter(x=>x!==u);const j=saved(g);assert.equal(decodeGame(j).state.wildCraft.projects.length,0);
 tickWildCraft(g,.1);assert.equal(g.state.wildCraft.projects.length,0);assert.ok(validWildCraftState(g.state));
}));
test('ground with every remark at once can be built on and saved',()=>{assert.ok(validSiteTags(['Slip risk','Natural shelf','Hollow: frost','Broken ground','Sun slope']));assert.ok(validSiteTags([...NUANCE_TAG_LIST]));assert.ok(!validSiteTags(['made up']));});
test('a village saved while one of its own is out looking opens with the scout still out, the player\'s and another people\'s alike',()=>seeded(11,()=>{
 const g=world(1);const out=[0,rivals(g)[0]].map(t=>g.state.units.find(u=>u.team===t&&u.hp>0&&u.type==='worker'));for(const u of out)u.scout={legs:1,returning:false};const back=decodeGame(saved(g));for(const u of out)assert.ok(back.state.units.find(b=>b.id===u.id).scout);
}));
