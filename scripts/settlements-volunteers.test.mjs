// S3: volunteer parties (land hunger, exile), the exile counter in unrest.ts, and the prestige row for thriving daughters and towns.
import test from 'node:test';import assert from 'node:assert/strict';
import {reviewVolunteers,answerParty,answerPartyOption,offerLandParty,partyOptionId} from '../src/game/settlements/volunteers.ts';
import {hearthLedger} from '../src/game/settlements/hearthCap.ts';
import {countersFor,exileOffered,exileRelief,exileShare,unrestShiftAt,shiftedUnrest,EXILE_RULES,EXILE_COUNTER,COUNTER} from '../src/game/unrest.ts';
import {daughterPrestige,civicPrestige,CIVIC_PRESTIGE_RULES} from '../src/game/civicPrestige.ts';
import {realmFixture} from './settlements-runtime-fixture.mjs';

const crowded=(o={})=>{const f=realmFixture({capResidents:13,farResidents:4,...o});f.g.state.time=1000;for(const u of f.capPeople)u.order='idle';return f;};

test('unrest.ts: the exile counter from agitation, relief by the faction share, fading shifts',()=>{
 assert.deepEqual(countersFor('grumbling'),[COUNTER.grumbling]);assert.deepEqual(countersFor('agitation'),[COUNTER.agitation,EXILE_COUNTER]);
 assert.equal(exileOffered('plots'),true);assert.equal(exileOffered('civilWar'),false);assert.equal(exileOffered('calm'),false);
 assert.equal(exileShare(.1),.2);assert.equal(exileShare(.9),EXILE_RULES.maxRelief);assert.equal(exileRelief(50,.1),10);
 const sh=[{team:0,value:-10,at:100,fade:1000,cause:'x'},{team:1,value:9,at:0,fade:100,cause:'y'}];
 assert.equal(unrestShiftAt(sh,0,100),-10);assert.equal(unrestShiftAt(sh,0,600),-5);assert.equal(unrestShiftAt(sh,0,1100),0);assert.equal(unrestShiftAt(sh,0,50),0);
 assert.equal(shiftedUnrest(4,sh,0,100),0);assert.equal(shiftedUnrest(50,undefined,0,0),50);
});

test('a crowded hall offers a named party with a reason; refusing raises unrest by the stated amount',()=>{
 const{g,cap,capPeople}=crowded({request:{rulersVersion:2}});
 assert.equal(hearthLedger(g).find(r=>r.hall===cap.id).crowded,true);
 reviewVolunteers(g);const p=g.state.settlements.parties?.[0];assert.ok(p,'a party asks leave');
 assert.equal(p.motive,'land');assert.equal(p.hall,cap.id);assert.ok(p.members.length>=2&&p.members.every(id=>capPeople.some(u=>u.id===id)));
 const row=hearthLedger(g).find(r=>r.hall===cap.id);
 assert.equal(row.residents,13);assert.equal(row.capacity,13);
 assert.match(p.reason,/Old Hearth: 13 residents\. Crowded homes\./);assert.match(p.reason,/ask leave to found a hearth/);
 assert.equal(offerLandParty(g,hearthLedger(g).find(r=>r.hall===cap.id)),undefined,'one party per hall at a time');
 const r=answerPartyOption(g,partyOptionId(p.id,'refuse'));assert.equal(r.ok,true);assert.equal(r.unrestChange,EXILE_RULES.refuseLand);
 const sh=g.state.settlements.unrestShifts;assert.equal(sh.length,1);assert.equal(sh[0].value,EXILE_RULES.refuseLand);
 assert.equal(unrestShiftAt(sh,0,g.state.time),EXILE_RULES.refuseLand,'unrest rises by exactly the stated amount now');
 assert.equal(g.state.settlements.parties,undefined);
 reviewVolunteers(g);assert.equal(g.state.settlements.parties,undefined,'no new offer inside the cooldown');
});

test('an expired offer counts as a refusal',()=>{
 const{g}=crowded();reviewVolunteers(g);const p=g.state.settlements.parties[0];g.state.time=p.expiresAt+1;
 reviewVolunteers(g);assert.ok(!g.state.settlements.parties?.some(x=>x.id===p.id));assert.equal(g.state.settlements.unrestShifts[0].value,EXILE_RULES.refuseLand);
});

test('sending the party founds a hall as the chosen charter and they make it their home',()=>{
 const{g,cap}=crowded();g.tribe(0).wood=500;g.tribe(0).stone=300;reviewVolunteers(g);const p=g.state.settlements.parties[0];
 // trees beside the site so the hall may be planted (beside a clump)
 const site={x:-260,z:140};for(const [dx,dz] of [[13,0],[13,6],[13,-6],[-13,0],[-13,6],[-13,-6]])g.state.trees.push({kind:'wood',x:site.x+dx,z:site.z+dz,amount:60,id:g.id()});
 g.exploredAt=()=>true;
 const r=answerParty(g,p.id,'found-town',site);assert.equal(r.ok,true,r.reason);
 const hall=g.state.buildings.find(b=>b.id===r.found.hall);assert.ok(hall);
 const rec=g.state.settlements.halls.find(h=>h.hall===hall.id);assert.equal(rec.charter,'town');assert.equal(rec.motive,'land');
 for(const id of p.members)assert.equal(g.state.units.find(u=>u.id===id).homeHall,hall.id);
 assert.ok(hearthLedger(g).find(x=>x.hall===cap.id).residents<13,'the crowding at home clears');
});

test('house elsewhere is offered for land parties and moves them to a hall with room',()=>{
 const{g,far}=crowded();reviewVolunteers(g);const p=g.state.settlements.parties[0];
 const r=answerParty(g,p.id,'elsewhere');assert.equal(r.ok,true,r.reason);for(const id of p.members)assert.equal(g.state.units.find(u=>u.id===id).homeHall,far.id);
});

test('prestige: each thriving chartered town adds a row with the duplicate falloff; none without settlements',()=>{
 const{g,far,rec,farPeople}=realmFixture({charter:'town',farResidents:8});
 const base=civicPrestige(g,0).total,d=daughterPrestige(g,0);assert.equal(d.rows.length,1);assert.equal(d.points,CIVIC_PRESTIGE_RULES.townValue);
 assert.equal(civicPrestige(g,0).daughters.length,1);
 rec().stage='autonomous';assert.equal(daughterPrestige(g,0).rows.length,0,'only a loyal or restive town counts');rec().stage='loyal';
 const x=realmFixture({charter:'town',farResidents:8});const s=x.g.state.settlements;const h2=x.g.makeBld('townhall',0,300,0);x.g.state.buildings.push(h2);
 s.halls.push({...s.halls[0],hall:h2.id});for(let i=0;i<6;i++){const u=x.g.spawnUnit('worker',i,300,0);u.homeHall=h2.id;}
 assert.equal(Math.round(daughterPrestige(x.g,0).points*100)/100,Math.round(CIVIC_PRESTIGE_RULES.townValue*(1+CIVIC_PRESTIGE_RULES.duplicateMultiplier)*100)/100);
 delete g.state.settlements;assert.equal(daughterPrestige(g,0).points,0);assert.equal(civicPrestige(g,0).total,base-CIVIC_PRESTIGE_RULES.townValue);
 void far;void farPeople;
});
