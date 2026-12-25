import {isWorkToolId,WORK_TOOLS} from './workTools';
import {FARM_TOOLS,DRAFT_TRACTION_RULES} from './farmTools';
import {HAULAGE} from './haulage';
import {GARMENT_WARMTH} from './production';
import type {Equipment} from './equipmentOrders';

const rate=(n:number)=>'+'+Math.round((n-1)*100)+'%';
export function equipmentBenefit(k:Equipment){
 switch(k){
  case 'spear':return 'Hunt · defend';
  case 'bow':return 'Hunt at range';
  case 'arrows':return 'For bowmen and towers';
  case 'shield':return 'Stops arrows and blows';
  case 'blade':return 'Close combat';
  case 'cart':case 'sled':return HAULAGE[k].capacity+'× carrying capacity';
  case 'canoe':return 'Cross water';
  case 'woodenArd':return 'Up to '+rate(DRAFT_TRACTION_RULES.maximumMultiplier)+' ploughing with draft animal';
  default:{
   const t=FARM_TOOLS[k];
   return rate(t.cultivation)+' cultivation · '+rate(t.harvest)+' harvest speed';
  }
 }
}
/** Multipliers describe active work at full condition. Travel and yields are separate. */
export function craftBenefit(outputs:object){
 for(const id of Object.keys(outputs)){
  if(isWorkToolId(id)){
   const t=WORK_TOOLS[id];
   const task=t.cls==='axe'?'woodcutting':t.cls==='pickaxe'?'mining':'fishing';
   return rate(t.speed)+' '+task+' speed'+(t.extraCatch?' · '+Math.round(t.extraCatch*100)+'% double catch':'');
  }
  if(Object.hasOwn(GARMENT_WARMTH,id))return '+'+GARMENT_WARMTH[id as keyof typeof GARMENT_WARMTH]+'°C warmth';
  if(id==='ironBlade')return '22% stronger sword edge';
  if(id==='greenware')return 'Next · Dry the pots';
  if(id==='dryWare')return 'Next · Fire at a hearth or kiln';
  if(id==='pottery')return 'Water, milk, cheese, beer, wine & olive oil';
 }
 return '';
}
