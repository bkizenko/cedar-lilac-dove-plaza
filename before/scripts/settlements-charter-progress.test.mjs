import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {scoutedAlternatives,suggestSite,volunteerSiteIssue,reviewVolunteers,VOLUNTEER_RULES,offerExpansionParty} from '../src/game/settlements/volunteers.ts';
import {hearthLedger} from '../src/game/settlements/hearthCap.ts';
import {partyAtSite,partyOffers,settlementProgress,settlementsBadge} from '../src/game/settlements/view.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {validSitePreparation} from '../src/game/sitePreparation.ts';
import {discountTownhallPlans,fundConstructionPlans} from '../src/game/construction.ts';
import {sanitizeIncentives} from '../src/game/settlements/incentivesState.ts';
import {readMoments} from '../src/ui/hearth/momentFeed.ts';

test('graded woodland charter includes real foundations, exact receipts, named workers and the normal unpaid plan',()=>{
 const {g,capPeople}=realmFixture({capResidents:13,farResidents:4,request:{realmVersion:1,forcesVersion:1,aisledVersion:1}});
 g.state.time=1000;g.exploredAt=()=>true;for(const u of capPeople)u.order='idle';
 reviewVolunteers(g);
 const p=g.state.settlements.parties[0];p.site={x:-260,z:270};
 g.state.trees.push({id:g.id(),kind:'tree',...p.site,y:4,amount:20,maxAmt:20,rich:1,scale:1,regenT:0});
 g.state.slopeModel='graded';g.height=x=>5+Math.min(2,Math.max(-2,.09*(x+260)));
 const bill=g.siteAssessment('townhall',-260,270,10,10);
 assert.ok(bill.extraWood>0&&bill.extraWood%20!==0);
 const preview=partyOffers(g)[0];assert.match(preview.requirements,new RegExp((60+bill.extraWood)+' logs'));
 assert.equal(readMoments(g,false).some(m=>m.id==='report-'+p.reportId),false);
 const before={wood:g.tribe(0).wood,stone:g.tribe(0).stone};g.state.banner='';
 const cmd={kind:'answer-party',partyId:p.id,choice:preview.options[1].choice};
 assert.equal(cmd.choice,'found-town');
 const r=applyEngineCommand(g,cmd);assert.ok(r.accepted,r.reason);
 const hall=g.state.buildings.at(-1);
 assert.equal(hall.type,'townhall');assert.equal(hall.x,p.site.x);
 assert.equal(before.wood-g.tribe(0).wood,60+bill.extraWood);
 assert.equal(before.stone-g.tribe(0).stone,bill.extraStone);
 assert.ok(validSitePreparation(hall.sitePreparation,hall));
 assert.equal(g.state.settlements.halls.find(h=>h.hall===hall.id).charter,'town');
 assert.ok(p.members.every(id=>g.state.units.find(u=>u.id===id).homeHall===hall.id));
 assert.ok(p.members.some(id=>g.state.units.find(u=>u.id===id).sitePreparationId===hall.id));
 assert.equal(applyEngineCommand(g,cmd).accepted,false);
 assert.match(settlementProgress(g)[0].detail,/Clearing/);
 // A second, unoccupied graded location cannot be paid at a discount.
 const site={x:-260,z:-170};g.tribe(0).wood=0;
 const plan=applyEngineCommand(g,{kind:'found-town',charter:'town',...site});assert.ok(plan.accepted,plan.reason);
 const b=g.state.buildings.at(-1),full=80+bill.extraWood;
 assert.equal(b.plannedCost.wood,full);discountTownhallPlans(g);assert.equal(b.plannedCost.wood,full);
 assert.match(settlementProgress(g).find(x=>x.where.z===site.z).detail,/Waiting for/);
 g.tribe(0).wood=full-1;fundConstructionPlans(g,b);assert.ok(b.plannedCost);
 g.tribe(0).wood=full;fundConstructionPlans(g,b);assert.equal(g.tribe(0).wood,0);assert.equal(b.plannedCost,undefined);
});

test('an approved charter survives unavailable terrain and retries without a camera move, unrest or a second request',()=>{
 const {g,cap,capPeople}=realmFixture({capResidents:13,farResidents:4,request:{realmVersion:1}});
 g.state.time=1000;g.exploredAt=()=>false;for(const u of capPeople)u.order='idle';
 reviewVolunteers(g);const p=g.state.settlements.parties[0],wood=g.tribe(0).wood;
 const cmd={kind:'answer-party',partyId:p.id,choice:'found-town',x:cap.x,z:cap.z};
 assert.ok(applyEngineCommand(g,cmd).accepted);assert.equal(p.approved,'town');
 assert.equal(g.tribe(0).wood,wood);assert.equal(settlementsBadge(g).pending,0);
 assert.deepEqual(partyOffers(g),[]);assert.match(settlementProgress(g)[0].detail,/Explore connected/);
 const saved={};sanitizeIncentives(structuredClone(g.state.settlements),saved);assert.equal(saved.parties[0].approved,'town');
 assert.equal(applyEngineCommand(g,{...cmd,choice:'found-colony'}).accepted,false);
 g.state.time=p.expiresAt+1;reviewVolunteers(g);assert.equal(g.state.settlements.unrestShifts,undefined);
 g.exploredAt=()=>true;g.state.time+=VOLUNTEER_RULES.retrySeconds;reviewVolunteers(g);
 assert.equal(g.state.settlements.parties,undefined);
 const hall=g.state.buildings.at(-1);assert.equal(hall.type,'townhall');assert.ok(Math.hypot(hall.x-cap.x,hall.z-cap.z)>=75);
 assert.equal(g.state.settlements.halls.at(-1).charter,'town');
});
test('cooldown starts at resolution, and the council rehouses people or founds a charter without displaying an offer',()=>{
 const {g,cap,capPeople,far}=realmFixture({capResidents:13,farResidents:4,request:{realmVersion:1}});
 g.state.time=1000;g.exploredAt=()=>true;for(const u of capPeople)u.order='idle';
 reviewVolunteers(g);const p=g.state.settlements.parties[0];
 g.state.time=p.expiresAt+1;reviewVolunteers(g);
 assert.equal(g.state.settlements.parties,undefined);
 assert.ok(VOLUNTEER_RULES.landSeconds/8>=1800);
 g.state.time+=VOLUNTEER_RULES.landSeconds-1;reviewVolunteers(g);assert.equal(g.state.settlements.parties,undefined);
 g.state.time+=1;g.state.fullAutonomy=true;reviewVolunteers(g);
 assert.equal(g.state.settlements.parties,undefined);
 assert.equal(capPeople.filter(u=>u.homeHall===far.id).length,3);
 for(const u of capPeople){u.homeHall=cap.id;u.order='idle';}
 g.state.time+=VOLUNTEER_RULES.landSeconds;
 capPeople[0].jobLock=true;capPeople[1].productionProjectId=87;
 capPeople[2].selected=true;capPeople[3].stationOnArrival=true;capPeople[3].order='hold';
 g.state.focusMode='expansion';reviewVolunteers(g);
 assert.equal(g.state.settlements.parties,undefined);assert.equal(g.state.buildings.length,3);
 const row=hearthLedger(g).find(h=>h.hall===cap.id);
 assert.ok(offerExpansionParty(g,row)?.ok);
 for(const person of capPeople.slice(0,4))assert.equal(person.homeHall,cap.id);
 assert.equal(g.state.settlements.halls.at(-1).charter,'town');assert.equal(partyOffers(g).length,0);
});

function backlog(){
 const {g,capPeople}=realmFixture({capResidents:13,farResidents:4,request:{realmVersion:1}});
 g.state.time=1000;g.exploredAt=()=>false;for(const u of capPeople)u.order='idle';
 let announcements=0;g.banner=()=>{announcements++;};reviewVolunteers(g);
 assert.equal(announcements,0,'the Halls badge is enough');
 const st=g.state.settlements,realm=g.state.realm,p=st.parties[0];
 const original=realm.reports.find(r=>r.id===p.reportId);
 for(let i=1;i<8;i++){
  const q={...p,id:p.id+i,motive:i===7?'exile':'land',reportId:realm.nextId++,expiresAt:g.state.time+17+i*39};
  st.parties.push(q);realm.reports.push({...original,id:q.reportId,expiresAt:q.expiresAt});
 }
 p.expiresAt=g.state.time+17;original.expiresAt=p.expiresAt;
 st.nextPartyId=p.id+8;
 return {g,st,realm};
}
test('seven legacy land requests and one exile show two decisions and retire peacefully on the first review',()=>{
 const {g,st,realm}=backlog();
 const keep=st.parties[6],exile=st.parties[7];
 assert.deepEqual(partyOffers(g).map(p=>p.id),[keep.id,exile.id]);assert.equal(settlementsBadge(g).pending,2);
 assert.equal(st.parties.length,8,'menus leave the simulation untouched');
 g.state.time+=30;reviewVolunteers(g);reviewVolunteers(g);
 assert.deepEqual(st.parties,[keep,exile]);assert.equal(st.unrestShifts,undefined);
 assert.equal(keep.expiresAt,g.state.time+VOLUNTEER_RULES.expirySeconds);
 const reports=realm.reports.filter(r=>r.cause===VOLUNTEER_RULES.cause);
 assert.deepEqual(reports.map(r=>r.id),[keep.reportId,exile.reportId]);
 assert.equal(reports[0].expiresAt,keep.expiresAt);
 assert.equal(realm.reports.filter(r=>r.cause==='settlements:land-review'&&r.severity==='info').length,1);
});
test('Halls honours a chosen older party, explicit refusals and existing approved charters',()=>{
 const {g,st,realm}=backlog();
 const chosen=st.parties[2],reportId=chosen.reportId,exile=st.parties[7];
 const command=option=>applyEngineCommand(g,{kind:'settlement-decision',option});
 assert.ok(command('settlements-party:'+chosen.id+':found-daughter').accepted);
 assert.equal(chosen.approved,'daughter');assert.deepEqual(st.parties,[chosen,exile]);
 assert.equal(realm.reports.some(r=>r.id===reportId),false);
 assert.equal(st.unrestShifts,undefined);
 st.parties.push({...chosen,id:st.nextPartyId++,approved:undefined,reportId:0});
 assert.deepEqual(partyOffers(g).map(p=>p.id),[exile.id]);reviewVolunteers(g);
 assert.deepEqual(st.parties,[chosen,exile]);assert.equal(st.unrestShifts,undefined);
 assert.ok(command('settlements-party:'+exile.id+':refuse').accepted);
 assert.equal(st.unrestShifts.length,1);assert.deepEqual(st.parties,[chosen]);
});

test('a manual site previews without spending, rejects the village and survives waiting for a named builder',()=>{
 const {g,cap,capPeople}=realmFixture({capResidents:13,farResidents:4,request:{realmVersion:1}});
 g.state.time=1000;g.exploredAt=()=>false;for(const u of capPeople)u.order='idle';
 reviewVolunteers(g);const p=g.state.settlements.parties[0],site={x:-260,z:140},wood=g.tribe(0).wood;
 assert.match(volunteerSiteIssue(g,p.hall,site),/Explore/);
 g.exploredAt=()=>true;assert.match(volunteerSiteIssue(g,p.hall,cap),/room beyond/);
 assert.equal(volunteerSiteIssue(g,p.hall,site),null);
 assert.equal(partyAtSite(g,p.id,site).site.x,site.x);assert.equal(p.site,undefined);
 const settlers=capPeople.filter(u=>p.members.includes(u.id));
 for(const u of settlers)u.selected=true;
 const r=applyEngineCommand(g,{kind:'answer-party',partyId:p.id,choice:'found-town',...site});
 assert.ok(r.accepted,r.reason);assert.deepEqual(p.site,site);assert.equal(g.tribe(0).wood,wood);
 const saved={};sanitizeIncentives(structuredClone(g.state.settlements),saved);assert.equal(saved.parties[0].manualSite,true);
 settlers[0].selected=false;g.state.time+=VOLUNTEER_RULES.retrySeconds;reviewVolunteers(g);
 const hall=g.state.buildings.at(-1);assert.equal(hall.x,site.x);assert.equal(hall.z,site.z);
 for(const u of settlers.slice(1))assert.equal(u.homeHall,cap.id);
});

test('surveys wait for distant ground and prefer a charted iron and copper district on a real road',()=>{
 const {g,cap,far,capPeople}=realmFixture({capResidents:13,farResidents:4,request:{realmVersion:1}});
 for(const u of capPeople)u.order='idle';
 const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 g.exploredAt=(x,z)=>d({x,z},cap)<215||d({x,z},far)<215;
 assert.equal(suggestSite(g,cap),undefined,'two halls cannot spend on each other’s backyards');
 reviewVolunteers(g);const p=g.state.settlements.parties[0];
 p.site={x:cap.x,z:100};assert.equal(partyOffers(g)[0].site,null,'short legacy suggestions are rechecked');
 assert.match(partyOffers(g)[0].requirements,/220 m/);
 const site={x:-260,z:320},other={x:-260,z:-320};
 g.state.iron.push({kind:'iron',...site,amount:30,id:g.id()});
 g.state.copper.push({kind:'copper',x:site.x+16,z:site.z,amount:20,id:g.id()});
 g.state.routeWear={version:1,enabled:true,nextId:2,corridors:[{id:1,ax:cap.x,az:cap.z,bx:cap.x,bz:400,pts:[cap.x,cap.z,cap.x,380,cap.x,400],len:400,count:15,trips:15,last:0,byTeam:{0:15}}]};
 g.exploredAt=(x,z)=>d({x,z},other)<90;
 const hidden=suggestSite(g,cap);assert.ok(hidden&&d(hidden,other)<90);assert.doesNotMatch(hidden.why,/iron|copper|corridor/);
 g.exploredAt=()=>true;
 const known=suggestSite(g,cap);assert.ok(known&&d(known,site)<=70);
 assert.match(known.why,/iron/);assert.match(known.why,/copper/);assert.match(known.why,/corridor/);assert.match(known.why,/homes/);
 assert.ok([cap,far].every(h=>d(h,known)>=220));
 const cmd=applyEngineCommand(g,{kind:'answer-party',partyId:p.id,choice:'found-town'});
 assert.equal(cmd.accepted,true);assert.equal(g.state.buildings.at(-1).x,known.x);assert.equal(g.state.buildings.at(-1).z,known.z);
});

test('the shortlist gives distinct scouted destinations, keeps the recommendation, and sends the party to the chosen clearing',()=>{
 const {g,cap,capPeople}=realmFixture({capResidents:13,farResidents:4,request:{realmVersion:1}});
 for(const u of capPeople)u.order='idle';
 g.exploredAt=(x,z)=>Math.hypot(x-cap.x,z-cap.z)<205;
 reviewVolunteers(g);const p=g.state.settlements.parties[0];
 assert.equal(p.site,undefined,'the default cannot take nearby ground');
 const nearby=scoutedAlternatives(g,cap.id);
 assert.ok(nearby.length>0&&nearby.every(q=>g.exploredAt(q.x,q.z)&&/share resources/.test(q.why)));
 g.exploredAt=()=>true;
 const recommended=suggestSite(g,cap),options=scoutedAlternatives(g,cap.id,recommended);
 assert.equal(options.length,3);assert.equal(new Set(options.map(o=>o.name)).size,3);
 for(const o of options){
  assert.match(o.where,/^\d+ m (north|south|east|west)/);
  assert.match(o.why,/room for homes/);assert.ok(Math.hypot(o.x-recommended.x,o.z-recommended.z)>=85);
 }
 assert.equal(p.site,undefined);
 const {x,z}=options[1];
 const choice=applyEngineCommand(g,{kind:'answer-party',partyId:p.id,choice:'found-colony',x,z});
 assert.equal(choice.accepted,true);
 const b=g.state.buildings.at(-1);assert.equal(b.x,x);assert.equal(b.z,z);
 assert.equal(g.state.settlements.halls.at(-1).charter,'colony');
});
