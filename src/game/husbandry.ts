import {reached} from './reached';
import {cullPlan,cullsNow,harvestEnabled,staffPen} from './penPolicy';
import {RANGE_RULES,grassEater,grazeOutside,hydratedAtGrass,milkingHour,shepherdAI,startGrazing,tickGrazing} from './grazing';
import {penStep,noteAttack} from './animalBehaviour';
import {penFireExodus} from './raidWar';
import {snapshotPenAnimals,reportPenLosses,announcePenWarnings,clearPenGround} from './penWelfare';
import {domesticationReady,beginDomesticationTrial,practiceDomestication,finishDomesticationTrial,noteDomesticationArrival,reconcileDomestication,DOMESTICATION_RULES} from './domestication';
import {withdrawExpeditionFood} from './expeditionProvisions';
import{penBeddingWorkAI,penNeedsBedding,usePenBedding,reconcilePenBedding,returnPenBeddingLoad}from'./penBedding';
import {herdRules,isDraftSpecies,herdMaturity,herdGestation,penKind,wildKind} from './animalSpecies';
import {yearScaleOf} from './calendarPacing';
import {herdSalted} from './ladder/saltUses';
import {packAnimalFrom,PACK_HARNESS_RULES} from './packAnimalState';
import {SHEEP_RULES,growFleece,newFleece} from './sheep';
import {herdWaterAtHand,penWaterWorkAI,penNeedsWater,reconcilePenWater,drinkPenWater,releaseHusbandryKeeper,PEN_WATER_RULES} from './penWater';
import {PEN_RULES,herdsHaveRoom,insidePen,penFeedCapacity,penCareDemand} from './penGeometry';
import {surveyPenPasture,penPastureState,penPastureReport} from './penPasture';
import {supplyApproach,supplyReached,type SupplyDrop} from './campAnchor';
import {herdMembers} from './huntParty';
import {seenNow} from './autoKnown';
import {tellPlayer} from './autoScope';
import type {Game} from './sim';
import type {Building,Livestock,Unit} from './types';
import {hasTaskCommitment} from './workCommitments';
import {isDependent} from './settlement';
import {carryingCapacity} from './haulage';
import {FOOD_KINDS,foodInventory,receiveFood,takeFoodLot} from './pantry';
import {carcassAvailable,CARCASS_MEAT} from './hunting';
import {freezeAnimal,penColdAt,penSheltered,slaughterYield,storedFeedPerSecond} from './penNutrition';
import {animalProcessingEnabled,rawMeatSaturated,deliverProductionCargo,harvestAnimalMaterials} from './production';
/** Hit points a refused handler loses to a boar. Never kills. */
export const BOAR_GORE_DAMAGE=2;
export const HERD={capacity:8,tamingFood:6,tamingSeconds:60,searchRadiusMeters:1000,trackingRadiusMeters:1800,maturity:300,gestation:240,lactation:900};
export const penAnimals=(g:Game,pen:number)=> (g.state.livestock||[]).filter(a=>a.pen===pen&&a.hp>0&&a.ledBy===undefined);
// The home place stays reserved during escort, so a failed journey can return.
export const penPlacesOccupied=(g:Game,pen:number,except?:number)=>(g.state.livestock||[]).filter(a=>a.pen===pen&&a.hp>0&&a.id!==except).reduce((n,a)=>n+herdRules(a.species).places,0);
/** Paid inbound captures reserve eventual adult places, even while paused. */
export function penPlacesReserved(g:Game,pen:number,exceptUnit?:number){return g.state.units.filter(u=>u.hp>0&&u.id!==exceptUnit).reduce((n,u)=>{if(u.tamingWork?.pen===pen&&!g.state.livestock?.some(a=>a.hp>0&&a.id===u.tamingWork!.animal))n+=herdRules(g.state.wildlife.find(a=>a.id===u.tamingWork!.animal)?.species).places;if(u.packPastureOrder?.pen===pen&&u.packAnimal?.id===u.packPastureOrder.animal&&u.packAnimal.hp>0)n+=herdRules(u.packAnimal.species).places;return n;},0);}
const penAt=(g:Game,id:number,team=0)=>g.state.buildings.find(b=>b.id===id&&b.team===team&&b.type==='pen'&&g.finished(b));
/** Custody reserves the original live entity, never an escrow copy. */
export function beginLivestockEscort(g:Game,animalId:number,leaderId:number){
 const a=g.state.livestock?.find(a=>a.id===animalId&&a.hp>0),u=g.state.units.find(u=>u.id===leaderId&&u.hp>0&&!u.prisoner&&!u.boat);
 if(!a||!u||Math.hypot(a.x-u.x,a.z-u.z)>4||a.ledBy!==undefined||g.state.units.some(p=>p.hp>0&&(p.tamingWork?.animal===a.id||p.husbandryWork?.animal===a.id)))return false;
 a.ledBy=u.id;return true;
}
/** Delivery requires the same custodian, physical arrival and a real free pen place. */
export function finishLivestockEscort(g:Game,animalId:number,leaderId:number,penId:number){
 const a=g.state.livestock?.find(a=>a.id===animalId&&a.hp>0&&a.ledBy===leaderId),u=g.state.units.find(u=>u.id===leaderId&&u.hp>0&&!u.prisoner),pen=u&&penAt(g,penId,u.team);
 if(!a||!u||!pen||!insidePen(pen,a.x,a.z,.25)||Math.hypot(a.x-u.x,a.z-u.z)>4||penPlacesOccupied(g,pen.id,a.id)+penPlacesReserved(g,pen.id)+herdRules(a.species).places>surveyPenPasture(g,pen).eligibleCapacity)return false;
 a.team=u.team;a.pen=pen.id;delete a.ledBy;return true;
}
function available(g:Game,u:Unit,except?:'husbandryWork'|'tamingWork',searchPen?:number,team=u.team) {
 const searching=searchPen!==undefined&&u.goatSearchPen===searchPen&&u.order==='explore';
 const ownTamingPack=except==='tamingWork'&&!!u.tamingWork&&!!u.expedition;
 return u.team===team&&u.hp>0&&!u.prisoner&&u.type==='worker'&&!u.militia&&!isDependent(g,u)&&u.enslavedFrom===undefined&&
  !u.standingGuard&&!u.emergency&&!u.recalled&&(!u.expedition||searching||ownTamingPack)&&!u.scout&&!u.visit&&!u.envoy&&!u.foundingJourney&&!u.tributeJourney&&
  !u.buildOrder&&u.drill==null&&(!u.haulage||['sled','cart','pack'].includes(u.haulage))&&u.carry===0&&
  (except!=='tamingWork'||!Object.values(u.itemCargo||{}).some(n=>n>0)&&(!u.jobLock||u.foodRole===true))&&!hasTaskCommitment(u,except)&&(searching||['idle','hold','gather','return'].includes(u.order));
}
function keeperWanted(g:Game,pen:Building,u:Unit){
 if(Math.floor(g.state.time)%4!==u.id%4)return true;
 const herd=(g.state.livestock??[]).filter(a=>a.pen===pen.id&&(a.hp>0||carcassAvailable(g,a)));
 if(!herd.length)return g.state.units.some(p=>p.hp>0&&p.tamingWork?.pen===pen.id&&!p.tamingWork.paused);
 if(pen.grazing?.keeper===u.id)return true;
 const need=Math.max(1,Math.ceil(penCareDemand(herd.filter(a=>a.hp>0))/PEN_RULES.animalsPerKeeper-.25));
 return g.state.units.filter(p=>p.hp>0&&p.id<u.id&&p.husbandryWork?.pen===pen.id&&p.husbandryWork.action==='care'&&!p.husbandryWork.paused).length<need;
}
function keeper(g:Game,pen:number){return g.state.units.find(u=>u.hp>0&&u.husbandryWork?.pen===pen&&u.husbandryWork.action==='care'&&!u.husbandryWork.paused);}
const teamOfPen=(g:Game,id:number)=>g.state.buildings.find(b=>b.id===id)?.team??0;
export function beginHerdTaming(g:Game,penId:number,unitId?:number,species:'goat'|'sheep'|'horse'|'cattle'|'donkey'|'camel'|'ox'|'boar'='goat',group=false,targetId?:number,search=false,team=teamOfPen(g,penId)) {
 const pen=penAt(g,penId,team);if(!pen)return false;
 if(species==='boar'&&!g.state.fauna){tellPlayer(g,team,'A wild boar cannot be penned in this world — select hunters, then click it to hunt',4);return false;}
 const speciesOf=(id:number)=>g.state.wildlife.find(a=>a.id===id)?.species||wildKind(g.state.livestock?.find(a=>a.id===id)?.species);
 const paused=g.state.units.find(u=>(unitId===undefined||u.id===unitId)&&u.tamingWork?.pen===penId&&speciesOf(u.tamingWork.animal)===species&&u.tamingWork.paused&&available(g,u,'tamingWork',undefined,team));
 const returningOwned=paused&&(g.state.livestock||[]).some(a=>a.id===paused.tamingWork!.animal&&a.hp>0);
 if(!returningOwned&&!herdsHaveRoom(g.state,team)){tellPlayer(g,team,'Care for the existing herds before capturing more animals',4);return false;}
 if(paused){paused.tamingWork!.paused=false;paused.order='hold';return true;}
 const q=search&&pen.goatSearch&&(pen.goatSearch.species??'goat')===species?pen.goatSearch:undefined;
 if(q&&!['complete','exhausted'].includes(q.state)&&(q.paidTrials||0)>=DOMESTICATION_RULES.maximumSearchTrials){if(!search)tellPlayer(g,team,'Taming attempts used — start a new search to try again',4);return false;}
 const reserved=penPlacesReserved(g,penId);
 if(penPlacesOccupied(g,penId)+reserved+herdRules(species).places>surveyPenPasture(g,pen).eligibleCapacity){if(!search)tellPlayer(g,team,'This enclosure has no unreserved usable places — enlarge it or restore dry pasture',4);return false;}
 let assigned=0;const herdIds=new Set<number>();
 const present=penAnimals(g,penId).filter(a=>a.species===penKind(species));
 const preferredSex=present.length&&present.every(a=>a.sex===present[0].sex)?(present[0].sex==='female'?'male':'female'):undefined;
 const pairRank=(a:{id:number})=>preferredSex===undefined?0:Number((a.id%2?'female':'male')===preferredSex);
 for(const u of [...g.state.units].sort((a,b)=>Number(b.selected)-Number(a.selected)||Math.hypot(a.x-pen.x,a.z-pen.z)-Math.hypot(b.x-pen.x,b.z-pen.z))){
  if(group&&!u.selected)continue;
  if(assigned>0&&penPlacesOccupied(g,penId)+penPlacesReserved(g,penId)+herdRules(species).places>surveyPenPasture(g,pen).eligibleCapacity)break;
  if(unitId!==undefined&&u.id!==unitId||!available(g,u,'tamingWork',penId,team))continue;
  if(u.tamingWork?.pen===penId&&speciesOf(u.tamingWork.animal)===species&&u.tamingWork.paused){u.tamingWork.paused=false;u.order='hold';return true;}
  if(u.tamingWork)continue;
  const animal=g.state.wildlife.filter(a=>a.hp>0&&a.species===species&&domesticationReady(g,a,team)&&seenNow(g,team,a.x,a.z)&&(!u.goatSearchPen||u.goatSearchPen!==penId||Math.hypot(a.x-u.x,a.z-u.z)<22)&&
   (targetId===undefined?Math.hypot(a.x-pen.x,a.z-pen.z)<(search?HERD.trackingRadiusMeters:HERD.searchRadiusMeters):assigned===0?a.id===targetId:herdIds.has(a.id))&&!g.state.units.some(p=>p.hp>0&&p.tamingWork?.animal===a.id)&&
   g.workBoard.connected(g,u.x,u.z,a.x,a.z)&&g.workBoard.connected(g,a.x,a.z,pen.x,pen.z))
   .sort((a,b)=>(Number(herdIds.has(b.id))-Number(herdIds.has(a.id)))||pairRank(b)-pairRank(a)||Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];
  if(!animal)continue;
  if(group&&assigned===0)for(const m of herdMembers(g,[animal.id],(x,z)=>seenNow(g,team,x,z),24))herdIds.add(m.id);
  const crew=group?Math.max(1,g.state.units.filter(p=>p.selected&&available(g,p,'tamingWork',penId,team)).length):1;
  const rules=herdRules(species);
  const searchPack=u.goatSearchPen===penId&&u.expedition?u.expedition:undefined;
  if((searchPack?searchPack.food:g.tribe(team).food)<rules.tamingFood){if(assigned>0)break;if(!search)tellPlayer(g,team,`Bring ${rules.tamingFood} food for taming`,4);return false;}
  if(searchPack){if(!withdrawExpeditionFood(u,rules.tamingFood)){if(assigned>0)break;return false;}}
  else{const stock=foodInventory(g.tribe(team));let need=rules.tamingFood;for(const kind of FOOD_KINDS){const n=Math.min(stock[kind],need);if(n>0){takeFoodLot(g,team,kind,n);need-=n;}if(need<1e-8)break;}}
  g.interruptMission(u);
  u.tamingWork={animal:animal.id,pen:penId,progress:0,trial:beginDomesticationTrial(g,u,animal,'pen',crew)};
  if(q&&!['complete','exhausted'].includes(q.state)){
   q.animal=animal.id;q.state='capturing';delete q.reason;q.paidTrials=(q.paidTrials||0)+1;
  }
  u.order='hold';u.node=null;u.target=null;g.workBoard.reset();
  assigned++;if(!group)break;
 }
 if(assigned>0){tellPlayer(g,team,assigned>1?`${assigned} handlers are approaching wild ${species} from the same herd, then will lead them to the pen`:`A handler is approaching a wild ${species}, then will lead it to the pen`,4);return true;}
 if(!search)tellPlayer(g,team,`Find a living wild ${species} and a free adult with a clear route to this pen`,5);return false;
}
export function assignHusbandry(g:Game,penId:number,action:'care'|'slaughter'|'pack'|'shear'='care',species?:'goat'|'horse'|'cattle'|'donkey'|'camel'|'ox'|'pig'|'sheep',only?:(u:Unit)=>boolean,exactPack?:{animalId:number;stableId:number},team=teamOfPen(g,penId)) {
 const pen=penAt(g,penId,team);if(!pen)return false;
 const paused=g.state.units.find(u=>(!only||only(u))&&u.husbandryWork?.pen===penId&&u.husbandryWork.action===action&&(!exactPack||u.husbandryWork.animal===exactPack.animalId&&u.husbandryWork.stable===exactPack.stableId)&&(!species||g.state.livestock?.some(a=>a.id===u.husbandryWork!.animal&&a.species===species))&&u.husbandryWork.paused&&available(g,u,'husbandryWork',undefined,team));if(paused){paused.husbandryWork!.paused=false;paused.order='hold';return true;}
 if(action==='care'){const r=penPastureReport(g,pen);if(r.keepers>=r.keepersNeeded){tellPlayer(g,team,'This herd already has enough keepers assigned',3);return false;}}
 const animal=action==='care'?undefined:penAnimals(g,penId).filter(a=>(!exactPack||a.id===exactPack.animalId&&a.team===pen.team)&&(action!=='pack'||['goat','horse','cattle','donkey','camel','ox'].includes(a.species)&&(!species||a.species===species))&&(action!=='shear'||a.species==='sheep'&&(a.fleece?.units||0)>=1)&&
  (action!=='slaughter'||!species||a.species===species)&&(insidePen(pen,a.x,a.z)||action==='slaughter'&&pen.grazing?.animals.includes(a.id))&&g.state.time-a.born>=herdMaturity(a.species,g.state)&&
  !g.state.units.some(u=>u.hp>0&&u.husbandryWork?.animal===a.id)).sort((a,b)=>Number(a.sex==='female')-Number(b.sex==='female'))[0];
 if(action!=='care'&&!animal){tellPlayer(g,team,action==='shear'?'No unreserved adult sheep with fleece in this pen':'No unreserved eligible adult in this pen',4);return false;}
 const stable=isDraftSpecies(animal?.species)&&(!animal?.packHarness||exactPack)&&action==='pack'?g.state.buildings.filter(b=>(!exactPack||b.id===exactPack.stableId)&&b.hp>0&&b.team===pen.team&&b.type==='stables'&&g.finished(b)&&g.workBoard.connected(g,pen.x,pen.z,b.x,b.z)).sort((a,b)=>Math.hypot(a.x-pen.x,a.z-pen.z)-Math.hypot(b.x-pen.x,b.z-pen.z))[0]:undefined;
 if(isDraftSpecies(animal?.species)&&(!animal?.packHarness||exactPack)&&action==='pack'&&!stable){tellPlayer(g,team,'Build a reachable stable to train this draft animal',4);return false;}
 const u=[...g.state.units].sort((a,b)=>Number(b.selected)-Number(a.selected)).find(u=>(!only||only(u))&&available(g,u,'husbandryWork',undefined,team)&&
  (!u.husbandryWork||u.husbandryWork.paused&&!(u.husbandryWork.waterLiters??0)&&!(u.husbandryWork.beddingUnits??0))&&
  (!['slaughter','shear'].includes(action)||!Object.values(u.itemCargo||{}).some(n=>n>0))&&g.workBoard.connected(g,u.x,u.z,pen.x,pen.z));
 if(!u){tellPlayer(g,team,'Choose a free empty-handed adult for this pen',4);return false;}
 g.interruptMission(u);u.husbandryWork={pen:penId,action,animal:animal?.id,phase:'pen',progress:0,...(stable?{stable:stable.id}:{})};u.order='hold';u.node=null;u.target=null;g.workBoard.reset();return true;
}
function atBuilding(g:Game,u:Unit,b:SupplyDrop,dt:number) {
 const spot=supplyApproach(g,u,b);if(!spot){u.workReason='No clear approach to the pen or store';return false;}
 u.tx=spot.x;u.tz=spot.z;if(!supplyReached(g,u,b,spot)){g.steer(u,dt);return false;}return true;
}
function animalStep(g:Game,a:Livestock,handler:Unit,x:number,z:number,dt:number) {
 const actor:Unit={...handler,id:a.id,x:a.x,y:a.y,z:a.z,vx:a.vx,vz:a.vz,facing:a.facing,r:herdRules(a.species).radius,speed:herdRules(a.species).speed,
  tx:x,tz:z,hp:a.hp,maxHp:a.maxHp,carry:0,haulage:undefined,boat:undefined,packAnimal:undefined,stuckT:a.stuckT||0};
 g.steer(actor,dt);
 a.x=actor.x;a.y=actor.y;a.z=actor.z;a.vx=actor.vx;a.vz=actor.vz;a.facing=actor.facing;a.stuckT=actor.stuckT;
}
function finish(g:Game,u:Unit) {if(returnPenBeddingLoad(g,u))return;if((u.husbandryWork?.waterLiters??0)>0){releaseHusbandryKeeper(g,u);return;}u.tamingWork=undefined;u.husbandryWork=undefined;u.order=u.expedition?'return':'idle';if(u.expedition){u.recalled=true;u.stationOnArrival=false;}u.node=null;g.invalidateRoute(u);g.workBoard.reset();}
const PLANT_FEED=['grain','pulses','tubers','berries','provisions'] as const;
function takeFeed(g:Game,team:number,limit:number) {
 const lots=foodInventory(g.tribe(team));
 // A load keeps its actual plant-food identity. Overflow can return to stores
 // without turning raw grain/roots into free preserved provisions.
 for(const kind of PLANT_FEED){const amount=Math.min(lots[kind],limit);if(amount>0&&takeFoodLot(g,team,kind,amount))return{amount,kind};}
 return null;
}
type PenWork=NonNullable<Unit['husbandryWork']>;
function resumeCare(w:PenWork){
 delete w.animal;delete w.harvest;w.progress=0;w.phase='pen';
}
function slaughter(g:Game,a:Livestock){
 a.hp=0;
 const {meat,hides,bones}=slaughterYield(a.species);
 a.carcass={meat,diedAt:g.state.time,...(animalProcessingEnabled(g,a.team)?{hides,bones}:{})};
}
function chooseHarvest(g:Game,pen:Building,u:Unit,w:PenWork,animals:Livestock[]){
 if(!harvestEnabled(pen)&&!cullsNow(g,pen)||u.carry||Object.values(u.itemCargo??{}).some(n=>n>0))return false;
 const cull=cullsNow(g,pen)&&!rawMeatSaturated(g,pen.team)&&
  !g.state.units.some(p=>p.hp>0&&p.husbandryWork?.pen===pen.id&&p.husbandryWork.harvest==='slaughter')?cullPlan(g,pen):undefined;
 const sheep=animals.filter(a=>a.species==='sheep'&&a.team===u.team&&(a.fleece?.units??0)>=1&&
   g.state.time-a.born>=herdMaturity(a.species,g.state)&&
   !g.state.units.some(p=>p.hp>0&&(p.husbandryWork?.animal===a.id||p.tamingWork?.animal===a.id)))
   .sort((a,b)=>b.fleece!.units-a.fleece!.units||a.id-b.id)[0];
 if(!cull&&!sheep)return false;
 w.animal=cull?.animal.id??sheep.id;w.harvest=cull?'slaughter':'shear';w.progress=0;
 return true;
}
/** The dam with the most milk now standing in the pen, when there is enough to fetch a pail for. */
function milchIn(g:Game,pen:Building){let best:Livestock|undefined;for(const a of g.state.livestock??[])if(a.pen===pen.id&&a.hp>0&&a.milk>=1&&a.ledBy===undefined&&herdRules(a.species).milkPerSecond>0&&insidePen(pen,a.x,a.z)&&(!best||a.milk>best.milk))best=a;return best;}
/** Hands on the animal: the keeper kneels at its side and it stands still for the work. */
function atAnimal(g:Game,u:Unit,a:Livestock,dt:number,doing:string){
 const d=Math.hypot(a.x-u.x,a.z-u.z);if(d>1.3){u.tx=a.x;u.tz=a.z;g.steer(u,dt);return;}
 a.vx=a.vz=0;a.wanderT=Math.max(a.wanderT,1);u.vx=u.vz=0;u.facing=Math.atan2(a.x-u.x,a.z-u.z);u.workReason=doing;
}
export function husbandryAI(g:Game,u:Unit,dt:number) {
 if(penBeddingWorkAI(g,u,dt))return true;
 if(penWaterWorkAI(g,u,dt))return true;
 const tame=u.tamingWork;
 if(tame?.pen!==undefined&&!tame.paused&&u.order==='hold'&&!u.emergency){
  const pen=penAt(g,tame.pen,u.team);if(!pen){finish(g,u);return true;}
  let a=g.state.livestock?.find(a=>a.id===tame.animal&&a.hp>0);
  if(a?.ledBy!==undefined){finish(g,u);return true;}
  if(!a){
   const wild=g.state.wildlife.find(a=>a.id===tame.animal&&a.hp>0&&(['goat','sheep','horse','cattle','donkey','camel','ox'].includes(a.species)||a.species==='boar'&&!!g.state.fauna));
   if(!wild){finish(g,u);u.workReason='The animal is gone';return true;}
   u.workReason=`Approaching a ${wild.species} with feed`;
   if(Math.hypot(u.x-wild.x,u.z-wild.z)>2.4){
    if(u.stuckT>15||u.stuckT>8&&!g.workBoard.connected(g,u.x,u.z,wild.x,wild.z)){
     finishDomesticationTrial(g,u,'abandoned');const q=pen.goatSearch;
     if(q?.animal===wild.id){delete q.animal;q.state='waiting';q.reason='route';q.nextAttemptAt=g.state.time+5;}
     finish(g,u);u.stuckT=0;u.workReason='Animal crossed an unreachable route — searching again';return true;
    }
    u.tx=wild.x;u.tz=wild.z;g.steer(u,dt);return true;}
   const rules=herdRules(wild.species);
   wild.vx=wild.vz=0;const before=tame.progress;tame.progress=Math.min(rules.tamingSeconds,tame.progress+dt);
   if(tame.trial)practiceDomestication(u,tame.trial,tame.progress-before);u.workReason=`Taming a herd ${wild.species} · ${Math.floor(tame.progress/rules.tamingSeconds*100)}%`;
   if(tame.progress<rules.tamingSeconds)return true;
   if(penPlacesOccupied(g,pen.id)+penPlacesReserved(g,pen.id,u.id)+rules.places>surveyPenPasture(g,pen).eligibleCapacity){tame.paused=true;u.order='idle';u.workReason='Pen full — taming paused';return true;}
   if(tame.trial&&tame.trial.roll>=tame.trial.chance){
    finishDomesticationTrial(g,u,'refused');noteAttack(g,wild,u.x,u.z);
    if(wild.species==='boar')u.hp=Math.max(1,u.hp-BOAR_GORE_DAMAGE); // a boar that will not be handled gores the handler: the cost of learning to keep pigs
    const q=pen.goatSearch;if(q?.animal===wild.id&&(q.species??'goat')===wild.species){delete q.animal;q.returningHandlerId=u.id;q.state=(q.paidTrials||0)>=DOMESTICATION_RULES.maximumSearchTrials?'exhausted':'waiting';q.reason='refused';q.nextAttemptAt=g.state.time+5;q.retryAfter=wild.domestication!.cooldownUntil;q.retryTarget={x:wild.x,z:wild.z};}
    finish(g,u);delete u.goatSearchPen;u.recalled=true;u.order='return';
    u.workReason=`The ${wild.species} refused handling — bait spent; returning with remaining supplies`;
    tellPlayer(g,u.team,u.workReason,5);return true;
   }
   finishDomesticationTrial(g,u,'success');
   a={...wild,species:penKind(wild.species) as Livestock['species'],adultScale:wild.scale,team:u.team,pen:pen.id,sex:wild.id%2?'female':'male',born:g.state.time-herdMaturity(wild.species,g.state),tamedAt:g.state.time,hunger:5,milk:0,pregnancy:0};
   (g.state.livestock??=[]).push(a);
   // Existing hunters may still hold a reference to the former wild object.
   // Retire it without a carcass so capture cannot also create a second meal.
   wild.hp=0;wild.carcass=undefined;
   for(const hunter of g.state.units)if(hunter.node===wild){hunter.node=null;if(hunter.order==='gather')hunter.order='idle';}
   g.state.wildlife=g.state.wildlife.filter(c=>c.id!==a!.id);
  }
  u.workReason=`Leading a ${a.species} back to its pen`;
  if(Math.hypot(a.x-u.x,a.z-u.z)>4){animalStep(g,a,u,u.x,u.z,dt);return true;}
  const gates=[{x:pen.x,z:pen.z+pen.d/2+1.2},{x:pen.x,z:pen.z-pen.d/2-1.2},{x:pen.x+pen.w/2+1.2,z:pen.z},{x:pen.x-pen.w/2-1.2,z:pen.z}];
  const gate=gates.filter(p=>g.walkable(p.x,p.z)&&g.workBoard.connected(g,u.x,u.z,p.x,p.z)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0]??gates[0];
  if(!tame.penGateReached&&!insidePen(pen,a.x,a.z)&&Math.hypot(u.x-gate.x,u.z-gate.z)<1.3)tame.penGateReached=true;
  const target=tame.penGateReached||insidePen(pen,a.x,a.z)?pen:gate;
  u.tx=target.x;u.tz=target.z;g.steer(u,dt);animalStep(g,a,u,u.x,u.z,dt);
  if(insidePen(pen,a.x,a.z,.25)){
   // Complete at the pen gate, before a keeper can lead the animal out to graze.
   const q=pen.goatSearch;
   if(q?.animal===a.id&&q.state==='capturing'){q.state='complete';delete q.reason;}
   noteDomesticationArrival(g,u);finish(g,u);if(!u.expedition&&!keeper(g,pen.id)){u.husbandryWork={pen:pen.id,action:'care',phase:'pen',progress:0};u.order='hold';}
   tellPlayer(g,u.team,a.species==='pig'?'Pig brought home. Keepers bring grain, roots or berries. A fed and watered pair raises piglets quickly.':a.species==='camel'?'Camel brought home. It gives milk after birth; train packs at a stable.':a.species==='donkey'?'Donkey brought home. Keep pasture, feed and water available; train packs at a stable.':a.species==='ox'?'Ox brought home. Keep pasture, feed and water available; train draft work at a stable.':a.species==='cattle'?'Cattle brought home. Mothers need birth, feed, water and keeper care for milk; train draft work at a stable.':a.species==='horse'?'Horse brought home. Keep pasture, feed and water available; train packs at a stable.':a.species==='sheep'?'Sheep brought home. Keep it fed, watered and tended to grow fleece.':'Goat brought home. A fed breeding pair can raise kids; mothers provide milk.',5);
  }
  return true;
 }
 const w=u.husbandryWork;if(!w||w.paused||u.order!=='hold'||u.emergency)return false;
 const pen=penAt(g,w.pen,u.team);if(!pen){finish(g,u);return true;}
 const pasture=penPastureState(pen);
 const action=w.harvest??w.action;
 // Nobody keeps an empty pen, and nobody more than the herd needs.
 if(w.action==='care'&&w.phase==='pen'&&!w.harvest&&u.carry===0&&!keeperWanted(g,pen,u)){finish(g,u);u.workReason='The herd needs no more hands here';return true;}
 if(action==='care'&&shepherdAI(g,pen,u,dt))return true;
 const stray=action==='care'&&w.phase==='pen'&&penAnimals(g,pen.id).find(a=>!pen.grazing?.animals.includes(a.id)&&!insidePen(pen,a.x,a.z)&&!g.state.units.some(p=>p.hp>0&&(p.tamingWork?.animal===a.id&&!p.tamingWork.paused||p.husbandryWork?.animal===a.id&&!p.husbandryWork.paused)));
 if(stray&&u.carry===0&&u.haulage!=='canoe'){u.tamingWork={animal:stray.id,pen:pen.id,progress:herdRules(stray.species).tamingSeconds};u.husbandryWork=undefined;return true;}
 if(w.phase==='deliver'||w.phase==='fetch') {
  const drop=g.nearestDrop(u.x,u.z,u.team);
  u.workReason=w.phase==='deliver'?'Carrying herd produce to stores':'Collecting plant food for the herd';
  if(!drop||!atBuilding(g,u,drop,dt))return true;
  if(w.phase==='deliver'){
   if((u.rawHuntMeat||(['slaughter','shear'].includes(action)&&u.itemCargo))&&!deliverProductionCargo(g,u))return true;
   if(u.carryType==='food'&&u.carry>0)receiveFood(g,u.team,u.carry,u.carryFood);
   u.carry=0;u.carryType=null;u.carryFood=undefined;w.phase='pen';
   // Larger animals need another physical trip. Continue only with this carcass.
   if(action==='slaughter'&&g.state.livestock?.some(a=>a.id===w.animal&&a.pen===pen.id&&carcassAvailable(g,a)))return true;
   if(w.harvest)resumeCare(w);
   else if(['slaughter','shear'].includes(w.action)){finish(g,u);return true;}
  }else{
   const demand=storedFeedPerSecond(g,pen);
   if(!demand||pasture.feed>=Math.max(1,demand*60)){w.phase='pen';return true;}
   const feed=takeFeed(g,u.team,Math.min(Math.max(4,Math.ceil(demand*90)),carryingCapacity(u,'food'),penFeedCapacity(pen)-pasture.feed));
   if(!feed){w.phase='pen';u.workReason='Herd feed needs grain, roots, berries or provisions';return true;}
   u.carry=feed.amount;u.carryType='food';u.carryFood=feed.kind;w.phase='feed';
  }
  return true;
 }
 u.workReason=action==='care'?'Tending the herd':action==='pack'?'Fitting a pack harness':action==='shear'?'Clipping sheep fleece':'Preparing an animal for meat';
 if(w.action==='pack'&&w.stable!==undefined){
  const a=g.state.livestock?.find(a=>a.id===w.animal&&a.hp>0&&a.pen===pen.id&&a.team===u.team&&a.ledBy===undefined),stable=g.state.buildings.find(b=>b.id===w.stable&&b.team===u.team&&b.type==='stables'&&b.hp>0);
  if(!a||!isDraftSpecies(a.species)||!stable){finish(g,u);u.workReason='Draft training lost its animal or stable';return true;}
  if(!g.finished(stable)){w.paused=true;u.order='idle';u.workReason='Finish the stable before resuming draft training';return true;}
  if(Math.hypot(a.x-u.x,a.z-u.z)>3){animalStep(g,a,u,u.x,u.z,dt);u.tx=a.x;u.tz=a.z;g.steer(u,dt);u.workReason='Collecting the pasture animal';return true;}
  const spot=g.interactionSpot(u,stable);if(!spot){u.workReason='Draft training needs a clear stable entrance';return true;}u.tx=spot.x;u.tz=spot.z;
  if(!g.buildingWorkReached(u,stable)){g.steer(u,dt);animalStep(g,a,u,u.x,u.z,dt);u.workReason='Leading the draft animal to the stable';return true;}
  animalStep(g,a,u,u.x,u.z,dt);
  // Existing harness proof can be reused, but the same animal must still reach the stable.
  const rules=herdRules(a.species),seconds=a.packHarness?10:rules.harnessSeconds,wood=a.packHarness?0:rules.harnessWood;
  w.progress=Math.min(seconds,w.progress+dt);u.workReason=`Training ${a.species} for work · ${Math.floor(w.progress/seconds*100)}%`;
  if(w.progress<seconds)return true;
  if(g.tribe(u.team).wood<wood){u.workReason=`Harness needs ${wood} logs`;return true;}
  g.tribe(u.team).wood-=wood;u.packAnimal={...packAnimalFrom(a),packHarness:a.packHarness?{...a.packHarness}:{version:1,preparedAt:g.state.time,wood,workSeconds:seconds}};u.haulage='pack';g.state.livestock=g.state.livestock!.filter(c=>c.id!==a.id);finish(g,u);u.order='return';tellPlayer(g,u.team,`${a.species==='cattle'?'Draft cattle':a.species==='ox'?'Draft ox':a.species==='camel'?'Pack camel':a.species==='donkey'?'Pack donkey':'Pack horse'} trained at the stable`,4);return true;
 }
 // A shearer walking inside a large pen must not be pulled back to the
 // outside entrance every frame. Each harvest starts at the actual animal.
 if(action!=='shear'&&!w.harvest&&!atBuilding(g,u,pen,dt))return true;
 if(w.phase==='feed'){
  if(u.carryType==='food'&&u.carry>0){const delivered=Math.min(u.carry,Math.max(0,penFeedCapacity(pen)-pasture.feed));pasture.feed+=delivered;pasture.feedDelivered!+=delivered;u.carry-=delivered;}
  if(u.carry>1e-8){w.phase='deliver';u.workReason='Feed store full — returning the remaining plant food';return true;}
  u.carry=0;u.carryType=null;u.carryFood=undefined;w.phase='pen';return true;
 }
 if(action!=='care') {
  const a=g.state.livestock?.find(a=>a.id===w.animal&&a.pen===pen.id&&a.team===u.team&&a.ledBy===undefined&&
   (a.hp>0||action==='slaughter'&&w.progress>=30&&carcassAvailable(g,a)));
  if(!a){if(w.harvest)resumeCare(w);else finish(g,u);return true;}
  if(w.harvest&&a.hp>0&&(!harvestEnabled(pen)&&!cullsNow(g,pen)||w.harvest==='slaughter'&&!cullsNow(g,pen)||!insidePen(pen,a.x,a.z))){
   resumeCare(w);return true;
  }
  if(action==='slaughter'&&a.hp>0&&!insidePen(pen,a.x,a.z)){u.workReason='Waiting for the grazing animal to return';return true;}
  if((action==='shear'||w.harvest)&&reached(u,a,2.4,g.state.time)!=='there'){u.tx=a.x;u.tz=a.z;g.steer(u,dt);u.workReason=action==='shear'?'Reaching the sheep to remove its fleece':'Reaching the surplus animal';return true;}
  if(a.hp>0&&(action==='shear'||w.harvest==='shear'))atAnimal(g,u,a,dt,'Shearing the sheep');
  w.progress+=dt;if(w.progress<(action==='shear'?SHEEP_RULES.shearSeconds:action==='pack'&&a.packHarness?PACK_HARNESS_RULES.refitSeconds:30))return true;
  if(action==='shear'){if(a.species!=='sheep'||!a.fleece){finish(g,u);return true;}const n=Math.floor(a.fleece.units);if(n<1){finish(g,u);return true;}a.fleece.units-=n;a.fleece.shearedUnits+=n;a.fleece.lastShearedAt=g.state.time;(u.itemCargo??={}).rawWool=(u.itemCargo?.rawWool||0)+n;w.phase='deliver';w.progress=0;u.workReason='Carrying the actual clipped wool to storage';return true;}
  if(action==='pack'){
   if(a.species!=='goat'&&!a.packHarness){finish(g,u);return true;}
   if(!a.packHarness&&g.tribe(u.team).wood<2){u.workReason='Harness needs two logs';return true;}
   if(!a.packHarness)g.tribe(u.team).wood-=2;u.packAnimal={...packAnimalFrom(a),packHarness:a.packHarness?{...a.packHarness}:{version:1,preparedAt:g.state.time,wood:2,workSeconds:30}};u.haulage='pack';
   g.state.livestock=g.state.livestock!.filter(c=>c.id!==a.id);finish(g,u);u.order='return';tellPlayer(g,u.team,'The animal is carrying packs for its handler',4);
  }else{
   if(a.hp>0){
    if(w.harvest){
     const plan=cullPlan(g,pen,u);
     if(plan?.animal.id!==a.id||rawMeatSaturated(g,u.team)){resumeCare(w);return true;}
     // At capacity the birth tick must accept a real newborn first. No
     // speculative cull if nutrition, access or eligibility has changed.
     if(plan.replacement){
      if(w.progress>32)resumeCare(w);
      return true;
     }
    }
    slaughter(g,a);
   }
   if(!a.carcass){finish(g,u);return true;}
   const capacity=carryingCapacity(u,'food');
   const loaded=Object.values(u.itemCargo||{}).reduce((sum,amount)=>sum+amount,0);
   harvestAnimalMaterials(g,u,a.carcass,Math.max(0,capacity-loaded));
   const materials=Object.values(u.itemCargo||{}).reduce((sum,amount)=>sum+amount,0);
   const amount=Math.min(Math.max(0,capacity-materials),a.carcass.meat);
   a.carcass.meat-=amount;
   if(amount>0&&pen.penPolicy&&animalProcessingEnabled(g,u.team))u.rawHuntMeat=true;
   u.carry=amount;u.carryType='food';u.carryFood='meat';w.phase='deliver';
  }
  return true;
 }
 if(penNeedsWater(g,pen)&&herdWaterAtHand(g,pen)){w.phase='waterFetch';return true;}
 pasture.care=Math.min(1,pasture.care+dt*.012);w.progress+=dt;
 const dam=w.progress>=12&&pen.penPolicy!=='keep'&&!u.carry?milchIn(g,pen):undefined;if(dam)atAnimal(g,u,dam,dt,'Milking the '+(dam.species==='cattle'?'cow':dam.species==='sheep'?'ewe':dam.species));
 const demand=storedFeedPerSecond(g,pen);
 if(demand>0&&pasture.feed<Math.max(1,demand*60)){
  const lots=foodInventory(g.tribe(u.team));
  if(PLANT_FEED.some(kind=>lots[kind]>0)){w.phase='fetch';return true;}
  u.workReason='Herd feed needs grain, roots, berries or provisions';
 }
 if(w.progress>=30){
  w.progress=0;
  const carcass=g.state.livestock?.find(a=>a.pen===pen.id&&carcassAvailable(g,a)&&!g.state.units.some(h=>h.hp>0&&!h.husbandryWork?.paused&&h.husbandryWork?.animal===a.id));
  if(carcass?.carcass){const n=Math.min(carryingCapacity(u,'food'),carcass.carcass.meat);carcass.carcass.meat-=n;u.carry=n;u.carryType='food';u.carryFood='meat';w.phase='deliver';return true;}
  const animals=penAnimals(g,pen.id).filter(a=>insidePen(pen,a.x,a.z));let milk=0,room=carryingCapacity(u,'food');
  if(penNeedsBedding(g,pen)&&!Object.values(u.itemCargo||{}).some(n=>(n||0)>0)){w.phase='beddingFetch';w.progress=0;return true;}
  if(pen.penPolicy==='keep')return true;
  if(chooseHarvest(g,pen,u,w,animals))return true;
  if(animals.reduce((n,a)=>n+a.milk,0)<1)return true;
  for(const a of animals){const n=herdRules(a.species).milkPerSecond>0?Math.min(a.milk,room-milk):0;milk+=n;a.milk-=n;}
  if(milk>=1){u.carry=milk;u.carryType='food';u.carryFood='milk';w.phase='deliver';}
 }
 // Milk when they come home; then out to grass. Young are born wherever the dam is: until 2026-12-24 one dam near her time,
 // or one litre of milk, kept the whole herd in, and a herd of six dams always has one, so nobody ever saw animals graze.
 if(w.phase==='pen'&&w.progress>=3&&pasture.care>.2){
  const needed=milkingHour(g,pen)&&(g.state.livestock??[]).some(a=>a.pen===pen.id&&a.hp>0&&a.ledBy===undefined&&
    pen.penPolicy!=='keep'&&herdRules(a.species).milkCapacity>0&&a.milk>=herdRules(a.species).milkCapacity*.5);
  if(!needed)startGrazing(g,pen,u);
 }
 return true;
}
export function tickHusbandry(g:Game,dt:number) {
 const lossBefore=dt>0?snapshotPenAnimals(g):[],escaped=new Set<number>(),frozen=new Set<number>(),culled=new Set<number>();
 try{tickHusbandryInner(g,dt,escaped,frozen,culled);}finally{if(dt>0){reportPenLosses(g,culled.size?lossBefore.filter(e=>!culled.has(e.a.id)):lossBefore,escaped,frozen);if(Math.floor(g.state.time/5)!==Math.floor((g.state.time-dt)/5))announcePenWarnings(g);clearPenGround(g);}}
}
function tickHusbandryInner(g:Game,dt:number,escaped:Set<number>,frozen:Set<number>,culled:Set<number>) {
 reconcileDomestication(g);
 reconcilePenBedding(g);
 reconcilePenWater(g);
 if(dt<=0)return;
 if(g.state.raidWar===1)penFireExodus(g,escaped); // RAIDWAR: a burning pen's herd bolts instead of vanishing with it
 const livestock=g.state.livestock??[];
 // Transit is stepped once here, not by the home pen or its keepers. No remote
 // feed/water, breeding, milk or fleece accrues while an animal is on the road.
 for(const a of livestock)if(a.hp>0&&a.ledBy!==undefined){
  const leader=g.state.units.find(u=>u.id===a.ledBy&&u.hp>0&&!u.prisoner);
  if(!leader){delete a.ledBy;continue;}
  if(!leader.boat&&Math.hypot(a.x-leader.x,a.z-leader.z)>2)animalStep(g,a,leader,leader.x,leader.z,dt);
  a.hunger=Math.min(100,a.hunger+dt*.055);
  if(a.hunger>80)a.hp=Math.max(0,a.hp-dt*.08);
  if(g.state.survivalVersion===1){const before=a.thirstSeconds??0;a.thirstSeconds=before+dt;const exposure=Math.max(0,a.thirstSeconds-PEN_WATER_RULES.thirstGraceSeconds)-Math.max(0,before-PEN_WATER_RULES.thirstGraceSeconds);a.hp=Math.max(0,a.hp-exposure*a.maxHp/PEN_WATER_RULES.thirstFatalExposureSeconds);}
  if(a.hp<=0){delete a.ledBy;a.carcass={meat:CARCASS_MEAT[a.species]/2,diedAt:g.state.time};}
 }
 const activePens=new Set(livestock.filter(a=>a.hp>0).map(a=>a.pen));
 if(!livestock.length&&!g.state.buildings.some(b=>b.type==='pen'&&b.pasture&&(b.pasture.condition<1||b.pasture.care>0||b.grazing&&b.grazing.condition<1)))return;
 const handlers=new Set(g.state.units.filter(u=>u.hp>0).flatMap(u=>[...u.tamingWork&&!u.tamingWork.paused?[u.tamingWork.animal]:[],...u.husbandryWork?.animal!==undefined&&!u.husbandryWork.paused?[u.husbandryWork.animal]:[]]));
 for(const pen of g.state.buildings.filter(b=>b.type==='pen'&&g.finished(b)&&(activePens.has(b.id)||b.pasture&&(b.pasture.condition<1||b.pasture.care>0||b.grazing&&b.grazing.condition<1)))){
  if(Math.floor(g.state.time/5)!==Math.floor((g.state.time-dt)/5)){
   pen.penPolicy??='harvest';
   // A recovered, already penned animal no longer needs its old handler.
   for(const u of g.state.units){const w=u.tamingWork;if(w?.pen===pen.id&&w.paused&&livestock.some(a=>a.hp>0&&a.id===w.animal&&a.pen===pen.id&&insidePen(pen,a.x,a.z,.25))){noteDomesticationArrival(g,u);delete u.tamingWork;}}
   staffPen(g,pen);
  }
  const herd=penAnimals(g,pen.id),p=penPastureState(pen),reserved=penPlacesReserved(g,pen.id);let occupied=penPlacesOccupied(g,pen.id);
  p.care=Math.max(0,p.care-dt*PEN_RULES.careDecayPerAnimalSecond*Math.max(1,penCareDemand(herd))*usePenBedding(g,pen,dt));
  tickGrazing(g,pen,herd,handlers,dt);
  if(!herd.length&&p.condition>=1)continue;
  const r=penPastureReport(g,pen);
  const cold=herd.length&&g.isNight?.()?penColdAt(g,pen):undefined;
  const sheltered=!!cold&&cold.degrees<0&&penSheltered(g,pen);
  // A finite edible biomass pool, regenerated from usable land and climate.
  let biomass=Math.min(r.biomassCapacity,p.condition*r.biomassCapacity+r.regrowthPerSecond*dt);

  const salted=herdSalted(g,pen.team),fertileMales=new Set<number>(),fertileDams:{a:Livestock;arrived:boolean}[]=[];
  for(const a of herd){
   if(a.hp<=0)continue;
   const arrived=insidePen(pen,a.x,a.z),need=PEN_RULES.feedPerAnimalSecond*dt*herdRules(a.species).careMultiplier;
   const atGrass=!arrived&&!r.winter?grazeOutside(pen,a,need,g):0;
   const grazed=arrived&&!r.winter&&grassEater(a)?Math.min(need,biomass):atGrass;
   if(arrived)biomass-=grazed;
   p.grazedFood!+=grazed;
   const stored=arrived?Math.min(Math.max(0,need-grazed),p.feed):0;p.feed-=stored;p.feedConsumed!+=stored;
   const fedFraction=Math.min(1,(grazed+stored)/Math.max(1e-12,need)),fed=fedFraction>=1-1e-8;
   const dry=a.thirstSeconds??0,hydrated=drinkPenWater(g,pen,a,dt)||(atGrass>0&&hydratedAtGrass(a));
   if(!arrived&&pen.grazing?.animals.includes(a.id)&&(a.thirstSeconds??0)>dry)a.thirstSeconds=dry+dt*RANGE_RULES.greenThirst;
   a.hunger=Math.max(0,Math.min(100,a.hunger+dt*(fed?-.3:.055*(1-fedFraction))));
   const freezing=!!cold&&!(sheltered&&arrived)&&freezeAnimal(a,cold.degrees,dt);
   if(freezing&&a.hp<=0)frozen.add(a.id);
   if(a.hunger>80)a.hp=Math.max(0,a.hp-dt*.08);else if(!freezing&&fed&&hydrated&&p.care>.2)a.hp=Math.min(a.maxHp,a.hp+dt*.015);
   const adult=g.state.time-a.born>=herdMaturity(a.species,g.state);
   if(a.hp<=0){a.carcass={meat:CARCASS_MEAT[a.species]/2,diedAt:g.state.time};occupied-=herdRules(a.species).places;continue;}
   if(!handlers.has(a.id)&&arrived&&g.state.animalBehaviourVersion===1)penStep(g,a,pen,dt,(x,z)=>insidePen(pen,x,z,.15),herd,false);
   else if(!handlers.has(a.id)&&arrived){
    a.wanderT-=dt;if(a.wanderT<=0){a.wanderT=3+(a.id%5);a.facing+=1.4;}
    const x=a.x+Math.sin(a.facing)*dt*.35,z=a.z+Math.cos(a.facing)*dt*.35;
    if(insidePen(pen,x,z,.15)&&g.walkable(x,z)){a.x=x;a.z=z;a.y=g.height(x,z);}else a.facing+=Math.PI;
   }
   growFleece(a,dt,!freezing&&(arrived||atGrass>0)&&adult&&fed&&hydrated&&p.care>.2&&a.hunger<30);
   if((arrived||atGrass>0)&&!freezing&&adult&&a.hunger<30&&fed&&hydrated){
    if(a.sex==='male')fertileMales.add(a.id);else fertileDams.push({a,arrived});
   }
   a.scale=(a.adultScale??1)*(.6+.4*Math.min(1,(g.state.time-a.born)/herdMaturity(a.species,g.state)));
  }
  // Allocate every animal's real food and water before any conception. A dam
  // earlier in the herd must not use an unfed or thirsty sire's stale state.
  for(const {a,arrived} of fertileDams){
   if(a.hp<=0)continue;
    // Conception needs a mature local mate. A conceived dam does not need
    // the sire's continuing presence, or a keeper standing beside her.
    // Actual food, water and shelter remain necessary, and birth must fit.
    const male=a.pregnancy===0&&herd.some(m=>m.hp>0&&m.team===a.team&&m.species===a.species&&fertileMales.has(m.id)&&(arrived?insidePen(pen,m.x,m.z):pen.grazing?.animals.includes(m.id)&&Math.hypot(m.x-a.x,m.z-a.z)<9)&&g.state.time-m.born>=herdMaturity(m.species,g.state));
    const full=pen.penPolicy==='surplus'&&occupied===r.eligibleCapacity&&reserved===0&&['goat','sheep','pig'].includes(a.species);
    const term=herdGestation(a.species,g.state);
    if(a.pregnancy>0||male)a.pregnancy=Math.min(term,a.pregnancy+dt*salted);
    if(full&&arrived&&a.pregnancy>=term&&herdsHaveRoom(g.state,pen.team)){
     const keeper=g.state.units.find(u=>u.team===pen.team&&u.hp>0&&!u.prisoner&&!u.emergency&&u.order==='hold'&&
      u.husbandryWork?.pen===pen.id&&u.husbandryWork.harvest==='slaughter'&&!u.husbandryWork.paused&&
      u.husbandryWork.phase==='pen'&&u.husbandryWork.progress>=30);
     const target=keeper&&cullPlan(g,pen,keeper)?.animal;
     if(keeper&&target&&target.id===keeper.husbandryWork!.animal&&target.species===a.species&&
       Math.hypot(keeper.x-target.x,keeper.z-target.z)<=2.4&&!rawMeatSaturated(g,pen.team)){
      slaughter(g,target);culled.add(target.id);occupied--;
     }
    }
    if(a.pregnancy>=herdGestation(a.species,g.state)&&occupied+reserved+herdRules(a.species).places<=r.eligibleCapacity&&herdsHaveRoom(g.state,pen.team)){
     a.pregnancy=0;a.lactatingUntil=g.state.time+HERD.lactation*yearScaleOf(g.state);
     // Birth inherits biology, not the dam's paid equipment, consumption or task state.
     const id=g.id();if(!arrived)pen.grazing?.animals.push(id); // born at grass, and stays with the herd
     livestock.push({id,species:a.species,team:a.team,pen:pen.id,
      x:a.x,y:a.y,z:a.z,facing:a.facing,vx:0,vz:0,wanderT:0,fly:0,
      sex:id%2?'female':'male',born:g.state.time,tamedAt:g.state.time,
      milk:0,pregnancy:0,lactatingUntil:0,hp:a.maxHp,maxHp:a.maxHp,hunger:5,thirstSeconds:0,
      foodConsumed:0,waterConsumedLiters:0,adultScale:a.adultScale??1,scale:(a.adultScale??1)*.6,
      ...(a.species==='sheep'?{fleece:newFleece()}: {})});occupied+=herdRules(a.species).places;
     if(a.team===0)g.banner(a.species==='pig'?'A piglet was born':a.species==='camel'||a.species==='cattle'||a.species==='ox'?'A calf was born':a.species==='horse'||a.species==='donkey'?'A foal was born':a.species==='sheep'?'A lamb was born':'A kid was born',4);
    }
    if(p.care>.2&&herdRules(a.species).milkPerSecond>0&&(a.lactatingUntil||0)>g.state.time)a.milk=Math.min(herdRules(a.species).milkCapacity,a.milk+dt*salted*herdRules(a.species).milkPerSecond);
  }
  p.condition=r.biomassCapacity?Math.max(0,Math.min(1,biomass/r.biomassCapacity)):0;
 }
 // A destroyed/abandoned pen releases actual surviving animals, with identity intact.
 for(const a of livestock){
  if(a.hp>0&&a.ledBy===undefined&&!penAt(g,a.pen,a.team)){
   if(!g.state.wildlife.some(c=>c.id===a.id))g.state.wildlife.push({id:a.id,species:(wildKind(a.species) as typeof a.species),...(a.fleece?{fleece:{...a.fleece}}:{}),x:a.x,y:a.y,z:a.z,facing:a.facing,vx:0,vz:0,wanderT:0,hp:a.hp,maxHp:a.maxHp,fly:0,scale:a.scale,grazing:{x:a.x,z:a.z}});
   a.hp=0;a.carcass=undefined;escaped.add(a.id);
  }
 }
 if(g.state.livestock)g.state.livestock=livestock.filter(a=>a.hp>0||carcassAvailable(g,a));
}
