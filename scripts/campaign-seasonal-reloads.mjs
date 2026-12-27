/** Disposable native campaign, no grants or injected raids. Run sequentially:
 * node --import ./scripts/game-loader.mjs scripts/campaign-seasonal-reloads.mjs 123456 3
 * Args: seed, Rapid years (default 3), optional preset (island/river-valley/desert).
 * --coastal-loss requires a native loss with a finite wood parcel after a loaded voyage checkpoint.
 * HW_COASTAL_CAPTURE optionally writes that validated disposable terminal save to a new path.
 * Opt-in HW_REPLAY_FAILURE_PATH writes only
 * a failed synthetic checkpoint for debugging, never a player's campaign. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {readyFoodStock} from '../src/game/pantry.ts';
import {serializeStoredSave,parseStoredSave} from '../src/game/storageCodec.ts';
import {digest,jsonCopy} from './save-roundtrip-helpers.mjs';

const seed=Number(process.argv[2]??123456), years=Number(process.argv[3]??3),preset=process.argv[4]??'island';
const traceCoastalLoss=process.argv.includes('--coastal-loss');
const coastalCapturePath=process.env.HW_COASTAL_CAPTURE;
assert.ok(!coastalCapturePath||traceCoastalLoss,'HW_COASTAL_CAPTURE requires --coastal-loss');
assert.ok(['island','river-valley','desert'].includes(preset),'explicit test terrain preset');
assert.ok(Number.isSafeInteger(seed)&&Number.isSafeInteger(years)&&years>=1&&years<=50);
Math.random=mulberry32(seed);
let g=new Game();
g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal',yearLength:600,preset})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
g.enterIsland();enableWildCraft(g);
assert.ok(applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true}).accepted);
assert.ok(applyEngineCommand(g,{kind:'speed',speed:512,resume:true}).accepted);
const start=performance.now(),end=600*years,initialNextId=g.state.nextId;
let next=0,checks=0,phaseMin={ready:Infinity,water:Infinity},elapsedStepMs=0,stepCount=0;
const keyState=s=>jsonCopy({
 time:s.time,speed:s.speed,yearLength:s.yearLength,autoWorkEnabled:s.autoWorkEnabled,fullAutonomy:s.fullAutonomy,
 stocks:s.tribes.map(t=>[t.id,t.food,t.foodLots,t.items,t.wood,t.stone,t.survival,t.seeds]),
 loads:s.units.map(u=>[u.id,u.carry,u.carryType,u.carryFood,u.carryFoodLots,u.itemCargo,u.tradeReservation,
  u.tradeCargoPending,u.tradeNeedsId,u.coastalVoyageId,u.cargoRecoveryId,u.waterWork]),
 coastalVoyages:s.coastalVoyages,droppedCargo:s.droppedCargo,boatPrizes:s.boats?.map(b=>[b.id,b.prize]),
 fleece:[...s.wildlife,...(s.livestock??[])].filter(a=>a.species==='sheep').map(a=>[a.id,a.fleece]),
 fauna:s.fauna,tradeNeeds:s.tradeNeeds,production:s.production,campaignHistory:s.campaignHistory,villageLosses:s.villageLosses
});
const foodOffers=new Set(),fractionalFoodOffers=new Set(),foodReceipts=new Set();
const activeTradePhases=new Set(['loading','outbound','returning','aborting']);
let loadedFoodCheckpoint=null,offerOutcome=null;
const watchedReceipts=new Map();
const offerStages=[];
function observeTrade(s){
 const offers=s.tradeNeeds?.offers??[];
 for(const offer of offers){
  if(offer.from===0)continue;
  const food=[offer.give,offer.get].filter(side=>side.kind==='food');
  if(food.length)foodOffers.add(offer.id);
  if(food.some(side=>!Number.isInteger(side.amount)))fractionalFoodOffers.add(offer.id);
 }
 for(const receipt of s.tradeNeeds?.receipts??[])if(receipt.kind==='food')foodReceipts.add(receipt.id);
 if(loadedFoodCheckpoint)return null;
 for(const offer of offers){
  if(!activeTradePhases.has(offer.phase))continue;
  const carrier=s.units.find(u=>u.hp>0&&u.tradeNeedsId===offer.id&&u.carryType==='food'&&u.carry>0);
  if(carrier)return {offer:offer.id,phase:offer.phase,carrier:carrier.id,amount:carrier.carry};
  const food=offer.water?.hold.find(lot=>lot.kind==='food'&&lot.amount>0);
  if(food)return {offer:offer.id,phase:offer.phase,boat:offer.water.boatId,amount:food.amount};
 }
 for(const voyage of s.coastalVoyages??[]){
  if(voyage.phase==='complete'||voyage.phase==='lost')continue;
  const carrier=s.units.find(u=>u.hp>0&&u.id===voyage.actorId&&u.coastalVoyageId===voyage.id&&u.carryType==='food'&&u.carry>0);
  if(carrier)return {voyage:voyage.id,phase:voyage.phase,boat:voyage.boatId,carrier:carrier.id,amount:carrier.carry};
 }
 return null;
}
function followLoadedOffer(s,offerId){
 if(offerId===undefined||offerOutcome)return false;
 const offer=s.tradeNeeds?.offers.find(o=>o.id===offerId);
 if(!offer)return false;
 for(const receipt of s.tradeNeeds.receipts){
  if(receipt.offerId===offerId)watchedReceipts.set(receipt.id,jsonCopy(receipt));
 }
 if(offerStages.at(-1)?.phase!==offer.phase){
  offerStages.push({time:s.time,phase:offer.phase,reason:offer.reason});
 }
 if(offer.phase!=='complete'&&offer.phase!=='failed')return false;

 const receipts=[...watchedReceipts.values()];
 const amount=(stage,team,kind)=>receipts.filter(r=>r.stage===stage&&r.team===team&&r.kind===kind)
  .reduce((sum,r)=>sum+r.amount,0);
 const paid=amount('paid',offer.to,offer.give.kind);
 const delivered=amount('delivered',offer.from,offer.get.kind);
 assert.ok(Math.abs(paid-(offer.giveDelivered??0))<1e-7,'partner-store receipts match the offer');
 assert.ok(Math.abs(delivered-(offer.getDelivered??0))<1e-7,'home-store receipts match the offer');
 assert.equal(offer.lines.length,0,'terminal offer has no carried lines');
 assert.equal(offer.give.amount,0,'terminal offer has no outgoing escrow');
 assert.equal(offer.get.amount,0,'terminal offer has no payment escrow');
 assert.ok(!s.units.some(u=>u.tradeNeedsId===offerId),'terminal offer releases every carrier and escort');
 offerOutcome={id:offer.id,phase:offer.phase,reason:offer.reason,quoted:offer.quoted,
  paid:{kind:offer.give.kind,amount:paid},delivered:{kind:offer.get.kind,amount:delivered},
  lostAmount:offer.lostAmount,lostToParcel:offer.lostToParcel};
 return true;
}
const voyageCheckpoints=new Map();
let coastalLoss=null,landFoodLoss=null;
function carriedSeaWood(s){
 const loads=new Map();
 for(const v of s.coastalVoyages??[]){
  if(v.traded||v.give!=='wood'||v.phase==='complete'||v.phase==='lost')continue;
  const crew=s.units.find(u=>u.id===v.actorId&&u.hp>0&&u.team===v.team&&u.coastalVoyageId===v.id);
  if(!crew||crew.carryType!=='wood'||crew.carry!==v.metrics.offered)continue;
  loads.set(v.id,{actor:v.actorId,boat:v.boatId,team:v.team,phase:v.phase,amount:crew.carry,
   aboard:crew.boat?.phase==='aboard',x:crew.x,z:crew.z});
 }
 return loads;
}
function parcelIncreases(s,before,team,kind,near){
 return (s.droppedCargo?.parcels??[]).filter(p=>
  p.kind===kind&&p.fromTeam===team&&p.originalOwnerTeam===team&&near(p))
  .map(p=>({...p,added:p.amount-(before.get(p.id)??0)}))
  .filter(p=>p.added>0);
}
function carriedReturnFood(s){
 const offer=s.tradeNeeds?.offers.find(o=>o.id===loadedFoodCheckpoint?.offer);
 if(offer?.phase!=='returning'||offer.water||offer.get.kind!=='food'||offer.lines.length!==1)return null;
 const unit=s.units.find(u=>u.id===offer.lines[0].unitId&&u.hp>0&&u.tradeNeedsId===offer.id);
 if(unit?.carryType!=='food'||!unit.carryFoodLots)return null;
 return {time:s.time,offer:offer.id,actor:unit.id,team:offer.from,amount:unit.carry,lots:{...unit.carryFoodLots}};
}
function observeLandFoodLoss(s,load,parcelsBefore){
 if(offerOutcome?.reason!=='carrier-lost'||offerOutcome.id!==load.offer)return null;
 const actor=s.units.find(u=>u.id===load.actor);
 if(actor?.hp>0)return null;
 const loss=[...watchedReceipts.values()].find(r=>r.stage==='lost'&&r.unitId===load.actor&&r.kind==='food');
 const drops=parcelIncreases(s,parcelsBefore,load.team,'food',p=>p.droppedAt>load.time);
 assert.ok(loss,'the same carrier has a loss receipt');
 assert.ok(![...watchedReceipts.values()].some(r=>r.stage==='refunded'),'the paid goods were not refunded');
 const amount=drops.reduce((sum,p)=>sum+p.added,0);
 const matches=(a,b)=>Math.abs(a-b)<1e-7;
 assert.ok(matches(amount,loss.amount)&&matches(amount,load.amount),'the actual food matches the receipt and original load');
 for(const kind of new Set([...Object.keys(load.lots),...drops.map(p=>p.food)])){
  assert.ok(matches(drops.filter(p=>p.food===kind).reduce((sum,p)=>sum+p.added,0),load.lots[kind]??0),
   'the discarded food keeps its original lot '+kind);
 }
 assert.equal(actor?.carry??0,0,'no second copy of the retained food');
 return {load,loss,drops};
}
function observeCoastalLoss(s,previous,parcelsBefore){
 for(const v of s.coastalVoyages??[]){
  const load=previous.get(v.id),saved=voyageCheckpoints.get(v.id);
  if(v.phase!=='lost'||!load||!saved)continue;
  const crew=s.units.find(u=>u.id===load.actor);
  if(crew?.hp>0)continue; // captivity is a different custody path
  const drops=parcelIncreases(s,parcelsBefore,load.team,'wood',
   p=>Math.hypot(p.x-v.lastActor.x,p.z-v.lastActor.z)<=2.5);
  if(!drops.length)continue;
  assert.equal(drops.reduce((sum,p)=>sum+p.added,0),load.amount,'exact wood left the carrier as an owned parcel');
  assert.equal(v.traded,false);
  assert.equal(v.metrics.received,0);
  assert.equal(v.metrics.delivered,0);
  assert.equal(v.metrics.returned,0);
  assert.ok(!s.units.some(u=>u.coastalVoyageId===v.id),'the lost voyage holds no crew assignment');
  assert.equal(crew?.carry??0,0,'no second copy on a retained body');
  return {id:v.id,partner:v.partner,before:saved,lastLoad:load,at:s.time,reason:v.blockedReason,drops};
 }
 return null;
}
function sample(){
 const t=g.tribe(0),ready=readyFoodStock(t).units,water=t.survival?.waterLiters??0;
 phaseMin.ready=Math.min(phaseMin.ready,ready);phaseMin.water=Math.min(phaseMin.water,water);
}
function checkpoint(reason,loadedFood=null){
 const s=g.state,t=g.tribe(0),raw=jsonCopy(encodeGame(g));
 try{
  validateGameSnapshotForWrite(raw);
  const stored=serializeStoredSave(raw),parsed=parseStoredSave(stored);
  assert.deepEqual(parsed,raw,'lossless stored checkpoint codec');
  const loaded=decodeGame(parsed);
  assert.deepEqual(digest(loaded),digest(g),'saved world, people, buildings and positions');
  assert.deepEqual(keyState(loaded.state),keyState(s),'time, settings, stocks, cargo and custody, fleece, fauna');
  assert.equal(loaded.state.paused,true);
  validateGameSnapshotForWrite(jsonCopy(encodeGame(loaded)));
  const people=s.units.filter(u=>u.team===0&&u.hp>0&&u.type!=='leader');
  if(loadedFood)loadedFoodCheckpoint={time:s.time,...loadedFood};
  console.log(JSON.stringify({seed,preset,checkpoint:++checks,reason,loadedFood,time:s.time,people:people.length,food:t.food,ready:readyFoodStock(t).units,water:t.survival?.waterLiters,minReady:phaseMin.ready,minWater:phaseMin.water,buildings:s.buildings.filter(b=>b.team===0&&b.hp>0&&g.finished(b)).length,raidWave:s.raidWave,losses:s.villageLosses?.map(l=>[l.at,l.cause,l.count]),waterDelivered:t.survival?.waterDeliveredLiters,waterShortageSeconds:t.survival?.waterShortageSeconds,foodProduced:s.production?.metrics.edibleFoodProduced??0,wildSheep:s.wildlife.filter(c=>c.species==='sheep'&&c.hp>0).length,newWildSheep:s.wildlife.filter(c=>c.species==='sheep'&&c.hp>0&&c.id>=initialNextId&&c.beh?.dam!==undefined).length,ended:s.ended}));
  g=loaded;
  assert.ok(applyEngineCommand(g,{kind:'pause',paused:false}).accepted);
  phaseMin={ready:Infinity,water:Infinity};
  return stored;
 }catch(e){
  if(process.env.HW_REPLAY_FAILURE_PATH)writeFileSync(process.env.HW_REPLAY_FAILURE_PATH,JSON.stringify(raw),{flag:'wx'});
  console.error('checkpoint failed',JSON.stringify({seed,time:s.time,checks,reason:e.message.slice(0,1600)}));
  throw e;
 }
}
sample();checkpoint('start');next=150;
while(g.state.time<end&&!g.state.ended){
 const before=g.state.time;
 const voyageLoads=traceCoastalLoss?carriedSeaWood(g.state):null;
 const landLoad=traceCoastalLoss?carriedReturnFood(g.state):null;
 const parcelsBefore=voyageLoads?.size||landLoad?new Map((g.state.droppedCargo?.parcels??[]).map(p=>[p.id,p.amount])):null;
 const at=performance.now();
 g.step(1/30);elapsedStepMs+=performance.now()-at;stepCount++;
 assert.deepEqual(g.simulationErrors,[]);
 assert.ok(g.state.time>before||g.state.ended,'unexpected pause at '+before+' '+g.state.banner);
 sample();
 const loadedFood=observeTrade(g.state);
 const settled=followLoadedOffer(g.state,loadedFoodCheckpoint?.offer??loadedFood?.offer);
 if(settled&&landLoad)landFoodLoss=observeLandFoodLoss(g.state,landLoad,parcelsBefore);
 const season=g.state.time>=next;
 const newVoyages=traceCoastalLoss?[...carriedSeaWood(g.state)].filter(([id,load])=>load.aboard&&!voyageCheckpoints.has(id)):[];
 for(const [id,load] of newVoyages)voyageCheckpoints.set(id,{time:g.state.time,...load});
 if(voyageLoads?.size)coastalLoss=observeCoastalLoss(g.state,voyageLoads,parcelsBefore);
 if(coastalLoss){
  const terminal=checkpoint('coastal-loss');
  if(coastalCapturePath)writeFileSync(coastalCapturePath,terminal,{flag:'wx'});
  break;
 }
 if(season||loadedFood||settled||newVoyages.length){
  checkpoint(season?'season':settled?'trade-terminal':loadedFood?'loaded-food':'loaded-coastal-voyage',loadedFood);
  while(next<=g.state.time)next+=150;
 }
}
if(g.state.time<end&&!coastalLoss)checkpoint('early-end');
const trade={rivalFoodOffers:foodOffers.size,fractionalRivalFoodOffers:fractionalFoodOffers.size,
 foodReceipts:foodReceipts.size,loadedFoodCheckpoint,offerStages,offerOutcome,receipts:[...watchedReceipts.values()]};
console.log(JSON.stringify({seed,preset,years,checks,time:g.state.time,people:g.popNow(0),trade,...(traceCoastalLoss?{coastalLoss,landFoodLoss,observedVoyages:[...voyageCheckpoints]}:{}),elapsedSeconds:(performance.now()-start)/1000,simulationSecondsPerHostSecond:g.state.time/(elapsedStepMs/1000),stepCount,stepMsMean:elapsedStepMs/stepCount}));
assert.ok(!g.state.ended&&g.popNow(0)>0,'village did not survive');
if(traceCoastalLoss)assert.ok(coastalLoss,'no native coastal wood loss with a verified finite parcel');
else assert.ok(g.state.time>=end);
