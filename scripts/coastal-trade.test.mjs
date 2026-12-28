import {seededRandom} from './year100-witness.mjs';
import {housingTimber} from './helpers/trade-accounting.mjs';
import {endowStructureReports} from './helpers/endowed-structure-reports.mjs';
import {endowSettlementSites} from './helpers/endowed-settlement-sites.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {SEGS} from '../src/game/constants.ts';
import {waterNavigation} from '../src/game/waterNavigation.ts';
import {launchRiverboat,beginRiverboat,riverboatWaterPoint,riverboatDestination} from '../src/game/boats.ts';
import{reviewCoastalCommissioning}from'../src/game/coastalCommission.ts';import {coastalTradeAI,dispatchCoastalTrade,resumeCoastalTrade} from '../src/game/coastalTrade.ts';
import {initializeSurvival} from '../src/game/survivalNeeds.ts';import {scoutKnowledge} from '../src/game/scouting.ts';
import {writeFileSync} from 'node:fs';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
function ground(g){const size=g.world.size;for(let z=0;z<=SEGS;z++)for(let x=0;x<=SEGS;x++){const p=z/SEGS*size-size/2;g.world.heights[z*(SEGS+1)+x]=Math.abs(p)<8?g.world.waterY-1:4;}g.world.rivers=[];g.world.features=[];g.rebuildWalk();for(const u of g.state.units)u.y=u.haulage==='canoe'?Math.max(g.height(u.x,u.z),g.waterAt(u.x,u.z)+.16):g.height(u.x,u.z);for(const b of g.state.buildings)b.y=g.height(b.x,b.z);const clock=g.clockState.bind(g);g.clockState=()=>({...clock(),period:'Day'});}
function fixture(){const g=new Game();g.reset(123456,3);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.autoWorkEnabled=false;g.state.rivalKnowledge=[];g.state.weather='clear';g.state.weatherT=10000;g.state.raidT=10000;g.state.conflict='quiet';for(const k of ['trees','stones','forage','fish','wildlife','copper','iron'])g.state[k]=[];
 for(const t of g.state.tribes)Object.assign(t,{food:300,foodLots:undefined,wood:0,stone:0,copper:0,iron:0,spears:0,bows:0,blades:0,aggro:0,hostile:false,ally:false,trust:.8,tension:0,thinkT:10000});
 for(const [team,z]of [[1,-24],[2,24]]){g.state.buildings.push(g.makeBld('townhall',0,z,team));g.state.buildings.push(g.makeBld('dock',0,team===1?-10:10,team));for(let i=0;i<5;i++){const u=g.spawnUnit('worker',10+i*2,z,team);u.order='hold';u.jobLock=true;}}
 const player=g.spawnUnit('worker',-100,-40,0);player.order='hold';player.jobLock=true;g.state.buildings.push(g.makeBld('townhall',-100,-40,0));ground(g);const captain=g.state.units.find(u=>u.team===1);captain.jobLock=false;const home=g.state.buildings.find(b=>b.team===1&&b.type==='townhall');const p=g.interactionSpot(captain,home);assert.ok(p);Object.assign(captain,{x:p.x,z:p.z,tx:p.x,tz:p.z});
 const observer=g.state.units.find(u=>u.team===1&&u!==captain);observer.x=20;observer.z=20;scoutKnowledge(g,observer);observer.x=18;observer.z=-24;endowSettlementSites(g,1,2);endowStructureReports(g,1,2);
 Object.assign(g.tribe(1),{wood:180,stone:36});Object.assign(g.tribe(2),{wood:0,stone:100});initializeSurvival(g);g.state.coastalTradeReviewAt=1e8;g.state.scoutTimer=1000;return {g,captain,home,dock:g.state.buildings.find(b=>b.team===1&&b.type==='dock')};}
function drive(g,seconds,until=()=>false){const end=g.state.time+seconds;while(g.state.time<end&&!until()){g.state.paused=false;const before=g.state.time;g.step(.1);assert.ok(g.state.time>before,'Scenario simulation must keep running');}assert.deepEqual(g.simulationErrors,[]);}
test('paid NPC hull and same captain physically barter across disconnected shores, save at sea and bring finite goods home',()=>{
 let {g,captain,dock}=fixture();const originalWood=g.tribe(1).wood,originalStone=g.tribe(1).stone;assert.equal(beginRiverboat(g,dock.id,1),true);assert.equal(g.tribe(1).wood,originalWood-40);assert.equal(g.tribe(1).stone,originalStone-4);assert.equal(g.state.boats,undefined);drive(g,200,()=>!!g.state.boats?.length);assert.equal(g.state.boats?.length,1,'actual paid bench must complete');
 const boat=g.state.boats[0];assert.equal(g.placeBuilding('fibreWorkshop',-26,-24,1),true,'A real paid station creates a stone shortfall before automatic trade');captain=g.state.units.find(u=>u.id===captain.id);assert.equal(captain.haulageWork,undefined);const p=g.interactionSpot(captain,g.state.buildings.find(b=>b.team===1&&b.type==='townhall')); // Builder must actually return to load, never repositioned.
 captain.order='move';captain.tx=p.x;captain.tz=p.z;drive(g,30,()=>g.buildingWorkReached(captain,g.state.buildings.find(b=>b.team===1&&b.type==='townhall')));captain.order='hold';
 assert.equal(dispatchCoastalTrade(g,1,boat.id,2,'wood','stone',100).accepted,false);g.state.coastalTradeReviewAt=g.state.time;drive(g,30,()=>!!g.state.coastalVoyages?.length);let v=g.state.coastalVoyages?.find(v=>v.team===1&&v.partner===2);assert.ok(v,'normal bounded review must dispatch the actual paid boat');const id=v.id,person=captain.id,boatId=boat.id,sourceStone=g.tribe(1).stone,sellerStone=g.tribe(2).stone,sellerWood=g.tribe(2).wood;
 assert.equal(housingTimber(g,1),40,'one funded hut was also built');
 assert.equal(g.tribe(1).wood+housingTimber(g,1),originalWood-40-8-12);drive(g,120,()=>v.phase==='sailingOut');assert.equal(v.phase,'sailingOut',JSON.stringify({v,u:captain}));assert.equal(g.tribe(1).stone,sourceStone);
 g.interruptMission(captain);captain.order='hold';assert.equal(v.phase,'paused');const cargo=captain.carry,paidFood=v.food;drive(g,1);assert.equal(captain.carry,cargo);assert.ok(v.food<paidFood,'paused owner still consumes its finite carried pack');const damaged=JSON.parse(JSON.stringify(encodeGame(g)));damaged.state.units.find(u=>u.id===person).coastalVoyageId=999999;const recovered=decodeGame(damaged);assert.equal(recovered.state.units.find(u=>u.id===person).coastalVoyageId,undefined);assert.equal(recovered.state.units.find(u=>u.id===person).carry,cargo);const legacy=JSON.parse(JSON.stringify(encodeGame(g)));delete legacy.state.observedSettlements;for(const u of legacy.state.units)delete u.settlementJourney;for(const trip of legacy.state.coastalVoyages)delete trip.foreignHallSite;g=decodeGame(legacy);ground(g);v=g.state.coastalVoyages.find(v=>v.id===id);assert.deepEqual(v.foreignHallSite,{x:0,z:24});assert.equal(v.phase,'paused');assert.equal(resumeCoastalTrade(g,id),true);drive(g,450,()=>v.phase==='unloading'||v.phase==='lost');assert.equal(v.phase,'unloading');const incoming=g.state.units.find(u=>u.id===person),incomingCargo=incoming.carry,incomingFood=v.food,incomingWater=v.water;assert.ok(incomingCargo>0);assert.equal(incoming.carryType,'stone');assert.equal(g.tribe(1).stone,sourceStone,'Foreign cargo is not remotely credited before reaching the home cache');g=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));ground(g);v=g.state.coastalVoyages.find(v=>v.id===id);assert.equal(v.phase,'unloading');assert.equal(g.state.units.find(u=>u.id===person).carry,incomingCargo);assert.equal(v.food,incomingFood);assert.equal(v.water,incomingWater);assert.equal(g.tribe(1).stone,sourceStone);drive(g,60,()=>v.phase==='complete'||v.phase==='lost');
 const actor=g.state.units.find(u=>u.id===person);assert.equal(v.phase,'complete',JSON.stringify({v,actor,boat:g.state.boats[0]}));assert.equal(v.traded,true);assert.equal(v.metrics.boardings,2);assert.equal(v.metrics.landings,2);assert.ok(v.metrics.sailMeters>10);assert.ok(v.metrics.walkMeters>5);assert.equal(v.metrics.returned,1);assert.ok(v.metrics.received>=4);assert.equal(g.tribe(1).stone,sourceStone+v.metrics.received);assert.equal(g.tribe(2).stone,sellerStone-v.metrics.received);assert.equal(g.tribe(2).wood,sellerWood+12);assert.equal(g.state.boats[0].id,boatId);assert.equal(actor.coastalVoyageId,undefined);assert.equal(actor.carry,0);assert.equal(v.food,0);assert.equal(v.water,0);assert.ok(v.metrics.foodUsed>0&&v.metrics.waterUsed>0);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));const stock=g.tribe(1).stone;drive(g,2);assert.equal(g.tribe(1).stone,stock);
 const report={scenario:'paid NPC coastal round trip',team:1,partner:2,boatId,actorId:person,elapsed:g.state.time,metrics:v.metrics,automaticDispatch:true,paidHull:{wood:40,stone:4,workSeconds:150},saveAtSea:true,legacyPaidVoyageWithoutNewMemoryResumed:true,saveWithForeignCargoBeforeHomeCredit:true,interruptionResumed:true,paidNeed:{type:'fibreWorkshop',wood:8,stone:2},scope:'Controlled disconnected-shore fixture with fixed existing docks and observed partner; not autonomous dock/fleet commissioning or natural-map frequency'};console.log(JSON.stringify(report));if(process.env.HEARTHWILD_COASTAL_REPORT)writeFileSync(process.env.HEARTHWILD_COASTAL_REPORT,JSON.stringify(report,null,2)+'\n');
});
function commissioningVillage(t,housed,firstReview=120){
 const random=Math.random;
 t.after(()=>{Math.random=random;});
 Math.random=seededRandom(123456).next;
 let {g,captain,dock}=fixture();g.state.buildings=g.state.buildings.filter(b=>b.id!==dock.id);for(let i=0;i<3;i++){const u=g.spawnUnit('worker',16+i*2,-27,1);u.order='hold';u.jobLock=true;}
 if(housed){
  // Keep the crew and dependants fixed through the round trip on both birth clocks.
  g.state.birthT=10000;
  if(g.state.rivalCompetence)g.state.rivalCompetence.nextBirth={1:10000,2:10000};
  // Start the eight adults housed. Otherwise they pay for two huts before
  // launch and have no exportable timber on this treeless bank.
  for(const x of [-16,16])g.state.buildings.push(g.makeBld('hut',x,-46,1));
  g.rebuildWalk();
 }
 Object.assign(g.tribe(1),{food:800,foodLots:undefined,wood:220,stone:36});initializeSurvival(g);g.state.coastalTradeReviewAt=firstReview;assert.equal(g.state.boats,undefined);assert.equal(g.state.buildings.some(b=>b.team===1&&b.type==='dock'),false);
 // Worldgen 3 prepares routes in wall-clock slices. Build the real grid for
 // the edited banks so the first scheduled review can run on time on any CPU.
 waterNavigation(g,true);
 return g;
}
test('a growing port pays for both homes and the dock from its original stores',t=>{
 const g=commissioningVillage(t,false);
 drive(g,210,()=>!!g.state.coastalCommissions?.some(c=>c.team===1&&c.dockId));
 const c=g.state.coastalCommissions.find(c=>c.team===1);
 assert.equal(c.metrics.dockPayments,1);assert.equal(c.metrics.hullPayments,0);
 assert.equal(housingTimber(g,1),80);
 assert.equal(g.tribe(1).wood,220-80-40);
 assert.ok(g.state.buildings.some(b=>b.id===c.dockId&&b.team===1&&b.type==='dock'&&b.build<1));
 const copy=decodeGame(encodeGame(g));assert.equal(copy.tribe(1).wood,100);assert.equal(housingTimber(copy,1),80);
});
test('a visiting builder keeps the trade load across Continue and funds one hull after returning',t=>{
 // The visitor review at 300s falls between dock construction and the
 // next 90s coastal review. Only the actual builder can take either job.
 let g=commissioningVillage(t,true,220);
 // The visitor can only go where one of his people has been: they have seen the other halls.
 for(const h of g.state.buildings.filter(b=>b.type==='townhall'&&b.team!==1&&b.team!==3&&!(g.state.observedSettlements??[]).some(m=>m.observer===1&&m.siteId===b.id)))(g.state.observedSettlements??=[]).push({version:1,observer:1,owner:h.team,siteId:h.id,x:h.x,z:h.z,observedAt:g.state.time,witnessId:g.state.units.find(u=>u.team===1).id,active:true});
 const commission=()=>g.state.coastalCommissions?.find(c=>c.team===1);
 drive(g,230,()=>!!commission()?.dockId);
 assert.ok(commission()?.dockId,commission()?.reason);
 const {id,dockId,actorId}=commission();
 const dockPaidAt=g.state.time;
 const dock=()=>g.state.buildings.find(b=>b.id===dockId);
 const builder=()=>g.state.units.find(u=>u.id===actorId);
 drive(g,60,()=>g.finished(dock()));
 assert.ok(g.finished(dock()));
 assert.deepEqual(g.state.units.filter(u=>u.team===1&&!u.jobLock).map(u=>u.id),[actorId]);
 const stocks=()=>[g.tribe(1).wood,g.tribe(1).stone];
 const before=stocks();
 waterNavigation(g,true);
 drive(g,100,()=>commission().metrics.blockedReviews>0);
 assert.match(commission().reason,/free adult.*dock bench/);
 assert.ok(g.interactionSpot(builder(),dock()),'the shore route remains open');
 assert.equal(builder().visit?.phase,'outbound');
 assert.equal(builder().carryType,'food');
 assert.equal(builder().carry,24);
 assert.equal(commission().metrics.hullPayments,0);
 assert.equal(commission().projectId,undefined);
 assert.deepEqual(stocks(),before);
 g=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 ground(g);
 waterNavigation(g,true);
 assert.equal(commission().id,id);
 assert.equal(commission().dockId,dockId);
 assert.ok(g.finished(dock()));
 assert.equal(builder().carry,24);
 drive(g,100,()=>commission().metrics.blockedReviews>=2);
 assert.equal(commission().metrics.blockedReviews,2);
 assert.equal(builder().visit?.phase,'waiting');
 assert.equal(builder().carry,24);
 assert.equal(commission().metrics.hullPayments,0);
 assert.deepEqual(stocks(),before);
 // At the original voyage test's 220-second deadline the same builder
 // is still responsible for the visit. No hull may have been paid for.
 drive(g,dockPaidAt+220-g.state.time);
 assert.ok(builder().visit);
 assert.equal(commission().metrics.hullPayments,0);
 assert.deepEqual(stocks(),before);
 drive(g,100,()=>!builder().visit);
 assert.ok(!builder().visit);
 assert.equal(builder().carry,0);
 const c=commission();
 assert.equal(c.metrics.hullPayments,0);
 const reviews=c.metrics.reviews;
 const returnedAt=g.state.time;
 drive(g,100,()=>c.metrics.reviews>reviews);
 assert.equal(c.metrics.hullPayments,1,c.reason);
 const hullPaidAt=g.state.time;
 assert.equal(c.actorId,actorId);
 assert.ok(c.projectId);
 assert.equal(builder().haulageWork?.projectId,c.projectId);
 drive(g,100,()=>c.metrics.reviews>=reviews+2);
 assert.equal(c.metrics.reviews,reviews+2);
 assert.equal(c.metrics.dockPayments,1);
 assert.equal(c.metrics.hullPayments,1);
 assert.deepEqual(stocks(),[before[0]-40,before[1]-4]);
 assert.equal(g.state.haulageProjects.filter(p=>p.team===1&&p.work.vessel).length,1);
 assert.ok(!g.state.boats?.length);
 assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
 console.log(JSON.stringify({scenario:'visiting dock builder',actorId,dockId,dockPaidAt,returnedAt,hullPaidAt,elapsed:g.state.time,metrics:c.metrics,before,after:stocks()}));
});
test('ordinary NPC opportunity review pays and builds its own local dock and hull, then loads and completes a physical voyage',t=>{
 let g=commissioningVillage(t,true);
 drive(g,210,()=>!!g.state.coastalCommissions?.some(c=>c.team===1&&c.dockId));let c=g.state.coastalCommissions?.find(c=>c.team===1);assert.ok(c,JSON.stringify(g.state.coastalCommissions));assert.equal(c.metrics.dockPayments,1,c.reason);assert.equal(c.metrics.hullPayments,0);const site=g.state.buildings.find(b=>b.id===c.dockId);assert.ok(site&&site.build<1,'review pays only a construction foundation');assert.equal(g.tribe(1).wood,180);assert.equal(g.state.boats,undefined);assert.doesNotThrow(()=>decodeGame(encodeGame(g)),'Native NPC build orders on a paid dock must remain valid saves');
 const start=g.state.time;
 drive(g,60,()=>g.finished(site));
 assert.ok(g.finished(site));
 waterNavigation(g,true);
 drive(g,220-(g.state.time-start),()=>c.metrics.hullPayments===1);assert.equal(c.metrics.hullPayments,1,c.reason);assert.equal(g.placeBuilding('fibreWorkshop',-26,-24,1),true,'The village pays a genuine stone-consuming station while its paid hull is being finished');drive(g,8);const paidWood=g.tribe(1).wood,paidProject=c.projectId;g=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));ground(g);c=g.state.coastalCommissions.find(c=>c.team===1);assert.equal(c.projectId,paidProject);assert.equal(g.tribe(1).wood,paidWood);drive(g,310,()=>!!g.state.coastalVoyages?.some(v=>v.team===1&&v.phase==='complete'));const v=g.state.coastalVoyages?.find(v=>v.team===1);assert.ok(v,JSON.stringify({c,actor:g.state.units.find(u=>u.id===c.actorId),projects:g.state.haulageProjects,buildings:g.state.buildings.filter(b=>b.team===1)}));assert.equal(v.phase,'complete',JSON.stringify({c,v,actor:g.state.units.find(u=>u.id===v.actorId)}));assert.equal(c.metrics.dockPayments,1);assert.equal(c.metrics.hullPayments,1);assert.equal(c.metrics.hullsLaunched,1);assert.equal(c.metrics.cacheArrivals,1);
 assert.equal(v.actorId,c.actorId,'the adult who reached the cache loads the boat');
 assert.equal(v.metrics.offered,12);assert.equal(g.state.coastalVoyages.filter(x=>x.team===1).length,1);
 assert.equal(g.state.boats.length,1);assert.equal(v.boatId,c.boatId);assert.equal(g.finished(g.state.buildings.find(b=>b.id===c.dockId)),true);assert.equal(g.tribe(1).wood,220-40-40-8-12,JSON.stringify({v,t:g.tribe(1)}));assert.equal(v.metrics.delivered,7);assert.ok(g.state.units.filter(u=>u.team===1&&u.hp>0&&!u.boat).length>=7);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));const report={scenario:'ordinary NPC dock and hull commissioning through physical voyage',elapsed:g.state.time,initialEndowment:{wood:220,stone:36,food:800,adults:8,huts:2,birthsDeferred:true},commission:c,voyage:v.metrics,saveDuringPaidHull:true,scope:'Controlled observed coasts; no boats or source docks exist initially; unrelated development review waits; no supplies granted after start'};console.log(JSON.stringify(report));if(process.env.HEARTHWILD_COMMISSION_REPORT)writeFileSync(process.env.HEARTHWILD_COMMISSION_REPORT,JSON.stringify(report,null,2)+'\n');
});
test('a loaded captain physically walks from a distant home cache and saves before boarding without losing cargo',()=>{
 let {g,captain,dock,home}=fixture();home.z=-84;home.y=g.height(home.x,home.z);g.rebuildWalk();
 assert.equal(beginRiverboat(g,dock.id,1,captain.id),true);drive(g,230,()=>!!g.state.boats?.length);const boat=g.state.boats?.[0];assert.ok(boat);const p=g.interactionSpot(captain,home);assert.ok(p);captain.order='move';captain.tx=p.x;captain.tz=p.z;drive(g,80,()=>g.buildingWorkReached(captain,home));captain.order='hold';assert.ok(Math.hypot(captain.x-boat.x,captain.z-boat.z)>24);
 const before=g.tribe(1).wood,result=dispatchCoastalTrade(g,1,boat.id,2,'wood','stone',12);assert.equal(result.accepted,true,result.reason);let v=g.state.coastalVoyages.find(v=>v.id===result.voyageId);assert.equal(v.phase,'boardingOut');assert.equal(captain.boat,undefined);assert.equal(captain.carry,12);assert.equal(g.tribe(1).wood,before-12);const start={x:captain.x,z:captain.z};drive(g,2);assert.ok(Math.hypot(captain.x-start.x,captain.z-start.z)>0,'Loaded resident must actually walk toward the boat');assert.equal(captain.boat,undefined);const actorId=captain.id,id=v.id;
 g=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));ground(g);v=g.state.coastalVoyages.find(v=>v.id===id);captain=g.state.units.find(u=>u.id===actorId);assert.equal(captain.carry,12);assert.equal(g.tribe(1).wood,before-12);drive(g,650,()=>v.phase==='complete'||v.phase==='lost');assert.equal(v.phase,'complete',JSON.stringify({v,u:captain}));assert.equal(v.traded,true);assert.equal(v.metrics.returned,1);assert.ok(v.metrics.walkMeters>100,'Both loaded approaches must physically cover the distant cache');assert.equal(g.tribe(1).wood,before-12);assert.equal(captain.carry,0);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});
test('two rival crews pay for separate hulls, physically exchange opposite surplus and return useful finite cargo',()=>{
 const {g,captain,dock}=fixture(),other=g.state.units.find(u=>u.team===2),otherHome=g.state.buildings.find(b=>b.team===2&&b.type==='townhall'),otherDock=g.state.buildings.find(b=>b.team===2&&b.type==='dock');other.jobLock=false;Object.assign(g.tribe(2),{wood:140,stone:100});const observer=g.state.units.find(u=>u.team===2&&u!==other);observer.x=20;observer.z=-20;scoutKnowledge(g,observer);observer.x=18;observer.z=24;endowSettlementSites(g,2,1);endowStructureReports(g,2,1);
 assert.equal(beginRiverboat(g,dock.id,1,captain.id),true);assert.equal(beginRiverboat(g,otherDock.id,2,other.id),true);drive(g,230,()=>g.state.boats?.length===2);assert.equal(g.state.boats.length,2);
 for(const [u,home]of[[captain,g.state.buildings.find(b=>b.team===1&&b.type==='townhall')],[other,otherHome]]){const p=g.interactionSpot(u,home);assert.ok(p);u.order='move';u.tx=p.x;u.tz=p.z;}drive(g,40,()=>g.buildingWorkReached(captain,g.state.buildings.find(b=>b.team===1&&b.type==='townhall'))&&g.buildingWorkReached(other,otherHome));captain.order='hold';other.order='hold';const stock={aWood:g.tribe(1).wood,aStone:g.tribe(1).stone,bWood:g.tribe(2).wood,bStone:g.tribe(2).stone};
 const a=dispatchCoastalTrade(g,1,g.state.boats.find(b=>b.team===1).id,2,'wood','stone',12),b=dispatchCoastalTrade(g,2,g.state.boats.find(b=>b.team===2).id,1,'stone','wood',12);assert.equal(a.accepted,true,a.reason);assert.equal(b.accepted,true,b.reason);const va=g.state.coastalVoyages.find(v=>v.id===a.voyageId),vb=g.state.coastalVoyages.find(v=>v.id===b.voyageId);drive(g,450,()=>va.phase==='complete'&&vb.phase==='complete');for(const v of[va,vb]){assert.equal(v.phase,'complete',JSON.stringify(v));assert.equal(v.traded,true);assert.equal(v.metrics.returned,1);assert.ok(v.metrics.received>=4);assert.ok(v.metrics.sailMeters>0);}
 assert.equal(g.tribe(1).wood,stock.aWood-12-vb.metrics.received);assert.equal(g.tribe(1).stone,stock.aStone+12+va.metrics.received);assert.equal(g.tribe(2).wood,stock.bWood+12+vb.metrics.received);assert.equal(g.tribe(2).stone,stock.bStone-12-va.metrics.received);assert.equal(g.tribe(1).wood+g.tribe(2).wood,stock.aWood+stock.bWood);assert.equal(g.tribe(1).stone+g.tribe(2).stone,stock.aStone+stock.bStone);assert.equal(g.state.boats.length,2);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});
test('a small paid boat can use an actually observed beach without requiring a foreign formal dock',()=>{
 const{g,captain,dock,home}=fixture();g.state.buildings=g.state.buildings.filter(b=>!(b.team===2&&b.type==='dock'));const size=g.world.size;for(let z=0;z<=SEGS;z++)for(let x=0;x<=SEGS;x++){const p=z/SEGS*size-size/2;g.world.heights[z*(SEGS+1)+x]=Math.abs(p)<8?g.world.waterY-1:g.world.waterY+1;}g.rebuildWalk();for(const u of g.state.units)u.y=g.height(u.x,u.z);for(const b of g.state.buildings)b.y=g.height(b.x,b.z);
 assert.equal(beginRiverboat(g,dock.id,1,captain.id),true);drive(g,230,()=>!!g.state.boats?.length);const p=g.interactionSpot(captain,home);captain.order='move';captain.tx=p.x;captain.tz=p.z;drive(g,40,()=>g.buildingWorkReached(captain,home));captain.order='hold';const result=dispatchCoastalTrade(g,1,g.state.boats[0].id,2,'wood','stone',12);assert.equal(result.accepted,true,result.reason);const v=g.state.coastalVoyages.find(v=>v.id===result.voyageId);assert.equal(v.foreignLanding,'beach');assert.equal(v.foreignDockId,undefined);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));drive(g,450,()=>v.phase==='complete');assert.equal(v.phase,'complete',JSON.stringify(v));assert.equal(v.traded,true);assert.ok(v.metrics.delivered>=4);assert.equal(g.state.buildings.some(b=>b.team===2&&b.type==='dock'),false);const invalid=JSON.parse(JSON.stringify(encodeGame(g)));invalid.state.coastalVoyages.find(row=>row.id===v.id).foreignLanding='imaginary';assert.ok(!decodeGame(invalid).state.coastalVoyages.some(row=>row.id===v.id));
});

test('an unpaid blocked player-port preference reconsiders an observed reachable rival without replacing the paid own dock',()=>{
 const{g,captain}=fixture();for(const u of g.state.units)if(u.team===1||u.team===2)u.team=3-u.team;for(const b of g.state.buildings)if(b.team===1||b.team===2)b.team=3-b.team;for(const k of g.state.rivalKnowledge)if(k.team===1||k.team===2)k.team=3-k.team;Object.assign(g.tribe(2),{wood:180,stone:36});Object.assign(g.tribe(1),{wood:0,stone:100});const playerHall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'),player=g.state.units.find(u=>u.team===0);Object.assign(playerHall,{x:-100,z:-216});Object.assign(player,{x:-100,z:-216});const playerDock=g.makeBld('dock',-100,-224,0);g.state.buildings.push(playerDock);
 const size=g.world.size;for(let z=0;z<=SEGS;z++)for(let x=0;x<=SEGS;x++){const wx=x/SEGS*size-size/2,wz=z/SEGS*size-size/2;g.world.heights[z*(SEGS+1)+x]=Math.abs(wz)<8||Math.hypot(wx+100,wz+240)<12?g.world.waterY-1:4;}g.rebuildWalk();for(const u of g.state.units)u.y=g.height(u.x,u.z);for(const b of g.state.buildings)b.y=g.height(b.x,b.z);
 const observer=g.state.units.find(u=>u.team===2&&u.id!==captain.id),origin={x:observer.x,z:observer.z};Object.assign(observer,{x:-100,z:-216});scoutKnowledge(g,observer);Object.assign(observer,origin);const dock=g.state.buildings.find(b=>b.team===2&&b.type==='dock'),launch=riverboatWaterPoint(g,dock.x,dock.z);assert.ok(launch);const impossible=riverboatDestination(g,launch,playerDock.x,playerDock.z);assert.ok(!impossible||Math.hypot(impossible.x-playerDock.x,impossible.z-playerDock.z)>8,'known player dock is genuinely on another water body');
 g.state.observedSettlements=[];endowSettlementSites(g,2,0);endowStructureReports(g,2,0);endowSettlementSites(g,2,1);endowStructureReports(g,2,1); // Initial known ports after the authored team swap.
 const c={version:1,id:g.id(),team:2,partner:0,phase:'dock',dockId:dock.id,reason:'Previously observed port is unreachable',metrics:{reviews:0,blockedReviews:0,dockPayments:0,hullPayments:0,hullsLaunched:0,cacheArrivals:0}};g.state.coastalCommissions=[c];const wood=g.tribe(2).wood,stone=g.tribe(2).stone;reviewCoastalCommissioning(g);assert.equal(c.partner,1,c.reason);assert.equal(c.dockId,dock.id);assert.equal(g.state.buildings.find(b=>b.id===dock.id),dock);assert.equal(c.metrics.dockPayments,0);assert.equal(c.metrics.hullPayments,1,c.reason);assert.equal(g.tribe(2).wood,wood-40);assert.equal(g.tribe(2).stone,stone-4);const project=g.state.haulageProjects.find(p=>p.id===c.projectId);assert.ok(project);assert.equal(project.work.vessel,true);drive(g,15);const progress=project.work.progress,projectId=project.id,paidWood=g.tribe(2).wood,paidStone=g.tribe(2).stone;reviewCoastalCommissioning(g);assert.equal(c.projectId,projectId);assert.equal(project.work.progress,progress);assert.equal(g.tribe(2).wood,paidWood);assert.equal(g.tribe(2).stone,paidStone);const loaded=decodeGame(encodeGame(g)),saved=loaded.state.coastalCommissions.find(p=>p.id===c.id);assert.equal(saved.partner,1);assert.equal(saved.dockId,dock.id);assert.equal(saved.projectId,projectId);assert.equal(loaded.state.haulageProjects.find(p=>p.id===projectId).work.progress,progress);assert.equal(loaded.tribe(2).wood,paidWood);assert.equal(loaded.tribe(2).stone,paidStone);
 // A historical paid hull whose old partner becomes unreachable keeps its
 // exact bench, body, inputs and progress; only unpaid preferences may switch.
 c.partner=0;const work=project.work,actorId=c.actorId;reviewCoastalCommissioning(g);assert.equal(c.partner,0);assert.equal(c.dockId,dock.id);assert.equal(c.projectId,projectId);assert.equal(c.actorId,actorId);assert.equal(project.work,work);assert.equal(project.work.progress,progress);assert.equal(g.tribe(2).wood,paidWood);assert.equal(g.tribe(2).stone,paidStone);assert.match(c.reason,/Preserve the paid dock or hull/);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});

test('cache arrival releases the builder with no cargo when housing left no exportable surplus or a hull is promised',()=>{
 for(const promised of [false,true]){
  const {g,captain,dock}=fixture();assert.ok(launchRiverboat(g,dock));waterNavigation(g,true);
  const boat=g.state.boats[0],t=g.tribe(1);
  t.wood=promised?180:52;t.stone=30;t.food=80;t.foodLots={provisions:80};
  const c={id:g.id(),team:1,actorId:captain.id,dockId:dock.id,boatId:boat.id,phase:'loading',metrics:{cacheArrivals:0}};
  g.state.coastalCommissions=[c];captain.coastalCommissionId=c.id;
  if(promised)g.state.tradeNeeds={offers:[{from:1,phase:'proposed',water:{}}]};
  const before=[t.wood,t.food,t.survival.waterLiters,g.state.coastalTradeReviewAt];
  assert.ok(coastalTradeAI(g,captain,.1));
  assert.equal(c.phase,'ready');assert.equal(c.metrics.cacheArrivals,1);
  assert.equal(captain.coastalCommissionId,undefined);assert.equal(captain.carry,0);
  assert.equal(g.state.coastalVoyages?.length??0,0);
  assert.deepEqual([t.wood,t.food,t.survival.waterLiters,g.state.coastalTradeReviewAt],before);
  if(promised){
   g.state.tradeNeeds=undefined;
   const normal=dispatchCoastalTrade(g,1,boat.id,2,'wood','stone',12);
   assert.ok(normal.accepted,normal.reason);
  }
 }
});
