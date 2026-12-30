import {mayWait} from './firstYears';
import {sitesInHand} from './sitePreparation';
import {foresightOf,layingBy,byForesight,whyNow,KIND_OF} from './mind/ahead';
import {mayLeave,seasonSafe,byReturn,settled,worthOf,saveFor,putBy} from './autoWorth';
import {henhouseWanted} from './hens';
import {poweredWatermillSpot} from './autoWatermill';
import {planFacilityScale,workplaceLoad} from './facilityScale';
import {lodgeAbove} from './townDensity';
import {floorSafe,storeysOf} from './forces/buildings';
import {TALL,TALL_TYPES} from './tallBuildings';
import {planBetterWalls} from './betterWalls';
import {storeRoomWanted,storeStep,storesAllowed} from './storePlanning';
import {workplaceBlueprint} from './workplaceTypes';
import {availableToPlanner} from './workCommitments';
// BF4: Auto work grows the village. BF3's soak showed passive Auto work plateauing at 10-13 people with one field and no new housing, because
// Auto work only did labour: it never placed a hut. This planner is the player's counterpart of the rival housing/storage rules (sim.ts rival
// development): a society with Auto work on keeps a few spare beds ahead of its people, a storehouse ahead of a full larder, and fields in
// proportion to its mouths. It spends only a real surplus (food reserve above the famine line, wood on hand beyond the cost) and never while two
// sites are already open, so building does not pull hands off food work. Every society is addressed by team id; today only team 0 has an
// Auto work switch, so only team 0 is run. Optional state: none (reads buildings and stores; placements are ordinary buildings).
import type {Game} from './sim';
import {autoMayStartBuilding,capitalWorksites,wallSite,sharedAuto,buildsAlike,perPeople,tellPlayer} from './autoScope';
import {knownTo} from './autoKnown';
import {societyMaySpend} from './societyRuntime';
import {councilBuildings} from './councilControl';
import {isStoneCamp} from './stoneStages';
import type {BldType,Building} from './types';
import {hearthLedger,territoryHall} from './settlements/hearthCap';
import {BUILDINGS} from './constants';
import {buildingCost} from './construction';
import {reserveSeconds,nearestOutcrop,stoneShortage,STONE_SUPPLY_RULES} from './settlement';
import {orderExploration} from './explorationOrders';
import {preferredRivalHome,beginEraUpgrade,housingFundingIssue} from './housing';
import {growOption,orderGrowth} from './biggerTaller';
import {eraUpgradeIssue,ERA_UPGRADE_RULES,homeStoreys,homeFloorLimit} from './buildingFabric';
import {autoDefenceBuildWants} from './autoDefence';
import {resourceCap} from './storageCaps';
import {yearSecondsOf} from './calendarPacing';
import {CROPS,seekCropSamples,trialSamples} from './cultivation';
import {FAM6_RULES,GRAIN_FIELD_SHARE,GRAIN_FIELD_SHARE_MILLED} from './foodSafeguards';
import {autoClothingWanted,curingWorkplaceWanted} from './autoClothing';
import {woolBuildWanted,penPlan} from './autoWool';
import {flintBuildWanted} from './autoFlint';
import {bronzeBuildWanted} from './autoBronze';
import {autoHearthCap} from './cerealRules';
import {holdExtraHearths,hearthBacklog} from './cerealProcessing';
import {breadExpansionNeed} from './foodCapacity';
import {satelliteAnchor,COLD_ROUTINE_RULES} from './coldRoutine';
import {rebuildWants,rebuildPlaced,reviewSealedWorkplaces} from './entrances';
import {mindOn,stepRing,towerSpot} from './mind/runtime';

export const AUTO_GROWTH_RULES={reviewSeconds:20,spareBeds:3,minReserve:450,maxOpenSites:2,woodSlack:12,peoplePerSecuredField:6,firstStoreFood:120,smokehouseFood:250,/** raw fish, grain, pulses and tubers in store that asks for another hearth (AUTO4: tubers and pulses were not counted) */rawBacklog:60,/** AUTO4 (BT7-3): a raw stockpile this full of its cap asks for a storehouse whatever the larder holds */overflowFill:.9,/** FOOD2: ready reserve (seconds) at which Auto work will still add housing */homeMinReserve:240} as const;
const reviews=perPeople();
/** The whole planner: the player's village, and every other people where the shared Auto runs. Older worlds keep the short list for others. */
const full=(g:Game,team:number)=>team===0||sharedAuto(g,team);
const R=AUTO_GROWTH_RULES;
/** What keeps people alive is never held back for a plan. */
const ESSENTIAL=new Set<BldType>(['hearth','hut','house','warehouse','smokehouse','grindingStone','oven','tailor','watermill','windmill']);
export const COOK_AUTO={grainForMill:300,fishPerSmokehouse:200,maxSmokehouses:3,smokeWood:60} as const;
/** POP1: spare beds kept ahead of the people. Three everywhere; the player's shared-routes village keeps one per ten residents once it passes thirty (with births every minute a hut's five beds were gone before the next was framed). */
export const spareBedsFor=(g:Game,team:number)=>full(g,team)&&g.state.worldOptions?.flowFieldVersion===1?Math.max(R.spareBeds,Math.ceil(g.popNow(team)/10)):R.spareBeds;

/** True when logs or stone fill (nearly) all the room there is for them. Pure read. */
export function overflowing(g:Game,team:number):boolean{
 const t=g.tribe(team);return !!t&&(['wood','stone'] as const).some(k=>(t[k]||0)>=resourceCap(g,team,k)*R.overflowFill);
}
/** AUTO4 (BT7-2): spread the crops. Every auto field took the first cultivated crop (cultivated[0]: six tuber fields that all ripened together and then ran dry together). A field
 * not yet sown this year takes the cultivated crop the village grows least. Harmless when only one crop is known. Auto work, team 0. */
export function diversifyFields(g:Game,team=0):number{
 const t=g.tribe(team),known=(t?.cultivated||[]).filter(k=>CROPS.includes(k));if(!full(g,team)||!t||known.length<2)return 0;
 const farms=g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0);let changed=0;
 const used=(k:string,except?:typeof farms[number])=>farms.filter(f=>f!==except&&(f.cropType||'grain')===k).length;
 // FAM6: grain is limited to a share of the fields (it needs cooks); the other crops are eaten as harvested and are spread evenly.
 const ready=known.filter(k=>k!=='grain');
 if(FAM6_RULES.cropMix&&g.state.worldOptions?.flowFieldVersion===1&&ready.length){
  const built=(ty:string)=>g.state.buildings.some(b=>b.team===team&&b.type===ty&&b.hp>0&&g.finished(b));
  const share=built('oven')&&(built('grindingStone')||built('watermill')||built('windmill'))?GRAIN_FIELD_SHARE_MILLED:GRAIN_FIELD_SHARE,grainMax=Math.round(farms.length*share);
  for(const f of farms){
   if(f.crop&&(f.crop.planted>0||f.crop.sownAt!==undefined))continue;
   const cur=f.cropType||'grain',lowest=[...ready].sort((a,b)=>used(a,f)-used(b,f)||known.indexOf(a)-known.indexOf(b))[0];
   const needGrain=known.includes('grain')&&used('grain',f)<grainMax&&farms.length>=3&&used(cur,f)>0;
   const to=needGrain?'grain':cur==='grain'?(used('grain',f)>=grainMax?lowest:cur):(used(lowest,f)<used(cur,f)?lowest:cur);
   if(to!==cur){f.cropType=to;if(f.crop&&f.crop.planted===0)f.crop.kind=to;changed++;}
  }
  return changed;
 }
 for(const f of farms){
  if(f.crop&&(f.crop.planted>0||f.crop.sownAt!==undefined))continue;
  const cur=f.cropType||'grain',best=[...known].sort((a,b)=>used(a,f)-used(b,f)||known.indexOf(a)-known.indexOf(b))[0];
  if(best&&best!==cur&&used(best,f)<used(cur,f)){f.cropType=best;if(f.crop&&f.crop.planted===0)f.crop.kind=best;changed++;}
 }
 return changed;
}
const seekedAt=perPeople();
/** CROP1 (BT8-3): a village with a field and one known crop sends two hands for wild samples of another (seekCropSamples), at most once per half year, so the
 * second-crop trial (tickAutomaticCultivation) has samples. Only toward a patch already explored; no expedition for it. Auto work, team 0. */
export function seekSecondCrop(g:Game,team=0):boolean{
 const t=g.tribe(team);if(!full(g,team)||!t||(t.cultivated?.length||0)!==1||t.cropTrial)return false;
 if(!g.state.buildings.some(b=>b.team===team&&b.type==='farm'&&b.hp>0)||!mayLeave(g,team,300,2,90))return false;
 if(CROPS.some(k=>!t.cultivated!.includes(k)&&(t.cropSamples?.[k]||0)>=trialSamples(g,team)))return false;
 if(seekedAt.waiting(g.state,team))return false;
 const known=knownTo(g,team);
 // AUTO7 (BT11b-3): with no explored patch of another crop the hands go looking for one (seekCropSamples explores); seed 178642132 grew tubers alone for 6000 s because the sweep never went out. Shared-routes worlds only.
 if((team!==0||g.state.worldOptions?.flowFieldVersion!==1)&&!g.state.forage.some(n=>n.amount>=1&&n.cropCandidate&&!t.cultivated!.includes(n.cropCandidate)&&known(n.x,n.z)))return false;
 seekedAt.set(g.state,team,g.state.time+Math.round(yearSecondsOf(g.state)/2));
 return seekCropSamples(g,true,team)>0;
}
/** What one society's Auto work wants next, or null. Pure read. */
export function autoGrowthWant(g:Game,team:number):BldType|null{return autoGrowthWants(g,team)[0]??null;}
/** Every building Auto work wants right now, most urgent first. STAB1: the old first-match chain let an unaffordable smokehouse (no stone in a village that
 * never quarries) block housing forever (tour seed -1640543864: 13 people, 13 beds, from year 1 on); the planner now builds the first want it can pay for. */
export function autoGrowthWants(g:Game,team:number):BldType[]{
 const out:BldType[]=[];
 const t=g.tribe(team);if(!t?.alive)return out;
 const hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
 // STAB1 (BT4-2): a real new game has no building at all; Auto work lays the first hearth and hut itself around the band's camp (team 0 only).
 const every=full(g,team);if(!hall&&!every)return out;
 const has=(type:BldType,all=true)=>g.state.buildings.some(b=>b.team===team&&b.type===type&&b.hp>0&&(all||g.finished(b)));
 const open=sitesInHand(g,capitalWorksites(g.state,team).filter(b=>!g.finished(b)&&b.type!=='farm'&&!wallSite(b)&&!b.planPaused&&!b.sitePreparation?.paused));if(open>=R.maxOpenSites)return out;
 if(isStoneCamp(g.state,team))return (['hearth','hut'] as const).filter(type=>!has(type));
 // AUTO5 / BT9-4: a workplace Auto work pulled down because its entrance was sealed is laid out again first (shared-routes worlds only; empty otherwise).
 const rebuild=every?rebuildWants(g,team):[];
 out.push(...rebuild);
 // Spoilage first: a larder with food in it but no storehouse rots in the open (AUTO1 seed 7932: 414 food counted, 108 s of reserve, all starved).
 // This one is allowed while the reserve is thin; it is cheap and it is what makes the reserve real. Then drying/smoking once a store stands.
 if(!hall&&!has('hearth'))out.push('hearth');
 if(!has('warehouse')&&(t.food||0)>=R.firstStoreFood)out.push('warehouse');
 if(has('warehouse',false)&&!has('smokehouse')&&(t.food||0)>=R.smokehouseFood&&g.state.buildings.some(b=>b.team===team&&b.type==='warehouse'&&g.finished(b)))out.push('smokehouse');
 // FOOD1: one hearth cooks 4 fish per 16 s, far less than a village eats; seed -1640543864 piled up 470 raw fish beside a 150 s ready reserve and starved in winter.
 // A backlog of raw fish or grain with a thin ready reserve earns another hearth (cooking slots), a few per village, before anything optional.
 {const raw=hearthBacklog(g,team),hearths=g.state.buildings.filter(b=>b.team===team&&b.type==='hearth'&&b.hp>0);
  if(every&&raw>=R.rawBacklog&&reserveSeconds(g,team)<R.minReserve+150&&hearths.length<(g.state.worldOptions?.flowFieldVersion===1?(FAM6_RULES.cookSlots?Math.min(4+Math.floor(raw/100),1+Math.floor(g.popNow(team)/6)+Math.floor(raw/100),autoHearthCap(g.popNow(team),raw,true)):Math.min(4+Math.floor(raw/300),1+Math.floor(g.popNow(team)/6)+Math.floor(raw/200),autoHearthCap(g.popNow(team),raw))):Math.min(4,1+Math.floor(g.popNow(team)/6)))&&hearths.every(b=>g.finished(b))&&!holdExtraHearths(g,hearths.length,g.popNow(team)))out.push('hearth');}
 // COOK2: shared-routes Auto villages with raw grain piling up (300+) get a grinding stone, then an oven (milling is 24 s per 4 against 60 by hand and batches are larger), and with raw fish piling up (200+ per smokehouse) more smokehouses so the catch is kept rather than rotting.
 if(sharedAuto(g,team)){
  const lots=t.foodLots||{},grainRaw=lots.grain||0,fishRaw=lots.fish||0,count=(ty:BldType)=>g.state.buildings.filter(b=>b.team===team&&b.type===ty&&b.hp>0).length;
  if(grainRaw>=COOK_AUTO.grainForMill||(t.items?.flour??0)>=16){const need=breadExpansionNeed(g,team);if(need)out.unshift(need);}
  if(has('smokehouse',false)&&count('smokehouse')<Math.min(COOK_AUTO.maxSmokehouses,1+Math.floor(fishRaw/COOK_AUTO.fishPerSmokehouse))&&(t.wood||0)>=COOK_AUTO.smokeWood)out.push('smokehouse');
 }
 // STAB2 / BT8-5: cooking capacity follows the raw backlog, not only the head-count (pop frozen at 28 with 679 raw waiting stayed capped at four hearths).

 // AUTO4 (BT7-3): a raw stockpile at its cap stops the haul and parks the gatherers ("Stores full of wood - build a storehouse"); the food rule below only fires on a full larder,
 // so 3500 logs in a 1466 cap never got one. Allowed whatever the larder holds (a storehouse is wood, which is what is overflowing).
 if(every&&overflowing(g,team)&&storeRoomWanted(g,team)&&storeStep(g,team)?.kind==='new')out.push('warehouse');
 // AUTO3: the barracks (40 logs) and, with stone, a watchtower come before optional growth and the famine gate below: a starving village is the one a rival picks.
 // AUTO6: with the beds all taken the next home comes before the barracks: both cost the same 40 logs and the barracks, listed first, took every 52 logs the village ever had for 600 s (seed
 // 178642132 at 15 of 15 beds right after timber frame unlocked it). Shared-routes worlds only.
 if(every&&g.state.worldOptions?.flowFieldVersion===1&&mayLeave(g,team,R.homeMinReserve,2,45)&&g.popCap(team)-g.popNow(team)<=spareBedsFor(g,team)&&!g.state.buildings.some(b=>b.team===team&&b.hp>0&&!g.finished(b)&&(b.type==='hut'||b.type==='house')))out.push(preferredRivalHome(g,team) as BldType);
 const defence=autoDefenceBuildWants(g,team);
 // Once homes and cooked food are secure, reserve the first available site for
 // a missing barracks instead of adding optional capacity every review.
 if(defence.includes('barracks')&&has('hearth',false)&&has('warehouse',false)&&
    g.popCap(team)>g.popNow(team)&&seasonSafe(g,team,R.minReserve)){
  out.unshift('barracks');out.push(...defence.filter(type=>type!=='barracks'));
 }else out.push(...defence);
 // FOOD2: housing is not held to the full 450 s reserve: the tour seed sat at 15 of 15 beds for 2400 s (wood 300, stone 300, 800 food, mostly raw) with no hut
 // because the ready reserve never reached 450. A hut is cheap and births need a bed; it only waits for a 240 s ready reserve.
 // More room only as the larder fills, up to a year's food and a reserve; planFacilityScale enlarges a standing store first, so this asks for a new one only when the homes call for it.
 if(has('warehouse')&&storeRoomWanted(g,team)&&storeStep(g,team)?.kind==='new')out.unshift('warehouse');
 // An expansion must not displace the only kitchen after a sealed site
 // was removed. Never transfer the player's rebuild queue to a rival.
 if(rebuild.includes('hearth')&&!has('hearth')){
  const index=out.indexOf('hearth');
  if(index>0){out.splice(index,1);out.unshift('hearth');}
 }
 if(!mayLeave(g,team,R.homeMinReserve,2,45))return out;
 const pop=g.popNow(team),cap=g.popCap(team);
 const homeType=every?(preferredRivalHome(g,team) as BldType):'hut' as BldType;
 if(cap-pop<=spareBedsFor(g,team)&&!g.state.buildings.some(b=>b.team===team&&b.hp>0&&(b.type==='hut'||b.type==='house')&&(!g.finished(b)||b.renovation&&b.renovation.phase!=="paused")))out.push(homeType);
 // CLOTH2: a tailor is 8 logs and holds one batch: more of them as the bare headcount grows, at the housing gate (240 s), not the 480 s one (that never opened in winter).
 if(every&&autoClothingWanted(g,team))out.push('tailor');
 // COLD1: once everyone is clothed and hides are left over, the curing yards (butcher, dry rack, tanner) so they become lined coats instead of rotting.
 if(every){const c=curingWorkplaceWanted(g,team);if(c)out.push(c);}
 // WOOL1: a pen once wild sheep are in reach, then a fibre workshop for the fleece (shared-routes Auto worlds).
 if(every){const w=woolBuildWanted(g,team);if(w&&!out.includes(workplaceBlueprint(w)))out.push(workplaceBlueprint(w));}
 // AGE6: a crafting shelter for flint tools (shared-routes Auto worlds, rich larder, nothing else under construction).
 if(every){const f=flintBuildWanted(g,team);if(f)out.push(f);}
 // AGE6C: once the human has taken the age-up, a kiln and then a forge for the copper chain (never at age 0).
 if(every){const b=bronzeBuildWanted(g,team);if(b)out.push(b);}
 if(every&&henhouseWanted(g,team))out.push('henhouse');
 if(pop>=18&&every&&sharedAuto(g,team)&&!g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.type==='graves'))out.push('graves');
 if(!seasonSafe(g,team,R.minReserve))return [...new Set(out)];
 // CLOTH1: bare residents and hides in the stores earn a sewing shelter (shared-routes worlds, Auto work on, ready reserve at the birth gate).

 return [...new Set(out)];
}

/** AUTO7 (BT11b-1): on a graded-slope site the bill grows by terrace wood and foundation stone the planner never priced (a storehouse showed 'waiting for 10 stone' for 49 min with stone at 22). With shared routes
 * and Auto work on, a spot is only taken when the village can pay the base cost plus its slope extra; up to six random spots are tried, the first payable one wins. Elsewhere: the first spot, as before. */
/** FAM16: a storehouse laid out on a steep site added 11 stone of terrace to its 60-log bill and sat at 0% for 1500+ s (stone 0, every stone hand on food), and one unfinished storehouse blocks every other (an overflow of 3849 food in a 1392 cap rotted ~70 food/min).
 * payableStore: the satellite store takes a spot whose whole bill (slope extras too) the stores pay, trying more spots (a wood-only site where one exists); stuckStore: an unpaid storehouse plan that has waited STUCK_SECONDS for stone is withdrawn so a payable one can be laid.
 * Shared-routes (flowFieldVersion 1) worlds, Auto work on for team 0. Optional state: none (runtime timers). */
export const FAM16_RULES={payableStore:true,stuckStore:true,spotTries:14,stuckSeconds:150};
const fam16On=(g:Game,team:number,k:'payableStore'|'stuckStore')=>FAM16_RULES[k]&&g.state.worldOptions?.flowFieldVersion===1&&(team!==0||g.state.autoWorkEnabled===true);
const unpaidSince=new WeakMap<Game['state'],Map<number,number>>();
function withdrawStuckStore(g:Game,team:number):boolean{
 if(!fam16On(g,team,'stuckStore'))return false;
 let m=unpaidSince.get(g.state);if(!m){m=new Map();unpaidSince.set(g.state,m);}
 const t=g.tribe(team),live=new Set<number>();let victim=null as ReturnType<Game['state']['buildings']['slice']>[number]|null;
 for(const b of g.state.buildings){
  if(b.team!==team||b.hp<=0||b.type!=='warehouse'||!b.plannedCost||(b.build||0)>0||g.finished(b))continue;
  if((b.plannedCost.stone||0)<=(t.stone||0)&&(b.plannedCost.wood||0)<=(t.wood||0)){m.delete(b.id);continue;}
  live.add(b.id);const at=m.get(b.id);if(at===undefined){m.set(b.id,g.state.time);continue;}
  if(g.state.time-at>=FAM16_RULES.stuckSeconds&&!victim)victim=b;
 }
 for(const id of [...m.keys()])if(!live.has(id))m.delete(id);
 if(!victim)return false;
 victim.hp=0;m.delete(victim.id);g.workBoard.reset();
 if(team===0)g.banner('Auto work withdrew an unpaid storehouse plan (it needed stone the village does not have) and will lay out another',5);
 return true;
}
function payableSpot(g:Game,type:BldType,team:number,hall:{x:number;z:number},c:Record<string,number|undefined>){
 if(!sharedAuto(g,team)||g.state.slopeModel!=='graded'||type==='watchtower')return g.findOpenSpot(hall.x,hall.z,type,team);
 const d=BUILDINGS[type],t=g.tribe(team);let first:{x:number;z:number}|null=null;
 for(let k=0;k<(type==='warehouse'&&fam16On(g,team,'payableStore')?FAM16_RULES.spotTries:6);k++){
  const spot=g.findOpenSpot(hall.x,hall.z,type,team);if(!spot)break;first??=spot;
  const a=g.siteAssessment(type,spot.x,spot.z,d.w,d.d);
  if(!a?.ok)return spot;
  if((t.stone||0)>=(c.stone||0)+(a.extraStone||0)&&(t.wood||0)>=(c.wood||0)+(a.extraWood||0)+(a.aisle?.wood||0)+(g.state.fullAutonomy&&(type==='hearth'||type==='hut')?0:R.woodSlack))return spot;
 }
 // The first roof does not wait for levelling stone: the site is laid out and the stone is fetched for it.
 if(first&&(type==='hut'||type==='house')&&!g.state.buildings.some(b=>b.team===team&&b.hp>0&&(b.type==='hut'||b.type==='house')))return first;
 return null;
}
/** AUTO7 (BT11b-4): the watchtower waited for the stone stock to reach its whole bill before it was even laid out, and the stone floor never counted it, so a village that quarried out its near outcrops
 * (stone 22 for 2000 s) never got one. A shared-routes Auto village now lays the tower out as soon as the wood is there and an outcrop is known to dig; the open site raises the stone floor (siteNeeds) and the crew. */
function unpaidTowerOk(g:Game,type:BldType,team:number,c:Record<string,number|undefined>){
 if(type!=='watchtower'||!sharedAuto(g,team))return false;
 const t=g.tribe(team);if(!t||(t.wood||0)<(c.wood||0)+R.woodSlack||(t.stone||0)>=(c.stone||0))return false;
 return !!nearestOutcrop(g,team,STONE_SUPPLY_RULES.farRange,undefined,true);
}
const scoutedAt=new WeakMap<Game['state'],number>();
/** AUTO7 (BT11b-1): stone is wanted (floor not met or a site waits) but no explored outcrop with stone is left within reach: one adult is sent to explore for stone, at most every five minutes. Shared-routes Auto worlds. */
export function planStoneScout(g:Game):boolean{
 if(g.state.worldOptions?.flowFieldVersion!==1||g.state.autoWorkEnabled!==true||!stoneShortage(g))return false;
 if(g.state.time<(scoutedAt.get(g.state)??-Infinity)||!mayLeave(g,0,240,1,90))return false;
 if(nearestOutcrop(g,0,STONE_SUPPLY_RULES.farRange,undefined,true))return false;
 if(g.state.units.some(u=>u.team===0&&u.hp>0&&(u.order==='explore'||u.expedition||u.exploreAfterDelivery)))return false;
 const scout=g.popNow(0)>=4&&g.state.units.find(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&availableToPlanner(u));
 if(!scout||orderExploration(g,scout)!==null)return false;
 scoutedAt.set(g.state,g.state.time+300);
 g.banner('No outcrop with stone is left in reach: one person was sent to explore for stone.',6);return true;
}
/** Prefer paid upper floors to more sprawl when the planner actually needs beds.
 * Do not reserve new projects while an existing home is still being renovated. */
/** More beds on ground already built on, for any society: a floor on a home, or an old hut rebuilt with a sleeping loft. */
export function planHomeFloor(g:Game,team:number,hall?:Building):boolean{
 {const all=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(g.popCap(team)-g.popNow(team)<2&&lodgeAbove(g,team,workplaceLoad,hall?b=>territoryHall(all,b)?.id===hall.id:undefined))return true;} // a floor over a quiet shop is there already and costs nothing
 const age=g.tribe(team).age,q=ERA_UPGRADE_RULES.rebuild;
 if(age<1||housingFundingIssue(g,team,q)||(g.tribe(team).wood||0)<q.wood+R.woodSlack)return false;
 if(g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.renovation&&(b.type==='house'||b.type==='hut')))return false;
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
 // several towns: the fullest one builds up first; a town's own planner names its hall
 const crowd=new Map(halls.length>1&&!hall?hearthLedger(g,team).map(r=>[r.hall,r.room/Math.max(1,r.residents)]):[]),tight=(b:Building)=>crowd.size?crowd.get(territoryHall(halls,b)?.id??-1)??1:0;
 const homes=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b)&&(!hall||territoryHall(halls,b)?.id===hall.id)&&(b.type==='hut'||b.type==='house'&&homeStoreys(b)<homeFloorLimit(g,b)&&floorSafe(g,b))).sort((a,b)=>tight(a)-tight(b)||homeStoreys(a)-homeStoreys(b)||(a.type==='house'?0:1)-(b.type==='house'?0:1)||a.id-b.id);
 for(const home of homes)if(!eraUpgradeIssue(g,home.id,'rebuild',undefined,team)&&beginEraUpgrade(g,home.id,'rebuild',undefined,team).accepted)return true;
 // as high as its walls bear: a wing shares walls, roof and hearth, and is cheaper than another house
 for(const home of g.state.buildings)if(home.team===team&&home.type==='house'&&home.hp>0&&g.finished(home)&&homeStoreys(home)>=homeFloorLimit(g,home)&&(!hall||territoryHall(halls,home)?.id===hall.id))
  for(const kind of ['wider','deeper'] as const){const o=growOption(g,home,kind,team);if(o.why===null&&!o.clear.length&&g.canAfford(team,o.cost)&&(g.tribe(team).wood||0)>=o.cost.wood+R.woodSlack&&orderGrowth(g,home.id,kind,team).accepted)return true;}
 return false;
}
/** Once per review: place the one building Auto work wants, if the stores cover it with a margin. */
export function planAutoGrowth(g:Game,team=0){
 if(g.state.away)return false; // no huts, fields or walls without air: ages/runtime.ts lays out what stands there
 if(!autoMayStartBuilding(g,team))return false;
 if(team===0&&g.state.autoWorkEnabled===false||g.state.ended||!g.tribe(team)?.alive)return false;
 if(!reviews.due(g.state,team,(team!==0||g.state.fullAutonomy)&&isStoneCamp(g.state,team)?6:R.reviewSeconds))return false;
 const hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b))??(full(g,team)?g.campOf(team):undefined);if(!hall)return false;
 withdrawStuckStore(g,team);
 // grain in heaps and nothing to eat: a fire or an oven comes before any bigger store or shop
 const kitchens=reserveSeconds(g,team)<R.minReserve/2&&hearthBacklog(g,team)>=R.rawBacklog;
 if(!kitchens&&planFacilityScale(g,team))return true;
 if(full(g,team))reviewSealedWorkplaces(g,team); // AUTO5 / BT9-4: a boxed-in workplace is pulled down and re-laid (shared-routes worlds, Auto work on)
 if(full(g,team)){diversifyFields(g,team);seekSecondCrop(g,team);}if(team===0)planStoneScout(g); // CROP1: the crop spread and the second crop were never wired into the Auto tick
 // FOOD2: try every want the stores can pay for, in order. The first one used to be the only one tried, so a want that cannot be placed (no spot for the
 // barracks) blocked the hut behind it for 1800 s in the tour seed (15 of 15 beds, wood and stone idle).
 const council=team===0&&g.state.fullAutonomy;
 const ordinary=autoGrowthWants(g,team);
 const wants=council?councilBuildings(g,ordinary):ordinary;
 // In want, the stock is put by for what pays back most: a storehouse of sixty logs never came while every pen, stake and hearth took the first twenty.
 const seen=foresightOf(g,team),lay=layingBy(g,team),stock0=g.tribe(team);
 const thin=!seen&&sharedAuto(g,team)&&!settled(g,team),best=thin?byReturn(g,team,wants)[0]:undefined,value=best?worthOf(g,team,best):0;
 const aim=best&&value>=1&&!g.canAfford(team,buildingCost(best,g,team))?best:null,bar=value*.6;saveFor(g,team,aim,R.woodSlack);
 // Where the people looks ahead (mind/ahead.ts) its first work names what is laid by, and nothing that serves it less takes the goods that work still lacks.
 if(lay&&((stock0.wood||0)<lay.wood+R.woodSlack||(stock0.stone||0)<lay.stone))putBy(g,team,(lay.kind==='wall'?'palisade':lay.as) as BldType,lay.wood+R.woodSlack,lay.stone);
 const order=seen?byForesight(g,team,wants):sharedAuto(g,team)?byReturn(g,team,wants):wants,cook=(x:BldType)=>x==='hearth'||x==='oven';
 for(const type of kitchens?[...wants.filter(cook),...order.filter(x=>!cook(x))]:order){
  if(mayWait(g,team,type))continue;
  if(lay&&KIND_OF[type]!==lay.kind){const c=buildingCost(type,g,team),t=g.tribe(team);if((c.wood||0)>0&&(t.wood||0)-(c.wood||0)<lay.wood||(c.stone||0)>0&&(t.stone||0)-(c.stone||0)<lay.stone)continue;}
  if(team!==0&&!ESSENTIAL.has(type)&&!societyMaySpend(g,team,type))continue; // what the ruler has set aside for a plan is not spent on extras
  if(type==='palisade'&&mindOn(g)){if(g.popCap(team)-g.popNow(team)>=2&&stepRing(g,team))return true;continue;} // society mind: a practice section is the next section of the town wall ring, never a stray one
  if((type==='hut'||type==='house')&&planHomeFloor(g,team))return true;
  if(type==='grindingStone'&&g.tribe(team).age>=BUILDINGS.watermill.age){
   const cost=buildingCost('watermill',g,team),stock=g.tribe(team);
   if(g.canAfford(team,cost)&&stock.wood>=(cost.wood||0)+R.woodSlack){
    const mill=poweredWatermillSpot(g,team,hall,p=>{
     if(!buildsAlike(g,team)||g.state.slopeModel!=='graded')return true;
     const d=BUILDINGS.watermill,a=g.siteAssessment('watermill',p.x,p.z,d.w,d.d);
     return stock.wood>=(cost.wood||0)+(a.extraWood||0)+(a.aisle?.wood||0)+R.woodSlack&&stock.stone>=(cost.stone||0)+(a.extraStone||0);
    });
    if(mill&&g.placeBuilding('watermill',mill.x,mill.z,team)){rebuildPlaced(g,type,team);return true;}
   }
  }
  if(!BUILDINGS[type])continue;if(aim&&type!==aim&&worthOf(g,team,type)<bar)continue;const plan=type==='pen'?penPlan(g,hall,team):null;if(type==='pen'&&!plan)continue;
  const c=buildingCost(type,g,team,plan?{w:plan.w,d:plan.d}:undefined);
  const margin=(council||team!==0)&&(type==='hearth'||type==='hut')?0:R.woodSlack;
  if(!(g.canAfford(team,c)&&(g.tribe(team).wood||0)>=(c.wood||0)+margin)&&!unpaidTowerOk(g,type,team,c))continue;
  const spot=plan?plan:(type==='watchtower'&&mindOn(g)?towerSpot(g,team):null)??payableSpot(g,type,team,hall,c);if(!spot)continue; // society mind: the tower stands inside the wall by a gate
  const before=g.state.buildings.length;
  if(!(plan?(g.placeBuilding(type,spot.x,spot.z,team,{w:plan.w,d:plan.d})||g.placeBuilding(type,spot.x,spot.z,team)):g.placeBuilding(type,spot.x,spot.z,team))||g.state.buildings.length===before)continue;
  // Auto pens keep breeding pairs and harvest surplus adults at capacity.
  if(type==='pen'&&g.state.buildings[before]?.type==='pen')g.state.buildings[before].penPolicy='surplus';
  rebuildPlaced(g,type,team);
  const why=whyNow(g,team,type);if(why)tellPlayer(g,team,why,6);
  else if(team===0&&!council)g.banner(type==='warehouse'?'Auto work laid out a storehouse: the larder is nearly full':type==='smokehouse'?'Auto work laid out a smokehouse to keep the food':type==='hut'||type==='house'?'Auto work laid out new housing: the village is out of spare beds':'Auto work laid out a building the village needs',4);
  return true;
 }
 if((council||team!==0)&&isStoneCamp(g.state,team))return false;
 return (full(g,team)&&planSatelliteHearth(g,team))||planSatelliteStore(g,team)||planBetterWalls(g,team)||buildUpward(g,team,hall);
}
/** With steel frames and lifts a rich town builds upward for its own sake, highest at the middle: a few buildings at a time in a big one, and only from goods it can well spare. */
export const SKYLINE=Object.freeze({spare:3,/** floors wanted beside the hall and at the edge, and how far out the edge is */middle:8,edge:3,reach:70,/** people to each building that may rise at the same time */hands:35});
export function buildUpward(g:Game,team:number,hall:{x:number;z:number}):boolean{
 const t=g.tribe(team);if(t.age<TALL.steelAge||g.state.buildings.filter(b=>b.team===team&&b.hp>0&&(b.frameJob||b.renovation||b.growWish)).length>=Math.max(1,Math.floor(g.popNow(team)/SKYLINE.hands)))return false;
 const want=(b:Building)=>SKYLINE.middle-(SKYLINE.middle-SKYLINE.edge)*Math.min(1,Math.hypot(b.x-hall.x,b.z-hall.z)/SKYLINE.reach);
 const rows=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b)&&b.type!=='watchtower'&&b.type!=='keep'&&b.type!=='hut'&&(TALL_TYPES as readonly string[]).includes(b.type)).map(b=>({b,gap:want(b)-storeysOf(b)})).filter(r=>r.gap>=1).sort((p,q)=>q.gap-p.gap||p.b.id-q.b.id);
 for(const {b} of rows.slice(0,8)){const o=growOption(g,b,'taller',team);if(o.why===null&&!o.clear.length&&floorSafe(g,b)&&(t.wood||0)>=o.cost.wood*SKYLINE.spare+R.woodSlack&&(t.stone||0)>=o.cost.stone*SKYLINE.spare&&orderGrowth(g,b.id,'taller',team).accepted)return true;}
 return false;
}
/** FAM15 satelliteStore: fields spread to 25-45 m from the nearest store as the village grows (FAM13: farmers spent 45-53% of worker time walking). A shared-routes Auto village (any society running this planner) lays a storehouse
 * beside a cluster of SAT_MIN_FIELDS+ finished fields whose centre is over SAT_DIST m from every finished storehouse, hearth and hall, when the ready reserve is SAT_RESERVE s and the bill is paid with the usual wood margin; at most one more store than the homes call for, one open at a time.
 * Harvest hauls already go to the nearest drop (nearestDrop). */
export const FAM15_RULES={satelliteStore:true};export const SAT_DIST=35,SAT_RESERVE=300,SAT_MIN_FIELDS=3,SAT_RADIUS=25;
export function satelliteStoreAnchor(g:Game,team:number):{x:number;z:number}|null{
 const B=g.state.buildings.filter(b=>b.team===team&&b.hp>0);
 const fin=B.filter(b=>g.finished(b)),farms=fin.filter(b=>b.type==='farm');if(farms.length<SAT_MIN_FIELDS)return null;
 const stores=fin.filter(b=>b.type==='warehouse'||b.type==='hearth'||b.type==='townhall');if(!stores.length)return null;
 const all=B.filter(b=>b.type==='warehouse');
 const d=(x:number,z:number,L:{x:number;z:number}[])=>L.reduce((m,h)=>Math.min(m,Math.hypot(h.x-x,h.z-z)),Infinity);
 let best:{x:number;z:number;n:number}|null=null;
 for(const f of farms){const m=farms.filter(o=>Math.hypot(o.x-f.x,o.z-f.z)<=SAT_RADIUS);if(m.length<SAT_MIN_FIELDS)continue;
  const x=m.reduce((a,b)=>a+b.x,0)/m.length,z=m.reduce((a,b)=>a+b.z,0)/m.length;
  if(d(x,z,stores)<=SAT_DIST||d(x,z,all)<=SAT_DIST)continue;
  if(!best||m.length>best.n)best={x,z,n:m.length};}
 return best;
}
export function planSatelliteStore(g:Game,team:number):boolean{
 if(!FAM15_RULES.satelliteStore||g.state.worldOptions?.flowFieldVersion!==1||(team===0&&g.state.autoWorkEnabled!==true))return false;
 const ws=g.state.buildings.filter(b=>b.team===team&&b.type==='warehouse'&&b.hp>0);
 if(ws.some(b=>!g.finished(b))||ws.length>=storesAllowed(g,team)+1||!mayLeave(g,team,SAT_RESERVE,2,60))return false;
 const a=!autoMayStartBuilding(g,team)?null:satelliteStoreAnchor(g,team);if(!a)return false;
 const c=buildingCost('warehouse',g,team);if(!(g.canAfford(team,c)&&(g.tribe(team).wood||0)>=(c.wood||0)+R.woodSlack))return false;
 const spot=fam16On(g,team,'payableStore')?payableSpot(g,'warehouse',team,a,c):g.findOpenSpot(a.x,a.z,'warehouse',team);if(!spot||Math.hypot(spot.x-a.x,spot.z-a.z)>25)return false;
 const home=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b))??(full(g,team)?g.campOf(team):null);
 if(home&&!g.workBoard.connected(g,home.x,home.z,spot.x,spot.z))return false;
 const before=g.state.buildings.length;if(!g.placeBuilding('warehouse',spot.x,spot.z,team)||g.state.buildings.length===before)return false;
 rebuildPlaced(g,'warehouse',team);if(team===0){g.banner('Auto work laid out a storehouse beside the far fields so harvests are carried a short way',4);}return true;
}
/** COLD2: in autumn the busiest wood or stone site out of every hearth's reach gets a hearth of its own, so the crew can warm up beside the work instead of walking home (shared-routes Auto worlds; at most two; it waits for a safe larder). */
export function planSatelliteHearth(g:Game,team=0):boolean{
 if(!autoMayStartBuilding(g,team))return false;
 const a=satelliteAnchor(g,team);if(!a||!mayLeave(g,team,COLD_ROUTINE_RULES.minReserve,2,30))return false;
 const c=buildingCost('hearth',g,team);if(!(g.canAfford(team,c)&&(g.tribe(team).wood||0)>=(c.wood||0)+R.woodSlack))return false;
 const spot=g.findOpenSpot(a.x,a.z,'hearth',team);if(!spot||Math.hypot(spot.x-a.x,spot.z-a.z)>30)return false;
 const camp=g.campOf(team);if(!g.workBoard.connected(g,camp.x,camp.z,spot.x,spot.z))return false;
 const before=g.state.buildings.length;if(!g.placeBuilding('hearth',spot.x,spot.z,team)||g.state.buildings.length===before)return false;
 rebuildPlaced(g,'hearth',team);if(team===0)g.banner('Auto work laid out a hearth beside a far work site so the crew can warm up there',4);return true;
}
