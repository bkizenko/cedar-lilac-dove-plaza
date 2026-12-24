/** What an upgrade is worth, in one plain line taken from the same rules the game runs on. */
import type {Building} from './types';
import {buildingHousingPlaces,ERA_UPGRADE_RULES,homeStoreys} from './buildingFabric';
import {housingShelterBonus,rebuiltTimes} from './homeFloors';
import {buildingFoodRoom} from './storeRoom';
import {tierSlots} from './buildingTraits';
import {productionSlots} from './production';
import {STRUCTURE_RULES,storeysOf} from './forces/buildings';
export type Upgrade='rebuild'|'extend'|'raise'|'face';
const once=(b:Building,mode:Upgrade):Building=>{
 if(mode==='face')return{...b,faced:true};
 if(mode==='raise')return{...b,storeys:storeysOf(b)+1};
 const f=b.fabric??{version:1 as const,built:{era:0,wealth:0},baseMaxHp:b.maxHp,upgrades:[]},rect={x:b.x,z:b.z,w:b.w,d:b.d};
 const next:Building={...b,fabric:{...f,upgrades:[...f.upgrades,{version:1,type:b.type,targetEra:1,original:rect,target:rect,mode,paidBy:b.team,materials:{wood:0,stone:0,plantFibre:0},workSeconds:0,completedAt:0,makerId:0}]}};
 if(b.type==='house'&&b.storeys!==undefined&&mode==='rebuild')next.storeys=homeStoreys(b)+1;
 return next;
};
/** Short gains, best first: "+6 beds, warmer, slower to burn, 15% stronger". `scale`: a longer year keeps more food (yearScaleOf). */
export function upgradeWorth(b:Building,mode:Upgrade,scale=1):string{
 const n=once(b,mode),out:string[]=[],beds=buildingHousingPlaces(n)-buildingHousingPlaces(b),food=Math.floor((buildingFoodRoom(n)-buildingFoodRoom(b))*scale);
 if(beds>0)out.push(`+${beds} beds`);
 const work=tierSlots(n)-tierSlots(b);if(work>0&&productionSlots(b)>0)out.push(`+${work} work place${work>1?'s':''}`,mode==='extend'?'quicker work':'more stairs');
 if(food>0)out.push(`room for ${food} more food`,'more room for goods');
 if(housingShelterBonus(n)>housingShelterBonus(b))out.push('warmer');
 if(mode==='face')out.push('will not burn');else if(mode==='rebuild'&&!rebuiltTimes(b)&&!b.faced)out.push('slower to burn');
 if(mode==='face')out.push('25% stronger');else if(mode!=='raise')out.push(`${Math.round(ERA_UPGRADE_RULES.durabilityFraction*100)}% stronger`);
 if(mode==='face'&&(b.type==='house'||b.type==='warehouse'))out.push(`can stand ${STRUCTURE_RULES.maxStoreys.dressedStone} floors`);
 if(mode==='raise'&&(b.type==='watchtower'||b.type==='keep'))out.push('stands taller');
 return out.join(', ');
}
