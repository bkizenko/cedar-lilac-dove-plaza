import {textileRecipeIssue} from './textiles';
import {availableInput} from './buildingStores';
import {wardrobeTarget} from './wardrobeTarget';
import {dressForWeather} from './seasonalDress';
import {beginFibreGather,FIBRE_RULES,fibreReport,surveyFibre,fibreGatherIssue} from './fibre';
import {isClothingShelter} from './workplaceTypes';
import {hideHunt,wardrobe} from './hideClothing';
import {availableToPlanner} from './workCommitments';
// AUTO6 (BT9-7 follow-up, winter cold): nobody wore clothes in an Auto village. CLOTH1 added a tailor, one sewing batch at a time in autumn/winter only, and dressing of people standing at the stores.
// CLOTH2 (BT11b-2, seed 178642132): that sewed 6 garments by t3172 and 9 by t5161 for 17-40 people. 15-44 raw hides sat in the stores and 51 spoiled (the whole raw-hide stock rots as one lot 900 s
// after it first appears, so any hide not sewn promptly is lost), 11-16 of 28 were cold in the second winter and 38 of 40 in the fourth, and armed hands never had a garment at all. What limited it:
//  - sewing only ran while the calendar said autumn/winter and the larder held 300 s: by then the hides had spoiled; now it runs in every season and starts as soon as a pair of hides is in the stores;
//  - the actor had to be standing at the stores and the candidates were the 6 hands nearest the tailor, almost never at the stores: now every free hand at the stores is tried, and an idle hand is walked there;
//  - one tailor holds one batch: the village now asks for a second and third tailor in proportion to the bare headcount;
//  - a garment lasts 7200 s of work, so people were bare again before anyone noticed: sewing aims at everyone below 40% condition (60% in autumn and winter), spare stock included;
//  - only people at the stores were dressed: bare hands within reach (hunters, armed hands, miners) are now walked to the stores in the cold months and dressed there (real equipClothing, real stock).
// COLD1 (BT12/BT13: cold stayed high, skin garments give only +3C): the tailor now sews the warmest garment the stores can pay for (lined hide coat +8, wool coat +6, leather +4, skin +3, in that order; the existing recipes and
// goods, nothing invented), and a resident at the stores in the cold months is upgraded to a garment at least UPGRADE_GAIN warmer than the one worn.
// Team 0 only: rival societies have no garments, no tailor work and no equip command today, and giving them any would change their worlds. Shared-routes worlds with Auto work on only.
import type {Game} from './sim';
import type {Unit,BldType,Building} from './types';
import {benchesNeeded} from './benchNeed';
import {yearSecondsOf} from './calendarPacing';
import {PRODUCTION_RECIPES,productionSlots,type ItemKind,beginProduction,productionIssue,equipClothing,swapClothing,type ProductionRecipe} from './production';
import {clothingSeasonAt} from './clothingNeed';
import {ambientTemperature} from './survivalNeeds';
import {isDependent,reserveSeconds,calendar} from './settlement';
import {supplyDrops,supplyApproach,supplyReached,atSupplyDrop} from './campAnchor';
import {GARMENT_WARMTH} from './production';
import {WARM_KINDS,WEAR_BELOW,garmentCondition as condition,clothingBare as bare,clothedPeople as people,readyGarments,rawHideStock as rawHides,clothingAutoOn as on} from './clothingDemand';

export const AUTO_CLOTHING_RULES={reviewSeconds:5,hidesPerSet:2,/** a sewing batch holds one pair of hands for about two minutes: only while the larder is not in danger */minReserve:150,/** below this a batch is not started at all (a starving village feeds first) unless half the village is bare in the cold */hardReserve:60,minUnclothed:2,maxEquipPerReview:8,candidates:10,
 /** sewing aims higher than the wear line (clothingDemand.WEAR_BELOW) so a new one is ready before it is needed */sewBelow:.4,sewBelowCold:.6,
 /** never more sewing shelters than this; a further one only when the queue cannot be sewn in half a year (benchNeed.ts) */maxTailors:3,
 /** walking a bare hand to the stores: how far, how many per review, and how long before the same hand is sent again */fetchRange:260,maxFetchPerReview:3,fetchCooldown:90,
 /** garments kept in stock beyond the need, per head, so a worn-out coat is replaced at once and spare hides are not left to rot */stockShare:.25} as const;
const R=AUTO_CLOTHING_RULES;
/** COLD1: sewing recipes by warmth, warmest first, with the stock each needs. A tier is tried only when the stores hold its inputs; the hide-reserve rule may still refuse a heavy one while hides are scarce. */
export const SEW_TIERS:readonly {recipe:ProductionRecipe;needs:Readonly<Record<string,number>>}[]=[
 {recipe:'sewHideCoat',needs:{driedSkin:2,leather:1}},{recipe:'sewWoolCoat',needs:{woolCloth:2,cordage:1}},{recipe:'sewFeltCoat',needs:{felt:2,cordage:1}},
 {recipe:'sewLeatherClothes',needs:{leather:2}},{recipe:'sewSkinClothes',needs:{driedSkin:2}},{recipe:'sewHideClothes',needs:{rawHide:2}}];
export const SEW_RECIPES:readonly string[]=SEW_TIERS.map(t=>t.recipe);
/** A resident at the stores is moved to a garment at least this many degrees warmer than the one worn, in the cold months. */
export const UPGRADE_GAIN=2;
const RECIPE_KIND:Readonly<Record<string,GarmentKind>>={sewHideCoat:'hideCoat',sewWoolCoat:'woolCoat',sewFeltCoat:'woolCoat',sewLeatherClothes:'leatherClothes',sewSkinClothes:'skinClothes',sewHideClothes:'skinClothes'};
/** Warmth (degrees at full condition) of what a tier makes, and of the warmest garment the stores hold finished. */
export const tierWarmth=(recipe:string)=>GARMENT_WARMTH[RECIPE_KIND[recipe]];
export const bestStockedWarmth=(g:Game)=>{const k=WARM_KINDS.find(k=>(g.tribe(0).items?.[k]||0)>0);return k?GARMENT_WARMTH[k]:0;};
const worn=(u:Unit)=>u.garment&&u.garment.condition>WEAR_BELOW?GARMENT_WARMTH[u.garment.item]:0;
/** Residents in a serviceable garment that is UPGRADE_GAIN colder than the best the village can make or hold: the upgrade demand (raw-hide tiers are never an upgrade, they are the floor). Pure read. */
export const upgradable=(g:Game,warmest:number)=>people(g).filter(u=>u.garment&&u.garment.condition>WEAR_BELOW&&worn(u)+UPGRADE_GAIN<=warmest).length;
import type {GarmentKind} from './textiles';
const stocked=(g:Game,needs:Readonly<Record<string,number>>)=>Object.entries(needs).every(([k,n])=>((g.tribe(0).items as Record<string,number>|undefined)?.[k]||0)>=n);
/** Tiers the stores can pay for now, warmest first. Pure read. */
export const sewableTiers=(g:Game)=>SEW_TIERS.filter(t=>stocked(g,t.needs));
const clocks=new WeakMap<Game['state'],{review:number;fetched:Map<number,number>}>();
/** Autumn and winter, or any day cold enough to count as a cold season. */
const coldSeason=(g:Game)=>calendar(g).phase>=2||clothingSeasonAt(ambientTemperature(g))==='cold';
const atStores=(g:Game,u:Unit)=>atSupplyDrop(g,u,0);
/** How many residents still need a warm garment that no finished one in the stores covers. Pure read. */
export const unclothed=(g:Game)=>Math.max(0,people(g).filter(bare).length-readyGarments(g));
/** Garments to sew now: everyone bare or wearing out, plus a small standing stock, less what is already made or being sewn. Pure read. */
export function garmentsToSew(g:Game):number{
 const cold_=coldSeason(g),cut=cold_?R.sewBelowCold:R.sewBelow,all=people(g),needy=all.filter(u=>condition(u)<cut).length;
 const sewing=(g.state.production?.projects||[]).filter(p=>p.team===0&&SEW_RECIPES.includes(p.recipe)&&!['complete','lost'].includes(p.phase)).length;
 // COLD1: in the cold months a finished coat or leather set (never a hide-for-hide swap) is also wanted by everyone wearing a garment 2 degrees colder.
 const top=sewableTiers(g)[0],up=cold_&&top&&top.recipe!=='sewHideClothes'?upgradable(g,tierWarmth(top.recipe)):0;
 return Math.max(0,needy+up+Math.ceil(all.length*R.stockShare)-readyGarments(g)-sewing);
}
const tailors=(g:Game)=>g.state.buildings.filter(b=>b.team===0&&isClothingShelter(b.type)&&b.hp>0);
const slotsFree=(g:Game,b:Building)=>productionSlots(b)-(g.state.production?.projects||[]).filter(p=>p.team===0&&p.workplace===b.id&&!['complete','lost'].includes(p.phase)).length;
/** Garments the stores hold the makings of, all kinds together (each stack counted once, warmest use first). Pure read. */
export function setsInStore(g:Game):number{
 const left:Record<string,number>={...(g.tribe(0).items as Record<string,number>|undefined)};let n=0;
 for(const t of SEW_TIERS){const k=Math.max(0,Math.floor(Math.min(...Object.entries(t.needs).map(([item,q])=>(left[item]||0)/q))));n+=k;for(const [item,q] of Object.entries(t.needs))left[item]=(left[item]||0)-k*q;}
 return n;
}
/** Auto growth asks for a first tailor when at least two residents are bare and the stores hold hides for one set. A further one only when the clothes that can really be
 * sewn (people without, and makings in store) are more than the standing shelters finish in half a year. Pure read. */
export function autoClothingWanted(g:Game):boolean{
 if(!on(g)||unclothed(g)<R.minUnclothed||!sewableTiers(g).length)return false;
 const have=tailors(g);if(have.some(b=>!g.finished(b)))return false;
 if(!have.length)return true;
 const queue=Math.min(unclothed(g),setsInStore(g)),work=PRODUCTION_RECIPES[sewableTiers(g)[0].recipe].workSeconds;
 return have.length<Math.min(R.maxTailors,benchesNeeded(queue,work,productionSlots(have[0]),yearSecondsOf(g.state)/2));
}
const LIGHT_RECIPES:readonly ProductionRecipe[]=['sewLightClothes','sewFibreClothes'];
const lightTiers=(g:Game)=>LIGHT_RECIPES.filter(r=>!textileRecipeIssue(g,0,r)&&tailors(g).some(b=>g.finished(b)&&
 Object.entries(PRODUCTION_RECIPES[r].inputs).every(([k,n])=>availableInput(g,b,k as ItemKind)>=(n??0))));
const orderHands=(g:Game,u:Unit)=>!g.state.keepWardrobe||u.order==='idle'||u.order==='hold'||u.order==='gather'&&!u.foodRole&&u.job!=='food';
function sew(g:Game,c:{fetched:Map<number,number>},target?:number,light=false){
 const tiers=()=>light?lightTiers(g):sewableTiers(g).map(t=>t.recipe);
 let todo=target??(g.state.outfitVillage?outfitShortfall(g):garmentsToSew(g));if(todo<=0||!tiers().length)return;
 const bareShare=unclothed(g)/Math.max(1,people(g).length),floor=bareShare>=.5&&coldSeason(g)?R.hardReserve:R.minReserve;if(reserveSeconds(g,0)<floor)return;
 // every work place in a shelter is used before anyone thinks of building another
 const free=tailors(g).filter(b=>g.finished(b)).flatMap(b=>Array.from({length:Math.max(0,slotsFree(g,b))},()=>b));if(!free.length)return;
 const hands=g.state.units.filter(u=>!u.selected&&u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!isDependent(g,u)&&availableToPlanner(u)&&orderHands(g,u));
 const here=hands.filter(u=>atStores(g,u));
 for(const b of free){
  if(todo<=0||!tiers().length)break;
  const pool=here.filter(u=>!u.productionProjectId).sort((a,b2)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(b2.x-b.x,b2.z-b.z)).slice(0,R.candidates);
  for(const u of pool){const recipe=tiers().find(r=>!productionIssue(g,r,b.id,u.id));if(recipe&&beginProduction(g,recipe,b.id,u.id)){todo--;here.splice(here.indexOf(u),1);break;}}
 }
 // nobody free at the stores: one idle hand walks there so the next review can start the batch
 if(todo>0&&!here.length&&tiers().length&&free.length){
  const idle=hands.find(u=>(u.order==='idle'||(g.state.outfitVillage||g.state.keepWardrobe)&&(u.order==='hold'||u.order==='gather'&&!u.foodRole&&u.job!=='food'))&&!u.productionProjectId&&!u.garmentRepair&&(c.fetched.get(u.id)??-Infinity)<=g.state.time);
  if(idle)walkToStores(g,idle,c);
 }
}
function walkToStores(g:Game,u:Unit,c:{fetched:Map<number,number>}):boolean{
 const d=supplyDrops(g,0).map(d=>({d,p:supplyApproach(g,u,d)})).filter(x=>!!x.p).sort((a,b)=>Math.hypot(a.p!.x-u.x,a.p!.z-u.z)-Math.hypot(b.p!.x-u.x,b.p!.z-u.z))[0];
 if(!d)return false;const dist=Math.hypot(d.p!.x-u.x,d.p!.z-u.z);if(dist>R.fetchRange)return false;
 g.interruptMission(u);u.order='move';u.tx=d.p!.x;u.tz=d.p!.z;u.target=null;u.node=null;u.workReason='Walking to the stores for clothing';g.invalidateRoute(u);c.fetched.set(u.id,g.state.time+R.fetchCooldown);return true;
}
/** A hand a dressing walk may pull off its work: empty-handed, no paid batch, no journey, nothing urgent. */
const fetchable=(u:Unit)=>availableToPlanner(u)&&!u.garmentRepair;
function dress(g:Game,c:{fetched:Map<number,number>}){
 const kind=WARM_KINDS.find(k=>(g.tribe(0).items?.[k]||0)>0);if(!kind)return;
 const canDress=(u:Unit)=>!u.manualDressWeather&&(!g.state.keepWardrobe||!u.selected&&availableToPlanner(u)&&orderHands(g,u));
 let n=0,sent=0;const cold=coldSeason(g),ready=readyGarments(g);
 const need=people(g).filter(u=>bare(u)&&canDress(u)).sort((a,b)=>(b.coldSeconds||0)-(a.coldSeconds||0)||condition(a)-condition(b));
 for(const u of need){
  if(u.garmentRepair)continue;
  if(u.spareGarment&&u.spareGarment.condition>.3&&atStores(g,u)){swapClothing(g,u.id);continue;}
  if(u.garment&&u.garment.condition>0&&u.spareGarment&&u.spareGarment.condition>0)continue;
  const k=WARM_KINDS.find(k=>(g.tribe(0).items?.[k]||0)>0);if(!k)break;
  if(atStores(g,u)){if(n<R.maxEquipPerReview&&equipClothing(g,u.id,k))n++;continue;}
  if((cold||g.state.outfitVillage)&&!u.selected&&sent<R.maxFetchPerReview&&n+sent<ready&&!isDependent(g,u)&&(c.fetched.get(u.id)??-Infinity)<=g.state.time&&fetchable(u)&&orderHands(g,u)&&walkToStores(g,u,c))sent++;
 }
 // COLD1: in the cold months a resident at the stores whose garment is UPGRADE_GAIN colder than the best finished one is moved up (the old garment becomes the spare)
 if(cold){const best=bestStockedWarmth(g);if(best>0)for(const u of people(g)){if(n>=R.maxEquipPerReview)break;if(!u.garment||!canDress(u)||u.garment.condition<=WEAR_BELOW||u.spareGarment||u.garmentRepair||worn(u)+UPGRADE_GAIN>best||!atStores(g,u))continue;const k=WARM_KINDS.find(k=>(g.tribe(0).items?.[k]||0)>0);if(k&&GARMENT_WARMTH[k]>=best&&equipClothing(g,u.id,k))n++;}}
 // a worn coat with a serviceable spare is swapped, not sewn again
 for(const u of people(g))if(canDress(u)&&u.spareGarment&&u.spareGarment.condition>.3&&condition(u)<=WEAR_BELOW&&atStores(g,u))swapClothing(g,u.id);
}
// COLD1: hides beyond what the skin garments need are cured instead of left to rot (the raw-hide lot spoils 900 s after it first appears): flesh -> clean hide, then half dried skin (dry rack) and half leather
// (tanner + bark tannin from the butcher), the 2 dried skins + 1 leather of a lined hide coat (+8C for 3 hides, against +3C for 2). It only runs once every bare or worn-out resident is covered, never
// ahead of skin clothes, and only in the same worlds (Auto work, shared routes, survival).
export const CURING_RULES={minReserve:240,/** the workplaces Auto growth lays out for the chain, in order */workplaces:['butcher','dryrack','tanner'] as const,minHides:2} as const;
const items_=(g:Game)=>(g.tribe(0).items||{}) as Record<string,number>;
export const hideCuringStock=(g:Game)=>{const i=items_(g);return(i.rawHide||0)+(i.cleanHide||0)+(i.driedSkin||0)+(i.leather||0);};
/** True while the village has covered its bare and worn-out residents and still holds hides worth curing. Pure read. */
export const curingWanted=(g:Game)=>on(g)&&garmentsToSew(g)<=0&&unclothed(g)===0&&hideCuringStock(g)>=CURING_RULES.minHides;
/** Auto growth asks for the next missing curing workplace (butcher, dry rack, tanner), one site at a time, once a tailor stands. Pure read. */
export function curingWorkplaceWanted(g:Game):BldType|null{
 if(!curingWanted(g)||!tailors(g).some(b=>g.finished(b)))return null;
 const mine=g.state.buildings.filter(b=>b.team===0&&b.hp>0);if(mine.some(b=>!g.finished(b)&&(CURING_RULES.workplaces as readonly string[]).includes(b.type)))return null;
 return CURING_RULES.workplaces.find(t=>!mine.some(b=>b.type===t))??null;
}
const workplace=(g:Game,type:string)=>g.state.buildings.find(b=>b.team===0&&b.type===type&&b.hp>0&&g.finished(b)&&!(g.state.production?.projects||[]).some(p=>p.team===0&&p.workplace===b.id&&!['complete','lost'].includes(p.phase)));
/** The next curing recipe the stores and workplaces allow, or null. Pure read of stock (balance: one leather for every two dried skins). */
export function curingStep(g:Game):ProductionRecipe|null{
 const i=items_(g),has=(t:string)=>!!workplace(g,t);
 if((i.cleanHide||0)>=1){
  const tan=(i.leather||0)*2<=(i.driedSkin||0);
  if(tan){if((i.tannin||0)>=1&&has('tanner'))return 'tanHide';if((i.tannin||0)<1&&has('butcher')&&(g.tribe(0).wood||0)>=1)return 'extractTannin';}
  if(has('dryrack'))return 'drySkin';
  if((i.tannin||0)>=1&&has('tanner'))return 'tanHide';
 }
 if((i.rawHide||0)>=1&&has('butcher'))return 'fleshHide';
 return null;
}
const STEP_SITE:Readonly<Record<string,string>>={fleshHide:'butcher',extractTannin:'butcher',tanHide:'tanner',drySkin:'dryrack'};
function cure(g:Game){
 if(!curingWanted(g)||reserveSeconds(g,0)<CURING_RULES.minReserve)return;
 const hands=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!isDependent(g,u)&&availableToPlanner(u)&&!u.productionProjectId&&atStores(g,u));
 for(let k=0;k<3&&hands.length;k++){
  const step=curingStep(g);if(!step)return;const b=workplace(g,STEP_SITE[step]);if(!b)return;
  const u=hands.sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z))[0];
  if(productionIssue(g,step,b.id,u.id)||!beginProduction(g,step,b.id,u.id))return;
  hands.splice(hands.indexOf(u),1);
 }
}
const nextHunt=new WeakMap<Game['state'],number>();
const nextFibre=new WeakMap<Game['state'],number>();
/** Existing recipes, real inputs and paid work in progress. In-flight batches
 * suppress duplicates, and a full wardrobe stays on watch for births or wear. */
function maintain(g:Game,c:{fetched:Map<number,number>}){
 const target=wardrobeTarget(g);
 if(!target.missingWarm&&!target.missingLight)return;
 if(!tailors(g).some(b=>g.finished(b))||reserveSeconds(g,0)<R.hardReserve)return;
 const pending=(light:boolean)=>{
  const match=(r:ProductionRecipe)=>light?LIGHT_RECIPES.includes(r):SEW_RECIPES.includes(r);
  const paid=g.state.production?.projects.filter(p=>p.team===0&&match(p.recipe)&&!['complete','lost'].includes(p.phase)).length??0;
  const queued=g.state.batchOrders?.reduce((n,q)=>n+(!match(q.recipe)?0:q.plan?.mode==='batches'?q.plan.amount:1),0)??0;
  const packed=g.state.buildingStores?.stores.reduce((n,b)=>g.state.buildings.some(site=>site.team===0&&site.id===b.id&&site.hp>0)
   ?n+(light?b.outputs.lightClothes??0:WARM_KINDS.reduce((m,k)=>m+(b.outputs[k]??0),0)):n,0)??0;
  return paid+queued+packed;
 };
 const warm=target.missingWarm-pending(false),light=target.missingLight-pending(true);
 const hot=clothingSeasonAt(ambientTemperature(g))==='hot';
 if(hot&&light>0)sew(g,c,light,true);
 if(warm>0){
  if(sewableTiers(g).length)sew(g,c,warm);
  else if(!wardrobe(g).canSew&&g.state.time>=(nextHunt.get(g.state)??0)&&
    !g.state.units.some(u=>u.team===0&&u.hp>0&&(u.itemCargo?.rawHide||u.order==='gather'&&u.node&&'species' in u.node))){
   nextHunt.set(g.state,g.state.time+30);hideHunt(g,true);
  }
 }
 if(!hot&&light>0)sew(g,c,light,true);
 if(light<=0||lightTiers(g).length||g.state.time<(nextFibre.get(g.state)??0)||
    g.state.units.some(u=>u.team===0&&u.hp>0&&u.fibreWork))return;
 const hand=g.state.units.find(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!u.militia&&!u.selected&&!u.prisoner&&!u.boat&&
   !isDependent(g,u)&&orderHands(g,u)&&availableToPlanner(u));
 if(!hand)return;
 nextFibre.set(g.state,g.state.time+45);
 const source=()=>fibreReport(g).patches.filter(p=>p.sourceAlive&&p.remaining>=FIBRE_RULES.batch)
   .sort((a,b)=>Math.hypot(a.x-hand.x,a.z-hand.z)-Math.hypot(b.x-hand.x,b.z-hand.z)).slice(0,6).find(p=>!fibreGatherIssue(g,hand.id,p.id));
 let patch=source();if(!patch){surveyFibre(g,hand.id,true);patch=source();}
 if(patch)beginFibreGather(g,hand.id,patch.id);
}
function outfitShortfall(g:Game){
 const w=wardrobe(g);
 const projects=g.state.production?.projects.filter(p=>p.team===0&&SEW_RECIPES.includes(p.recipe)&&!['complete','lost'].includes(p.phase)).length??0;
 const queued=g.state.batchOrders?.filter(q=>SEW_RECIPES.includes(q.recipe)&&(!q.plan||q.plan.mode==='batches')).length??0;
 return Math.max(0,w.need-w.ready-w.packed-projects-queued);
}
/** Weather changes do not enable the labour planner or issue a production order. */
export function tickAutoClothing(g:Game){
 if(g.state.ended||!g.tribe(0)?.alive)return false;
 let c=clocks.get(g.state);if(!c){c={review:-Infinity,fetched:new Map()};clocks.set(g.state,c);}
 if(g.state.time<c.review)return false;c.review=g.state.time+R.reviewSeconds;
 const changes=dressForWeather(g,u=>(c.fetched.get(u.id)??-Infinity)<=g.state.time&&walkToStores(g,u,c),R.maxEquipPerReview,R.maxFetchPerReview);
 // Auto clothes everyone unless the player stopped it; villages already on Auto before this rule get it once.
 if(on(g)&&!g.state.wardrobeByDefault){g.state.wardrobeByDefault=1;g.state.keepWardrobe=true;}
 if(!on(g)&&!g.state.outfitVillage&&!g.state.keepWardrobe)return changes>0;
 if(clothingSeasonAt(ambientTemperature(g))!=='hot'||g.state.outfitVillage) dress(g,c);
 if(g.state.keepWardrobe){
  maintain(g,c);if(on(g))cure(g);
  if(g.state.outfitVillage&&!wardrobe(g).need)delete g.state.outfitVillage;
  return true;
 }
 if(g.state.outfitVillage){
  const stats=wardrobe(g);
  if(!stats.need){delete g.state.outfitVillage;g.banner('Everyone has clothing',4);return true;}
  if(outfitShortfall(g)>0&&tailors(g).some(b=>g.finished(b))){
   if(sewableTiers(g).length)sew(g,c);
   else if(!stats.canSew&&g.state.time>=(nextHunt.get(g.state)??0)&&!g.state.units.some(u=>u.team===0&&u.hp>0&&
    (u.itemCargo?.rawHide||u.order==='gather'&&u.node&&'species' in u.node))){
    nextHunt.set(g.state,g.state.time+30);
    hideHunt(g);
   }
  }
 }else{sew(g,c);cure(g);}
 return true;
}
