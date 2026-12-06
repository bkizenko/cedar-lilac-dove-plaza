/** F8: the placement card's forces rows (claude/DESIGN-forces-layer.md section 6, "the ghost shows the margins before you pay").
 *  Pure read of the game: bearing, roof span, storeys, wind load for buildings; kind, rating, piers and flood freeboard for bridges.
 *  Every row has one state word, one cause and a remedy line. Returns null without state.forces. Nothing here mutates the game. */
import type {Game} from '../../game/sim';
import type {BridgeSpan} from '../../game/transport';
import {BUILDINGS} from '../../game/constants';
import {CLEAR_SPAN_TYPES,clearSpan,ROOF_METHOD_NAMES} from '../../game/buildingTraits';
import {weightClassOf} from '../../game/slopeTiers';
import {FORCES,STRUCTURE_RULES,forcesEnabled,stateOf,margin as ratio,exposure,structureWind,windMargin,wallMaterial,storeysOf,maxStoreysFor,spanCapacity,aisleQuote,footingSkip,setFootingSkip,floodFreeboard,type StructureState} from '../../game/forces/index';
import {bridgeKindOf,bridgeRating,BRIDGE_TECHNIQUES,FLOOD_RISE_METRES} from '../../game/bridgeSpans';
import {weatherFactors} from '../../game/forces/weather';
import {STATE_WORD} from './forcesModel';

export type MarginKey='bearing'|'span'|'storeys'|'wind'|'flood'|'rating';
export type MarginRow={key:MarginKey;label:string;state:StructureState;word:string;/** capacity / demand, null when nothing bears on it */margin:number|null;detail:string;remedy:string|null;/** aisledVersion: stands on interior posts; the card always shows its text */aisled?:true};
export type FootingToggle={on:boolean;/** goods and labour the footing would cost if laid */cost:string;note:string};
export type PlacementCardModel={title:string;rows:MarginRow[];footing:FootingToggle|null;worst:StructureState;refused:string|null};
const RANK:Record<StructureState,number>={sound:0,strained:1,failing:2,collapsed:3};
const r1=(n:number)=>Math.round(n*10)/10;
const fmt=(m:number)=>Number.isFinite(m)?`${r1(m)}x`:'no load';
const row=(key:MarginKey,label:string,m:number,detail:string,remedy:string|null):MarginRow=>{const state=stateOf(m);return{key,label,state,word:STATE_WORD[state],margin:Number.isFinite(m)?r1(m):null,detail,remedy:state==='sound'?null:remedy};};
const BEARING_WORD={rock:'Bedrock',firm:'Firm ground',soft:'Soft ground',wet:'Wet ground'} as const;
const NEED_WORD={footing:'a stone footing',piles:'driven piles',none:'no footing',refuse:'deep foundations'} as const;

export type PlacementInput={type:string;x:number;z:number;w:number;d:number;team?:number;bridge?:BridgeSpan|null;tierStoreys?:number};
/** Rows for a building or bridge about to be placed. `footing` is set only when the ground calls for a footing (the skip switch is meaningful). */
export function placementCardModel(g:Game,i:PlacementInput):PlacementCardModel|null{
 if(!forcesEnabled(g.state))return null;const team=i.team??0;
 if(i.type==='bridge')return bridgeCard(g,i.bridge);
 const def=(BUILDINGS as Record<string,{name?:string}>)[i.type];if(!def||weightClassOf(i.type)===null)return null;
 const rows:MarginRow[]=[];let footing:FootingToggle|null=null,refused:string|null=null;
 // bearing (F2): the ground class and the footing it calls for, read from the same assessment the bill is charged from.
 let sa:ReturnType<Game['siteAssessment']>|null=null;try{sa=g.siteAssessment(i.type as never,i.x,i.z,i.w,i.d);}catch{sa=null;}
 const q=sa?.bearing;
 if(q){
  if(q.need==='refuse'){refused=sa!.issue;rows.push({key:'bearing',label:'Ground',state:'collapsed',word:STATE_WORD.collapsed,margin:0,detail:`${BEARING_WORD[q.c]} cannot carry a ${q.weight} building`,remedy:'Choose firmer ground, or learn pile bents'});}
  else if(q.need==='none')rows.push(row('bearing','Ground',Infinity,`${BEARING_WORD[q.c]} carries it without a footing`,null));
  else{
   const goods=[q.wood?`${q.wood} wood`:'',q.stone?`${q.stone} stone`:'',q.work?`${r1(q.work)}s labour`:''].filter(Boolean).join(', ');
   if(q.laid&&!q.byFoundation)rows.push(row('bearing','Ground',Infinity,`${BEARING_WORD[q.c]}: ${NEED_WORD[q.need]} laid (${goods})`,null));
   else if(q.byFoundation)rows.push(row('bearing','Ground',Infinity,`${BEARING_WORD[q.c]}: the posts stand on driven piles`,null));
   else rows.push(row('bearing','Ground',STRUCTURE_RULES.foundationMargin,`${BEARING_WORD[q.c]}: no ${q.need==='footing'?'stone footing':'piles'}, settling`,`Lay ${NEED_WORD[q.need]} now (${goods}), or retrofit it later at a premium`));
   if(!q.byFoundation)footing={on:footingSkip(g),cost:goods||'no goods',note:footingSkip(g)?`Skipping saves ${goods||'nothing'} now; the building settles and wears faster.`:`Laying ${NEED_WORD[q.need]} costs ${goods||'nothing extra'}.`};
  }
 }
 // roof span (F3): clear span against the widest roof the builders can raise.
 if(CLEAR_SPAN_TYPES.has(i.type as never)){
  const span=clearSpan({w:i.w,d:i.d}),cap=spanCapacity(g,team),m=ratio(cap.metres,span);
  const aq=aisleQuote(g,i.type,i.w,i.d,team);
  if(aq)rows.push({...row('span','Roof span',Infinity,`${aq.span} m is over the ${aq.cap} m a ${aq.method} roof carries: ${aq.rows} post row${aq.rows===1?'':'s'}, ${aq.bay} m bays · +${aq.wood} wood, +${aq.work} s labour, ${aq.floorLoss}% less floor`,null),word:'Aisled',remedy:'A longer-span roof builds it open and the posts come out',aisled:true});
  else rows.push(row('span','Roof span',m,`${span} m clear span, ${ROOF_METHOD_NAMES[cap.method]} roof carries ${cap.metres} m`,'Build smaller, or learn a longer-span roof method'));
 }
 // storeys (F3): storeys against the wall material's limit.
 const mat=wallMaterial({type:i.type as never}),storeys=i.tierStoreys??storeysOf({type:i.type as never}),max=maxStoreysFor(mat);
 if(storeys>1||storeys>=max)rows.push(row('storeys','Storeys',ratio(max,storeys),`${storeys} storey${storeys===1?'':'s'} on ${mat==='timberFrame'?'timber frame':mat} walls (limit ${max})`,'Build in stone, or keep it lower'));
 // wind (F3): only bears on tall buildings on exposed ground; shown against today's wind and a storm.
 if(storeys>=STRUCTURE_RULES.windMinStoreys){
  const e=exposure(g,i.x,i.z),now=windMargin(mat,storeys,e,structureWind(g,i.x,i.z)),storm=windMargin(mat,storeys,e,weatherFactors('storm').wind*STRUCTURE_RULES.gustFactor),m=Math.min(now,storm);
  rows.push(row('wind','Wind',m,e<STRUCTURE_RULES.windMinExposure?'Sheltered site: wind does not bear on it':`${Math.round(e*100)}% exposed; margin ${fmt(storm)} in a storm`,'Site it in shelter, build in stone, or reinforce it after building'));
 }
 if(!rows.length)return null;
 const worst=rows.reduce<StructureState>((a,r)=>RANK[r.state]>RANK[a]?r.state:a,'sound');
 return{title:def.name??i.type,rows,footing,worst,refused};
}
/** Bridge card: technique, load rating, piers and the deck's clearance over flood water. */
function bridgeCard(g:Game,s?:BridgeSpan|null):PlacementCardModel|null{
 if(!s)return null;const kind=bridgeKindOf(s),rows:MarginRow[]=[],fb=floodFreeboard(kind),tech=BRIDGE_TECHNIQUES[kind],L=Math.hypot(s.bx-s.ax,s.bz-s.az);
 rows.push(row('span','Span',ratio(tech.maxSpan,L),`${Math.round(L)} m ${tech.label.toLowerCase()}, up to ${tech.maxSpan} m`,'Choose a longer-span technique'));
 rows.push(row('rating','Carries',Infinity,`${bridgeRating(s)} traffic`,null));
 const piers=s.piers?.length??0;
 // flood: freeboard over the flood line. Under the flood line is Failing for a deck, strained within a quarter metre.
 const fm=fb>=.25?Infinity:fb>=0?FORCES.structure.strained+.1:fb>=-.5?FORCES.structure.failing+.1:.4;
 rows.push(row('flood','Flood',fm,`${fb>=0?`Deck ${r1(fb)} m above`:`Deck ${r1(-fb)} m under`} flood water (rises ${r1(FLOOD_RISE_METRES)} m)${piers?`; ${piers} pier${piers===1?'':'s'} stand in the river`:''}`,'Choose a stone arch or a truss; trestle piers scour in a flood'));
 const worst=rows.reduce<StructureState>((a,r)=>RANK[r.state]>RANK[a]?r.state:a,'sound');
 return{title:`${tech.label}`,rows,footing:null,worst,refused:null};
}
/** Flip the footing-skip switch (F2 setFootingSkip). The caller refreshes the ghost. */
export function toggleFootingSkip(g:Game):boolean{const on=!footingSkip(g);setFootingSkip(g,on);return on;}
