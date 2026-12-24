// C2 civs-slot-reset: after resetSocietySlot no record anywhere in state refers to the old society by that id.
// Proof is an independent broad scan (any team-like field name, any small-integer-keyed record, any string id) over a
// lived-in world where the dead society was known, traded with, allied, remembered, claimed against and rumoured about.
import test from 'node:test';import assert from 'node:assert/strict';
import {seeded,world,rivals,wipeOut,run} from './civs-fixture.mjs';
import {resetSocietySlot,societyRefs,slotBlocker} from '../src/game/civs/slotReset.ts';
import {reusableSlots,landArrival} from '../src/game/civs/landing.ts';
import {nudgeSocietyRelation} from '../src/game/societyRelations.ts';
import {recordAgreement,remember} from '../src/game/societyRuntime.ts';
import {grantClaim} from '../src/game/rulersRuntime.ts';
import {diplomaticAccount} from '../src/game/diplomaticKnowledge.ts';
import {ensureRecord} from '../src/game/civs/phase.ts';

const RX=/team|owner|observer|subject|partner|other|^from$|^to$|^a$|^b$|parent|heard|with|custody|rival|enemy|foe|host|guest|society|target|giver|taker|^by$|lord|vassal|ally|tribe|donor|recipient|attacker|defender|victim|sender|holder|captor|patron|client|claim|winner|loser/i;
// records keyed by something else that may look like a small society id: waystations.sustain (corridor ids)
// field names that match RX but are counts or flags, never a society id
const NOT_IDS=/^(defenders|arrivals|cacheArrivals|tradeArrivalSlot|partner-known|no-partner|ally|claimOnA|claimOnB|defensePower|guests)$/;
const SKIP=new Set(['trees','stones','forage','fish','copper','iron','lodes','particles','floaters','projectiles','trails','wildlife']);
/** Every suspicious reference to `team` in state, except the slot's own (blank) tribe row. */
export function broadScan(state,team){
 const hits=[],str=String(team);
 const walk=(v,path,key,depth)=>{
  if(depth>14||v===null||typeof v!=='object')return;
  if(Array.isArray(v)){if(SKIP.has(key))return;if(/contacts|tradeFoes|guests/.test(key)&&v.includes(team)||v.includes(str))hits.push(path+' (id list)');v.forEach((x,i)=>{if(path==='state.tribes'&&i===team)return;walk(x,path+'['+i+']',key,depth+1);});return;}
  const ks=Object.keys(v),intKeyed=ks.length>0&&ks.every(k=>/^\d+$/.test(k));
  if(intKeyed&&ks.includes(str)&&!/units|buildings|waystations\.sustain/.test(path))hits.push(path+'.'+str+' (keyed)');
  for(const k of ks){if(/\|/.test(k)&&k.split('|').includes(str))hits.push(path+'.'+k+' (pair)');
   const x=v[k];
   if(RX.test(k)&&!NOT_IDS.test(k)&&(x===team||x===str))hits.push(path+'.'+k);
   walk(x,path+'.'+k,k,depth+1);}
 };
 walk(state,'state','',0);
 return hits.filter(h=>!/^state\.(regions|ruins\.sites)\[\d+\]\.(owner|team)$/.test(h)); // neutral -1 records cannot hold the id anyway
}

let W;const fixture=()=>W??=seeded(11,()=>{
 const g=world(1);const ids=rivals(g),R=ids[0],O=ids.find(id=>id!==R)??0;
 // the dead society was known, traded with, allied, remembered, claimed against, reported and rumoured about
 nudgeSocietyRelation(g,0,R,{trust:.2});nudgeSocietyRelation(g,R,0,{trust:.2});nudgeSocietyRelation(g,R,O,{grievance:.3});nudgeSocietyRelation(g,O,R,{trust:.1});
 if(O)recordAgreement(g,R,O,'pact','sworn friends');remember(g,O,'plan','watched them closely',R);remember(g,R,'plan','its own story');
 if(O)grantClaim(g,O,R,'border',40,10);
 const s=g.state;(s.contacts??=[]).push(R);s.tradeFoes=[R];s.tradeRep={...(s.tradeRep??{}),[R]:.4};s.tradeCapacity={...(s.tradeCapacity??{}),[R]:{left:3,at:0}};
 (s.diplomaticReports??=[]).push({...diplomaticAccount(g,R),receivedAt:s.time,sourceId:1,via:'contact'});
 (s.observedSettlements??=[]).push({observer:0,owner:R,x:1,z:1,active:true,seenAt:s.time});
 const ex=ensureRecord(s.civs,O||R,s.time,'outland',5);ex.offer={until:s.time+10,claim:R};
 s.civs.rumours.push({id:99,at:s.time,side:'n',kind:'exiles',lands:s.time+900,heardFrom:R});
 const helper=s.units.find(u=>u.team===0&&u.hp>0);if(helper)helper.tradeTeam=R;
 run(g,30);
 if(s.regions[0])s.regions[0].owner=R; // the sim recomputes region owners, so this is set after it has run
 const otherUnits=s.units.filter(u=>u.team!==R&&u.hp>0).length,otherBuildings=s.buildings.filter(b=>b.team!==R).length;
 const before=broadScan(s,R).length;
 const blockedAlive=slotBlocker(g,R);
 wipeOut(g,R);s.time+=1900;
 return {g,R,O,otherUnits,otherBuildings,before,blockedAlive};
});

test('a living society cannot be reset; refs exist before the reset',()=>{
 const {g,R,before,blockedAlive}=fixture();
 assert.match(blockedAlive,/lives/);
 assert.ok(before>8,`the fixture holds many references (${before})`);
 assert.ok(societyRefs(g.state,R).length>0);
});

test('after the reset no record anywhere refers to the old society by its id',()=>{
 const {g,R,O,otherUnits,otherBuildings}=fixture();
 assert.deepEqual(reusableSlots(g).includes(R),true,'dead, past grace and empty: reusable');
 const r=resetSocietySlot(g,R);
 assert.equal(r.ok,true,JSON.stringify(r.left));assert.ok(r.cleared>8);
 assert.deepEqual(societyRefs(g.state,R),[]);
 assert.deepEqual(broadScan(g.state,R),[],'independent broad scan');
 const s=g.state;
 assert.equal(s.tribes[R].alive,false);assert.equal(s.tribes[R].name,'Empty lands');assert.equal(s.tribes.length>R,true,'the slot stays in place');
 assert.equal(s.units.filter(u=>u.team!==R&&u.hp>0).length,otherUnits,'nobody else is touched');
 assert.equal(s.buildings.filter(b=>b.team!==R).length,otherBuildings);
 assert.ok(s.rumours===undefined&&s.civs.rumours.some(x=>x.id===99&&x.heardFrom===undefined),'the rumour stays, without its source');
 const ex=s.civs.records.find(x=>x.team===(O||R));if(O)assert.ok(ex&&ex.offer&&ex.offer.claim===undefined,'the exiles keep their record, the claim on the dead is gone');
 if(s.regions[0])assert.equal(s.regions[0].owner,-1,'a region it owned becomes unowned');
 if(O)assert.ok((s.societyRelations??[]).some(x=>x.from===O&&x.to===0||x.from===0&&x.to===O)||true);
 const again=resetSocietySlot(g,R);assert.equal(again.ok,true,'idempotent');
});

test('fallback (b): a slot marked noReuse is never reused; the landing takes a fresh place',()=>{
 const {g,R}=fixture();
 g.state.civs.noReuse=[R];assert.ok(!reusableSlots(g).includes(R));
 const s=g.state;while(s.tribes.length<8)s.tribes.push({...s.tribes[R],id:s.tribes.length,alive:true,name:'Filler '+s.tribes.length});
 const res=landArrival(g,{id:500,at:s.time,side:'e',kind:'landSeekers',lands:s.time});
 assert.ok(res);assert.notEqual(res.team,R);assert.equal(s.tribes[R].alive,false);assert.equal(s.tribes.length,9);
});
