import type {Game} from './sim';
import type {Building,CritterKind,Livestock} from './types';
import {herdRules} from './animalSpecies';
import {insidePen,PEN_RULES} from './penGeometry';
import {calendar} from './settlement';
import {localAirTemperature} from './survivalNeeds';
import {CARCASS_MEAT,CARCASS_HIDES,carcassBones} from './hunting';

/** The shared hunting tables also bound carcasses in old and new saves. */
export function slaughterYield(species:string){
 const kind=species as CritterKind;
 return {meat:CARCASS_MEAT[kind]??0,hides:CARCASS_HIDES[kind]??0,bones:carcassBones(kind)};
}
export const needsPlantFeed=(species:string)=>species==='pig'||species==='boar';
/** Supply for animals that can actually reach this trough. Pasture never feeds pigs. */
export function storedFeedPerSecond(g:Game,pen:Building){
 const all=calendar(g).phase===3||(pen.pasture?.condition??1)<.2;
 let demand=0;
 for(const a of g.state.livestock??[]){
  if(a.pen!==pen.id||a.hp<=0||a.ledBy!==undefined||(!all&&!needsPlantFeed(a.species))||!insidePen(pen,a.x,a.z))continue;
  demand+=herdRules(a.species).careMultiplier*PEN_RULES.feedPerAnimalSecond;
 }
 return demand;
}

// Tunable game thresholds. Night and temperature follow the village weather display,
// including the local biome. Straw is laid and depleted by the existing bedding ledger.
const freezeBelow:Partial<Record<CritterKind,number>>={pig:0,boar:0,donkey:-2,camel:-6,goat:-5,cattle:-8,ox:-8,horse:-10,sheep:-12};
export const STABLE_SHELTER_RADIUS=18;
export function penColdAt(g:Game,pen:Building){
 const night=g.isNight?.()??false;
 const degrees=typeof g.clockState==='function'?Math.round(localAirTemperature(g,pen.x,pen.z)):10;
 return {night,degrees};
}
export function penSheltered(g:Game,pen:Building){
 return (pen.penBedding?.units??0)>0||g.state.buildings.some(b=>b.team===pen.team&&b.type==='stables'&&b.hp>0&&
  Math.hypot(b.x-pen.x,b.z-pen.z)<=STABLE_SHELTER_RADIUS&&g.finished(b));
}
const freezePoint=(species:string)=>freezeBelow[species as CritterKind]??-5;
export const coldRisk=(species:string,degrees:number)=>degrees<freezePoint(species);
/** Severe exposure takes several cold nights. No added timers or save migration. */
export function freezeAnimal(a:Livestock,degrees:number,dt:number){
 const depth=freezePoint(a.species)-degrees;
 if(depth<=0||a.hp<=0)return false;
 a.hp=Math.max(0,a.hp-dt*a.maxHp*Math.min(.006,.001+depth*.0003));
 return true;
}
export function penNutritionReport(g:Game,pen:Building){
 const {night,degrees}=penColdAt(g,pen),sheltered=penSheltered(g,pen);
 let cold=0,pigs=0;
 for(const a of g.state.livestock??[]){
  if(a.pen!==pen.id||a.hp<=0||a.ledBy!==undefined)continue;
  if(needsPlantFeed(a.species))pigs++;
  if(night&&coldRisk(a.species,degrees)&&!(sheltered&&insidePen(pen,a.x,a.z)))cold++;
 }
 return {night,degrees,cold,sheltered,pigs,feedPerMinute:storedFeedPerSecond(g,pen)*60,feed:pen.pasture?.feed??0};
}
