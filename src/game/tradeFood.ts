import type {Game} from './sim';
import type {SupplyDrop} from './campAnchor';
import type {Unit,FoodKind,ResKind} from './types';
import {FOOD_KINDS,foodInventory,takeFoodLot,receiveFood} from './pantry';
/** Refines the existing carry facade, exactly like pantry foodLots. Never extra goods. */
export type CarriedFoodLots=Partial<Record<FoodKind,number>>;
export const TRADE_FOOD_RULES={maximumUnits:200,tolerance:1e-7} as const;
// Escrow is a stock ledger. Its aggregate follows the persisted trade quantity bound,
// while a physical carrier or boat hold still validates against maximumUnits.
export const LAND_FOOD_ESCROW_LIMIT=1e9;
const sum=(v:CarriedFoodLots)=>FOOD_KINDS.reduce((n,k)=>n+(v[k]||0),0);
export function validFoodLots(v:unknown,amount:number,maximum:number=TRADE_FOOD_RULES.maximumUnits){
 if(!v||typeof v!=='object'||Array.isArray(v)||!Number.isFinite(amount)||amount<0||amount>maximum)return false;
 const lots=v as CarriedFoodLots;if(Object.keys(lots).some(k=>!FOOD_KINDS.includes(k as FoodKind)||typeof lots[k as FoodKind]!=='number'||!Number.isFinite(lots[k as FoodKind])||lots[k as FoodKind]!<=0))return false;
 return Math.abs(sum(lots)-amount)<=TRADE_FOOD_RULES.tolerance;
}
export function validCarriedFood(u:Unit){return u.carryFoodLots===undefined||u.carryType==='food'&&u.carry>0&&validFoodLots(u.carryFoodLots,u.carry)&&(u.carryFood===undefined||Object.keys(u.carryFoodLots).length===1&&(u.carryFoodLots[u.carryFood]||0)>0);}
/** Hands that were emptied somewhere may keep the list of what was in them, and one such list made the whole save unreadable. What is in the hands counts: the list follows it or goes. */
export function mendCarriedFood(u:Unit):boolean{
 if(!u||u.carryFoodLots===undefined||validCarriedFood(u))return false;
 const lots=u.carryFoodLots,food=u.carryType==='food'&&u.carry>0;delete u.carryFoodLots;if(!food){if(!(u.carry>0))delete u.carryFood;return true;}
 const good:CarriedFoodLots={};for(const k of FOOD_KINDS){const n=(lots as CarriedFoodLots|null)?.[k];if(typeof n==='number'&&Number.isFinite(n)&&n>0)good[k]=n;}
 const all=sum(good);if(all>0&&u.carry<=TRADE_FOOD_RULES.maximumUnits){const f=u.carry/all;for(const k of Object.keys(good) as FoodKind[])good[k]!*=f;u.carryFoodLots=good;const kinds=Object.keys(good) as FoodKind[];u.carryFood=kinds.length===1?kinds[0]:undefined;if(!validCarriedFood(u))delete u.carryFoodLots;}
 return true;
}
export function planFoodWithdrawal(g:Game,team:number,amount:number,/** this first */dish?:FoodKind):CarriedFoodLots|null{
 return planFoodLots(g,team,amount,TRADE_FOOD_RULES.maximumUnits,dish);
}
export function planLandFoodEscrow(g:Game,team:number,amount:number,dish?:FoodKind):CarriedFoodLots|null{
 return planFoodLots(g,team,amount,LAND_FOOD_ESCROW_LIMIT,dish);
}
function planFoodLots(g:Game,team:number,amount:number,maximum:number,dish?:FoodKind):CarriedFoodLots|null{
 if(!Number.isFinite(amount)||amount<=0||amount>maximum)return null;
 const stock=foodInventory(g.tribe(team)),lots:CarriedFoodLots={};let need=amount;
 for(const k of dish?[dish,...FOOD_KINDS.filter(k=>k!==dish)]:FOOD_KINDS){const n=Math.min(stock[k],need);if(n>0){lots[k]=n;need-=n;}if(need<1e-9)break;}
 return need<=1e-9?lots:null;
}
/** Preflight every kind before making one synchronous exact withdrawal. */
export function commitFoodWithdrawal(g:Game,team:number,lots:CarriedFoodLots,maximum:number=TRADE_FOOD_RULES.maximumUnits){
 const amount=sum(lots);if(!validFoodLots(lots,amount,maximum))return false;const stock=foodInventory(g.tribe(team));
 if(FOOD_KINDS.some(k=>(lots[k]||0)>stock[k]+1e-9))return false;
 for(const k of FOOD_KINDS)if(lots[k])takeFoodLot(g,team,k,lots[k]!);return true;
}
export function receiveFoodLots(g:Game,team:number,lots:CarriedFoodLots){for(const k of FOOD_KINDS)if(lots[k])receiveFood(g,team,lots[k]!,k);}
export function setCarriedFood(u:Unit,lots:CarriedFoodLots){u.carryFoodLots={...lots};u.carry=sum(lots);u.carryType='food';const kinds=FOOD_KINDS.filter(k=>(lots[k]||0)>0);u.carryFood=kinds.length===1?kinds[0]:undefined;}
export function carriedFoodLots(u:Unit):CarriedFoodLots{return u.carryFoodLots?{...u.carryFoodLots}:u.carryType==='food'&&u.carry>0?{[u.carryFood||'provisions']:u.carry}:{};}
/** Existing absent metadata stays a legacy single-kind load. Partial consumers
 * preserve the exact remainder; no nourishment is converted into physical units. */
export function withdrawCarriedFood(u:Unit,amount:number,kind?:FoodKind):CarriedFoodLots|null{
 if(u.carryType!=='food'||!Number.isFinite(amount)||amount<0||amount>u.carry+1e-9||!validCarriedFood(u))return null;
 const remainder=carriedFoodLots(u),taken:CarriedFoodLots={};let need=amount;
 for(const k of FOOD_KINDS){if(kind!==undefined&&k!==kind)continue;const n=Math.min(remainder[k]||0,need);if(n>0){taken[k]=n;remainder[k]!-=n;if(remainder[k]!<1e-9)delete remainder[k];need-=n;}if(need<1e-9)break;}
 if(need>1e-8)return null;
 const typed=u.carryFoodLots!==undefined;u.carry=Math.max(0,u.carry-amount);
 if(u.carry<1e-9){u.carry=0;u.carryType=null;delete u.carryFood;delete u.carryFoodLots;}
 else if(typed)setCarriedFood(u,remainder);
 return taken;
}
/** Normal full delivery seam keeps the scalar until the caller records delivery/clears it. */
export function receiveCarriedFood(g:Game,team:number,u:Unit,drop?:SupplyDrop){
 // The carrier can reach the store from the neighboring town's side of a boundary.
 const local=team===u.team&&!u.trade&&!u.tributeJourney&&!u.expedition&&!u.caravanRoute&&!u.coastalVoyageId;
 for(const [kind,amount] of Object.entries(carriedFoodLots(u)))if(amount)receiveFood(g,team,amount,kind as FoodKind,'receipt',local?(drop??u):undefined);
 delete u.carryFoodLots;
}

/** Trade cargo uses physical lots rather than the scalar construction spend facade. */
export function planTradeResource(g:Game,team:number,kind:ResKind,amount:number):CarriedFoodLots|null{
 if(!Number.isFinite(amount)||amount<=0||g.tribe(team)[kind]<amount)return null;
 return kind==='food'?planFoodWithdrawal(g,team,amount):{};
}
export function commitTradeResource(g:Game,team:number,kind:ResKind,amount:number,lots:CarriedFoodLots){
 if(kind==='food')return commitFoodWithdrawal(g,team,lots);
 if(g.tribe(team)[kind]<amount)return false;g.spend(team,{[kind]:amount});return true;
}
export function withdrawTradeResource(g:Game,team:number,kind:ResKind,amount:number):CarriedFoodLots|null{
 const lots=planTradeResource(g,team,kind,amount);
 return lots&&commitTradeResource(g,team,kind,amount,lots)?lots:null;
}
export function setTradeResource(u:Unit,kind:ResKind,amount:number,lots:CarriedFoodLots){
 delete u.carryFoodLots;delete u.carryFood;
 if(kind==='food')setCarriedFood(u,lots);else{u.carryType=kind;u.carry=amount;}
}
