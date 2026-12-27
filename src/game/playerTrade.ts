import {FUTURE_GOODS,FUTURE_GOOD_KINDS,type FutureGood} from './eras/goods';
import {takeOffer} from './commerce/offers';
import type {Game} from './sim';
import {WORK_TOOLS,WORK_TOOL_IDS,type WorkToolId} from './workTools';
import {sellCaptive} from './captiveDealings';
import {mintCoins,meltCoins,strikeSilver} from './coinage';
import {craftContainer,type ContainerKind} from './containers';
import {transferMigrants,type MigrantPayKind} from './migrantTrade';
import {pressRegional,consumeRegional,pressingOutlook} from './regionalGoods';
import {adorn,type AdornTarget} from './ladder/adorn';
import {holdLoads,holdOf} from './shipHold';
import {courseTo,idleHulls} from './tradeByWater';
import {partnerTradeIntel,TRADE_INTEL_RULES} from "./tradeIntel";
import {tradeAnswerBlocker,observedPartnerStock,promisedStock,tradeSpread,tradeWorth,TRADE_GOODS,TRADE_SELECTABLE_KINDS,TRADE_NEEDS_RULES,proposePlayerTrade,answerTradeOffer,tradeStock,tradeKindsFor,lotCap,type GoodKind,type TradeOffer,type TradeOfferPhase} from './tradeNeeds';
export type PlayerTradeCommand={kind:'propose-needs-trade';team:number;give:GoodKind;get:GoodKind;amount:number;counterTo?:number;expectedReturn?:number}|{kind:'take-best-offer';key:string}|{kind:'answer-needs-trade';offerId:number;accept:boolean}|{kind:'mint-coins';copper:number}|{kind:'melt-coins';coins:number}|{kind:'strike-silver';silver:number}|{kind:'sell-captive';prisonerId:number;buyerId:number}|{kind:'press-regional';good:'oliveOil'|'wine';batches:number}|{kind:'consume-regional';good:'oliveOil'|'wine';jars:number}|{kind:'craft-container';container:ContainerKind;count:number}|{kind:'adorn';adorn:AdornTarget}|{kind:'transfer-migrants';direction:'send'|'receive';unitIds:number[];counterpartId:number;payKind:MigrantPayKind};
export const PLAYER_TRADE_RULES={maximumOffers:12,maximumPartners:64} as const;
export const PLAYER_TRADE_NAMES:Record<GoodKind,string>={...Object.fromEntries(WORK_TOOL_IDS.map(k=>[k,WORK_TOOLS[k].name])) as Record<WorkToolId,string>,spices:'Spices',sugar:'Sugar',tea:'Tea',coffee:'Coffee',tobacco:'Tobacco',opium:'Opium',mercury:'Quicksilver',cotton:'Raw cotton',guano:'Bird dung',food:'Food',wood:'Timber',stone:'Stone',copper:'Copper',iron:'Iron',spears:'Spears',bows:'Bows',blades:'Blades',paddedArmor:'Padded armour',cordage:'Cordage',basket:'Baskets',pottery:'Pottery',cloth:'Cloth',leather:'Leather',skinClothes:'Skin clothing',hideCoat:'Hide coats',woolCloth:'Wool cloth',woolCoat:'Wool coats',goat:'Goats',coins:'Coins',oliveOil:'Olive oil',wine:'Wine',tinOre:'Tin ore',tin:'Tin',bronze:'Bronze',saltLoaf:'Salt loaves',lead:'Lead',silver:'Silver',gold:'Gold nuggets',pitch:'Pitch',heavyRope:'Heavy rope',sailcloth:'Sailcloth',saltpetre:'Saltpetre',sulphur:'Sulphur',blueCloth:'Woad-blue cloth',purpleCloth:'Purple cloth',marbleSlab:'Marble slabs',broadcloth:'Broadcloth',glassPane:'Window glass',ink:'Ink',coal:'Coal',coke:'Coke',pigIron:'Pig iron',copperWire:'Copper wire',dynamo:'Dynamos',arcLamp:'Arc lamps',telegraphSet:'Telegraph sets',flint:'Flint',...Object.fromEntries(FUTURE_GOOD_KINDS.map(k=>[k,FUTURE_GOODS[k].name])) as Record<FutureGood,string>};
export const playerTradeGood=(v:unknown):v is GoodKind=>typeof v==='string'&&TRADE_SELECTABLE_KINDS.includes(v as GoodKind);
export type PlayerTradeOfferView={id:number;from:number;to:number;partner:number;partnerName:string;give:{kind:GoodKind;amount:number};get:{kind:GoodKind;amount:number};phase:TradeOfferPhase;status:string;canAnswer:boolean;answerIssue:string|null;unavailable?:boolean;remedy?:string;answerBy:number|null;ownCarriers:number|null;/** seconds of game time left to answer (incoming, still open) */answerLeft?:number|null;};
export type PlayerTradeModel={kind:'needs-trade';presses?:ReturnType<typeof pressingOutlook>[];/** game clock when read, so the sheet can age offers without a second source */now?:number;team:number|null;partnerKnown:boolean;partners:{id:number;name:string}[];goods:{kind:GoodKind;label:string;held:number;promised?:number;maxOffer:number;lot?:number;offerWorth?:number;askWorth?:number;seen?:number;report?:'short'|'plenty'}[];offers:PlayerTradeOfferView[]};
/** Saved facts only. A display query never observes distant halls or creates knowledge. */
function knownPartners(g:Game){
 const ids=new Set((g.state.observedSettlements||[]).filter(f=>f.observer===0&&f.active).map(f=>f.owner));
 // A saved owned journey is an explicit legacy endpoint, not an unknown global hall.
 for(const u of g.state.units)if(u.team===0&&u.hp>0&&u.settlementJourney&&(u.trade||u.visit||u.envoy))ids.add(u.settlementJourney.owner);
 return [...ids].filter(id=>id>0&&id!==3&&!!g.state.tribes[id]).sort((a,b)=>a-b).slice(0,PLAYER_TRADE_RULES.maximumPartners).map(id=>({id,name:g.tribe(id).name}));
}
// Only share a practical next step for the player. Never forward private counts,
// troop assignments, or the exact state of an unseen caravan to the UI.
function tradeRemedy(code:string,incoming:boolean):string {
 switch(code){
  case 'foe':case 'became-foe':return 'At war. Make peace before trading.';
  case 'no-need':return 'They have enough. Offer a different good.';
  case 'no-surplus':case 'partner-short':return incoming?'Gather more goods before accepting.':'They cannot spare that much. Ask for less.';
  case 'no-boat':case 'no-land-route':return incoming?'No passage available. Try another village.':'No passage. Connect the villages or ready a boat.';
  case 'too-heavy':case 'loading-capacity-changed':return 'The load is too heavy. Offer a smaller amount.';
  case 'no-carriers':case 'home-short':return incoming?'They cannot send anyone. Try again later.':'No spare carriers. Free an adult or offer less.';
  case 'proposer-short':return incoming?'They cannot supply the goods. Try another offer.':'You are short of goods. Offer less.';
  case 'carrier-interrupted':case 'carrier-lost':return 'The journey was interrupted. Send another party.';
  case 'partner-no-pen':return incoming?'Build a pen before taking animals.':'Try a different good. They need pen space.';
  case 'no-pen':return incoming?'They need pen space. Try a different good.':'Build a pen before taking animals.';
  case 'journey-timeout':case 'loading-timeout':return 'The journey took too long. Try a nearer village.';
  default:return 'The exchange fell through. Try different goods.';
 }
}
function answerIssue(g:Game,o:TradeOffer){
 if(o.to!==0||o.from===0||o.from===3||o.phase!=='proposed')return {message:'This offer is not awaiting your answer'};
 if(g.state.time<o.answerAt)return {message:'The offer has not arrived'};
 if(g.state.time>=o.answerAt+TRADE_NEEDS_RULES.playerAnswerSeconds)return {message:'The offer has expired'};
 const blocker=tradeAnswerBlocker(g,o);
 if(blocker==='no-surplus'){
  const missing=Math.ceil(o.get.amount-tradeStock(g,0,o.get.kind));
  return {message:`Need ${missing} more ${PLAYER_TRADE_NAMES[o.get.kind].toLowerCase()} to accept.`,canCounter:true};
 }
 return blocker?{message:tradeRemedy(blocker,true)}:null;
}
const phaseText:Record<TradeOfferPhase,string>={proposed:'Proposal sent',loading:'Gathering caravan',outbound:'On the road',returning:'Bringing goods home',aborting:'Returning remaining goods',complete:'Delivered',declined:'Not agreed',failed:'Journey ended'};
const afloat:Partial<Record<TradeOfferPhase,string>>={loading:'Loading the boat',outbound:'Crossing by boat',returning:'Bringing goods home by boat',aborting:'Boat coming back'};
/** Own terms and own receipts, never another society's stock, plans, crew or route. */
export function playerTradeModel(g:Game,team?:number):PlayerTradeModel{
 const partners=knownPartners(g),now=g.state.time;
 const partner=partners.find(p=>p.id===team);
 const site=partner&&(g.state.observedSettlements||[]).find(f=>f.observer===0&&f.active&&f.owner===partner.id),hull=site?idleHulls(g,0).find(b=>courseTo(g,0,b,{team:partner!.id,x:site.x,z:site.z})):undefined;
 const rate=partner?1-tradeSpread(g,0,partner.id):0;
 const seen=partner&&observedPartnerStock(g,0,partner.id);
 const intel=partner&&partnerTradeIntel(g,0,partner.id);
 const bands=new Map<GoodKind,'short'|'plenty'>();
 const report=partner&&g.state.tradeReports?.find(r=>r.team===partner.id);
 if(report?.observation&&now-report.time<=TRADE_INTEL_RULES.freshSeconds){
  for(const [k,level] of Object.entries(report.observation.stocks)){
   if(level==='scarce'||level==='plentiful')bands.set(k as GoodKind,level==='scarce'?'short':'plenty');
  }
 }
 if(intel?.status==='current'&&(!report?.observation||intel.report.observedAt>=report.time)){
  for(const {kind,need} of intel.report.goods){
   bands.delete(kind);
   if(need==='needs'||need==='glut')bands.set(kind,need==='needs'?'short':'plenty');
  }
 }
 const pending=(o:TradeOffer)=>o.to===0&&o.phase==='proposed'&&now<o.answerAt+TRADE_NEEDS_RULES.playerAnswerSeconds;
 const offers=(g.state.tradeNeeds?.offers||[]).filter(o=>(o.from===0||o.to===0&&now>=o.answerAt)&&(team===undefined||o.from===team||o.to===team)).slice().sort((a,b)=>Number(pending(b))-Number(pending(a))||b.createdAt-a.createdAt||b.id-a.id).slice(0,PLAYER_TRADE_RULES.maximumOffers).map(o=>{
  const partner=o.from===0?o.to:o.from,incoming=o.to===0,expired=o.phase==='proposed'&&now>=o.answerAt+TRADE_NEEDS_RULES.playerAnswerSeconds;
  let phase=o.phase,status=o.water&&afloat[phase]||phaseText[phase];
  if(incoming){
   if(expired){phase='declined';status='Offer expired';}
   else if(phase==='proposed')status='Offer received';
   else if(phase==='declined')status=o.reason==='refused'?'Declined':'Could not arrange caravan';
   else if((g.state.tradeNeeds?.receipts||[]).some(r=>r.offerId===o.id&&r.team===0&&r.stage==='paid')){phase='complete';status='Goods received';}
   else if(now>o.answerAt+TRADE_NEEDS_RULES.playerAnswerSeconds+TRADE_NEEDS_RULES.journeySeconds*2){phase='failed';status='Caravan overdue';}
   else{phase='loading';status='Awaiting caravan';}
  }
  const issue=incoming?answerIssue(g,o):null;
  const unavailable=pending(o)&&!!issue&&!issue.canCounter;
  const remedy=!incoming&&(phase==='failed'||phase==='declined')?tradeRemedy(o.reason,false):undefined;
  return{unavailable,remedy,id:o.id,from:o.from,to:o.to,partner,partnerName:g.tribe(partner)?.name||'Another village',give:{kind:o.give.kind,amount:o.quoted?.giveAmount??(Number.isFinite(o.volume)?Math.round(o.volume/TRADE_GOODS[o.give.kind].worth):o.give.amount||o.giveDelivered||0)},get:{kind:o.get.kind,amount:o.quoted?.getAmount??Math.min(TRADE_GOODS[o.get.kind].maxLot,Math.floor(o.fairGet*(1-o.spread)+1e-9))},phase,status,canAnswer:incoming&&o.phase==='proposed'&&!expired,answerIssue:issue?.message??null,answerBy:incoming&&o.phase==='proposed'?o.answerAt+TRADE_NEEDS_RULES.playerAnswerSeconds:null,ownCarriers:o.from===0?o.carriers.length:null,answerLeft:incoming&&o.phase==='proposed'?Math.max(0,o.answerAt+TRADE_NEEDS_RULES.playerAnswerSeconds-now):null};
 });
 return{kind:'needs-trade',now,presses:[pressingOutlook(g,0,'oliveOil'),pressingOutlook(g,0,'wine')],team:team??null,partnerKnown:team!==undefined&&partners.some(p=>p.id===team),partners,goods:tradeKindsFor(g,TRADE_SELECTABLE_KINDS).map(kind=>({kind,label:PLAYER_TRADE_NAMES[kind],held:tradeStock(g,0,kind),promised:promisedStock(g,0,kind),maxOffer:hull?holdOf(holdLoads(hull),kind):lotCap({},kind),lot:TRADE_GOODS[kind].lot,
 ...(partner?{report:bands.get(kind),seen:seen&&seen.ageSeconds<=TRADE_INTEL_RULES.freshSeconds?seen.stock[kind]:undefined,offerWorth:tradeWorth(g,0,kind)*rate,askWorth:tradeWorth(g,partner.id,kind)}:{})})),offers};
}
export function applyPlayerTradeCommand(g:Game,c:PlayerTradeCommand){
 const no=(reason:string)=>({accepted:false,reason});
 if(c.kind==='take-best-offer'){const r=takeOffer(g,0,c.key);return{accepted:r.ok,reason:r.reason,...(r.id===undefined?{}:{projectId:r.id})};}
 if(c.kind==='sell-captive')return sellCaptive(g,c.prisonerId,c.buyerId,0);
 if(c.kind==='press-regional')return pressRegional(g,0,c.good,c.batches);
 if(c.kind==='consume-regional')return consumeRegional(g,0,c.good,c.jars);
 if(c.kind==='adorn')return adorn(g,c.adorn);
 if(c.kind==='craft-container')return craftContainer(g,0,c.container,c.count);
 if(c.kind==='transfer-migrants')return transferMigrants(g,c,0);
 if(c.kind==='mint-coins')return mintCoins(g,0,c.copper);
 if(c.kind==='melt-coins')return meltCoins(g,0,c.coins);
 if(c.kind==='strike-silver')return strikeSilver(g,0,c.silver);
 if(c.kind==='propose-needs-trade'){
  if(!Number.isSafeInteger(c.team)||c.team<=0||c.team===3||!g.state.tribes[c.team])return no('Choose another village');
  if(!playerTradeGood(c.give)||!playerTradeGood(c.get)||c.give===c.get||!Number.isSafeInteger(c.amount)||c.amount<1||c.amount>holdOf(200,c.give))return no('Choose two supported goods and a valid amount');
  if(!knownPartners(g).some(p=>p.id===c.team))return no('Find their settlement first');
  const original=c.counterTo===undefined?undefined:g.state.tradeNeeds?.offers.find(o=>o.id===c.counterTo);
  if(c.counterTo!==undefined&&(!original||original.to!==0||original.from!==c.team||original.phase!=='proposed'||
    g.state.time<original.answerAt||g.state.time>=original.answerAt+TRADE_NEEDS_RULES.playerAnswerSeconds))
   return no('That offer is no longer open. Start a new trade.');
  const r=proposePlayerTrade(g,c.team,c.give,c.get,c.amount,c.expectedReturn);
  // No goods move on a counter. A failed proposal leaves the invitation open.
  if(r.ok&&original)answerTradeOffer(g,original.id,false,true);
  return r.ok?{accepted:true,reason:'Offer sent. Goods stay in stores until agreement.',projectId:r.offer.id}:no(({'quote-changed':'The terms changed. Try a smaller amount.',cooldown:'Let this offer rest before trying again','already-trading':'Wait for your current exchange with this village to finish.',foe:'Make peace before trading.',unusable:'They cannot use this tool. Choose another good.','no-land-route':'Nobody can walk there. Build a boat at a dock first','no-surplus':'You do not hold that amount','too-large':'That is more than they can carry','low-value':'Offer more goods'} as Record<string,string>)[r.reason]||'This exchange cannot be proposed now');
 }
 const o=g.state.tradeNeeds?.offers.find(o=>o.id===c.offerId);
 if(!o||o.to!==0||o.from===0||o.from===3||o.phase!=='proposed')return no('No incoming offer awaits your answer');
 if(g.state.time<o.answerAt||g.state.time>=o.answerAt+TRADE_NEEDS_RULES.playerAnswerSeconds)return no('This offer is not available to answer');
 const issue=c.accept?answerIssue(g,o):null;if(issue)return no(issue.message);
 if(!answerTradeOffer(g,o.id,c.accept,true))return no('The offer is no longer available');
 const loading=(g.state.tradeNeeds?.offers.find(v=>v.id===o.id)?.phase)==='loading';
 return{accepted:!c.accept||loading,reason:!c.accept?'Offer declined':loading?'Agreed. Goods set aside for the journey.':tradeRemedy(o.reason,true),projectId:o.id};
}
