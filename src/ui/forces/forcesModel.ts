/** F7: pure view models for the forces panel and the building hover line (claude/DESIGN-forces-layer.md package F7).
 *  Every function reads the game and returns plain rows; nothing here mutates, renders or runs per frame. The card
 *  (ForcesCard.tsx) polls once a second. Every row has one state word, one cause and a remedy line (the card-model rule).
 *  Returns null / empty without state.forces, so a game without the layer shows nothing. */
import type {Game} from '../../game/sim';
import {BUILDINGS} from '../../game/constants';
import {FORCES,type StructureState,forcesEnabled,windHere,windSummary,windNow,weatherFactors,assessStructure,structureApplies,failingCountdown,bridgeState,bridgeClosedReason,floodFreeboard,roadQuote,roadIssue,roadProgress,railQuote,railIssue,railProgress,railLaid} from '../../game/forces/index';
import {bridgeKindOf,bridgeRating,BRIDGE_FORCES,type BridgeRating} from '../../game/bridgeSpans';
import {routeCorridors,corridorWear,stageOf,roadSurfaced} from '../../game/routeWear';
import {reinforceIssue} from '../../game/forces/buildings';

export const STATE_WORD:Record<StructureState,string>={sound:'Sound',strained:'Strained',failing:'Failing',collapsed:'Collapsed'};
const RANK:Record<StructureState,number>={sound:0,strained:1,failing:2,collapsed:3};
const cap=(s:string)=>s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const nameOf=(type:string)=>(BUILDINGS as Record<string,{name?:string}>)[type]?.name??cap(type);

/** Split a force cause into the cause itself and its remedy ("... · to improve: X"). The remedy is never empty. */
export function splitCause(cause:string,state:StructureState='strained'):{cause:string;remedy:string}{
 const i=cause.indexOf(' · to improve: ');
 if(i>=0){const rem=cause.slice(i+15).trim();return{cause:cause.slice(0,i).trim(),remedy:rem?rem[0].toUpperCase()+rem.slice(1):fallbackRemedy(state)};}
 return{cause:cause.trim()||'Under load',remedy:fallbackRemedy(state)};
}
const fallbackRemedy=(s:StructureState)=>s==='collapsed'?'Rebuild it; part of the goods were recovered':s==='failing'?'Repair or reinforce it now':'Repair or reinforce it';

/* ---------------- conditions: weather, wind, wet ground ---------------- */

export type WetWord='Dry'|'Damp'|'Wet'|'Saturated';
export const wetWord=(w:number):WetWord=>!(w>=.2)?'Dry':w<.5?'Damp':w<FORCES.mud.saturatedFrom?'Wet':'Saturated';
export type ConditionsView={weather:string;wind:string;gale:boolean;wet:number;wetWord:WetWord;floodWater:boolean;saturated:boolean;
 /** One effect line per active condition, each ending in what the player can do. */notes:string[]};
export function conditionsView(g:Game):ConditionsView|null{
 const f=g.state.forces;if(!f)return null;
 const weather=String(g.state.weather??'clear'),wf=weatherFactors(weather),w=windNow(g.state as never),wet=Math.max(0,Math.min(1,f.wet)),word=wetWord(wet);
 const saturated=wet>=FORCES.mud.saturatedFrom,gale=w.strength>=FORCES.sail.galeStrength,floodWater=wf.waterRise>=.5,notes:string[]=[];
 if(saturated)notes.push('Saturated ground: carts bog down and soft footings fail a class. Surface the busy roads; wait for dry weather.');
 else if(word==='Wet')notes.push('Wet ground slows carts off surfaced roads. Surface the busy roads or favour porters.');
 if(gale)notes.push('Gale: tall exposed timber strains, rafts and rope bridges close. Brace towers or keep boats in.');
 if(floodWater)notes.push('Flood water: low decks and trestle piers take damage. Stone arches and trusses ride it out.');
 return{weather:cap(weather),wind:windSummary(w),gale,wet,wetWord:word,floodWater,saturated,notes};
}

/* ---------------- structures, worst first ---------------- */

export type StructureRow={id:number;name:string;state:StructureState;word:string;cause:string;remedy:string;countdown:number|null;x:number;z:number;canReinforce:boolean;reinforceIssue:string|null};
/** Buildings that are not Sound (stored stress, or a live margin below Sound), worst first: collapsed, then failing by least time left, then strained, then name. */
export function structureRows(g:Game,team=0,limit=12):StructureRow[]{
 if(!forcesEnabled(g.state))return [];const rows:StructureRow[]=[];
 for(const b of g.state.buildings){
  if(b.team!==team||b.type==='bridge')continue;
  let state:StructureState,cause:string;
  if(b.stress){state=b.stress.state;cause=b.stress.cause;}
  else if(structureApplies(g,b)){const a=assessStructure(g,b);if(a.state==='sound')continue;state=a.state;cause=a.cause;}
  else continue;
  if(b.hp<=0&&state!=='collapsed')continue;
  const s=splitCause(cause,state),cd=state==='failing'?failingCountdown(g,b):null;
  let issue:string|null=null;if(state!=='collapsed'){try{issue=reinforceIssue(g,b.id,team);}catch{issue='Unavailable';}}
  rows.push({id:b.id,name:nameOf(b.type),state,word:STATE_WORD[state],cause:s.cause,remedy:s.remedy,countdown:cd,x:b.x,z:b.z,canReinforce:state!=='collapsed'&&issue===null,reinforceIssue:issue});
 }
 return rows.sort(compareStructure).slice(0,limit);
}
/** Worst first. Stable: equal rows keep name then id order. */
export function compareStructure(a:Pick<StructureRow,'state'|'countdown'|'name'|'id'>,b:Pick<StructureRow,'state'|'countdown'|'name'|'id'>){
 return RANK[b.state]-RANK[a.state]||(a.countdown??Infinity)-(b.countdown??Infinity)||a.name.localeCompare(b.name)||a.id-b.id;
}
export const countWorst=(rows:readonly {state:StructureState}[])=>rows.filter(r=>r.state==='failing'||r.state==='collapsed').length;

/* ---------------- bridges ---------------- */

export type BridgeRow={id:number;name:string;state:StructureState;word:string;kind:string;rating:BridgeRating;cause:string;remedy:string;closed:string[];freeboard:number|null;x:number;z:number};
const RATING_WORD:Record<BridgeRating,string>={foot:'foot traffic only',pack:'foot and pack animals',cart:'carts',heavy:'heavy loads'};
export const ratingWord=(r:BridgeRating)=>RATING_WORD[r]??r;
/** Finished bridges with their state, load rating and any closure; worst first. Old kindless beam bridges read as Sound beams. */
export function bridgeRows(g:Game,team=0,limit=10):BridgeRow[]{
 if(!forcesEnabled(g.state))return [];const rows:BridgeRow[]=[];
 for(const b of g.state.buildings){
  const s=b.bridge;if(b.type!=='bridge'||!s||b.team!==team||!g.finished(b)&&b.hp>0)continue;
  const state=bridgeState(b),kind=bridgeKindOf(s),rating=bridgeRating(s),closed:string[]=[];
  for(const c of BRIDGE_FORCES.ratings){const r=bridgeClosedReason(g,b,c);if(r&&!closed.includes(r))closed.push(r);}
  const kinded=!!s.kind,fb=kinded&&kind!=='beam'?+floodFreeboard(kind as never).toFixed(2):kinded?+floodFreeboard('beam' as never).toFixed(2):null;
  let cause='Standing',remedy='Nothing to do';
  if(state==='collapsed'){cause='Collapsed: the deck is gone';remedy='Rebuild it, or choose a technique that survives floods';}
  else if(state!=='sound'){cause=`Damaged (${Math.round(100*b.hp/Math.max(1,b.maxHp))}% hull) by flood or wear`;remedy='Repair it before the next flood; stone arches and trusses take less damage';}
  else if(closed.length){cause=closed[0];remedy=closed[0].startsWith('Closed')?'Wait for the gale to pass':`Route carts around, or rebuild a stronger span (carries ${ratingWord(rating)})`;}
  rows.push({id:b.id,name:`${cap(kind)} bridge`,state,word:STATE_WORD[state],kind,rating,cause,remedy,closed,freeboard:fb,x:b.x,z:b.z});
 }
 return rows.sort((a,b)=>RANK[b.state]-RANK[a.state]||Number(b.closed.length>0)-Number(a.closed.length>0)||a.id-b.id).slice(0,limit);
}

/* ---------------- roads (F4 surfaced-road ordering) ---------------- */

export type RoadRow={id:number;metres:number;stage:string;wear:number;status:'surfaced'|'surfacing'|'open'|'locked';progress:number|null;
 cost:string;work:number;issue:string|null;canOrder:boolean;x:number;z:number;trips:number;/** LATE2: rail on a surfaced road; null outside ladder E worlds or before the road is done */rail:RailRow|null};
export type RailRow={status:'laid'|'laying'|'open'|'locked';progress:number|null;cost:string;work:number;issue:string|null;canOrder:boolean};
/** Routes worth a road: beaten ones first, then those being laid, then finished. At most `limit` rows, busiest first inside a status. */
export function roadRows(g:Game,team=0,limit=8):RoadRow[]{
 if(!forcesEnabled(g.state))return [];const rows:RoadRow[]=[];
 for(const c of routeCorridors(g)){
  const wear=corridorWear(c),stage=stageOf(wear),done=roadSurfaced(c);
  if(!c.surface&&stage!=='beaten')continue;
  const q=roadQuote(c.len),issue=c.surface?null:roadIssue(g,team,c.id);
  const status:RoadRow['status']=done?'surfaced':c.surface?'surfacing':issue?'locked':'open';
  let rail:RailRow|null=null;
  if(done&&g.state.ladderE===1){const rq=railQuote(c.len),ri=c.surface?.rail?null:railIssue(g,team,c.id),rs:RailRow['status']=railLaid(c)?'laid':c.surface?.rail?'laying':ri?'locked':'open';
   rail={status:rs,progress:railProgress(c),cost:`${rq.pigIron} pig iron, ${rq.brick} bricks, ${rq.wood} wood`,work:rq.work,issue:rs==='locked'?ri:null,canOrder:rs==='open'};}
  rows.push({id:c.id,metres:q.metres,stage,wear,status,progress:roadProgress(c),cost:`${q.stone} stone, ${q.wood} wood`,work:q.work,issue:status==='locked'?issue:null,canOrder:status==='open',x:(c.ax+c.bx)/2,z:(c.az+c.bz)/2,trips:c.trips,rail});
 }
 const order={open:0,locked:1,surfacing:2,surfaced:3};
 return rows.sort((a,b)=>order[a.status]-order[b.status]||b.trips-a.trips||a.id-b.id).slice(0,limit);
}

/* ---------------- the card ---------------- */

export type ForcesCardModel={conditions:ConditionsView;structures:StructureRow[];bridges:BridgeRow[];roads:RoadRow[];/** badge: failing or collapsed structures and bridges plus roads you can order */badge:number;calm:boolean};
export function forcesCardModel(g:Game|null|undefined):ForcesCardModel|null{
 if(!g||!forcesEnabled(g.state))return null;
 const conditions=conditionsView(g)!,structures=structureRows(g),bridges=bridgeRows(g),roads=roadRows(g);
 const badge=countWorst(structures)+countWorst(bridges);
 return{conditions,structures,bridges,roads,badge,calm:!structures.length&&!bridges.some(b=>b.state!=='sound'||b.closed.length)&&!conditions.notes.length};
}
export {stressHoverText} from '../../game/buildingHoverText';
