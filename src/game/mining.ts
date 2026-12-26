import {facePlaces} from './rockFace';
import {hasTaskCommitment} from './workCommitments';
import {acceptWorkerCommand} from './commandGateway';
import {carryingCapacity} from "./haulage";
import {resolveGate} from './extensions';
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {isDependent} from "./settlement";
import {BUILDINGS,QUARRY_R} from './constants';
import {rivalKnows} from './rivalDevelopment';
import {LADDER_A_RULES,LODE_NAME,LODE_SHORT,LODE_KINDS,lodeAgeIssue,isLodeKind,type LodeKind} from './ladder/ladderA';
import {GOLD_RULES} from './ladder/tinLode';
import {LADDER_B_RULES} from './ladder/ladderB';
/** Within this of a surface showing a hillside quarry may well strike the same metal; beyond it, seldom (percent). */
export const ORE_COUNTRY_METRES=170,BARREN_CHANCE=8;
export type MineKind='stone'|'copper'|'iron'|LodeKind;
export const QUARRY_RULES=Object.freeze({/** sent at one press when nobody is selected; selected people all go */assignmentBatchSize:4,
  workRadiusMetres:QUARRY_R,mountainMinimumElevationMetres:10,minimumSurfaceOutcrops:3,minimumSurfaceStone:32});

export function quarryPlacementIssue(g:Game,x:number,z:number,team:number) {
  const rules=QUARRY_RULES;
  if(team===0&&!g.exploredAt(x,z))return "Explore the quarry site first";
  if(team!==0&&!rivalKnows(g,team,x,z))return "Survey the quarry site first";
  const grade=Math.max(Math.abs(g.height(x+3,z)-g.height(x-3,z)),Math.abs(g.height(x,z+3)-g.height(x,z-3)))/6;
  if(grade>1)return "This cliff is too steep for miners — choose an accessible mountain slope";
  if(g.height(x,z)>=rules.mountainMinimumElevationMetres)return null;
  if((g.state.lodes??[]).some(n=>(n.kind==='gold'||n.kind==='flint'&&n.maxAmt>24)&&n.amount>0&&Math.hypot(n.x-x,n.z-z)<=QUARRY_R&&(team===0?g.exploredAt(n.x,n.z):rivalKnows(g,team,n.x,n.z))&&g.workBoard.connected(g,x,z,n.x,n.z)))return null;
  let count=0,stone=0;
  for(const outcrop of g.state.stones){
    if(outcrop.amount<=0||Math.hypot(outcrop.x-x,outcrop.z-z)>rules.workRadiusMetres)continue;
    if(team===0?!g.exploredAt(outcrop.x,outcrop.z):!rivalKnows(g,team,outcrop.x,outcrop.z))continue;
    if(!g.workBoard.connected(g,x,z,outcrop.x,outcrop.z))continue;
    count++;
    stone+=outcrop.amount;
    if(count>=rules.minimumSurfaceOutcrops&&stone>=rules.minimumSurfaceStone)return null;
  }
  return `Quarry needs ${rules.minimumSurfaceOutcrops} reachable outcrops with ${rules.minimumSurfaceStone} stone within ${rules.workRadiusMetres} m, or a mountain seam. Surveyed ${count} outcrops · ${Math.floor(stone)} stone.`;
}
/** Change unpaid drawings only. Paid and partially built projects never refund
 * timber, and actual source stocks are untouched. */
export function discountQuarryPlans(g:Game){
  for(const b of g.state.buildings)if(b.type==='quarry'&&b.plannedCost)b.plannedCost.wood=Math.min(b.plannedCost.wood||0,BUILDINGS.quarry.wood||0);
}
export function knownOutcrops(g:Game,b:Building,kind:MineKind){
  const list=kind==='stone'?g.state.stones:kind==='copper'||kind==='iron'?g.state[kind]:(g.state.lodes??[]).filter(n=>n.kind===kind);
  return list.filter(n=>n.amount>0&&
    Math.hypot(n.x-b.x,n.z-b.z)<=QUARRY_R&&g.exploredAt(n.x,n.z));
}
export function quarrySurvey(g:Game,b:Building){
  const outcrops=knownOutcrops(g,b,'stone'),reachable=outcrops.filter(n=>g.state.units.some(u=>u.team===b.team&&u.hp>0&&g.workBoard.connected(g,u.x,u.z,n.x,n.z)&&!!g.interactionSpot(u,b)));
  const seam=mountainDeposit(g,b),active=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&u.job==='stone'&&u.order==='gather'&&u.node&&
    (u.node===b||Math.hypot(u.node.x-b.x,u.node.z-b.z)<=QUARRY_R)).length;
  const surface=reachable.reduce((n,o)=>n+facePlaces(g,o,b.team),0);
  return {radiusMetres:QUARRY_R,workerCapacity:seam&&seam.remaining>0?facePlaces(g,b,b.team):surface,activeMiners:active,
    surfaceWorkerCapacity:surface,seamWorkerCapacity:seam&&seam.remaining>0?facePlaces(g,b,b.team):0,
    knownOutcropCount:outcrops.length,reachableOutcropCount:reachable.length,
    surfaceStone:outcrops.reduce((sum,n)=>sum+n.amount,0),reachableSurfaceStone:reachable.reduce((sum,n)=>sum+n.amount,0),
    seamStone:seam?.remaining||0,seamDug:seam?.dug||0};
}
/** A mountain quarry is a finite excavation, distinct from loose surface outcrops. */
export function mountainDeposit(g:Game,b:Building){
  if(b.type!=='quarry'||g.height(b.x,b.z)<QUARRY_RULES.mountainMinimumElevationMetres)return null;
  if(!b.excavation){
    const hash=Math.abs(Math.imul(Math.round(b.x)*73856093,Math.round(b.z)*19349663)^g.state.seed)>>>0;
    b.excavation={remaining:320+hash%881,dug:0,quality:.65+(hash%100)/100};
  }
  return b.excavation;
}
/** Excavation reveals finite, site-seeded veins; no remote inventory reward. */
export function prospectQuarry(g:Game,b:Building){
  const d=mountainDeposit(g,b);if(!d)return;
  const hash=(Math.imul(Math.round(b.x)*73856093,Math.round(b.z)*19349663)^g.state.seed)>>>0,P=LADDER_A_RULES.prospect,PB=LADDER_B_RULES.prospect;
  for(const [kind,depth,bit,chance] of [['copper',80,1,65],['iron',200,2,45],['tin',P.tin.depth,P.tin.bit,P.tin.chance],['silverLead',P.silverLead.depth,P.silverLead.bit,P.silverLead.chance],...(g.state.ladderB===1?[['sulphur',PB.sulphur.depth,PB.sulphur.bit,PB.sulphur.chance] as const]:[]),['gold',GOLD_RULES.prospect.depth,GOLD_RULES.prospect.bit,GOLD_RULES.prospect.chance]] as const){
    if(d.dug<depth||((d.prospected||0)&bit))continue;
    const roll=((hash^(kind==='iron'?0x9e3779b9:kind==='tin'?0x27d4eb2f:kind==='silverLead'?0x165667b1:kind==='sulphur'?0x7feb352d:kind==='gold'?0xb5297a4d:0x85ebca6b))>>>0)%100;
    // Metal follows country, not quarries: away from hills where ore shows at the surface a vein is a rarity, so some peoples have it and some must get it from them.
    const barren=(kind==='copper'||kind==='iron')&&!!g.state.mind&&!g.state[kind].some(n=>Math.hypot(n.x-b.x,n.z-b.z)<ORE_COUNTRY_METRES);
    if(roll>=(barren?BARREN_CHANCE:chance)){d.prospected=(d.prospected||0)|bit;continue;}
    const list=isLodeKind(kind)?(g.state.lodes??=[]):g.state[kind];
    // Rebuilding on an exhausted vein does not replenish it.
    if(list.some(n=>(kind!=='gold'||n.kind==='gold')&&Math.hypot(n.x-b.x,n.z-b.z)<12)){d.prospected=(d.prospected||0)|bit;continue;}
    let spot:{x:number;z:number}|undefined;
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,x=b.x+Math.cos(a)*8,z=b.z+Math.sin(a)*8;
      if((kind!=='gold'||!list.some(n=>Math.hypot(n.x-x,n.z-z)<3))&&g.walkable(x,z)&&g.workBoard.connected(g,b.x,b.z,x,z)&&!g.state.buildings.some(p=>p.hp>0&&!p.plannedCost&&Math.abs(x-p.x)<p.w*.5+1&&Math.abs(z-p.z)<p.d*.5+1)){spot={x,z};break;}
    }
    if(!spot)continue;
    const amount=kind==='gold'?4+hash%5:kind==='sulphur'?10+hash%7:40+hash%81;
    list.push({id:g.id(),kind,x:spot.x,z:spot.z,y:g.height(spot.x,spot.z),amount,maxAmt:amount,regenT:0,rich:d.quality,scale:1});
    d.prospected=(d.prospected||0)|bit;g.workBoard.reset();
    if(b.team===0)g.banner(`Excavation exposed ${kind==='iron'?'an':'a'} ${isLodeKind(kind)?LODE_NAME[kind]:kind+' vein'}. Select the quarry to assign miners.`,5);
  }
}
export function quarryAvailable(g:Game,b:Building){return (mountainDeposit(g,b)?.remaining||0)>0;}
export function quarryReport(g:Game,b:Building){
  const d=mountainDeposit(g,b),survey=quarrySurvey(g,b);
  const surface=`${Math.floor(survey.surfaceStone)} stone nearby · ${survey.knownOutcropCount} known outcrops (${survey.reachableOutcropCount} reachable) within ${survey.radiusMetres}m`;
  const free=Math.max(0,survey.workerCapacity-survey.activeMiners),staffing=`${survey.activeMiners}/${survey.workerCapacity} miners · ${free} free ${free===1?'place':'places'} · carried to stores`;
  const veins=(['copper','iron',...LODE_KINDS] as const).map(k=>{const amount=knownOutcrops(g,b,k).reduce((sum,n)=>sum+n.amount,0);return amount>0?`${Math.floor(amount)} ${isLodeKind(k)?LODE_SHORT[k]:k} exposed`:null;}).filter(Boolean).join(' · ');
  return d?`Mountain seam: ${Math.floor(d.remaining)} stone · ${surface} · ${staffing} · ${(d.dug/40).toFixed(1)} m dug · ${veins||((d.prospected||0)===(g.state.ladderB===1?63:47)?'Prospecting complete — seek other slopes for more ore':'Keep excavating to prospect deeper rock')}`:`Surface outcrops: ${surface} · ${staffing} · assign miners to collect and carry it home`;
}
export function digStone(g:Game,u:Unit,b:Building){
  const d=mountainDeposit(g,b);
  if(!d||d.remaining<=0){u.node=null;u.order=u.carry>0?'return':'idle';u.workReason='This stone seam is exhausted — prospect another slope';g.workBoard.reset();return;}
  const count=Math.min(d.remaining,d.quality>1.2?2:1);d.remaining-=count;d.dug+=count;prospectQuarry(g,b);
  u.carry+=count;u.carryType='stone';u.workReason=`Excavating the mountainside · ${(d.dug/40).toFixed(1)} m into the seam`;
  g.observeGatheredLoad?.(u,'stone',count,b.id);
  if(u.carry>=carryingCapacity(u,"stone")||d.remaining<=0)u.order='return';
  if(u.team===0)g.onSfx('chop');
}

/** Lode nodes are gathered under the copper job (stores-neutral): the node's own kind decides what the carrier brings home. */
const jobOf=(kind:MineKind)=>kind==='stone'||kind==='copper'||kind==='iron'?kind:'copper';
export function staffQuarry(g:Game,id:number,kind:MineKind="stone",standing=false){
  const b=g.state.buildings.find(b=>b.id===id&&b.team===0&&b.type==='quarry'&&g.finished(b));if(!b)return 0;
  if(isLodeKind(kind)){const issue=lodeAgeIssue(g,0,kind);if(issue){g.banner(issue,4);return 0;}}
  else{
    const methodGate=kind==='stone'?undefined:resolveGate(g,0,`mine:${kind}`); // methods games (P1): the smelting method decides
    if(methodGate){g.banner(methodGate,4);return 0;}
    if(kind!=='stone'&&methodGate===undefined&&g.tribe(0).age<(kind==='copper'?1:2)){g.banner(`The ${kind==='copper'?'Bronze':'Iron'} Age unlocks ${kind} extraction. The exposed vein remains available.`,4);return 0;}
  }
  const capacity=kind==='stone'&&quarryAvailable(g,b)?facePlaces(g,b,0):knownOutcrops(g,b,kind).reduce((n,o)=>n+facePlaces(g,o,0),0);
  let staffed=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.order==='gather'&&u.job===jobOf(kind)&&u.node&&Math.hypot(u.node.x-b.x,u.node.z-b.z)<=QUARRY_R&&('kind' in u.node?u.node.kind===kind||kind==='stone':true)).length,sent=0;
  const selected=standing?[]:g.selectedUnits(),pool=(selected.length?selected:g.state.units).filter(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!isDependent(g,u)&&u.carry===0&&!u.prisoner&&!u.militia&&!hasTaskCommitment(u)&&!u.emergency&&!Object.values(u.itemCargo??{}).some(n=>(n??0)>0)&&
    (selected.length||(!standing||!(u.job==='stone'||u.job==='copper'||u.job==='iron')||u.order==='idle')&&!u.jobLock&&!u.emergency&&!u.scout&&!u.visit&&!u.expedition&&!u.envoy&&!u.foundingJourney&&!u.weaponWork&&!u.haulageWork&&!u.farmToolWork&&!u.studyCrop&&u.drill==null&&['idle','gather','hold'].includes(u.order)));
  pool.sort((a,c)=>Number(!['idle','hold'].includes(a.order))-Number(!['idle','hold'].includes(c.order))||Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z));
  for(const u of pool){
    if(standing&&u.job==='food'&&g.tribe(0).food<g.popNow(0)*2)continue;
    if(staffed>=capacity||!selected.length&&sent>=(standing?2:QUARRY_RULES.assignmentBatchSize))break;
    if(u.job===jobOf(kind)&&u.order==='gather'&&u.node&&Math.hypot(u.node.x-b.x,u.node.z-b.z)<=QUARRY_R&&('kind' in u.node?u.node.kind===kind||kind==='stone':true))continue;
    const assigned=(id:number)=>g.state.units.filter(p=>p.team===u.team&&p.hp>0&&p.order==='gather'&&p.node?.id===id).length;
    const node=kind==='stone'&&quarryAvailable(g,b)?b:knownOutcrops(g,b,kind)
      .filter(n=>g.workBoard.connected(g,u.x,u.z,n.x,n.z)&&assigned(n.id)<facePlaces(g,n,0))
      .sort((a,c)=>assigned(a.id)-assigned(c.id)||Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(c.x-u.x,c.z-u.z))[0];
    if(!node||!(node===b?g.interactionSpot(u,b):g.workBoard.connected(g,u.x,u.z,node.x,node.z))||!acceptWorkerCommand(g,u,'gather'))continue;
    g.interruptMission(u);u.order='gather';u.job=jobOf(kind);u.jobLock=!standing;u.huntOnly=false;u.node=node;u.tx=node.x;u.tz=node.z;u.gatherT=0;u.workReason=`Mining ${isLodeKind(kind)?LODE_NAME[kind]:kind} for delivery to stores`;staffed++;sent++;
  }
  g.workBoard.reset();if(!standing)g.banner(staffed?`${staffed}/${capacity} miners assigned — ${kind} reaches stores after hauling.`:`No reachable ${kind} or available empty-handed adults. Excavate mountain stone to expose possible metal veins.`,5);return sent;
}

const nextStanding=new WeakMap<Game,number>();
export function reviewStandingQuarries(g:Game){
 if(g.state.time<(nextStanding.get(g)??0))return;
 nextStanding.set(g,g.state.time+8);
 for(const b of g.state.buildings){
  if(b.team!==0||b.type!=='quarry'||!g.finished(b))continue;
  const kinds=[...new Set([...(b.continuousMining??[]),...(g.state.laborPolicy==='stone'?['stone' as const]:[])])];
  for(const ore of kinds)staffQuarry(g,b.id,ore,true);
 }
 // An exhausted quarry is not a reason for the stone focus to stop.
 // Send a small real crew to explored surface deposits, without cancelling manual or paid work.
 if(g.state.laborPolicy!=='stone')return;
 const miners=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.job==='stone'&&(u.order==='gather'||u.order==='return'));
 const target=Math.min(12,Math.max(3,Math.ceil(g.popNow(0)*.08)));
 if(miners.length>=target)return;
 const home=g.campOf(0);
 const workers=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.jobLock&&!u.prisoner&&!u.militia&&!u.selected&&!u.emergency&&!u.carry&&!Object.values(u.itemCargo??{}).some(Boolean)&&!hasTaskCommitment(u)&&['idle','gather','hold'].includes(u.order)&&u.job!=='stone');
 const nodes=g.state.stones.filter(n=>n.amount>0&&g.exploredAt(n.x,n.z)).sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z)).slice(0,160);
 let n=miners.length;
 for(const u of workers){
  if(n>=target)break;
  const node=nodes.find(p=>g.workBoard.connected(g,u.x,u.z,p.x,p.z)&&g.state.units.filter(v=>v.team===0&&v.hp>0&&v.node?.id===p.id&&v.order==='gather').length<facePlaces(g,p,0));
  if(!node||!acceptWorkerCommand(g,u,'gather'))continue;
  g.interruptMission(u);u.order='gather';u.job='stone';u.jobLock=false;u.node=node;u.tx=node.x;u.tz=node.z;u.gatherT=0;u.workReason='Stone focus · working a known outcrop';g.invalidateRoute(u);n++;
 }
 if(n>miners.length)g.workBoard.reset();
}
