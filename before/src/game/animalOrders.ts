import {penAnimals} from './husbandry';
import {domesticationReady,DOMESTICATION_RULES,finishDomesticationTrial} from './domestication';
import {FOW_MAX_CELLS} from './gridScale';
import type { Game } from './sim';
import type { Building, Unit } from './types';
import { hasTaskCommitment } from './workCommitments';
import {canPenWild,herdRules,PENNABLE_WILD,penKind,wildKind} from './animalSpecies';
import { isDependent } from './settlement';
import { explorationLoad,orderExploration } from './explorationOrders';
import { beginHerdTaming, HERD, penPlacesOccupied, penPlacesReserved } from './husbandry';
import {surveyPenPasture} from './penPasture';
import {insidePen,PEN_RULES} from './penGeometry';
import {habitatKindAt} from './ecology';
import {connectedForUnit} from './waterTravel';

export function goatSearchPen(g: Game, id: number) {
  return g.state.buildings.find(b => b.id === id && b.team === 0 && b.type === 'pen' && g.finished(b));
}

export type CaptureSpecies=typeof PENNABLE_WILD[number];
/** The original key is retained for saves. A missing species is a legacy goat order. */
export const searchSpecies=(pen:Building):CaptureSpecies=>pen.goatSearch?.species??'goat';
export function visibleGoatsForPen(g: Game, pen: Building) {
  const kind=searchSpecies(pen);
  return g.state.wildlife.filter(a => a.species === kind && a.hp > 0 && domesticationReady(g,a) &&
    !g.state.units.some(u => u.hp > 0 && u.tamingWork?.animal === a.id) &&
    g.visibleAt(a.x, a.z) && Math.hypot(a.x - pen.x, a.z - pen.z) < HERD.trackingRadiusMeters &&
    g.workBoard.connected(g, a.x, a.z, pen.x, pen.z));
}

/** A search follows real sightings, then hoof prints at grazing grounds.
 * Herd home ranges are fixed. Never route to a hidden animal's live location. */
export function goatSearchTarget(g: Game, u: Unit, pen: Building) {
  const goat = visibleGoatsForPen(g, pen).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)).find(a => g.workBoard.connected(g, u.x, u.z, a.x, a.z));
  const retry=pen.goatSearch?.retryTarget;if(!goat&&retry){if(Math.hypot(u.x-retry.x,u.z-retry.z)>6&&connectedForUnit(g,u,retry.x,retry.z))return{x:retry.x,z:retry.z};delete pen.goatSearch!.retryTarget;}
  return goat ? { x: goat.x, z: goat.z } : pen.goatSearch?goatSurveyTarget(g,u,pen):g.findExploreTarget(u, pen);
}

/** Search known hunting trails and clusters of hoof prints, not individual
 * unseen bodies. Round grazing areas to a patch, with denser herds leaving a
 * stronger trail. Prefer nearby tracks and remembered ground to distant signs. */
function herdSigns(g:Game,u:Unit,pen:Building,visited:Set<number>){
 const kind=searchSpecies(pen),width=g.fowW,cell=g.world.size/width,half=g.world.size/2;
 const patches=new Map<number,{x:number;z:number;score:number;count:number}>();
 const offer=(gx:number,gz:number,lastSeen=false)=>{
  const x=lastSeen?gx:Math.round(gx/12)*12,z=lastSeen?gz:Math.round(gz/12)*12;
  const d=Math.hypot(x-pen.x,z-pen.z);
  if(d>=HERD.trackingRadiusMeters||Math.abs(x)>=half||Math.abs(z)>=half)return;
  const index=Math.floor((z+half)/cell)*width+Math.floor((x+half)/cell);
  if(visited.has(index))return;
  // Remember inspected patches once fog closes behind the scout. Do not mark
  // a destination on dispatch: an interrupted trip has not inspected it.
  if(Math.hypot(x-u.x,z-u.z)<12){visited.add(index);return;}
  const old=patches.get(index);
  if(old){old.count++;return;}
  const weight=lastSeen ? .35 : g.exploredAt(x,z) ? .7 : d<160 ? 1 : 1.35;
  patches.set(index,{x,z,score:weight*(Math.hypot(x-u.x,z-u.z)+d*.5),count:1});
 };
 const trails=g.state.units.filter(h=>h.team===pen.team&&h.huntTrail&&h.huntTrail.expiresAt>=g.state.time);
 for(const a of g.state.wildlife){
  if(a.species!==kind||a.hp<=0)continue;
  for(const h of trails)if(h.huntTrail!.animal===a.id)offer(h.huntTrail!.x,h.huntTrail!.z,true);
  if(a.grazing)offer(a.grazing.x,a.grazing.z);
 }
 const score=(p:{score:number;count:number})=>p.score/Math.sqrt(Math.min(5,p.count));
 for(const [index,patch] of [...patches].sort((a,b)=>score(a[1])-score(b[1])).slice(0,24)){
  const p=g.nearestWalk({...u,y:g.travelHeight(patch.x,patch.z)},patch.x,patch.z);
  if(g.walkable(p.x,p.z)&&connectedForUnit(g,u,p.x,p.z)&&g.workBoard.connected(g,p.x,p.z,pen.x,pen.z))return p;
  visited.add(index);
 }
 return null;
}

/** With no fresh signs, search reachable habitat and genuinely unknown ground. */
function goatSurveyTarget(g:Game,u:Unit,pen:Building){
 const q=pen.goatSearch!;if((q.searchedCells?.length||0)>=2048)return null;
 const kind=searchSpecies(pen),preferred=kind==='boar'?'forest':['goat','sheep','donkey'].includes(kind)?'hills':'plains';
 const visited=new Set(q.searchedCells||[]),FOW=g.fowW,cell=g.world.size/FOW;
 const tracks=herdSigns(g,u,pen,visited);
 if(tracks){q.searchedCells=[...visited].slice(0,2048);return tracks;}
 const stride=Math.max(4,Math.ceil(HERD.searchRadiusMeters*2/(cell*20)));
 const centerX=(pen.x+g.world.size/2)/cell,centerZ=(pen.z+g.world.size/2)/cell;
 const radius=HERD.searchRadiusMeters/cell;
 const loX=Math.max(stride,Math.floor((centerX-radius)/stride)*stride),hiX=Math.min(FOW-stride,centerX+radius);
 const loZ=Math.max(stride,Math.floor((centerZ-radius)/stride)*stride),hiZ=Math.min(FOW-stride,centerZ+radius);
 const candidates:{x:number;z:number;score:number}[]=[];let samples=0;
 for(let iz=loZ;iz<=hiZ&&samples<512;iz+=stride)for(let ix=loX;ix<=hiX&&samples<512;ix+=stride){
  samples++;const index=iz*FOW+ix,x=-g.world.size/2+(ix+.5)*cell,z=-g.world.size/2+(iz+.5)*cell;
  if(Math.hypot(x-pen.x,z-pen.z)>=HERD.searchRadiusMeters||visited.has(index))continue;
  if(g.vision[index]===2&&Math.hypot(x-u.x,z-u.z)<24){visited.add(index);continue;}
  const d=Math.hypot(x-u.x,z-u.z);if(d<12)continue;
  const habitat=g.vision[index]>0?habitatKindAt(g,x,z):undefined;
  candidates.push({x,z,score:(d+.8*Math.hypot(x-pen.x,z-pen.z))*(habitat===preferred?.6:kind==='goat'&&habitat==='forest'?.8:1)});
 }
 q.searchedCells=[...visited].slice(0,2048);
 // Connectivity is queried for at most 32 nearest samples, not for every cell.
 for(const p of candidates.sort((a,b)=>a.score-b.score).slice(0,32))if(g.walkable(p.x,p.z)&&connectedForUnit(g,u,p.x,p.z)&&g.workBoard.connected(g,p.x,p.z,pen.x,pen.z))return{x:p.x,z:p.z};
 return null;
}

/** The discovering scout can keep their real provisions and become the handler. */
export function captureGoatFromSearch(g: Game, u: Unit, pen: Building) {
  const kind=searchSpecies(pen);
  if (beginHerdTaming(g,pen.id,u.id,kind,false,undefined,true)) return true;
  // Keep the last sighting, never the unseen animal's live position. A scout whose
  // bait went on meals can return, restock and resume without another click.
  const seen=visibleGoatsForPen(g,pen)[0];
  if(seen&&pen.goatSearch)pen.goatSearch.retryTarget={x:seen.x,z:seen.z};
  finishGoatSearch(g, u, 'Wild '+kind+' spotted. Returning for supplies or pen space.');
  return false;
}

export function finishGoatSearch(g: Game, u: Unit, message: string,exhausted=false) {
  const pen=u.goatSearchPen===undefined?undefined:goatSearchPen(g,u.goatSearchPen);
  if(pen?.goatSearch){const q=pen.goatSearch;q.nextAttemptAt=g.state.time+GOAT_QUEUE_RULES.retrySeconds;q.state=exhausted?'exhausted':'waiting';if(message.includes('route is blocked')){delete q.retryTarget;q.searchedCells??=[];const cell=g.world.size/g.fowW,i=Math.floor((u.tz+g.world.size/2)/cell)*g.fowW+Math.floor((u.tx+g.world.size/2)/cell);if(i>=0&&i<g.fowW*g.fowW&&!q.searchedCells.includes(i)&&q.searchedCells.length<2048)q.searchedCells.push(i);}q.reason=message.includes('route is blocked')?'route':undefined;}
  delete u.goatSearchPen;
  delete u.exploreAfterDelivery;
  u.recalled = true;
  u.stationOnArrival = false;
  u.order = 'return';
  u.node = null;
  u.target = null;
  u.workReason = message;
  if(exhausted)g.banner(message, 5);
}

function attemptGoatSearch(g: Game, penId?: number, quiet=false) {
  const pen = penId === undefined ? undefined : goatSearchPen(g, penId);
  const kind=pen?searchSpecies(pen):'goat';
  const report = (accepted: boolean, reason: string) => {
    if(!quiet)g.banner(reason, 5);
    return { accepted, reason };
  };
  if (penId !== undefined && !pen) return report(false, 'Finish the pen before sending a scout');
  if (pen && visibleGoatsForPen(g, pen).length) {
    const accepted = beginHerdTaming(g,pen.id,undefined,kind,false,undefined,true);
    if (accepted) return { accepted, reason: 'A handler is approaching wild '+kind };
  }
  if (pen && g.state.units.some(u => u.hp > 0 && (u.order === 'explore' || u.exploreAfterDelivery) && u.goatSearchPen === pen.id)) {
    return report(true, 'A scout is already searching for wild '+kind);
  }
  const selected = g.selectedUnits();
  const pool = [...g.state.units].sort((a, b) => Number(selected.includes(b)) - Number(selected.includes(a)) || Number(a.order==='gather')-Number(b.order==='gather') || (pen?Math.hypot(a.x-pen.x,a.z-pen.z)-Math.hypot(b.x-pen.x,b.z-pen.z):0));
  let reason = 'No adult can leave now. Let a worker unload or finish their current order, then try again.';
  for (const u of pool) {
    if (u.team !== 0 || u.hp <= 0 || u.type !== 'worker' || u.standingGuard || u.militia ||u.prisoner||u.enslavedFrom!==undefined||u.boat||u.foundingJourney||u.tributeJourney||u.drill!=null||isDependent(g,u) ||
        hasTaskCommitment(u) || (u.jobLock && !u.foodRole) || u.emergency || u.recalled || u.expedition || u.visit ||
        u.envoy || u.scout || u.buildOrder || u.escortId !== undefined ||
        !['hold', 'idle', 'gather', 'return'].includes(u.order)) continue;
    const target = pen ? goatSearchTarget(g, u, pen) : undefined;
    if (pen && !target) {
      reason = 'No unexplored ground reachable near this pen for wild '+kind;
      continue;
    }
    // A capture needs free hands and bait. Ordinary Explore may travel loaded.
    if(pen&&explorationLoad(u)){
      g.interruptMission(u);u.goatSearchPen=pen.id;u.exploreAfterDelivery=true;
      u.recalled=true;u.stationOnArrival=false;u.order='return';u.node=null;u.target=null;
      u.workReason='Unloading before searching for '+kind;
      return report(true,u.workReason);
    }
    const issue = orderExploration(g, u, target ?? undefined,pen?.id);
    if (issue) { reason = issue; continue; }
    if (pen) u.goatSearchPen = pen.id;
    u.workReason = u.exploreAfterDelivery ? 'Packing for the '+kind+' search' : 'Searching for wild '+kind;
    return report(true, u.workReason);
  }
  return report(false, reason);
}

export const GOAT_QUEUE_RULES={retrySeconds:5,searchSeconds:1200} as const;
export type GoatSearchOrder={species?:CaptureSpecies;pending?:CaptureSpecies[];requestedAt:number;nextAttemptAt:number;state:'waiting'|'searching'|'capturing'|'complete'|'exhausted';reason?:'adult'|'food'|'space'|'paused'|'route'|'refused'|'cooldown'|'absent'|'timeout';paidTrials?:number;returningHandlerId?:number;retryAfter?:number;retryTarget?:{x:number;z:number};animal?:number;searchedCells?:number[]};
export function goatSearchOrderLabel(b:Building){
 const q=b.goatSearch;if(!q)return null;
 const kind=searchSpecies(b),label=kind[0].toUpperCase()+kind.slice(1);
 if(q.state==='exhausted')return label+' · '+(q.reason==='refused'?'Taming refused · Try again':q.reason==='route'?'No route to the herd':q.reason==='absent'?'No wild herd in this world':q.reason==='timeout'?'Search ended · Try again':'No tracks nearby');
 if(q.state==='complete')return (kind==='boar'?'Pig':label)+' brought home';
 if(q.state==='searching')return 'Searching for wild '+kind;
 if(q.state==='capturing')return label+(q.reason==='paused'?' · Capture paused':' · Bringing home');
 if(q.returningHandlerId!==undefined)return label+' · Handler returning';
 return label+' · '+(q.reason==='cooldown'?'Letting the animal settle':q.reason==='food'?'Waiting for food':q.reason==='space'?'Waiting for pen space':'Waiting for a free adult');
}
const active=(q:GoatSearchOrder)=>q.state!=='complete'&&q.state!=='exhausted';
function newOrder(g:Game,kind:CaptureSpecies,pending:CaptureSpecies[]=[]):GoatSearchOrder{
 return {requestedAt:g.state.time,nextAttemptAt:g.state.time,state:'waiting',...(kind==='goat'?{}:{species:kind}),...(pending.length?{pending}:{})};
}
/** A pen owns one search at a time. Further species queue once each, without
 * claiming a handler, a pen place or supplies until their turn. */
export function findAndCapture(g:Game,penId:number,kind:CaptureSpecies){
 const pen=goatSearchPen(g,penId);
 if(!pen)return {accepted:false,reason:'Finish the pen first'};
 if(!canPenWild(g,kind))return {accepted:false,reason:'This animal cannot be penned here'};
 const existing=captureHandler(g,pen,kind);
 if(existing){
  if(!existing.tamingWork?.paused)return {accepted:true,reason:'A handler is already bringing this animal home'};
  const accepted=beginHerdTaming(g,penId,existing.id,kind);
  if(accepted&&pen.goatSearch?.animal===existing.tamingWork.animal)delete pen.goatSearch.reason;
  return {accepted,reason:accepted?'Capture resumed':'Waiting for the original handler'};
 }
 const q=pen.goatSearch;
 if(q&&active(q)&&searchSpecies(pen)!==kind){
  if(g.state.fauna?.extinct?.[kind]||g.state.wildlife.length&&!g.state.wildlife.some(a=>a.hp>0&&a.species===kind))
   return {accepted:false,reason:'No wild '+kind+' in this world'};
  if(!q.pending?.includes(kind))(q.pending??=[]).push(kind);
  return {accepted:true,reason:'Queued '+kind};
 }
 if(!q||!active(q)){
  const waiting=q?.pending??[];
  pen.goatSearch=waiting.length?newOrder(g,waiting[0],[...new Set([...waiting,kind])].slice(1)):newOrder(g,kind);
 }
 tickGoatSearchOrder(g,pen);
 const reason=goatSearchOrderLabel(pen)!;g.banner(reason,4);return{accepted:pen.goatSearch!.state!=='exhausted',reason};
}
export function searchForWildGoats(g:Game,penId?:number){
 return penId===undefined?attemptGoatSearch(g):findAndCapture(g,penId,'goat');
}
export function cancelGoatSearch(g:Game,penId:number,kind?:CaptureSpecies){
 const pen=goatSearchPen(g,penId);if(!pen?.goatSearch)return false;
 const q=pen.goatSearch;
 if(kind&&kind!==searchSpecies(pen)){
  if(!q.pending?.includes(kind))return false;
  q.pending=q.pending.filter(s=>s!==kind);if(!q.pending.length)delete q.pending;
  return true;
 }
 for(const u of g.state.units)if(u.hp>0&&(u.goatSearchPen===penId||u.tamingWork?.pen===penId&&u.tamingWork.animal===q.animal)){
  g.interruptMission(u);u.recalled=true;u.stationOnArrival=false;u.order='return';u.node=null;u.target=null;u.workReason='Search cancelled · Returning with supplies';
 }
 if(q.pending?.length)pen.goatSearch=newOrder(g,q.pending[0],q.pending.slice(1));
 else delete pen.goatSearch;
 return true;
}
export function captureHandler(g:Game,pen:Building,kind:CaptureSpecies){
 const id=pen.goatSearch&&active(pen.goatSearch)&&searchSpecies(pen)===kind?pen.goatSearch.animal:undefined;
 return g.state.units.find(u=>u.team===pen.team&&u.hp>0&&u.tamingWork?.pen===pen.id&&(id===undefined||u.tamingWork.animal===id)&&
  (u.tamingWork.trial?.species??g.state.wildlife.find(a=>a.id===u.tamingWork!.animal)?.species??wildKind(g.state.livestock?.find(a=>a.id===u.tamingWork!.animal)?.species))===kind);
}
function tickGoatSearchOrder(g:Game,pen:Building){
 const current=pen.goatSearch;if(!current)return;
 if(!active(current)){
  if(!current.pending?.length){
   // One successful capture is not a viable breeding herd. Send for a mate
   // automatically if the pen can actually hold both and food is available.
   if(current.state!=='complete'||g.state.time<current.nextAttemptAt)return;
   const kind=searchSpecies(pen),existing=penAnimals(g,pen.id).filter(a=>a.species===penKind(kind));
   if(!existing.length||existing.length>2||existing.some(a=>a.sex!==existing[0].sex)||penPlacesOccupied(g,pen.id)+penPlacesReserved(g,pen.id)+herdRules(kind).places>surveyPenPasture(g,pen).eligibleCapacity)return;
   pen.goatSearch=newOrder(g,kind);
  }else pen.goatSearch=newOrder(g,current.pending[0],current.pending.slice(1));
 }
 const q=pen.goatSearch!;
 const kind=searchSpecies(pen),rules=herdRules(kind);
 if(!canPenWild(g,kind)||g.state.fauna?.extinct?.[kind]&&!q.animal){
  const scout=g.state.units.find(u=>u.hp>0&&u.goatSearchPen===pen.id);
  if(scout)finishGoatSearch(g,scout,'No wild '+kind+' remain',true);
  q.state='exhausted';q.reason='absent';return;
 }
 const handler=q.animal!==undefined?captureHandler(g,pen,kind):undefined;
 if(handler){
  const work=handler.tamingWork!;
  // Resume a paid capture without charging twice. If the animal was never
  // tamed, a stale approach cannot hold the entire species queue forever.
  if(work.paused&&handler.order==='idle'&&!handler.jobLock&&!handler.emergency)beginHerdTaming(g,pen.id,handler.id,kind);
  if(!g.state.livestock?.some(a=>a.id===work.animal&&a.hp>0)&&g.state.time-(work.trial?.startedAt??q.requestedAt)>GOAT_QUEUE_RULES.searchSeconds){
   finishDomesticationTrial(g,handler,'abandoned');g.interruptMission(handler);handler.tamingWork=undefined;handler.order=handler.expedition?'return':'idle';handler.node=null;delete handler.goatSearchPen;delete q.animal;q.state='exhausted';q.reason='timeout';return;
  }
  if(work.paused&&g.state.time-(work.trial?.startedAt??q.requestedAt)>GOAT_QUEUE_RULES.searchSeconds*2){q.state='exhausted';q.reason='timeout';return;}
  q.state='capturing';q.animal=work.animal;q.reason=work.paused?'paused':undefined;return;
 }
 if(q.animal!==undefined){const a=g.state.livestock?.find(a=>a.id===q.animal&&a.hp>0&&a.pen===pen.id);if(a){
  if(a.species===penKind(kind)&&insidePen(pen,a.x,a.z,.25)){q.state='complete';delete q.reason;}
  else if(g.state.time-q.requestedAt>=GOAT_QUEUE_RULES.searchSeconds*2){q.state='exhausted';q.reason='timeout';}
  else {q.state='capturing';q.reason='paused';}return;
 }}
 const scout=g.state.units.find(u=>u.hp>0&&u.goatSearchPen===pen.id&&(u.order==='explore'||u.exploreAfterDelivery));
 // A paid handler is never interrupted. Waiting and unproductive surveys
 // must eventually free the pen for other species, even on a sealed island.
 if(scout&&g.state.time-q.requestedAt>=GOAT_QUEUE_RULES.searchSeconds*(1+(q.paidTrials??0))){
  if(scout)finishGoatSearch(g,scout,'Search ended · No '+kind+' found',true);
  q.state='exhausted';q.reason='timeout';return;
 }
 if(q.returningHandlerId!==undefined&&g.state.time-q.requestedAt>=GOAT_QUEUE_RULES.searchSeconds*2){q.state='exhausted';q.reason='timeout';return;}
 if(q.returningHandlerId!==undefined){const u=g.state.units.find(u=>u.id===q.returningHandlerId&&u.hp>0&&u.team===0);if(u&&(u.expedition||u.recalled||u.carry>0||u.order==='return')){q.state='waiting';q.reason='refused';return;}delete q.returningHandlerId;}
 if(scout){if(!scout.exploreAfterDelivery||q.reason!=='food'){q.state='searching';delete q.reason;}return;}
 if((q.paidTrials||0)>=DOMESTICATION_RULES.maximumSearchTrials){q.state='exhausted';q.reason='refused';return;}
 if(g.state.time-q.requestedAt>=GOAT_QUEUE_RULES.searchSeconds*(1+(q.paidTrials??0))){q.state='exhausted';q.reason='timeout';return;}
 if(g.state.time<q.nextAttemptAt)return;
 q.nextAttemptAt=g.state.time+GOAT_QUEUE_RULES.retrySeconds;
 if(q.retryAfter!==undefined&&g.state.time<q.retryAfter){q.state='waiting';q.reason='cooldown';return;}
 const cooling=g.state.wildlife.filter(a=>a.hp>0&&a.species===kind&&g.visibleAt(a.x,a.z)&&Math.hypot(a.x-pen.x,a.z-pen.z)<HERD.trackingRadiusMeters);
 if(cooling.length&&!cooling.some(a=>domesticationReady(g,a))){q.state='waiting';q.reason='cooldown';return;}
 q.state='waiting';delete q.reason;
 const reserved=penPlacesReserved(g,pen.id);
 const free=surveyPenPasture(g,pen).eligibleCapacity-penPlacesOccupied(g,pen.id)-reserved;
 if((g.state.livestock?.length??0)>=PEN_RULES.maximumAnimalsTotal||rules.places>free){
  // A large animal must not hold up a queued small animal that does fit.
  const next=q.pending?.find(s=>herdRules(s).places<=free);
  if(next&&(g.state.livestock?.length??0)<PEN_RULES.maximumAnimalsTotal){
   pen.goatSearch=newOrder(g,next,[...(q.pending??[]).filter(s=>s!==next),kind]);
  }else q.reason='space';
  return;
 }
 if(g.tribe(0).food<rules.tamingFood){q.reason='food';return;}
 const available=g.state.wildlife.filter(a=>a.hp>0&&a.species===kind);
 if(!available.length){q.state='exhausted';q.reason='absent';return;}
 if(available.length&&!cooling.length&&!q.retryTarget&&available.every(a=>a.grazing&&Math.hypot(a.grazing.x-pen.x,a.grazing.z-pen.z)>=HERD.trackingRadiusMeters)){
  q.state='exhausted';q.reason='route';return;
 }
 const result=attemptGoatSearch(g,pen.id,true);
 if(result.accepted){const actor=q.animal!==undefined?captureHandler(g,pen,kind):undefined;if(actor){q.state='capturing';q.animal=actor.tamingWork!.animal;}else q.state='searching';}
 else if(result.reason.startsWith('No unexplored ground'))q.state='exhausted';
 else q.reason=/food|journey/i.test(result.reason)?'food':'adult';
}
const searchReview=new WeakMap<Game,{state:Game['state'];at:number}>();
export function tickGoatSearchOrders(g:Game){const c=searchReview.get(g);if(c?.state===g.state&&g.state.time>=c.at&&g.state.time<c.at+2)return;searchReview.set(g,{state:g.state,at:g.state.time});for(const pen of g.state.buildings)if(pen.team===0&&pen.type==='pen'&&g.finished(pen)&&pen.goatSearch)tickGoatSearchOrder(g,pen);}
export function validGoatSearchOrder(value:unknown,time:number,nextId:number){
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const q=value as Record<string,unknown>;if(Object.keys(q).some(k=>!['species','pending','requestedAt','nextAttemptAt','state','reason','animal','searchedCells','paidTrials','returningHandlerId','retryAfter','retryTarget'].includes(k)))return false;
 const supported=(k:unknown)=>typeof k==='string'&&(PENNABLE_WILD as readonly string[]).includes(k);
 if(q.species!==undefined&&!supported(q.species))return false;
 if(q.pending!==undefined&&(!Array.isArray(q.pending)||q.pending.length>=PENNABLE_WILD.length||q.pending.includes(q.species??'goat')||new Set(q.pending).size!==q.pending.length||!q.pending.every(supported)))return false;
 return typeof q.requestedAt==='number'&&Number.isFinite(q.requestedAt)&&q.requestedAt>=0&&q.requestedAt<=time&&typeof q.nextAttemptAt==='number'&&Number.isFinite(q.nextAttemptAt)&&q.nextAttemptAt>=q.requestedAt&&q.nextAttemptAt<=time+GOAT_QUEUE_RULES.retrySeconds+1e-6&&['waiting','searching','capturing','complete','exhausted'].includes(q.state as string)&&(q.reason===undefined||['adult','food','space','paused','route','refused','cooldown','absent','timeout'].includes(q.reason as string))&&(q.retryAfter===undefined||typeof q.retryAfter==='number'&&Number.isFinite(q.retryAfter)&&q.retryAfter>=q.requestedAt&&q.retryAfter<=time+DOMESTICATION_RULES.cooldownSeconds+1e-6)&&(q.retryTarget===undefined||!!q.retryTarget&&typeof q.retryTarget==='object'&&!Array.isArray(q.retryTarget)&&Object.keys(q.retryTarget).every(k=>k==='x'||k==='z')&&['x','z'].every(k=>typeof(q.retryTarget as any)[k]==='number'&&Number.isFinite((q.retryTarget as any)[k])&&Math.abs((q.retryTarget as any)[k])<1e4))&&(q.paidTrials===undefined||Number.isSafeInteger(q.paidTrials)&&Number(q.paidTrials)>=0&&Number(q.paidTrials)<=DOMESTICATION_RULES.maximumSearchTrials)&&(q.returningHandlerId===undefined||Number.isSafeInteger(q.returningHandlerId)&&Number(q.returningHandlerId)>0&&Number(q.returningHandlerId)<nextId)&&(q.searchedCells===undefined||Array.isArray(q.searchedCells)&&q.searchedCells.length<=2048&&new Set(q.searchedCells).size===q.searchedCells.length&&q.searchedCells.every(i=>Number.isSafeInteger(i)&&i>=0&&i<FOW_MAX_CELLS*FOW_MAX_CELLS))&&(q.animal===undefined||Number.isSafeInteger(q.animal)&&Number(q.animal)>0&&Number(q.animal)<nextId);
}
