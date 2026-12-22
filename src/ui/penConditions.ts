import type {Game} from '../game/sim';
import type {Building,Livestock} from '../game/types';
import {herdMaturity,herdRules} from '../game/animalSpecies';
import {penPlacesOccupied,penPlacesReserved} from '../game/husbandry';
import {PEN_WATER_RULES,penWaterReport} from '../game/penWater';
import {PEN_BEDDING_RULES,penBeddingReport} from '../game/penBedding';
import {penPastureReport} from '../game/penPasture';
import {penNutritionReport,STABLE_SHELTER_RADIUS} from '../game/penNutrition';
import {grazingReport} from '../game/grazing';
import {foodInventory} from '../game/pantry';

type Tone='ok'|'low'|'urgent'|'idle';
export type PenMeter={label:string;fill:number;value:string;tone:Tone;detail:string;fix:string};
const fraction=(units:number,capacity:number)=>capacity>0?Math.max(0,Math.min(1,units/capacity)):0;
const amount=(n:number)=>n>0&&n<1?n.toFixed(1):String(Math.floor(n));

/** Four physical readings. Carrying water or straw never counts it as delivered. */
export function penConditions(g:Game,pen:Building,animals:Livestock[]){
 const water=penWaterReport(g,pen),bedding=penBeddingReport(g,pen);
 const pasture=penPastureReport(g,pen),grazing=grazingReport(g,pen),nutrition=penNutritionReport(g,pen);
 const occupied=penPlacesOccupied(g,pen.id),reserved=penPlacesReserved(g,pen.id);
 const capacity=pasture.eligibleCapacity,free=capacity-occupied-reserved;
 const tribe=g.tribe(pen.team),stock=foodInventory(tribe);
 const hasFeed=stock.grain+stock.tubers+stock.pulses+stock.berries+stock.provisions>0;
 const active=animals.length>0,grass=pen.pasture?.condition??1;
 const fedByHand=nutrition.feedPerMinute>0,lowFeed=fedByHand&&nutrition.feed<Math.max(1,nutrition.feedPerMinute);
 const hungry=animals.filter(a=>a.hunger>=30).length;
 const dry=water.enabled&&active&&water.liters===0;
 const lowWater=water.enabled&&active&&water.seconds<PEN_WATER_RULES.refillBelowSeconds;
 const lowBed=bedding.capacity>0&&bedding.units<bedding.capacity*PEN_BEDDING_RULES.refillFraction;
 const needsKeeper=active&&pasture.keepers<pasture.keepersNeeded;
 const waterFix=water.inTransit?'Water on the way':!(tribe.survival?.waterLiters??0)?'Refill village water':needsKeeper?'Assign a keeper for water':'Keeper refills the trough';
 const feedFix=!hasFeed?'Store grain, roots or berries':needsKeeper?'Assign a keeper for feed':'Keeper brings plant feed';
 const bedFix=bedding.inTransit?'Straw on the way':!tribe.items?.straw?'Thresh sheaves for straw':needsKeeper?'Assign a keeper for straw':'Keeper lays straw';
 const adults=animals.filter(a=>g.state.time-a.born>=herdMaturity(a.species,g.state));
 const pairs=adults.filter(a=>a.sex==='female'&&adults.some(m=>m.sex==='male'&&m.species===a.species));
 const birthBlocked=pairs.length>0&&pairs.every(a=>herdRules(a.species).places>free);
 const meters:PenMeter[]=[
  {label:'Food',fill:fedByHand?fraction(nutrition.feed,pasture.feedCapacity):grass,
   value:fedByHand?amount(nutrition.feed)+' feed':Math.round(grass*100)+'% grass',
   tone:!active?'idle':hungry||lowFeed&&nutrition.feed===0?'urgent':lowFeed?'low':'ok',
   detail:Math.round(grass*100)+'% grass · '+nutrition.feed.toFixed(1)+' stored · '+nutrition.feedPerMinute.toFixed(1)+' feed/min',
   fix:fedByHand?feedFix:'Grazers eat grass. Store plant food for winter.'},
  {label:'Water',fill:water.enabled?fraction(water.liters,water.capacity):0,
   value:water.enabled?amount(water.liters)+' L':'Off',tone:!active||!water.enabled?'idle':dry?'urgent':lowWater||water.thirsty?'low':'ok',
   detail:water.enabled?'Drinking water '+water.liters.toFixed(1)+' / '+water.capacity+' L'+(water.inTransit?' · '+water.inTransit.toFixed(1)+' L carried':''):'Water needs are off in this world',
   fix:water.enabled?waterFix:''},
  {label:'Bedding',fill:fraction(bedding.units,bedding.capacity),value:!bedding.units&&nutrition.sheltered?'Stable':amount(bedding.units)+' straw',
   tone:!active?'idle':nutrition.cold?'urgent':lowBed&&!nutrition.sheltered?'low':'ok',
   detail:'Bedding '+bedding.units.toFixed(1)+' / '+bedding.capacity+' straw'+(bedding.inTransit?' · '+bedding.inTransit.toFixed(1)+' carried':'')+' · '+nutrition.degrees+'°C',
   fix:bedFix+' or build a stable within '+STABLE_SHELTER_RADIUS+' m'},
  {label:'Space',fill:fraction(Math.max(0,free),capacity),value:free<0?-free+' over':free+' free',
   tone:free<0?'urgent':!free||birthBlocked?'low':'ok',
   detail:occupied+' used · '+reserved+' reserved · '+capacity+' places'+(capacity<pasture.housingCapacity?' · wet or steep ground':''),
   fix:'Expand on dry ground or build a second pen'}
 ];
 const urgent=meters.find(m=>m.tone==='urgent');
 const issue=urgent?(urgent.label==='Bedding'?nutrition.cold+' cold · ':urgent.label==='Water'?'Dry trough · ':urgent.label==='Food'?'Low feed · ':'')+urgent.fix:
  needsKeeper?(pasture.keepers?'Add another keeper':'Assign a keeper'):
  lowWater?waterFix:lowFeed?feedFix:birthBlocked?'Expand for newborns':lowBed&&!nutrition.sheltered?bedFix:'';
 const next=!active?'Choose an animal to catch':issue?issue:
  !pairs.length?(adults.length?'Find a male and female of the same species':'Wait for the young to mature'):
  (pen.pasture?.care??0)<=.2?'Keeper tending the herd':grazing.reason;
 return {water,bedding,pasture,grazing,nutrition,occupied,reserved,capacity,free,meters,issue,next};
}
