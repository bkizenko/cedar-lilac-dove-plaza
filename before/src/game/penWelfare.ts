import type {Game} from './sim';
import type {Livestock} from './types';
import {PEN_WATER_RULES} from './penWater';
import {penNutritionReport} from './penNutrition';
import {livestockCrowding} from './livestockCrowding';
import {insidePenGround} from './sitePreparation';
import {clearWildPlantStanding} from './ecology';
/** Plain notifications for penned animals. Nothing here changes animal state: deaths are
 * reported from what the husbandry tick actually did, warnings are pure reads of real hunger,
 * thirst, stored feed and crowding. Reports go to the chronicle (lifeHistory) and the banner. */
export const PEN_WELFARE_RULES={hungerWarning:40,thirstWarningFraction:.5,crowdingWarning:1.05,warnRepeatSeconds:90,maximumReported:96} as const;
export type PenLossCause='hunger'|'thirst'|'cold'|'unknown'|'escaped';
export type PenLossSnapshot={a:Livestock;pen:number}[];
const plural=(species:string,n:number)=>n===1?species:species==='sheep'?'sheep':species==='ox'?'oxen':species+'s';
const causeOf=(a:Livestock):PenLossCause=>(a.thirstSeconds??0)>=PEN_WATER_RULES.thirstGraceSeconds?'thirst':a.hunger>80?'hunger':'unknown';
const CAUSE_TEXT:Record<PenLossCause,string>={hunger:'died of hunger — the pen has no feed or pasture left',thirst:'died of thirst — the pen has no water',cold:'froze overnight — bring straw bedding or build a stable within 18 m',unknown:'died',escaped:'got loose when the pen was lost'};
/** Living own-team penned animals at the start of a tick. */
export function snapshotPenAnimals(g:Game):PenLossSnapshot{return(g.state.livestock??[]).filter(a=>a.hp>0&&a.ledBy===undefined&&a.team===0).slice(0,PEN_WELFARE_RULES.maximumReported).map(a=>({a,pen:a.pen}));}
export function chronicle(g:Game,text:string){const h=(g.state.lifeHistory??=[]);h.push({team:0,text:`[Herd] ${text}`,time:g.state.time});if(h.length>256)h.shift();}
/** Compare against the snapshot: every animal that is no longer alive in its pen gets one grouped notice per pen and cause. */
export function reportPenLosses(g:Game,before:PenLossSnapshot,escapedIds:Set<number>=new Set(),frozenIds?:Set<number>){
 const groups=new Map<string,{pen:number;cause:PenLossCause;species:Map<string,number>}>();
 for(const {a,pen} of before){
  if(a.hp>0)continue;
  const cause=escapedIds.has(a.id)?'escaped':frozenIds?.has(a.id)?'cold':causeOf(a),key=`${pen}:${cause}`;
  let grp=groups.get(key);if(!grp)groups.set(key,grp={pen,cause,species:new Map()});
  grp.species.set(a.species,(grp.species.get(a.species)||0)+1);
 }
 for(const grp of groups.values()){
  const total=[...grp.species.values()].reduce((n,v)=>n+v,0),remaining=(g.state.livestock??[]).filter(a=>a.pen===grp.pen&&a.hp>0).length;
  const list=[...grp.species].map(([s,n])=>`${n} ${plural(s,n)}`).join(' and ');
  const text=remaining===0&&total>1?`The whole herd in the pen is gone: ${list} ${CAUSE_TEXT[grp.cause]}`:`${list} in the pen ${CAUSE_TEXT[grp.cause]}`;
  chronicle(g,text);g.banner(text,10);
 }
}
export type PenWarning={pen:number;kind:'feed'|'water'|'cold'|'crowding';text:string};
/** Pure read: what is short in each of the village's pens right now, before animals start to die. */
export function penWelfareWarnings(g:Game):PenWarning[]{
 const out:PenWarning[]=[];
 const pens=g.state.buildings.filter(b=>b.team===0&&b.type==='pen'&&g.finished(b));
 for(const pen of pens){
  const herd=(g.state.livestock??[]).filter(a=>a.pen===pen.id&&a.hp>0&&a.ledBy===undefined);
  if(!herd.length)continue;
  const needs=penNutritionReport(g,pen);
  if(needs.cold>0)out.push({pen:pen.id,kind:'cold',text:needs.sheltered?'Bring the herd home to shelter from the frost':`${needs.cold} animal${needs.cold===1?' is':'s are'} freezing at ${needs.degrees}°C — keepers need straw or a stable within 18 m`});
  const hungry=herd.filter(a=>a.hunger>=PEN_WELFARE_RULES.hungerWarning).length;
  if(hungry>0){const none=needs.feed<=0;out.push({pen:pen.id,kind:'feed',text:none?`You have no feed for the pen — ${hungry} animal${hungry===1?'':'s'} going hungry`:`${hungry} penned animal${hungry===1?'':'s'} going hungry`});}
  else if(needs.pigs>0&&needs.feed<=0&&needs.feedPerMinute>0&&!g.state.units.some(u=>u.hp>0&&u.husbandryWork?.pen===pen.id&&!u.husbandryWork.paused&&u.husbandryWork.action==='care'&&['fetch','feed'].includes(u.husbandryWork.phase)))out.push({pen:pen.id,kind:'feed',text:'Pigs need plant feed even on grass — assign a keeper and stock grain, roots or berries'});
  if(g.state.survivalVersion===1){const thirsty=herd.filter(a=>(a.thirstSeconds??0)>=PEN_WATER_RULES.thirstGraceSeconds*PEN_WELFARE_RULES.thirstWarningFraction).length;if(thirsty>0)out.push({pen:pen.id,kind:'water',text:`The pen is short of water — ${thirsty} animal${thirsty===1?'':'s'} thirsty`});}
 }
 if(pens.length&&livestockCrowding(g,0)>PEN_WELFARE_RULES.crowdingWarning)out.push({pen:pens[0].id,kind:'crowding',text:'Pens are overcrowded — enlarge a pen or slaughter surplus animals'});
 return out;
}
const lastWarned=new WeakMap<Game,Map<string,number>>();
/** One banner + chronicle line per pen and shortage, repeated at most every warnRepeatSeconds. Not saved. */
export function announcePenWarnings(g:Game){
 let m=lastWarned.get(g);if(!m)lastWarned.set(g,m=new Map());
 for(const w of penWelfareWarnings(g)){const key=`${w.pen}:${w.kind}`,last=m.get(key);if(last!==undefined&&g.state.time-last<PEN_WELFARE_RULES.warnRepeatSeconds)continue;m.set(key,g.state.time);chronicle(g,w.text);g.banner(w.text,8);break;}
}
/** Trees and bushes standing on fenced ground (planted or regrown before the pen existed, or in an older save) are cleared so animals
 * never graze through trunks. Returns how many were removed. The pen's footprint also blocks their regrowth (siteBlocksRegrowth). */
export function clearPenGround(g:Game):number{
 let cleared=0;
 for(const pen of g.state.buildings){
  if(pen.type!=='pen'||pen.hp<=0||pen.team!==0||!g.finished(pen))continue;
  for(const list of [g.state.trees,g.state.forage])for(const n of list??[]){
   if(n.amount<=0||!insidePenGround(pen,n))continue;
   clearWildPlantStanding(g,n);cleared++;
   for(const u of g.state.units)if(u.node===n){u.node=null;if(u.order==='gather')u.order='idle';}
  }
 }
 if(cleared){g.workBoard.reset();chronicle(g,`${cleared} tree${cleared===1?'':'s'} or bush${cleared===1?'':'es'} cleared from inside the pen so the animals can move freely`);}
 return cleared;
}
