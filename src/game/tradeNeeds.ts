import {CROP_ITEMS,CROPS,isCropItem,type CropItem} from './eras/society/crops';
import {edge} from './eras/society/living';
import {cropKnown,cropWant} from './eras/society/tastes';
import {innOften,mintedTrade} from './ages/serving';
import {coinFaith,coinPassed,fairDues,fairNow,gatesShut} from './eras/shared/state';
import {wealthTeam} from './wealth/state';
import {pursuedAmount} from './strategy/state';
import {soughtAmount} from './strategy/sought';
import {roadJoins} from './routeWear';
import {LAND_FOOD_ESCROW_LIMIT,TRADE_FOOD_RULES,planLandFoodEscrow,planFoodWithdrawal,commitFoodWithdrawal,receiveFoodLots,receiveCarriedFood,setCarriedFood,carriedFoodLots,validFoodLots,type CarriedFoodLots} from './tradeFood';
import {containerCarryBonus} from './containers';
import {packCapacityMultiplier} from './packAnimalState';
import {age6TradeOn} from './ladder/age6';
import type {Game} from './sim';
import type {FoodKind,GameState,Livestock,ResKind,Unit} from './types';
import {knownSettlementSite,rememberedSettlementSite,localSettlementHall} from './barter';
import {tradeIntelAdvice} from './tradeIntel';
import {TRADE_PRICING} from './tradePricing';
import {craftReputation,mastersEdge} from './craftReputation';
import {isWorkToolId,WORK_TOOLS,WORK_TOOL_IDS,type WorkToolId} from './workTools';
import {rivalTradeReserve} from './rivalTrade';
import {carryingCapacity} from './haulage';
import {equipCaravan} from './caravans';
import {isRivalTeam} from './factions';
import {isDependent} from './settlement';
import {hasTaskCommitment} from './workCommitments';
import {receiveFood,FOOD_KINDS} from './pantry';
import {supplyDrops,supplyApproach,supplyReached} from './campAnchor';
import {penHousingCapacity} from './penGeometry';
import type {ItemKind} from './production';
import {villagePersonality} from './villagePersonality';
import {holdsTinLode} from './bronze';
import {tinFall} from './eras/iron/index';
import {holdsLode} from './ladder/ladderA';
import {saltHeld,saltNeed,spendSalt} from './ladder/saltUses';
import {GOLD_RULES} from './ladder/tinLode';
import {INDUSTRY_RULES} from './ladder/industry';
import {ELECTRIC_RULES} from './ladder/electric';
import {FUTURE_GOODS,FUTURE_GOOD_KINDS,futureGoodUsable,futureReserve,isFutureGood,type FutureGood} from './eras/goods';
import {shutOff} from './eras/electric/tap';

import {shareAmongShips,takeBack,chooseWay,closeWaterTrade,crewFor,joinedByLand,readyTrip,tickWaterTrade,validWaterTrip,waterTradeAI,type WaterTrip} from './tradeByWater';
import {VOYAGES_MOST,holdOf,loadOf} from './shipHold';
import {portScale,portsEase} from './sea/harbour';
import {bargains,forgetSheet,leavesUs,mayGive,type Bargain,type Side} from './commerce/worth';
import {bondOf,dealKept,faithBroken,routesOf,tickTies} from './commerce/ties';

/**
 * TRADE-NEEDS / G15. Societies propose trades from what they actually lack and actually hold.
 * Nothing is created: an accepted offer moves both sides' goods into escrow (a reservation),
 * living carriers load them at a real cache, walk (with escorts scaled to observed risk and trust),
 * meet at the partner's real hall, are paid from the partner's escrow and carry the payment home.
 * Receipts record load / payment / delivery / loss. Declined offers cool down and change.
 */
export type GoodCategory='resource'|'weapon'|'armor'|'tool'|'artifact'|'clothing'|'animal'|'currency';
export type GoodKind=ResKind|WorkToolId|CropItem|'mercury'|'cotton'|'guano'|'spears'|'bows'|'blades'|'paddedArmor'|'cordage'|'basket'|'pottery'|'cloth'|'leather'|'skinClothes'|'hideCoat'|'woolCloth'|'woolCoat'|'coins'|'oliveOil'|'wine'|'goat'|'tinOre'|'tin'|'bronze'|'saltLoaf'|'lead'|'silver'|'gold'|'pitch'|'heavyRope'|'sailcloth'|'saltpetre'|'sulphur'|'blueCloth'|'purpleCloth'|'marbleSlab'|'broadcloth'|'glassPane'|'ink'|'coal'|'coke'|'pigIron'|'copperWire'|'dynamo'|'arcLamp'|'telegraphSet'|'flint'|FutureGood;
type Good={cat:GoodCategory;worth:number;lot:number;maxLot:number;perCarrier:number};
const WORK_TOOL_TRADE=Object.fromEntries(WORK_TOOL_IDS.map(id=>{const spec=WORK_TOOLS[id];const worth=id==='fishingNet'?12:({bone:3,stone:5,flint:6,copper:10,bronze:12,iron:14}[spec.tier]);return [id,{cat:'tool',worth,lot:1,maxLot:6,perCarrier:4}];})) as Record<WorkToolId,Good>;
export const TRADE_GOODS:Record<GoodKind,Good>={
 food:{cat:'resource',worth:TRADE_PRICING.worth.food,lot:8,maxLot:36,perCarrier:0},wood:{cat:'resource',worth:TRADE_PRICING.worth.wood,lot:8,maxLot:36,perCarrier:0},stone:{cat:'resource',worth:TRADE_PRICING.worth.stone,lot:8,maxLot:36,perCarrier:0},
 copper:{cat:'resource',worth:TRADE_PRICING.worth.copper,lot:2,maxLot:24,perCarrier:0},iron:{cat:'resource',worth:TRADE_PRICING.worth.iron,lot:2,maxLot:24,perCarrier:0},
 spears:{cat:'weapon',worth:3,lot:2,maxLot:8,perCarrier:8},bows:{cat:'weapon',worth:4,lot:2,maxLot:6,perCarrier:6},blades:{cat:'weapon',worth:7,lot:1,maxLot:4,perCarrier:4},
 paddedArmor:{cat:'armor',worth:5,lot:1,maxLot:4,perCarrier:4},cordage:{cat:'tool',worth:1.5,lot:4,maxLot:16,perCarrier:40},basket:{cat:'tool',worth:1.5,lot:2,maxLot:8,perCarrier:16},
 pottery:{cat:'artifact',worth:2.5,lot:2,maxLot:8,perCarrier:12},cloth:{cat:'artifact',worth:3,lot:2,maxLot:8,perCarrier:24},
 leather:{cat:'tool',worth:3,lot:2,maxLot:8,perCarrier:20},skinClothes:{cat:'clothing',worth:4,lot:1,maxLot:6,perCarrier:12},hideCoat:{cat:'clothing',worth:6,lot:1,maxLot:4,perCarrier:8},woolCloth:{cat:'artifact',worth:4,lot:2,maxLot:8,perCarrier:24},woolCoat:{cat:'clothing',worth:7,lot:1,maxLot:4,perCarrier:8},coins:{cat:'currency',worth:TRADE_PRICING.worth.copper/6,lot:8,maxLot:36,perCarrier:36},oliveOil:{cat:'artifact',worth:3,lot:2,maxLot:12,perCarrier:12},wine:{cat:'artifact',worth:3.5,lot:2,maxLot:12,perCarrier:12},goat:{cat:'animal',worth:14,lot:1,maxLot:2,perCarrier:1},
 tinOre:{cat:'artifact',worth:3.2,lot:2,maxLot:12,perCarrier:12},tin:{cat:'artifact',worth:8,lot:1,maxLot:8,perCarrier:8},bronze:{cat:'artifact',worth:7,lot:1,maxLot:8,perCarrier:8},
 saltLoaf:{cat:'artifact',worth:2.8,lot:2,maxLot:12,perCarrier:20},lead:{cat:'artifact',worth:3.5,lot:2,maxLot:10,perCarrier:10},silver:{cat:'artifact',worth:21,lot:1,maxLot:4,perCarrier:20},gold:{cat:'artifact',worth:GOLD_RULES.worth,lot:1,maxLot:4,perCarrier:20},
 pitch:{cat:'artifact',worth:3.4,lot:2,maxLot:12,perCarrier:12},heavyRope:{cat:'artifact',worth:5,lot:1,maxLot:8,perCarrier:8},sailcloth:{cat:'artifact',worth:6,lot:1,maxLot:8,perCarrier:8},saltpetre:{cat:'artifact',worth:5.5,lot:2,maxLot:12,perCarrier:12},sulphur:{cat:'artifact',worth:6.5,lot:1,maxLot:6,perCarrier:6},
 blueCloth:{cat:'artifact',worth:4.5,lot:1,maxLot:10,perCarrier:24},purpleCloth:{cat:'artifact',worth:16,lot:1,maxLot:4,perCarrier:16},marbleSlab:{cat:'artifact',worth:9,lot:1,maxLot:6,perCarrier:6},broadcloth:{cat:'artifact',worth:7,lot:1,maxLot:8,perCarrier:20},glassPane:{cat:'artifact',worth:10,lot:1,maxLot:6,perCarrier:6},ink:{cat:'artifact',worth:6,lot:1,maxLot:6,perCarrier:12},
 coal:{cat:'artifact',worth:2.2,lot:4,maxLot:16,perCarrier:16},coke:{cat:'artifact',worth:3.8,lot:2,maxLot:12,perCarrier:12},pigIron:{cat:'artifact',worth:6,lot:2,maxLot:10,perCarrier:10},
 copperWire:{cat:'artifact',worth:2.4,lot:4,maxLot:24,perCarrier:24},dynamo:{cat:'artifact',worth:30,lot:1,maxLot:2,perCarrier:2},arcLamp:{cat:'artifact',worth:9,lot:1,maxLot:6,perCarrier:6},telegraphSet:{cat:'artifact',worth:14,lot:1,maxLot:3,perCarrier:3},
 flint:{cat:'artifact',worth:1.6,lot:4,maxLot:16,perCarrier:16},
 mercury:{cat:'artifact',worth:14,lot:1,maxLot:6,perCarrier:6},cotton:{cat:'artifact',worth:2.2,lot:4,maxLot:24,perCarrier:24},guano:{cat:'artifact',worth:2.4,lot:4,maxLot:24,perCarrier:24},
 ...Object.fromEntries(CROP_ITEMS.map(k=>[k,{cat:'artifact',worth:CROPS[k].worth,lot:1,maxLot:8,perCarrier:12}])) as Record<CropItem,Good>,
 ...WORK_TOOL_TRADE,
 ...Object.fromEntries(FUTURE_GOOD_KINDS.map(k=>[k,{cat:'artifact',worth:FUTURE_GOODS[k].worth,lot:FUTURE_GOODS[k].lot,maxLot:FUTURE_GOODS[k].maxLot,perCarrier:FUTURE_GOODS[k].maxLot}])) as Record<FutureGood,Good>,
};
export const TRADE_KINDS=Object.keys(TRADE_GOODS) as GoodKind[];
/** Bulk goods with an existing body holder: the carrier's own itemCargo (the same holder production uses). */
export const TRADE_BULK_ITEMS:GoodKind[]=[...CROP_ITEMS,'mercury','cotton','guano','cordage','basket','pottery','cloth','leather','skinClothes','hideCoat','woolCloth','woolCoat','coins','oliveOil','wine','tinOre','tin','bronze','saltLoaf','lead','silver','gold','pitch','heavyRope','sailcloth','saltpetre','sulphur','blueCloth','purpleCloth','marbleSlab','broadcloth','glassPane','ink','coal','coke','pigIron','copperWire','dynamo','arcLamp','telegraphSet','flint',...FUTURE_GOOD_KINDS,...WORK_TOOL_IDS];
/** Goods that currently have a physical holder for the whole journey (carried resource loads, dropped as
 * parcels on death) and bulk items carried in the body's itemCargo (dropped as item parcels on death).
 * Armor assets, weapons, farm tools and animals stay in saves/observations but are not offered until
 * Codex-owned holder adapters exist (board request; review trade-cargo-5d9051c P1). */
export const TRADE_SELECTABLE_KINDS=TRADE_KINDS.filter(k=>TRADE_GOODS[k].cat==='resource'||TRADE_BULK_ITEMS.includes(k));
/** Ladder C goods exist only in worlds with state.ladderC; default games never see them in observations, offers or lists (bit-identical saves). */
export const LADDER_C_GOODS:readonly GoodKind[]=['blueCloth','purpleCloth','marbleSlab'];
export const LADDER_D_GOODS:readonly GoodKind[]=['broadcloth','glassPane','ink'];
/** Ladder E (LATE1) goods: only in worlds with state.ladderE. */
export const LADDER_E_GOODS:readonly GoodKind[]=['mercury','cotton','guano','coal','coke','pigIron'];
/** Ladder F (ELEC1) goods: only in worlds with state.ladderF. */
export const LADDER_F_GOODS:readonly GoodKind[]=['copperWire','dynamo','arcLamp','telegraphSet'];
export const tradeKindsFor=(g:Game,kinds:readonly GoodKind[]=TRADE_KINDS):GoodKind[]=>(g.state.ladderC===1&&g.state.ladderD===1&&g.state.ladderE===1&&g.state.ladderF===1&&g.state.ladderG===1?[...kinds]:kinds.filter(k=>g.state.ladderF===1||!LADDER_F_GOODS.includes(k)).filter(k=>g.state.ladderG===1||!isFutureGood(k)).filter(k=>(g.state.ladderC===1||!LADDER_C_GOODS.includes(k))&&(g.state.ladderD===1||!LADDER_D_GOODS.includes(k))&&(g.state.ladderE===1||!LADDER_E_GOODS.includes(k)))).filter(k=>(k!=='flint'&&(!isWorkToolId(k)||WORK_TOOLS[k].tier!=='flint'))||age6TradeOn(g));
const WEAPONS=['spears','bows','blades'],ITEMS=[...CROP_ITEMS as readonly string[],'mercury','cotton','guano','coins','oliveOil','wine','tinOre','tin','bronze','saltLoaf','lead','silver','gold','pitch','heavyRope','sailcloth','saltpetre','sulphur','blueCloth','purpleCloth','marbleSlab','broadcloth','glassPane','ink','coal','coke','pigIron','copperWire','dynamo','arcLamp','telegraphSet','flint',...FUTURE_GOOD_KINDS,'paddedArmor','cordage','basket','pottery','cloth','leather','skinClothes','hideCoat','woolCloth','woolCoat',...WORK_TOOL_IDS];
export const TRADE_NEEDS_RULES={version:1,reviewSeconds:240,firstReviewSeconds:60,maximumMarketsCounted:3,marketFrequencyGain:.6,baseSpread:.3,spreadPerMarket:.07,minimumSpread:.04,answerDelayBase:15,answerDelayPerMeter:.04,playerAnswerSeconds:600,cooldownSeconds:600,maximumCooldownSeconds:3600,declineScale:.6,loadingSeconds:240,journeySeconds:900,hallMeters:26,maximumOffers:96,maximumObservations:64,maximumCooldowns:128,maximumReceipts:256,minimumHomeAdults:3,maximumCarriers:12,/** up to this many simply go; for more, carts and beasts further off are fetched first */smallParty:3,maximumEscorts:3,penHallMeters:40} as const;

export type TradeOfferPhase='proposed'|'loading'|'outbound'|'returning'|'aborting'|'complete'|'declined'|'failed';
export type TradeReceiptStage='loaded'|'paid'|'delivered'|'refunded'|'lost';
export type TradeLine={unitId:number;kind:GoodKind;amount:number;animals?:Livestock[];foodLots?:CarriedFoodLots};
export type TradeSide={kind:GoodKind;amount:number;/** worked food asked for by name: taken from the store before any other */dish?:FoodKind;animals?:Livestock[];penId?:number;foodLots?:CarriedFoodLots};
export type TradeOffer={id:number;from:number;to:number;give:TradeSide;get:TradeSide;fairGet:number;spread:number;phase:TradeOfferPhase;createdAt:number;answerAt:number;startedAt?:number;hall:{x:number;z:number};
 quoted?:{giveAmount:number;getAmount:number};reserved:boolean;carriers:number[];escorts:number[];ready:number[];lines:TradeLine[];risk:number;trust:number;escortsWanted:number;escortsArmed:number;escortsLost:number;carriersLost:number;paid:boolean;reason:string;lostAmount:number;lostToParcel:number;
 giveDelivered?:number;getDelivered?:number;needAmount:number;volume:number;/** the proposer came for one particular good: haggling may change the payment, never what is asked */firm?:true;/** struck by the worth reckoning (commerce/worth.ts): each side gains against its own work and the walk */priced?:true;/** the goods go by boat (tradeByWater.ts); absent = on foot */water?:WaterTrip};
export type TradeCooldown={team:number;partner:number;give:GoodKind;get:GoodKind;until:number;declines:number;reason:string};
export type TradeReceipt={id:number;offerId:number;time:number;stage:TradeReceiptStage;team:number;kind:GoodKind;amount:number;unitId?:number;fairAmount?:number};
export type TradeTeamRow={team:number;nextReviewAt:number;proposed:number;accepted:number;declined:number;completed:number;failed:number;mix:Partial<Record<GoodKind,number>>;categories:Partial<Record<GoodCategory,number>>;reasons:Record<string,number>};
/** What a viewer's own people saw at a partner hall. Optional save field (default absent = never observed). */
export type TradeStockObservation={viewer:number;partner:number;observedAt:number;observerId:number;stock:Partial<Record<GoodKind,number>>};
export type TradeNeedsState={version:1;teams:TradeTeamRow[];offers:TradeOffer[];cooldowns:TradeCooldown[];receipts:TradeReceipt[];observations?:TradeStockObservation[]};
const OPEN:TradeOfferPhase[]=['proposed','loading','outbound','returning','aborting'];
const ACTIVE:TradeOfferPhase[]=['loading','outbound','returning','aborting'];
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
function root(g:Game){return g.state.tradeNeeds??={version:1,teams:[],offers:[],cooldowns:[],receipts:[]};}
function row(g:Game,team:number){const s=root(g);let r=s.teams.find(t=>t.team===team);if(!r){r={team,nextReviewAt:TRADE_NEEDS_RULES.firstReviewSeconds+team*17,proposed:0,accepted:0,declined:0,completed:0,failed:0,mix:{},categories:{},reasons:{}};s.teams.push(r);}return r;}
function note(g:Game,team:number,reason:string){const r=row(g,team);r.reasons[reason]=(r.reasons[reason]||0)+1;}
export {receipt as tradeReceipt,abort as abortTrade};
/** The most of one good a trade may move: on foot what a full caravan carries; by water as many holds as the hull can ferry over. */
export const lotCap=(o:{water?:{room:number}},k:GoodKind)=>o.water?holdOf(o.water.room,k)*VOYAGES_MOST:Math.max(TRADE_GOODS[k].maxLot,loadOf(k)*TRADE_NEEDS_RULES.maximumCarriers);
function receipt(g:Game,o:TradeOffer,stage:TradeReceiptStage,team:number,kind:GoodKind,amount:number,unitId?:number,fairAmount?:number){const s=root(g);s.receipts.push({id:g.id(),offerId:o.id,time:g.state.time,stage,team,kind,amount,unitId,fairAmount});if(s.receipts.length>TRADE_NEEDS_RULES.maximumReceipts)s.receipts.splice(0,s.receipts.length-TRADE_NEEDS_RULES.maximumReceipts);}

/** Coin-aware trade: a rival with a market or town hall in the Bronze Age keeps a purse of coins (one per three adults, at least 12 per
 * market, at most 72). It wants coins until the purse is full and offers coins only above it. The stated rate is the good's worth
 * divided by a coin's worth (a coin is one sixth of a copper), so coins buy goods at the same prices as copper. */
export function coinPurse(g:Game,team:number){const t=g.tribe(team);if(!t||team===0||t.age<1)return 0;
 const markets=g.state.buildings.filter(b=>b.team===team&&(b.type==='market'||b.type==='townhall')&&b.hp>0&&g.finished(b)).length;if(!markets)return 0;
 return Math.min(72,Math.max(12*Math.min(markets,3),Math.ceil(adults(g,team)/3)*6));}
/** Coins a buyer pays for `amount` of a good at the stated rate (rounded up), or the goods a stated number of coins buys (rounded down). */
export const coinPrice=(kind:GoodKind,amount:number)=>Math.ceil(amount*TRADE_GOODS[kind].worth/TRADE_GOODS.coins.worth-1e-9);
export const coinsBuy=(kind:GoodKind,coins:number)=>Math.floor(coins*TRADE_GOODS.coins.worth/TRADE_GOODS[kind].worth+1e-9);
// ---- Stocks: every kind reads real state held by the society.
export function tradeStock(g:Game,team:number,k:GoodKind):number{const t=g.tribe(team);if(!t)return 0;
 if(k==='goat')return(g.state.livestock||[]).filter(a=>a.team===team&&a.hp>0&&a.species==='goat'&&!a.pregnancy&&a.sex!==undefined).length;
 if(WEAPONS.includes(k))return Math.floor((t as unknown as Record<string,number>)[k]||0);if(k==='saltLoaf')return Math.floor(saltHeld(g,team));if(ITEMS.includes(k))return Math.floor(t.items?.[k as ItemKind]||0);return Math.floor(t[k as ResKind]||0);}
/** Adults actually near home and not already committed elsewhere — the ones who would stay behind. */
function homeAdultCount(g:Game,team:number){const home=g.campOf(team);return g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner&&u.tradeNeedsId===undefined&&!hasTaskCommitment(u)&&!u.societyMissionId&&!u.expedition&&!u.boat&&dist(u,home)<=TRADE_NEEDS_RULES.hallMeters*3).length;}
function adults(g:Game,team:number){return g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)).length;}
function pop(g:Game,team:number){return g.state.units.filter(u=>u.team===team&&u.hp>0).length;}
/** What a people keeps for itself: its own use, and the stuff of whatever it is making (strategy/making.ts). */
export const tradeReserve=(g:Game,team:number,k:GoodKind):number=>ownReserve(g,team,k)+(team===0?0:soughtAmount(g.state,team,k));
/** Dyed cloth that well-off houses would buy if anyone brought it (src/game/wealth). */
const wanted=(g:Game,team:number,k:GoodKind)=>Math.min(4,wealthTeam(g.state,team)?.want[k as 'blueCloth']??0);
function ownReserve(g:Game,team:number,k:GoodKind):number{
 if(isWorkToolId(k)){
  const spec=WORK_TOOLS[k],better=WORK_TOOL_IDS.filter(x=>x!==k&&WORK_TOOLS[x].cls===spec.cls&&WORK_TOOLS[x].speed>=spec.speed);
  const stocked=better.reduce((sum,id)=>sum+tradeStock(g,team,id),0);
  const equipped=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&u.workTools?.[spec.cls]&&u.workTools[spec.cls]!.left>0&&WORK_TOOLS[u.workTools[spec.cls]!.id].speed>=spec.speed).length;
  return Math.max(0,Math.ceil(adults(g,team)/5)-stocked-equipped);
 }

 if(TRADE_GOODS[k].cat==='resource')return team===0?0:rivalTradeReserve(g,team,k as ResKind);
 const a=adults(g,team);if(k==='spears'||k==='bows')return Math.max(1,Math.floor(a/4));if(k==='blades')return Math.max(0,Math.floor(a/6));if(k==='paddedArmor')return Math.max(0,Math.floor(a/6));
 {const own=modernAppetite(g,team,k);if(own>0)return own;}if(isCropItem(k))return cropWant(g,team,k);if(k==='mercury'||k==='cotton'||k==='guano')return 0;if(k==='goat')return 2;if(k==='gold')return (team===0?0:2)+wanted(g,team,k);if(k==='coins')return coinPurse(g,team);if(k==='tinOre'||k==='tin'||k==='bronze')return team!==0&&holdsTinLode(g,team)&&k==='tinOre'?6:0;if(k==='saltLoaf')return team===0?0:saltNeed(g,team);if(k==='lead'||k==='silver')return (team!==0&&holdsLode(g,team,'silverLead')?(k==='silver'?2:6):0)+(k==='silver'?wanted(g,team,k):0);if(k==='pitch'||k==='heavyRope'||k==='sailcloth'||k==='saltpetre'||k==='sulphur')return team!==0&&holdsLode(g,team,k==='pitch'?'resinPine':k==='heavyRope'||k==='sailcloth'?'hemp':'sulphur')?(k==='sulphur'?2:5):0;if(k==='blueCloth'||k==='purpleCloth'||k==='marbleSlab')return wanted(g,team,k)+(team!==0&&holdsLode(g,team,k==='blueCloth'?'woad':k==='purpleCloth'?'murex':'marble')?(k==='purpleCloth'?2:4):0);if(k==='broadcloth'||k==='glassPane'||k==='ink')return wanted(g,team,k)+(team!==0&&holdsLode(g,team,k==='broadcloth'?'alum':k==='glassPane'?'sand':'gall')?(k==='ink'?2:4):0);if(k==='coal'||k==='coke'||k==='pigIron')return industrialReserve(g,team,k);if(k==='copperWire'||k==='dynamo')return electricReserve(g,team,k);if(k==='arcLamp'||k==='telegraphSet')return 0;if(isFutureGood(k))return futureReserve(g,team,k);if(k==='flint')return team===0?0:2;return Math.ceil(pop(g,team)/6)+1;}
const workToolUsable=(g:Game,team:number,k:WorkToolId)=>{const tier=WORK_TOOLS[k].tier;return tier==='flint'?age6TradeOn(g):tier==='iron'?g.tribe(team).age>=2:tier==='copper'||tier==='bronze'?g.tribe(team).age>=1:true;};
export {usable as goodUsable};
const usable=(g:Game,team:number,k:GoodKind)=>isWorkToolId(k)?workToolUsable(g,team,k):isFutureGood(k)?futureGoodUsable(g,team,k):isCropItem(k)?cropKnown(g,team,k):k==='flint'?age6TradeOn(g):k==='mercury'||k==='cotton'||k==='guano'?g.state.ladderE===1&&g.tribe(team).age>=5:k==='tinOre'||k==='tin'||k==='bronze'?g.tribe(team).age>=1:k==='saltLoaf'?g.tribe(team).age>=1:k==='lead'||k==='silver'?g.tribe(team).age>=3:k==='pitch'||k==='heavyRope'||k==='sailcloth'?g.tribe(team).age>=4:k==='saltpetre'||k==='sulphur'?g.tribe(team).age>=5:k==='blueCloth'?g.tribe(team).age>=2:k==='purpleCloth'||k==='marbleSlab'?g.tribe(team).age>=3:k==='broadcloth'||k==='glassPane'?g.tribe(team).age>=4:k==='ink'?g.tribe(team).age>=5:k==='coal'||k==='coke'||k==='pigIron'?g.tribe(team).age>=INDUSTRY_RULES.cokeAge&&g.state.ladderE===1:k==='copperWire'||k==='dynamo'||k==='arcLamp'||k==='telegraphSet'?g.tribe(team).age>=ELECTRIC_RULES.powerAge&&g.state.ladderF===1:k==='copper'?g.tribe(team).age>=1||pursuedAmount(g.state,team,'copper')>0:k==='iron'||k==='blades'?g.tribe(team).age>=2:true;
/** A reputed maker can attract a small extra order from an actual buyer,
 * never unlimited demand or goods a civilisation cannot use. */
export function tradeTarget(g:Game,buyer:number,k:GoodKind,seller?:number){const base=tradeReserve(g,buyer,k);return base>0&&seller!==undefined?base+Math.ceil(base*mastersEdge(g.tribe(seller)?.age??0)*craftReputation(g,seller,k)):base;}
export function tradeNeed(g:Game,team:number,k:GoodKind,seller?:number){if(!usable(g,team,k))return 0;if(k==='goat'&&!penRoom(g,team))return 0;return Math.max(0,tradeTarget(g,team,k,seller)-tradeStock(g,team,k));}
export function tradeWorth(g:Game,seller:number,k:GoodKind){return (k==='coins'?coinFaith(g,seller):1)*TRADE_GOODS[k].worth*tinFall(g,k)*(1+mastersEdge(g.tribe(seller)?.age??0)*craftReputation(g,seller,k));}
export function tradeSurplus(g:Game,team:number,k:GoodKind){return Math.max(0,tradeStock(g,team,k)-tradeReserve(g,team,k));}
function penRoom(g:Game,team:number,hall?:{x:number;z:number},exclude:number[]=[]){
 for(const b of g.state.buildings){if(b.team!==team||b.type!=='pen'||!g.finished(b)||b.hp<=0)continue;if(hall&&dist(b,hall)>TRADE_NEEDS_RULES.penHallMeters)continue;
  const held=(g.state.livestock||[]).filter(a=>a.pen===b.id&&a.hp>0).length+(g.state.tradeNeeds?.offers||[]).filter(o=>OPEN.includes(o.phase)&&o.reserved).reduce((n,o)=>n+[o.give,o.get].filter(s=>s.penId===b.id).reduce((m,s)=>m+s.amount,0),0);
  if(held<penHousingCapacity(b)&&!exclude.includes(b.id))return b;}
 return undefined;}
export function addStock(g:Game,team:number,k:GoodKind,n:number,animals?:Livestock[],penId?:number,foodLots?:CarriedFoodLots){const t=g.tribe(team);if(!t||n<=0)return;
 if(k==='goat'){const pen=g.state.buildings.find(b=>b.id===penId&&b.team===team&&b.type==='pen'&&b.hp>0)||penRoom(g,team);
  for(const a of animals||[]){a.team=team;if(pen){a.pen=pen.id;a.x=pen.x;a.z=pen.z;}(g.state.livestock??=[]).push(a);}return;}
 if(k==='food'){if(foodLots)receiveFoodLots(g,team,foodLots);else receiveFood(g,team,n,'provisions');return;}
 if(WEAPONS.includes(k)){(t as unknown as Record<string,number>)[k]=((t as unknown as Record<string,number>)[k]||0)+n;return;}
 if(ITEMS.includes(k)){const items=t.items??={};items[k as ItemKind]=(items[k as ItemKind]||0)+n;return;}
 (t as unknown as Record<string,number>)[k]+=n;}
export function removeStock(g:Game,team:number,k:GoodKind,n:number,byLand:boolean,dish?:FoodKind):{ok:boolean;animals?:Livestock[];foodLots?:CarriedFoodLots}{const t=g.tribe(team);if(!t||tradeStock(g,team,k)<n)return{ok:false};
 if(k==='goat'){const list=(g.state.livestock||[]).filter(a=>a.team===team&&a.hp>0&&a.species==='goat'&&!a.pregnancy).sort((a,b)=>a.id-b.id).slice(0,n);g.state.livestock=(g.state.livestock||[]).filter(a=>!list.includes(a));return{ok:true,animals:list};}
 if(k==='food'){const foodLots=byLand?planLandFoodEscrow(g,team,n,dish):planFoodWithdrawal(g,team,n,dish);return foodLots&&commitFoodWithdrawal(g,team,foodLots,byLand?LAND_FOOD_ESCROW_LIMIT:TRADE_FOOD_RULES.maximumUnits)?{ok:true,foodLots}:{ok:false};}
 if(WEAPONS.includes(k)){(t as unknown as Record<string,number>)[k]-=n;return{ok:true};}
 if(k==='saltLoaf')return{ok:spendSalt(g,team,n)};if(ITEMS.includes(k)){t.items![k as ItemKind]=(t.items![k as ItemKind]||0)-n;return{ok:true};}
 (t as unknown as Record<string,number>)[k]-=n;return{ok:true};}

// ---- Markets (read from building state; no economy file is edited).
export function marketCount(g:Game,team:number){return Math.min(TRADE_NEEDS_RULES.maximumMarketsCounted,g.state.buildings.filter(b=>b.team===team&&b.type==='market'&&b.hp>0&&g.finished(b)).length);}
export function tradeReviewSeconds(g:Game,team:number){return TRADE_NEEDS_RULES.reviewSeconds/(1+TRADE_NEEDS_RULES.marketFrequencyGain*marketCount(g,team))/villagePersonality(g,team).sociability/innOften(g,team)/(fairNow(g,team)?2:1)/(1+.6*portScale(g,team))*(gatesShut(g,team)?1.6:1);}
export function tradeSpread(g:Game,a:number,b:number){return Math.max(TRADE_NEEDS_RULES.minimumSpread,TRADE_NEEDS_RULES.baseSpread-.16*bondOf(g,a,b)-(roadJoins(g,g.campOf(a),g.campOf(b))?.12:0)-TRADE_NEEDS_RULES.spreadPerMarket*Math.min(TRADE_NEEDS_RULES.maximumMarketsCounted,marketCount(g,a)+marketCount(g,b))-mintedTrade(g,a)-mintedTrade(g,b)-edge(g,a,'trade')-edge(g,b,'trade')-.14*portsEase(g,a,b)-(fairNow(g,a)||fairNow(g,b)?.06:0)+(gatesShut(g,a)||gatesShut(g,b)?.08:0));}

// ---- Observed trust and risk.
function pairHistory(g:Game,a:number,b:number){const offers=(g.state.tradeNeeds?.offers||[]).filter(o=>(o.from===a&&o.to===b)||(o.from===b&&o.to===a));return{done:offers.filter(o=>o.phase==='complete').length,lost:offers.filter(o=>o.carriersLost+o.escortsLost>0).reduce((n,o)=>n+o.carriersLost+o.escortsLost,0)};}
export function tradeTrust(g:Game,a:number,b:number){const h=pairHistory(g,a,b);return Math.max(0,Math.min(1,.5+Math.max(.12*h.done,.45*bondOf(g,a,b))-.3*h.lost));}
export function observedRisk(g:Game,from:number,to:number,hall:{x:number;z:number},value:number){
 const trust=tradeTrust(g,from,to),home=g.campOf(from),mine=g.state.units.filter(u=>u.team===from&&u.hp>0);
 const raiders=g.state.units.filter(u=>u.team===3&&u.hp>0&&mine.some(m=>dist(m,u)<60)).length;
 const hostile=g.isFoe(from,to)?1:0,distanceTerm=Math.min(1,dist(home,hall)/500),cargo=Math.min(1,value/60);
 return{trust,risk:Math.max(0,Math.min(1,.05+.35*(1-trust)+.12*Math.min(3,raiders)+.1*distanceTerm+.1*cargo+.3*hostile))};}
export function escortsForRisk(risk:number){return risk<.4?0:risk<.6?1:risk<.8?2:3;}

// ---- Proposal.
/** Anybody may go who is not bound to something else. One who comes in from the woods or the fields with a load puts it in the store first (`laden`). */
const free=(g:Game,u:Unit,team:number,laden=false)=>u.team===team&&u.hp>=u.maxHp*.6&&!u.prisoner&&!isDependent(g,u)&&(u.carry===0||laden&&!!u.carryType&&!u.rawHuntMeat)&&!Object.values(u.itemCargo||{}).some(n=>(n||0)>0)&&!hasTaskCommitment(u)&&!u.societyMissionId&&!u.coastalVoyageId&&!u.coastalCommissionId&&!u.jobLock&&!u.buildOrder&&!u.tamingWork&&!u.husbandryWork&&!u.tributeJourney&&!u.visit&&!u.scout&&!u.expedition&&!u.envoy&&!u.emergency&&!u.recalled&&!u.foundingJourney&&!u.weaponWork&&!u.haulageWork&&!u.farmToolWork&&!u.studyCrop&&u.drill==null&&u.tradeNeedsId===undefined&&(['idle','gather','hold'].includes(u.order)||laden&&u.order==='return'&&u.carry>0);
export function capacity(u:Unit,k:GoodKind){const good=TRADE_GOODS[k];return good.cat==='resource'?Math.min(k==='food'?TRADE_FOOD_RULES.maximumUnits:Infinity,Math.floor(carryingCapacity(u,k as ResKind))):Math.floor(good.perCarrier*(u.haulage==='pack'?packCapacityMultiplier(u):1)*(u.basket&&u.basket.condition>0&&k!=='basket'&&k!=='goat'?TRADE_BASKET_BONUS:1));}
/** An owned, serviceable basket lets a carrier bring half as much again of any bulk good (not baskets themselves or animals). */
export const TRADE_BASKET_BONUS=1.5;
function cooling(g:Game,from:number,to:number,give:GoodKind,get:GoodKind){return g.state.tradeNeeds?.cooldowns.find(c=>c.team===from&&c.partner===to&&c.give===give&&c.get===get&&c.until>g.state.time);}
function declineRow(g:Game,from:number,to:number,give:GoodKind,get:GoodKind){return g.state.tradeNeeds?.cooldowns.find(c=>c.team===from&&c.partner===to&&c.give===give&&c.get===get);}
export type TradeProposal={ok:true;offer:TradeOffer}|{ok:false;reason:string};
/** A proposal moves nothing: stocks are checked and reserved only on acceptance. */
export function promisedStock(g:Game,team:number,kind:GoodKind){
 return (g.state.tradeNeeds?.offers??[]).reduce((n,o)=>n+(o.phase==='proposed'&&o.from===team&&o.give.kind===kind?o.give.amount:0),0);
}
export function proposeTradeOffer(g:Game,from:number,to:number,give:GoodKind,get:GoodKind,wantAmount?:number,playerGiveAmount?:number,expectedReturn?:number,/** a bargain already reckoned out for both sides */terms?:{give:Side;get:Side;water?:true}):TradeProposal{
 const no=(reason:string)=>{note(g,from,reason);return{ok:false as const,reason};};
 const player=from===0&&playerGiveAmount!==undefined&&!terms;
 if(from===0&&!player&&!terms||from===3||!g.tribe(from)?.alive||!g.tribe(to)?.alive||from===to||to===3||give===get)return no('invalid');
 if(!TRADE_GOODS[give]||!TRADE_GOODS[get]||g.isFoe(from,to))return no('foe');
 if(shutOff(g,from,to,give)||shutOff(g,to,from,get))return no('embargo');
 if(isWorkToolId(give)&&!workToolUsable(g,to,give)||isWorkToolId(get)&&!workToolUsable(g,from,get))return no('unusable');
 if(!TRADE_SELECTABLE_KINDS.includes(give)||!TRADE_SELECTABLE_KINDS.includes(get)||!tradeKindsFor(g,[give,get]).length||tradeKindsFor(g,[give,get]).length<2)return no('no-physical-holder');
 const site=knownSettlementSite(g,to,from);if(!site)return no('partner-unknown');
 // On foot or by boat, whichever brings the goods home sooner; with neither there is no trade (tradeByWater.ts).
 let way=chooseWay(g,from,site,get,terms?terms.get.amount:wantAmount??(player?playerGiveAmount!*TRADE_GOODS[give].worth/TRADE_GOODS[get].worth:tradeNeed(g,from,get,to)),!!terms?.water||player&&playerGiveAmount!>lotCap({},give));if(!way)return no('no-land-route');
 if(terms&&!terms.water&&way.water&&(terms.give.amount>lotCap(way,give)||terms.get.amount>lotCap(way,get))&&joinedByLand(g,from,site))way={};
 if(!terms&&cooling(g,from,to,give,get))return no('cooldown');
 // One negotiation per destination. Loaded cargo has already left stores.
 const outgoing=root(g).offers.filter(o=>OPEN.includes(o.phase)&&o.from===from);
 if(outgoing.some(o=>o.to===to)||(!player&&outgoing.length>=1+marketCount(g,from)+Math.min(3,routesOf(g,from).length)))return no('already-trading');
 const spread=tradeSpread(g,from,to),wg=tradeWorth(g,from,give),wt=tradeWorth(g,to,get),declines=declineRow(g,from,to,give,get)?.declines??0,scale=Math.pow(TRADE_NEEDS_RULES.declineScale,declines);
 const need=Math.max(1,Math.ceil(Math.min(wantAmount??tradeNeed(g,from,get,to),player||way.water?lotCap(way,get):TRADE_GOODS[get].maxLot)*scale));
 let giveAmt=Math.ceil(need*wt/wg/(1-spread));const surplus=(player?tradeStock(g,from,give):tradeSurplus(g,from,give))-promisedStock(g,from,give);
 // The player names the amount it offers from what it actually holds; NPCs offer only beyond reserve.
 if(player){if(!Number.isFinite(playerGiveAmount)||playerGiveAmount!<1)return no('invalid');giveAmt=Math.floor(playerGiveAmount!);if(giveAmt>surplus)return no('no-surplus');if(giveAmt>lotCap(way,give))return no('too-large');}
 else {
  // Food demand is continuous, but an offer and its saved quote require whole goods.
  giveAmt=Math.min(giveAmt,Math.floor(surplus),way.water?lotCap(way,give):TRADE_GOODS[give].maxLot);
 }
 if(terms){giveAmt=terms.give.amount;if(giveAmt>tradeStock(g,from,give)-promisedStock(g,from,give))return no('no-surplus');if(giveAmt>lotCap(way,give)||terms.get.amount>lotCap(way,get))return no('too-large');}
 if(giveAmt<TRADE_GOODS[give].lot)return no('no-surplus');
 const getAmt=terms?terms.get.amount:Math.min(player||way.water?lotCap(way,get):TRADE_GOODS[get].maxLot,Math.floor(giveAmt*wg/wt*(1-spread)+1e-9));if(getAmt<TRADE_GOODS[get].lot)return no('low-value');
 if(player&&expectedReturn!==undefined&&getAmt!==expectedReturn)return no('quote-changed');
 const fair=giveAmt*wg/wt,{trust,risk}=observedRisk(g,from,to,site,giveAmt*wg);
 const o:TradeOffer={id:g.id(),from,to,give:{kind:give,amount:giveAmt,...(terms?.give.dish?{dish:terms.give.dish}:{})},get:{kind:get,amount:getAmt,...(terms?.get.dish?{dish:terms.get.dish}:{})},fairGet:fair,spread,phase:'proposed',createdAt:g.state.time,answerAt:g.state.time+TRADE_NEEDS_RULES.answerDelayBase+dist(g.campOf(from),site)*TRADE_NEEDS_RULES.answerDelayPerMeter,hall:{x:site.x,z:site.z},quoted:{giveAmount:giveAmt,getAmount:getAmt},reserved:false,carriers:[],escorts:[],ready:[],lines:[],risk,trust,escortsWanted:escortsForRisk(risk/villagePersonality(g,from).boldness),escortsArmed:0,escortsLost:0,carriersLost:0,paid:false,reason:'Proposed from observed need',lostAmount:0,lostToParcel:0,needAmount:need,volume:giveAmt*wg,...(terms?{priced:true as const}:{}),...(way.water?{water:way.water}:{})};
 const s=root(g);while(s.offers.length>=TRADE_NEEDS_RULES.maximumOffers){const i=s.offers.findIndex(x=>!OPEN.includes(x.phase));if(i<0)return no('slots');s.offers.splice(i,1);}
 s.offers.push(o);const r=row(g,from);r.proposed++;for(const k of [give,get]){r.mix[k]=(r.mix[k]||0)+1;const c=TRADE_GOODS[k].cat;r.categories[c]=(r.categories[c]||0)+1;}
 return{ok:true,offer:o};}

/** Player-originated needs trade with any village it has located: the player names what it gives and how much;
 * the partner answers from its own need and surplus after the message travels; goods and people then move on the
 * same escrow/carrier/receipt path as NPC trades (player carriers are its own free adults). */
export function proposePlayerTrade(g:Game,to:number,give:GoodKind,get:GoodKind,giveAmount:number,expectedReturn?:number){return proposeTradeOffer(g,0,to,give,get,undefined,giveAmount,expectedReturn);}
/** What this partner's refusals taught: it did not need the offered good, or could not spare the requested one. */
function learnedBlock(g:Game,from:number,to:number,give:GoodKind,get:GoodKind){return !!g.state.tradeNeeds?.cooldowns.some(c=>c.team===from&&c.partner===to&&c.until>g.state.time&&(c.reason==='no-need'&&c.give===give||c.reason==='no-surplus'&&c.get===get));}
/** Ranks an NPC's needs against its surplus; recently proposed kinds are penalized so offers stay varied. */
export function chooseTradeOffer(g:Game,team:number,partner:number){
 const mix=row(g,team).mix,kinds=tradeKindsFor(g,TRADE_SELECTABLE_KINDS);
 const demand=new Map(kinds.map(k=>[k,tradeNeed(g,team,k,partner)/Math.max(1,tradeTarget(g,team,k,partner))]));
 const wantRep=new Map(kinds.map(k=>[k,craftReputation(g,partner,k)]));
 const surplus=new Map(kinds.map(k=>[k,tradeSurplus(g,team,k)]));
 const gluts=new Map(kinds.map(k=>[k,(surplus.get(k)??0)/Math.max(1,tradeReserve(g,team,k)+1)]));
 const wants=kinds.filter(k=>(demand.get(k)??0)>0&&(!isWorkToolId(k)||tradeStock(g,partner,k)>0));
 const gives=kinds.filter(k=>(surplus.get(k)??0)>=TRADE_GOODS[k].lot);
 const out:{give:GoodKind;get:GoodKind;score:number}[]=[];
 for(const get of wants)for(const give of gives){if(give===get||cooling(g,team,partner,give,get))continue;
  if(learnedBlock(g,team,partner,give,get))continue;
  if(TRADE_GOODS[give].cat==='resource'&&TRADE_GOODS[get].cat==='resource'){const advice=tradeIntelAdvice(g,team,partner,give as ResKind,get as ResKind);if(advice.status==='discouraged')continue;}
  const shortage=demand.get(get)??0,glut=gluts.get(give)??0;
  out.push({give,get,score:shortage*2+(wantRep.get(get)??0)*.5+Math.min(2,glut)-.35*((mix[give]||0)+(mix[get]||0))-(declineRow(g,team,partner,give,get)?.declines||0)*.4});}
 return out.sort((a,b)=>b.score-a.score||TRADE_KINDS.indexOf(a.give)-TRADE_KINDS.indexOf(b.give)||TRADE_KINDS.indexOf(a.get)-TRADE_KINDS.indexOf(b.get));}

/** Carrying power of the free hands at home for one good, strongest first. */
export function carriersAtHand(g:Game,team:number,k:GoodKind,most:number):number[]{return g.state.units.filter(u=>u.type==='worker'&&!u.militia&&free(g,u,team,true)).map(u=>landLoadCapacity(g,u,k)).sort((a,b)=>b-a).slice(0,most);}
/** Send word of a reckoned bargain. Nothing moves until the other side has agreed. */
export function proposeBargain(g:Game,b:Bargain,firm=false):TradeProposal{const r=proposeTradeOffer(g,b.from,b.to,b.give.kind,b.get.kind,undefined,undefined,undefined,b);if(r.ok&&firm)r.offer.firm=true;return r;}
/** Everybody this people may trade with, the best customers first. */
export const partnersOf=(g:Game,team:number)=>g.state.tribes.filter(p=>p.id!==team&&p.id!==3&&p.alive&&!g.isFoe(team,p.id)&&!!knownSettlementSite(g,p.id,team));
/** One look round the neighbours by one people: the bargain that saves the most work, wherever it lies. Returns false when nothing pays for the walk. */
export function reviewTradeOf(g:Game,team:number):boolean{
 const r=row(g,team);r.nextReviewAt=g.state.time+tradeReviewSeconds(g,team);
 const partners=partnersOf(g,team);if(!partners.length){note(g,team,'no-partner');return false;}
 if(partners.some(p=>roadJoins(g,g.campOf(team),g.campOf(p.id))))r.nextReviewAt-=tradeReviewSeconds(g,team)*.3; // a road brings the next caravan sooner
 if(routesOf(g,team).length)r.nextReviewAt-=tradeReviewSeconds(g,team)*.3; // an agreed route is walked regularly
 forgetSheet(g,team);
 const pull=(b:Bargain)=>Math.min(b.gainFrom,b.gainTo)*(b.standing?1.3:1)*(1+.3*portScale(g,b.to)); // a good harbour draws trade
 const all=partners.flatMap(p=>bargains(g,team,p.id,{},4)).filter(b=>!cooling(g,b.from,b.to,b.give.kind,b.get.kind)&&!learnedBlock(g,b.from,b.to,b.give.kind,b.get.kind)).sort((x,y)=>pull(y)-pull(x));
 for(const b of all.slice(0,8))if(proposeBargain(g,b).ok)return true;
 note(g,team,'no-match');return false;}
export function reviewTradeNeeds(g:Game){
 const s=g.state.tradeNeeds;if(!s&&g.state.time<TRADE_NEEDS_RULES.firstReviewSeconds)return;let looked=false;
 for(const t of g.state.tribes){if(!isRivalTeam(t.id)||!t.alive)continue;const r=row(g,t.id);if(looked||g.state.time<r.nextReviewAt)continue;looked=true; // one people a step
  tickTies(g);reviewTradeOf(g,t.id);}}

// ---- Answer, reserve and launch.
function decline(g:Game,o:TradeOffer,reason:string,coolFrom=true){o.phase='declined';o.reason=reason;row(g,o.from).declined++;note(g,o.from,'declined-'+reason);
 if(coolFrom){const s=root(g);let c=declineRow(g,o.from,o.to,o.give.kind,o.get.kind);if(!c){c={team:o.from,partner:o.to,give:o.give.kind,get:o.get.kind,until:0,declines:0,reason};s.cooldowns.push(c);}c.declines++;c.reason=reason;c.until=g.state.time+Math.min(TRADE_NEEDS_RULES.maximumCooldownSeconds,TRADE_NEEDS_RULES.cooldownSeconds*Math.pow(2,c.declines-1));while(s.cooldowns.length>TRADE_NEEDS_RULES.maximumCooldowns)s.cooldowns.shift();}}
/** How much more of a thing a seller will still take. Past its own need it takes useful goods it can keep or pass on, but only from one who has come for something it can spare: that is what lets wine buy tin from people who are not thirsty. */
const wouldTake=(g:Game,o:TradeOffer,k:GoodKind)=>{const target=tradeTarget(g,o.to,k,o.from);return isWorkToolId(k)||target<=0?tradeNeed(g,o.to,k,o.from):target*(o.firm?2.5:1+.25*villagePersonality(g,o.to).sociability)+(o.firm?TRADE_GOODS[k].lot:1)-tradeStock(g,o.to,k);};
function qualifies(g:Game,o:TradeOffer){const t=g.tribe(o.to);
 if(!t?.alive||g.isFoe(o.from,o.to))return'foe';
 if(o.priced){if(tradeStock(g,o.to,o.get.kind)<o.get.amount||o.to!==0&&mayGive(g,o.to,o.get.kind)<o.get.amount)return'no-surplus';return o.to!==0&&leavesUs(g,o.to,o.give,o.get)<=0?'no-need':'';}
 if(o.to!==0){if(isWorkToolId(o.give.kind)&&tradeNeed(g,o.to,o.give.kind,o.from)<=0)return'no-need';
  if(wouldTake(g,o,o.give.kind)<=0&&tradeNeed(g,o.to,o.give.kind,o.from)<=0)return'no-need';
  if(tradeSurplus(g,o.to,o.get.kind)<o.get.amount)return'no-surplus';
  // a load beyond the usual lot is taken only if it is really of use to them
  if(o.from===0&&(o.give.amount>TRADE_GOODS[o.give.kind].maxLot||o.get.amount>TRADE_GOODS[o.get.kind].maxLot)&&!o.water&&leavesUs(g,o.to,o.give,o.get)<=0)return'no-need';}
 else if(tradeStock(g,0,o.get.kind)<o.get.amount)return'no-surplus';
 return'';}
/** Haggling. A partner who cannot take the swap as asked says what it is short of and what it can spare, and the two look for a bargain among those.
 * Each side states only its own needs and surplus. The offer keeps its messenger, date and terms of exchange; only the goods change. NPC pairs only:
 * the player's own offers are answered as made. */
export function counterOffer(g:Game,o:TradeOffer):boolean{
 if(o.from===0||o.to===0||o.phase!=='proposed'||g.isFoe(o.from,o.to))return false;
 const kinds=tradeKindsFor(g,TRADE_SELECTABLE_KINDS),spread=o.spread;
 const gives=kinds.filter(k=>(tradeNeed(g,o.to,k,o.from)>0||!!o.firm&&wouldTake(g,o,k)>=TRADE_GOODS[k].lot)&&(!isWorkToolId(k)||workToolUsable(g,o.to,k))&&tradeSurplus(g,o.from,k)-(k===o.give.kind?0:promisedStock(g,o.from,k))>=TRADE_GOODS[k].lot);
 const gets=o.firm?[o.get.kind].filter(k=>tradeSurplus(g,o.to,k)>=TRADE_GOODS[k].lot):kinds.filter(k=>tradeNeed(g,o.from,k,o.to)>0&&(!isWorkToolId(k)||workToolUsable(g,o.from,k))&&tradeSurplus(g,o.to,k)>=TRADE_GOODS[k].lot);
 let best:{give:GoodKind;get:GoodKind;giveAmt:number;getAmt:number;score:number}|undefined;
 for(const give of gives)for(const get of gets){if(give===get)continue;
  const wg=tradeWorth(g,o.from,give),wt=tradeWorth(g,o.to,get);
  const room=Math.min(lotCap(o,give),Math.floor(tradeSurplus(g,o.from,give)),Math.ceil(Math.max(tradeNeed(g,o.to,give,o.from)*1.25,o.firm?wouldTake(g,o,give):0)));
  const most=Math.min(lotCap(o,get),Math.floor(tradeSurplus(g,o.to,get)),Math.ceil(Math.max(tradeNeed(g,o.from,get,o.to),o.firm?o.get.amount:0)));
  const giveAmt=Math.min(room,Math.ceil(most*wt/wg/(1-spread))),getAmt=Math.min(most,Math.floor(giveAmt*wg/wt*(1-spread)+1e-9));
  if(giveAmt<TRADE_GOODS[give].lot||getAmt<TRADE_GOODS[get].lot)continue;
  // the bargain both want most: how far it closes each side's shortage
  const score=getAmt/Math.max(1,tradeNeed(g,o.from,get,o.to))+giveAmt/Math.max(1,tradeNeed(g,o.to,give,o.from));
  if(!best||score>best.score)best={give,get,giveAmt,getAmt,score};}
 if(!best)return false;
 const wg=tradeWorth(g,o.from,best.give),wt=tradeWorth(g,o.to,best.get);
 o.give={kind:best.give,amount:best.giveAmt};o.get={kind:best.get,amount:best.getAmt};o.fairGet=best.giveAmt*wg/wt;o.quoted={giveAmount:best.giveAmt,getAmount:best.getAmt};
 o.needAmount=Math.max(1,Math.ceil(tradeNeed(g,o.from,best.get,o.to)));o.reason='Agreed after haggling over what each side is short of';return true;
}
/** Both sides' goods move into escrow only if both still hold them, the proposer has living carriers, and animals have pen room. */
type CommitReady={blocker:'';home:{x:number;z:number};pool:Unit[];carriers:Unit[];pg?:number;pt?:number;trip?:WaterTrip};
type CommitPlan={blocker:string}|CommitReady;
/** Pure: every admission check of the accept path, without moving goods or people. */
function commitPlan(g:Game,o:TradeOffer,preview=false):CommitPlan{
 if(o.from!==0&&!o.priced&&tradeStock(g,o.from,o.give.kind)-tradeReserve(g,o.from,o.give.kind)<o.give.amount&&o.give.kind!=='food')return{blocker:'proposer-short'};if(tradeStock(g,o.from,o.give.kind)<o.give.amount)return{blocker:'proposer-short'};
 if(tradeStock(g,o.to,o.get.kind)<o.get.amount)return{blocker:'partner-short'};
 const home=g.campOf(o.from),pool=g.state.units.filter(u=>u.type==='worker'&&free(g,u,o.from,!o.water)&&!u.militia&&supplyDrops(g,o.from).length>0).sort((a,b)=>Number(a.carry>0)-Number(b.carry>0)||(b.haulage==='pack'?packCapacityMultiplier(b):1)-(a.haulage==='pack'?packCapacityMultiplier(a):1)||dist(a,home)-dist(b,home)||a.id-b.id);
 if(!pool.length)return{blocker:'no-carriers'};
 if(o.water){const trip=readyTrip(g,o,preview?rememberedSettlementSite(g,o.to,o.from):knownSettlementSite(g,o.to,o.from));
  if(trip){const spare=homeAdultCount(g,o.from)-TRADE_NEEDS_RULES.minimumHomeAdults,hands=pool.filter(u=>!u.haulage).sort((a,b)=>dist(a,home)-dist(b,home)||a.id-b.id);if(spare<1)return{blocker:'home-short'};if(!hands.length)return{blocker:'no-carriers'};return{blocker:'',home,pool,carriers:hands.slice(0,crewFor(g,o,trip,spare)),trip};}
  if(!joinedByLand(g,o.from,o.hall)||o.give.amount>lotCap({},o.give.kind)||o.get.amount>lotCap({},o.get.kind))return{blocker:'no-boat'};}
 const availableAdults=homeAdultCount(g,o.from)-TRADE_NEEDS_RULES.minimumHomeAdults;
 const carriers=planLandCarriers(g,o,pool,availableAdults);
 if(!carriers)return{blocker:'too-heavy'};
 if(carriers.length>availableAdults)return{blocker:'home-short'};
 let pg:number|undefined,pt:number|undefined;
 if(o.get.kind==='goat'){const pen=penRoom(g,o.from,home);if(!pen)return{blocker:'no-pen'};pg=pen.id;}
 if(o.give.kind==='goat'){const hall=g.state.buildings.find(b=>b.team===o.to&&b.type==='townhall'&&g.finished(b));const pen=hall?penRoom(g,o.to,hall):undefined;if(!pen)return{blocker:'partner-no-pen'};pt=pen.id;}
 return{blocker:'',home,pool,carriers,pg,pt};}
// Admission and loading must agree about containers and the per-body food cap.
function landLoadCapacity(g:Game,u:Unit,kind:GoodKind){
 const capacityWithContainer=Math.floor(capacity(u,kind)*containerCarryBonus(g,u.team,kind));
 return kind==='food'?Math.min(capacityWithContainer,TRADE_FOOD_RULES.maximumUnits):capacityWithContainer;
}
function planLandCarriers(g:Game,o:TradeOffer,pool:Unit[],availableAdults:number):Unit[]|null{
 const give=o.give.amount,get=o.get.amount,limit=TRADE_NEEDS_RULES.maximumCarriers;
 const describe=(u:Unit)=>({u,give:landLoadCapacity(g,u,o.give.kind),get:landLoadCapacity(g,u,o.get.kind)});
 const nearbyLoads=pool.slice(0,limit).map(describe);
 function collect(order:typeof nearbyLoads){
  let outbound=0,returning=0;
  const party:Unit[]=[];
  for(const load of order.slice(0,limit)){
   party.push(load.u);
   outbound+=load.give;
   returning+=load.get;
   if(outbound>=give&&returning>=get)return party;
  }
  return null;
 }
 const nearby=collect(nearbyLoads);
 if(nearby&&nearby.length<=Math.min(availableAdults,TRADE_NEEDS_RULES.smallParty))return nearby;
 // Keep ordinary trips in their existing order. A larger trip can use available
 // transport farther from the cache, including when the two legs have different limits.
 const loads=nearbyLoads.concat(pool.slice(limit).map(describe));
 type Load=typeof loads[number];
 const score=(load:Load)=>Math.min(1,load.give/give)+Math.min(1,load.get/get);
 const byCapacity=[(a:Load,b:Load)=>score(b)-score(a),
  (a:Load,b:Load)=>b.give-a.give,
  (a:Load,b:Load)=>b.get-a.get];
 let best=nearby;
 for(const compare of byCapacity){
  const party=collect([...loads].sort(compare));
  if(party&&(!best||party.length<best.length))best=party;
  if(best&&best.length<=availableAdults)return best;
 }
 return best;
}
/** Dry run for UI: the exact reason the accept path would decline this offer now, or '' if it would launch.
 * Shares qualifies()/commitPlan() with answerTradeOffer, so the dialog never duplicates the checks. */
export function tradeAnswerBlocker(g:Game,offer:TradeOffer|number):string{
 const id=typeof offer==='number'?offer:offer.id,o=g.state.tradeNeeds?.offers.find(x=>x.id===id);// never a detached caller object
 if(!o||o.phase!=='proposed')return'not-open';
 return qualifies(g,o)||commitPlan(g,o,true).blocker;}
function commit(g:Game,o:TradeOffer){
 // A cargo bigger than one ship's hold sails in as many ships as are free, together.
 const parts=o.water&&o.phase==='proposed'?shareAmongShips(g,o,knownSettlementSite(g,o.to,o.from)):[];
 if(parts.length){const s=root(g),first=commitOne(g,o);if(first){for(const p of parts)takeBack(o,p);delete o.water?.convoy;return first;}
  for(const p of parts){s.offers.push(p);if(commitOne(g,p)){s.offers.pop();
    // no crew for this one: its share goes with the first ship on a further voyage
    const a=removeStock(g,o.from,p.give.kind,p.give.amount,false,p.give.dish);if(!a.ok)continue;const b=removeStock(g,o.to,p.get.kind,p.get.amount,false,p.get.dish);if(!b.ok){addStock(g,o.from,p.give.kind,p.give.amount,undefined,undefined,a.foodLots);continue;}
    takeBack(o,p);mergeLots(o.give,a.foodLots);mergeLots(o.get,b.foodLots);}}
  return'';}
 return commitOne(g,o);}
function mergeLots(side:TradeSide,lots?:CarriedFoodLots){if(!lots)return;const all=side.foodLots??={};for(const k of FOOD_KINDS)if(lots[k])all[k]=(all[k]||0)+lots[k]!;}
function commitOne(g:Game,o:TradeOffer){
 const t=g.tribe(o.from),plan=commitPlan(g,o);if(plan.blocker!=='')return plan.blocker;
 const {home,pool,carriers,pg,pt,trip}=plan as CommitReady;if(trip)o.water={...trip,...(o.water?.convoy!==undefined?{convoy:o.water.convoy}:{})};else delete o.water;
 const gs=removeStock(g,o.from,o.give.kind,o.give.amount,!trip,o.give.dish);if(!gs.ok)return'proposer-short';
 const ts=removeStock(g,o.to,o.get.kind,o.get.amount,!trip,o.get.dish);if(!ts.ok){addStock(g,o.from,o.give.kind,o.give.amount,gs.animals,undefined,gs.foodLots);return'partner-short';}
 forgetSheet(g,o.from);forgetSheet(g,o.to);o.give.animals=gs.animals;o.get.animals=ts.animals;o.give.foodLots=gs.foodLots;o.get.foodLots=ts.foodLots;o.give.penId=pt;o.get.penId=pg;o.reserved=true;
 // The proposer's escorts: existing free militia first; otherwise a worker is armed from real stock at the cache.
 const escorts=g.state.units.filter(u=>u.team===o.from&&u.hp>0&&u.militia&&!u.caravanArmed&&free(g,u,o.from)&&!carriers.includes(u)).sort((x,y)=>dist(x,home)-dist(y,home)||x.id-y.id).slice(0,trip?0:o.escortsWanted); // a boat's crew is its own guard
 const spare=pool.filter(u=>!carriers.includes(u)&&!escorts.includes(u));while(!trip&&escorts.length<o.escortsWanted&&spare.length&&(t.spears>0||t.bows>0||(t.blades||0)>0)&&homeAdultCount(g,o.from)-carriers.length-escorts.length-1>=TRADE_NEEDS_RULES.minimumHomeAdults)escorts.push(spare.shift()!);
 for(const u of [...carriers,...escorts]){g.interruptMission(u);u.tradeNeedsId=o.id;u.order='hold';u.node=null;u.target=null;u.job=null;u.stuckT=0;u.workReason='Gathering goods for a needs-based trade';}
 o.carriers=carriers.map(u=>u.id);o.escorts=escorts.map(u=>u.id);o.ready=[];o.phase='loading';o.startedAt=g.state.time;o.reason='Carriers gathering the reserved goods at the home cache';row(g,o.from).accepted++;return'';}
export function answerTradeOffer(g:Game,id:number,accept:boolean,asPlayer=true){
 const o=g.state.tradeNeeds?.offers.find(o=>o.id===id&&o.phase==='proposed');if(!o||(o.to===0&&!asPlayer))return false;
 if(!accept){decline(g,o,'refused');return true;}
 const q=qualifies(g,o);if(q){decline(g,o,q);return true;}
 const c=commit(g,o);if(c){decline(g,o,c);return true;}return true;}
/** Things changed since the messenger left. Two peoples who still have something for each other find it before they part; an offer from the player is only ever taken or left. */
function anew(g:Game,o:TradeOffer):boolean{
 if(!o.priced||o.from===0||o.to===0||o.water)return false;forgetSheet(g,o.from);forgetSheet(g,o.to);const held=o.phase;o.phase='declined';const b=bargains(g,o.from,o.to,o.firm?{get:o.get.kind,firm:true,want:o.get.amount}:{})[0];o.phase=held;
 if(!b||b.give.amount>lotCap(o,b.give.kind)||b.get.amount>lotCap(o,b.get.kind))return false;
 o.give={...b.give};o.get={...b.get};o.quoted={giveAmount:b.give.amount,getAmount:b.get.amount};const wg=tradeWorth(g,o.from,b.give.kind);o.volume=b.give.amount*wg;o.fairGet=o.volume/tradeWorth(g,o.to,b.get.kind);return true;}
function evaluate(g:Game,o:TradeOffer){if(o.to===0){if(g.state.time>=o.answerAt+TRADE_NEEDS_RULES.playerAnswerSeconds)decline(g,o,'expired');return;}
 let q=qualifies(g,o);if(q&&q!=='foe'){if(anew(g,o)||counterOffer(g,o)){q=qualifies(g,o);note(g,o.from,'haggled');}}
 if(q){decline(g,o,q);return;}const c=commit(g,o);
 if(c==='no-boat'&&g.state.time<o.createdAt+TRADE_NEEDS_RULES.cooldownSeconds){o.answerAt=g.state.time+30;return;} // agreed; the boat is still out
 // agreed, but everybody is out: the messenger waits a while for hands
 if((c==='no-carriers'||c==='home-short'||c==='too-heavy')&&o.priced&&g.state.time<o.createdAt+TRADE_NEEDS_RULES.answerDelayBase+150){o.answerAt=g.state.time+8;return;}
 if(c)decline(g,o,c);}

// ---- Physical lifecycle.
const unitOf=(g:Game,id:number)=>g.state.units.find(u=>u.id===id);
const alive=(g:Game,o:TradeOffer,id:number)=>{const u=unitOf(g,id);return!!u&&u.hp>0&&u.team===o.from&&!u.prisoner&&u.tradeNeedsId===o.id;};
function release(g:Game,u:Unit){u.tradeNeedsId=undefined;if(u.carry>0&&!u.carryType)u.carry=0;u.order=u.militia&&!u.caravanArmed?'hold':'idle';u.target=null;u.node=null;u.workReason='Home from trading';}
export function setCarry(u:Unit,lines:TradeLine[]){delete u.carryFoodLots;const l=lines.find(l=>l.unitId===u.id&&TRADE_GOODS[l.kind].cat==='resource');if(l){if(l.kind==='food'&&l.foodLots)setCarriedFood(u,l.foodLots);else{u.carry=l.amount;u.carryType=l.kind as ResKind;u.carryFood=l.kind==='food'?'provisions':undefined;}}else{u.carry=0;u.carryType=null;u.carryFood=undefined;}
 const items=lines.filter(l=>l.unitId===u.id&&TRADE_BULK_ITEMS.includes(l.kind));if(items.length){const cargo:Partial<Record<ItemKind,number>>={};for(const x of items)cargo[x.kind as ItemKind]=(cargo[x.kind as ItemKind]||0)+x.amount;u.itemCargo=cargo;}else if(u.tradeNeedsId!==undefined)u.itemCargo=undefined;}
/** Allocate the exact escrow before handing anything over. Capacity may have
 * changed since acceptance; a short allocation refunds rather than losing stock. */
function allocateSide(g:Game,ids:number[],side:TradeSide):TradeLine[]|null{
 const lines:TradeLine[]=[],animals=side.animals?[...side.animals]:undefined;
 const food=side.foodLots?{...side.foodLots}:undefined;let left=side.amount;
 if(food&&(side.kind!=='food'||!validFoodLots(food,left,LAND_FOOD_ESCROW_LIMIT)))return null;
 for(const id of ids){const u=unitOf(g,id);if(!u)return null;const take=Math.min(left,landLoadCapacity(g,u,side.kind));if(take<=0)continue;
  let foodLots:CarriedFoodLots|undefined;
  if(food){foodLots={};let need=take;for(const kind of FOOD_KINDS){const n=Math.min(food[kind]||0,need);if(n>0){foodLots[kind]=n;food[kind]!-=n;need-=n;}if(need<=1e-9)break;}if(need>1e-7)return null;}
  lines.push({unitId:id,kind:side.kind,amount:take,animals:animals?animals.splice(0,take):undefined,...(foodLots?{foodLots}:{})});left-=take;
 }
 return left<=1e-7?lines:null;
}
export function finishOffer(g:Game,o:TradeOffer,phase:'complete'|'failed',reason:string){if(o.water){closeWaterTrade(g,o);if(o.get.amount>0)refundEscrow(g,o,'get');}o.phase=phase;o.reason=reason;for(const id of [...o.carriers,...o.escorts]){const u=unitOf(g,id);if(u&&u.tradeNeedsId===o.id)release(g,u);}o.carriers=[];o.escorts=[];o.ready=[];if(phase==='complete'){row(g,o.from).completed++;dealKept(g,o.from,o.to,o.give.kind,o.get.kind,o.volume);}else{if(reason==='became-foe')faithBroken(g,o.from,o.to);row(g,o.from).failed++;note(g,o.from,'failed-'+reason);}}
function refundEscrow(g:Game,o:TradeOffer,side:'give'|'get'){const s=o[side],team=side==='give'?o.from:o.to;if(s.amount>0)addStock(g,team,s.kind,s.amount,s.animals,undefined,s.foodLots);if(s.amount>0)receipt(g,o,'refunded',team,s.kind,s.amount);s.amount=0;s.animals=undefined;delete s.foodLots;}
function abort(g:Game,o:TradeOffer,reason:string){
 o.reason=reason;note(g,o.from,'abort-'+reason);
 if(o.water&&o.phase!=='loading'){if(o.get.amount>0)refundEscrow(g,o,'get');o.phase='aborting';return;} // the boat brings home what it still holds
 if(!o.paid&&o.get.amount>0)refundEscrow(g,o,'get');
 if(o.phase==='loading'||!o.lines.length){if(o.phase==='loading'&&o.give.amount>0)refundEscrow(g,o,'give');finishOffer(g,o,'failed',reason);return;}
 o.phase='aborting';}
function unload(g:Game,o:TradeOffer,u:Unit){for(const l of o.lines.filter(l=>l.unitId===u.id)){addStock(g,o.from,l.kind,l.amount,l.animals,o.get.penId,l.foodLots);if(l.kind==='coins'&&l.kind===o.get.kind&&o.paid)coinPassed(g,o.to,o.from,l.amount);receipt(g,o,l.kind===o.get.kind&&o.paid?'delivered':'refunded',o.from,l.kind,l.amount,u.id,l.kind===o.get.kind&&o.paid?o.fairGet:undefined);if(o.paid)o.getDelivered=(o.getDelivered||0)+l.amount;}
 o.lines=o.lines.filter(l=>l.unitId!==u.id);setCarry(u,o.lines);}
function reconcile(g:Game,o:TradeOffer){
 const before=o.carriersLost;
 for(const id of [...o.carriers]){if(alive(g,o,id))continue;const u=unitOf(g,id);o.carriers=o.carriers.filter(x=>x!==id);o.carriersLost++;
  for(const l of o.lines.filter(l=>l.unitId===id)){o.lostAmount+=l.amount;if(TRADE_GOODS[l.kind].cat==='resource'||TRADE_BULK_ITEMS.includes(l.kind))o.lostToParcel+=l.amount;receipt(g,o,'lost',o.from,l.kind,l.amount,id);}
  o.lines=o.lines.filter(l=>l.unitId!==id);o.ready=o.ready.filter(x=>x!==id);if(u&&u.tradeNeedsId===o.id){u.tradeNeedsId=undefined;}}
 for(const id of [...o.escorts]){if(alive(g,o,id))continue;o.escorts=o.escorts.filter(x=>x!==id);o.escortsLost++;const u=unitOf(g,id);if(u&&u.tradeNeedsId===o.id)u.tradeNeedsId=undefined;}
 const lost=o.carriersLost>before;if(lost&&!o.paid&&(o.phase==='loading'||o.phase==='outbound')&&o.carriers.length){abort(g,o,'carrier-lost');return;}
 if(!o.carriers.length&&ACTIVE.includes(o.phase)){if(o.phase==='loading'){abort(g,o,'carrier-lost');}else{if(!o.paid&&o.get.amount>0)refundEscrow(g,o,'get');finishOffer(g,o,'failed','carrier-lost');}}}
export function tickTradeNeeds(g:Game,_dt:number){
 const s=g.state.tradeNeeds;if(!s)return;
 for(const o of s.offers){if(!OPEN.includes(o.phase))continue;
  if(o.phase==='proposed'){if(g.state.time>=o.answerAt)evaluate(g,o);continue;}
  reconcile(g,o);if(!OPEN.includes(o.phase))continue;
  if(o.water){tickWaterTrade(g,o);continue;}
  const age=g.state.time-(o.startedAt??o.createdAt);
  if(o.phase==='loading'){if(age>TRADE_NEEDS_RULES.loadingSeconds){abort(g,o,'loading-timeout');continue;}
   // Readiness is re-checked at the handoff: every carrier must be standing at a cache right now.
   if(o.carriers.every(id=>o.ready.includes(id))&&o.escorts.every(id=>o.ready.includes(id)||!alive(g,o,id))&&!o.carriers.every(id=>atCacheNow(g,unitOf(g,id)!,o.from))){o.ready=o.ready.filter(id=>atCacheNow(g,unitOf(g,id)!,o.from));continue;}
   if(o.carriers.every(id=>o.ready.includes(id))&&o.escorts.every(id=>o.ready.includes(id)||!alive(g,o,id))){
    const lines=allocateSide(g,o.carriers,o.give);if(!lines){abort(g,o,'loading-capacity-changed');continue;}
    o.lines=lines;for(const l of lines)receipt(g,o,'loaded',o.from,l.kind,l.amount,l.unitId);o.give.amount=0;o.give.animals=undefined;delete o.give.foodLots;for(const id of o.carriers)setCarry(unitOf(g,id)!,o.lines);
    o.escortsArmed=o.escorts.filter(id=>unitOf(g,id)?.militia).length;o.phase='outbound';o.startedAt=g.state.time;o.ready=[];o.reason='Walking to the partner hall with the reserved goods';}
   continue;}
  if(age>Math.max(TRADE_NEEDS_RULES.journeySeconds,dist(g.campOf(o.from),o.hall)*1.6)&&(o.phase==='outbound'||o.phase==='returning')){if(o.phase==='outbound')abort(g,o,'journey-timeout');else{abort(g,o,'journey-timeout');}continue;}
  if(o.phase==='outbound'&&g.isFoe(o.from,o.to)){abort(g,o,'became-foe');continue;}
  if(o.phase==='outbound'){const us=o.carriers.map(id=>unitOf(g,id)!);
   if(us.every(u=>localSettlementHall(g,u,o.to))){
    observePartnerStock(g,o.from,o.to,us[0]);
    const paymentLines=allocateSide(g,o.carriers,o.get);if(!paymentLines){abort(g,o,'return-capacity-changed');continue;}
    // Meeting: partner receives the offered goods and pays from its reserved escrow.
    for(const l of o.lines){addStock(g,o.to,l.kind,l.amount,l.animals,o.give.penId,l.foodLots);if(l.kind==='coins')coinPassed(g,o.from,o.to,l.amount);receipt(g,o,'paid',o.to,l.kind,l.amount,l.unitId);o.giveDelivered=(o.giveDelivered||0)+l.amount;}
    fairDues(g,o.from,o.to,(o.giveDelivered||0)*TRADE_GOODS[o.give.kind].worth);o.lines=paymentLines;for(const l of paymentLines)receipt(g,o,'loaded',o.to,o.get.kind,l.amount,l.unitId,o.fairGet);
    o.get.amount=0;o.get.animals=undefined;delete o.get.foodLots;o.paid=true;for(const u of us)setCarry(u,o.lines);o.phase='returning';o.ready=[];o.reason='Carrying the partner’s payment home';o.startedAt=g.state.time;}
   continue;}
  if(o.phase==='returning'||o.phase==='aborting'){
   if(!o.lines.length){finishOffer(g,o,o.phase==='returning'?'complete':'failed',o.phase==='returning'?'Delivered':o.reason);continue;}}
 }
}
/** Drives one carrier or escort; returns true when the person is committed to an offer. */
export function tradeNeedsAI(g:Game,u:Unit,dt:number){
 if(u.tradeNeedsId===undefined)return false;
 const o=g.state.tradeNeeds?.offers.find(o=>o.id===u.tradeNeedsId&&ACTIVE.includes(o.phase));
 if(!o||(!o.carriers.includes(u.id)&&!o.escorts.includes(u.id))){u.tradeNeedsId=undefined;return false;}
 if(o.water)return waterTradeAI(g,o,u,dt);
 const walk=(p:{x:number;z:number},text:string)=>{u.order='hold';u.workReason=text;u.tx=p.x;u.tz=p.z;g.steer(u,dt);};
 const atCache=()=>{for(const d of supplyDrops(g,o.from)){const p=supplyApproach(g,u,d);if(!p)continue;if(supplyReached(g,u,d,p))return true;walk(p,'Walking to the home cache');return false;}return false;};
 const carrier=o.carriers.includes(u.id);
 if(!carrier){const lead=o.carriers.map(id=>unitOf(g,id)).find(x=>x&&x.hp>0);if(!lead)return true;
  if(o.phase==='loading'){if(!u.militia&&!u.caravanArmed){if(atCache()){if(!equipCaravan(g,u)){o.escorts=o.escorts.filter(x=>x!==u.id);release(g,u);o.reason='An escort could not be armed from real stock';return false;}if(!o.ready.includes(u.id))o.ready.push(u.id);}return true;}
   if(atCache()&&!o.ready.includes(u.id))o.ready.push(u.id);return true;}
  if(dist(u,lead)>5)walk(lead,'Escorting the trading party');else{u.order='hold';u.workReason='Guarding the trading party';}return true;}
 if(o.phase==='loading'){if(atCache()&&!o.ready.includes(u.id)){
   if(u.carry>0&&u.carryType){if(u.carryType==='food')receiveCarriedFood(g,o.from,u);else addStock(g,o.from,u.carryType,u.carry);u.carry=0;u.carryType=null;delete u.carryFood;delete u.carryFoodLots;} // what was in hand goes into the store first
   o.ready.push(u.id);}return true;}
 if(o.phase==='outbound'){if(!localSettlementHall(g,u,o.to))walk(o.hall,'Carrying reserved goods to the partner hall');else{u.order='hold';u.workReason='Waiting at the partner hall for the party';}return true;}
 if(o.phase==='returning'||o.phase==='aborting'){if(atCache())unload(g,o,u);return true;}
 return true;}

/** Carriers standing at the partner hall see that partner's stores; nothing is learned remotely. */
export function observePartnerStock(g:Game,viewer:number,partner:number,observer:Unit){
 if(!localSettlementHall(g,observer,partner)||observer.team!==viewer)return false;
 const s=root(g),list=s.observations??=[],stock:Partial<Record<GoodKind,number>>={};for(const k of tradeKindsFor(g))stock[k]=tradeStock(g,partner,k);
 const i=list.findIndex(r=>r.viewer===viewer&&r.partner===partner);const rec={viewer,partner,observedAt:g.state.time,observerId:observer.id,stock};
 if(i>=0)list[i]=rec;else list.push(rec);while(list.length>TRADE_NEEDS_RULES.maximumObservations)list.shift();return true;}
/** Last-observed knowledge only: a copy of what the viewer's own people saw and when; never live partner stock. */
export function observedPartnerStock(g:Game,viewer:number,partner:number){
 const r=g.state.tradeNeeds?.observations?.find(r=>r.viewer===viewer&&r.partner===partner);
 if(!r)return null;return{partner,observedAt:r.observedAt,ageSeconds:Math.max(0,g.state.time-r.observedAt),stock:{...r.stock},source:'carriers at partner hall' as const};}
function atCacheNow(g:Game,u:Unit|undefined,team:number){if(!u)return false;for(const d of supplyDrops(g,team)){const p=supplyApproach(g,u,d);if(p&&supplyReached(g,u,d,p))return true;}return false;}
/** Interruption seam (via pauseCoastalTrade ← interruptMission): a direct order or emergency releases this
 * person from the offer without overwriting the new command. A carried resource load stays physically on the
 * body (it already belongs to the carrier's own society before and after payment); escrow is reconciled by
 * the normal lifecycle. A land shipment must arrive whole before the partner pays. */
export function pauseTradeNeeds(g:Game,u:Unit){
 const id=u.tradeNeedsId;if(id===undefined)return false;u.tradeNeedsId=undefined;
 const o=g.state.tradeNeeds?.offers.find(o=>o.id===id);if(!o)return true;
 for(const l of o.lines.filter(l=>l.unitId===u.id)){if(TRADE_GOODS[l.kind].cat==='resource'&&u.carryType===l.kind&&u.carry>=l.amount||TRADE_BULK_ITEMS.includes(l.kind)&&(u.itemCargo?.[l.kind as ItemKind]||0)>=l.amount)receipt(g,o,'refunded',u.team,l.kind,l.amount,u.id);else{o.lostAmount+=l.amount;receipt(g,o,'lost',o.from,l.kind,l.amount,u.id);}}
 o.lines=o.lines.filter(l=>l.unitId!==u.id);
 const carrierInterrupted=o.carriers.includes(u.id);
 if(carrierInterrupted){o.carriers=o.carriers.filter(x=>x!==u.id);o.carriersLost++;}
 o.escorts=o.escorts.filter(x=>x!==u.id);o.ready=o.ready.filter(x=>x!==u.id);note(g,o.from,'interrupted');
 if(carrierInterrupted&&!o.water&&!o.paid&&(o.phase==='loading'||o.phase==='outbound'))abort(g,o,'carrier-interrupted');
 else if(!o.carriers.length&&ACTIVE.includes(o.phase)){if(o.phase==='loading'){abort(g,o,'carrier-interrupted');}else{if(!o.paid&&o.get.amount>0)refundEscrow(g,o,'get');finishOffer(g,o,'failed','carrier-interrupted');}}
 else if(o.water&&!o.paid&&ACTIVE.includes(o.phase))abort(g,o,'carrier-interrupted');
 return true;}
export function tradeNeedsDiagnostics(g:Game){const s=g.state.tradeNeeds;return{rules:TRADE_NEEDS_RULES,teams:s?.teams??[],open:(s?.offers||[]).filter(o=>OPEN.includes(o.phase)).length,offers:s?.offers.length??0,receipts:s?.receipts.length??0};}

/** Earlier rivals could quote the fractional remainder above their food reserve.
 * Retire only matching, uncommitted terms on the private decode copy. No cargo
 * changes hands. Other malformed quotes still go through strict validation. */
export function retireFractionalFoodOffers(s:GameState){
 const offers=s.tradeNeeds?.offers;
 if(!Array.isArray(offers)||offers.length>TRADE_NEEDS_RULES.maximumOffers)return;
 for(const o of offers){
  if(!o||!Number.isInteger(o.from)||o.from<=0||o.from===3||o.give?.kind!=='food'||
     !['proposed','declined'].includes(o.phase)||o.reserved!==false||o.paid!==false||
     o.lines?.length!==0||o.carriers?.length!==0||o.escorts?.length!==0||o.ready?.length!==0||
     o.give.foodLots!==undefined||o.get?.foodLots!==undefined)continue;
  const q=o.quoted,n=o.give.amount,target=TRADE_GOODS[o.get?.kind];
  if(!q||Array.isArray(q)||Object.keys(q).length!==2||!target||!Number.isFinite(n)||Number.isInteger(n)||
     n<TRADE_GOODS.food.lot||n>TRADE_GOODS.food.maxLot||q.giveAmount!==n||
     q.getAmount!==o.get.amount||!Number.isSafeInteger(q.getAmount)||q.getAmount<target.lot||
     q.getAmount!==Math.min(target.maxLot,Math.floor(o.fairGet*(1-o.spread)+1e-9)))continue;
  o.phase='declined';o.reason='Expired fractional food offer';delete o.quoted;
 }
}

/** An earlier rival could commit the fractional remainder above its food
 * reserve. Once paid/reserved it is a real quantity, not a new proposal to
 * round or discard. Recognize only the old price formula and its original
 * food volume, with escrow and cargo agreeing with the current journey phase.
 * The ordinary whole-save validators still check every carrier and lot. */
function validCommittedFractionalFoodQuote(o:TradeOffer,q:NonNullable<TradeOffer['quoted']>,get:Good){
 const n=q.giveAmount,eq=(a:number,b:number)=>Number.isFinite(a)&&Math.abs(a-b)<=1e-7;
 const food=TRADE_GOODS.food;
 if(!isRivalTeam(o.from)||o.give.kind!=='food'||o.get.kind==='food'||o.reserved!==true||typeof o.paid!=='boolean'||
    !Number.isFinite(n)||Number.isInteger(n)||n<food.lot||n>food.maxLot||q.getAmount<get.lot||
    !eq(o.volume,n*food.worth)||!Number.isFinite(o.fairGet)||!Number.isFinite(o.spread)||
    q.getAmount!==Math.min(get.maxLot,Math.floor(o.fairGet*(1-o.spread)+1e-9))||
    typeof o.startedAt!=='number'||!Number.isFinite(o.startedAt)||o.startedAt<o.createdAt||!Array.isArray(o.lines))return false;
 if(o.phase==='loading')return !o.paid&&eq(o.give.amount,n)&&o.get.amount===q.getAmount&&o.lines.length===0;
 if(o.give.amount!==0)return false;
 if(o.phase==='outbound')return !o.paid&&o.get.amount===q.getAmount&&o.lines.every(l=>l?.kind==='food')&&eq(o.lines.reduce((sum,l)=>sum+l.amount,0),n);
 if(!['returning','aborting','complete','failed'].includes(o.phase)||o.get.amount!==0)return false;
 if((o.phase==='returning'||o.phase==='complete')&&!o.paid)return false;
 if(o.paid?!eq(o.giveDelivered??0,n):(o.giveDelivered??0)!==0)return false;
 const kind=o.paid?o.get.kind:o.give.kind,limit=o.paid?q.getAmount:n;
 const held=o.lines.reduce((sum,l)=>sum+(l?.amount??NaN),0);
 return o.lines.every(l=>l?.kind===kind)&&Number.isFinite(held)&&held>=0&&held<=limit+1e-7;
}

/** A missing quote predates saved terms. Once a caravan loads, remaining cargo
 * can be smaller than its quote, but an unaccepted proposal must match exactly. */
export function validTradeQuote(o:TradeOffer){
 const q=o.quoted;
 if(q===undefined)return true;
 if(!q||typeof q!=='object'||Array.isArray(q)||Object.keys(q).some(k=>k!=='giveAmount'&&k!=='getAmount'))return false;
 const give=TRADE_GOODS[o.give?.kind],get=TRADE_GOODS[o.get?.kind];
 if(!give||!get||!Number.isSafeInteger(q.getAmount)||q.getAmount<1||q.getAmount>lotCap(o,o.get.kind))return false;
 if(!Number.isSafeInteger(q.giveAmount))return validCommittedFractionalFoodQuote(o,q,get);
 if(q.giveAmount<1||q.giveAmount>lotCap(o,o.give.kind))return false;
 return o.phase!=='proposed'||(q.giveAmount===o.give.amount&&q.getAmount===o.get.amount);
}

/** Saves from before the rule in arms/setDown.ts: a trader who put his load down to fight. That load is written off as lost on the road and the journey goes on; every other bargain stays as it is. */
export function mendTradeLoads(s:GameState):number{
 let n=0;for(const o of s.tradeNeeds?.offers??[]){if(!['outbound','returning','aborting'].includes(o?.phase)||!Array.isArray(o.lines))continue;
  o.lines=o.lines.filter((l:TradeLine)=>{if(TRADE_GOODS[l?.kind]?.cat!=='resource'||l.kind==='food')return true;const u=s.units.find(u=>u.id===l.unitId);if(!u||u.hp<=0||u.carry>0)return true;o.lostAmount=(o.lostAmount||0)+l.amount;n++;return false;});}
 return n;
}
export function validTradeNeedsState(s:GameState){
 const t=s.tradeNeeds;const refs=s.units.filter(u=>u.tradeNeedsId!==undefined);
 if(t===undefined)return refs.length===0;
 const fin=(n:unknown,max=1e9)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=max;
 if(!t||t.version!==1||!Array.isArray(t.teams)||!Array.isArray(t.offers)||!Array.isArray(t.cooldowns)||!Array.isArray(t.receipts)||t.offers.length>TRADE_NEEDS_RULES.maximumOffers||t.cooldowns.length>TRADE_NEEDS_RULES.maximumCooldowns||t.receipts.length>TRADE_NEEDS_RULES.maximumReceipts)return false;
 const phases=['proposed','loading','outbound','returning','aborting','complete','declined','failed'],teams=s.tribes.length,ids=new Set<number>();
 for(const r of t.teams)if(!Number.isInteger(r.team)||r.team<0||r.team>=teams||!fin(r.nextReviewAt)||!fin(r.proposed)||!fin(r.declined)||!fin(r.completed)||!fin(r.failed)||!r.mix||!r.reasons)return false;
 for(const c of t.cooldowns)if(!TRADE_GOODS[c.give]||!TRADE_GOODS[c.get]||!Number.isInteger(c.team)||!Number.isInteger(c.partner)||!fin(c.until)||!fin(c.declines))return false;
 for(const r of t.receipts)if(!['loaded','paid','delivered','refunded','lost'].includes(r.stage)||!TRADE_GOODS[r.kind]||!fin(r.amount))return false;
 const half=(s.worldOptions?.size||1040)/2;
 for(const o of t.offers){if(ids.has(o.id)||!Number.isInteger(o.id)||o.id<1||o.id>=s.nextId)return false;ids.add(o.id);
  if(Math.abs(o.hall?.x)>half||Math.abs(o.hall?.z)>half)return false;if(o.phase==='proposed'&&o.reserved)return false;
  const members=[...(o.carriers||[]),...(o.escorts||[])];if(new Set(members).size!==members.length||new Set(o.ready||[]).size!==(o.ready||[]).length||(o.ready||[]).some((id:number)=>!members.includes(id)))return false;
  if(['outbound','returning','aborting'].includes(o.phase))for(const id of o.carriers||[]){const res=(o.lines||[]).filter((l:TradeLine)=>l.unitId===id&&TRADE_GOODS[l.kind]?.cat==='resource');const its=(o.lines||[]).filter((l:TradeLine)=>l.unitId===id&&TRADE_BULK_ITEMS.includes(l.kind));const u=s.units.find(u=>u.id===id);for(const l of its){const want=its.filter((x:TradeLine)=>x.kind===l.kind).reduce((n:number,x:TradeLine)=>n+x.amount,0);if(!u||Math.abs(((u.itemCargo as Record<string,number>|undefined)?.[l.kind]||0)-want)>1e-6)return false;}if(!res.length)continue;if(!u||res.length>1||u.carryType!==res[0].kind||Math.abs(u.carry-res[0].amount)>1e-6)return false;}
  if(!phases.includes(o.phase)||!Number.isInteger(o.from)||!Number.isInteger(o.to)||o.from<0||o.from>=teams||o.to<0||o.to>=teams||o.from===o.to||!TRADE_GOODS[o.give.kind]||!TRADE_GOODS[o.get.kind]||!fin(o.give.amount)||!fin(o.get.amount)||!fin(o.fairGet)||!fin(o.spread,1)||!fin(o.risk,1)||!fin(o.trust,1)||!fin(o.createdAt)||!fin(o.answerAt)||!o.hall||!Number.isFinite(o.hall.x)||!Number.isFinite(o.hall.z)||Math.abs(o.hall.x)>1e5||Math.abs(o.hall.z)>1e5)return false;
  if(!Array.isArray(o.carriers)||!Array.isArray(o.escorts)||!Array.isArray(o.lines)||!Array.isArray(o.ready)||o.carriers.length>(o.water?20:TRADE_NEEDS_RULES.maximumCarriers)||o.escorts.length>TRADE_NEEDS_RULES.maximumEscorts)return false;
  const open=ACTIVE.includes(o.phase);if(!open&&(o.carriers.length||o.escorts.length||o.lines.length))return false;if(open&&!o.reserved)return false;
  if(!validWaterTrip(o.water,s)||!validTradeQuote(o))return false;
  for(const side of [o.give,o.get])if(side.foodLots!==undefined&&(side.kind!=='food'||!validFoodLots(side.foodLots,side.amount,o.water?TRADE_FOOD_RULES.maximumUnits:LAND_FOOD_ESCROW_LIMIT)))return false;
  for(const l of o.lines){if(!o.carriers.includes(l.unitId)||!TRADE_GOODS[l.kind]||!fin(l.amount)||l.foodLots!==undefined&&(l.kind!=='food'||!validFoodLots(l.foodLots,l.amount)))return false;if(l.foodLots){const u=s.units.find(u=>u.id===l.unitId);if(!u||u.carryFoodLots===undefined||FOOD_KINDS.some(k=>Math.abs((carriedFoodLots(u)[k]||0)-(l.foodLots![k]||0))>1e-7))return false;}}
  for(const id of [...o.carriers,...o.escorts]){const u=s.units.find(u=>u.id===id);if(!u||u.tradeNeedsId!==o.id)return false;}}
 if(t.observations!==undefined){if(!Array.isArray(t.observations)||t.observations.length>TRADE_NEEDS_RULES.maximumObservations)return false;const pairs=new Set<string>();
  for(const r of t.observations){if(!r||!Number.isInteger(r.viewer)||!Number.isInteger(r.partner)||r.viewer<0||r.partner<0||r.viewer>=teams||r.partner>=teams||r.viewer===r.partner||!fin(r.observedAt)||r.observedAt>s.time+1e-6||!Number.isSafeInteger(r.observerId)||r.observerId<1||r.observerId>=s.nextId||!r.stock||typeof r.stock!=='object'||Array.isArray(r.stock))return false;
   const key=r.viewer+':'+r.partner;if(pairs.has(key))return false;pairs.add(key);for(const [k,n]of Object.entries(r.stock))if(!TRADE_GOODS[k as GoodKind]||!fin(n))return false;}}
 for(const u of refs){const o=t.offers.find(o=>o.id===u.tradeNeedsId&&ACTIVE.includes(o.phase));if(!o||(!o.carriers.includes(u.id)&&!o.escorts.includes(u.id)))return false;}
 return true;}

/** Goods of the Renaissance and Industrial ages: a people asks for what its own works and fields use. */
const WORKS_EAT:Partial<Record<GoodKind,readonly [works:string,amount:number][]>>={mercury:[['silverYard',3]],cotton:[['cottonMill',24]],guano:[['saltpetreWorks',12]],saltpetre:[['powderMill',12]],sulphur:[['powderMill',4],['mercuryWorks',4]],ink:[['printShop',3]],coal:[['cottonMill',12],['steelworks',12]]};
function modernAppetite(g:Game,team:number,k:GoodKind){
 const eat=WORKS_EAT[k];if(!eat||team===0||g.state.ladderE!==1||g.tribe(team).age<5)return 0;let n=0;
 for(const[type,amount]of eat)if(g.state.buildings.some(b=>b.team===team&&b.type===type&&b.hp>0&&g.finished(b)))n+=amount;return n;
}
/** LATE1: a rival keeps (and so asks for) the coke and pig iron the step into the Industrial Age needs, holders of a coal seam keep some coal;
 * once industrial they keep a working stock. The player sets no reserve (they choose what to trade). */
function industrialReserve(g:Game,team:number,k:'coal'|'coke'|'pigIron'){
 if(team===0||g.state.ladderE!==1)return 0;const age=g.tribe(team).age;if(age<INDUSTRY_RULES.cokeAge)return 0;
 if(k==='coal')return holdsLode(g,team,'coal')?8:0;
 return k==='coke'?INDUSTRY_RULES.advanceCoke:INDUSTRY_RULES.advancePigIron;
}

/** ELEC1: a rival in the Industrial Age keeps (and so asks for) the wire and the dynamo the step into the Electric Age needs. The player sets no reserve. */
function electricReserve(g:Game,team:number,k:'copperWire'|'dynamo'){
 if(team===0||g.state.ladderF!==1||g.tribe(team).age<ELECTRIC_RULES.powerAge)return 0;
 return k==='copperWire'?ELECTRIC_RULES.advanceWire:ELECTRIC_RULES.advanceDynamo;
}
