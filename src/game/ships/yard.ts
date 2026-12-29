/**
 * SHP1 yard: build a hull in sections at a real dock (stage B of design section 3.6).
 *
 * - Only with state.ships (new-game option shipsVersion 1). Without it every call refuses and the tick returns at once.
 * - Each section names a method. In a methods game (state.methods, team tracked) it must be working (P1 methods table);
 *   otherwise the legacy rule applies: the society's age must reach the method's eraHint.
 * - Each section takes its own goods from the stores when work on it begins, and needs its own port works (the keel
 *   needs a slipway). Short goods hold the build ("waiting") without losing anything; work resumes when goods arrive.
 * - Real work: assigned builders walk to the dock; each one within reach adds work seconds, scaled by shipwright skill,
 *   and practises the shipwright skill. One hull per slip: one active build per dock, and not beside a naval commission.
 * - A lost builder leaves the build; with none left it pauses and keeps every good paid and every second of work.
 * - When the last section is done the hull is launched with planId set and the ship record (its sections) kept in
 *   state.ships.hulls. SHP2: it sails on its derived stats (profile.ts); the plan's base class only picks art and practice.
 */
import {heldForCraft} from '../autoLabour';
import {governsItself} from '../warLead';
import type {Game} from '../sim';
import type {Unit} from '../types';
import {dockOf,hasWork,navalState,navalBuilderAvailable,NAVAL_RULES} from '../navalPorts';
import {PORT_WORK_SPECS} from '../navalClasses';
import {launchRiverboat} from '../boats';
import {hullLimit,harbourOf,HARBOUR_RULES} from '../sea/harbour';
import {ITEM_NAMES} from '../production';
import {methodsOn,teamTracked,methodWorking,methodStage} from '../methods/state';
import {methodDef} from '../methods/defs';
import {methodPathHint} from '../methods/path';
import {recordPractice,unitSkillSpeed} from '../skillRuntime';
import {sectionDef,planTemplate,sectionCost,slotPhase,deriveHull,SLOT_NAMES,PLAN_TEMPLATES,planCost,planWorkSeconds,type PlanTemplate,type DerivedHull} from './sections';
import {SHIPS_STATE_RULES,type ShipBuild,type ShipHull,type ShipsState} from './state';
import type {SectionDef} from './schema';
import {planBoatProfile} from './profile';

export type ShipOutcome={accepted:boolean;reason:string;id?:number};
const no=(reason:string):ShipOutcome=>({accepted:false,reason});
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export const shipsOn=(g:Game)=>g.state.ships!==undefined;
const ss=(g:Game):ShipsState|undefined=>g.state.ships;
export const shipBuildOf=(g:Game,id:number)=>ss(g)?.builds.find(b=>b.id===id);
export const shipHullOf=(g:Game,boatId:number)=>ss(g)?.hulls.find(h=>h.boatId===boatId);

/** Null when this society may build the section now (method), else the plain reason. Goods and works are separate. */
export function sectionMethodIssue(g:Game,team:number,d:SectionDef):string|null{
 const m=methodDef(d.method);if(!m)return `${d.name}: unknown method`;
 if(methodsOn(g)&&teamTracked(g,team)){
  if(methodWorking(g,team,d.method))return null;
  const path=team===0?methodPathHint(g,team,d.method):null; // BF2: name the next step instead of a dead end
  return (methodStage(g,team,d.method)==='lapsed'?`${d.name}: ${m.name} was lost here; relearn it`:`${d.name}: nobody here can do ${m.name.toLowerCase()} yet`)+(path?`. ${path}`:'');
 }
 return (g.tribe(team)?.age??0)>=m.eraHint?null:`${d.name}: needs age ${m.eraHint}`;
}
export function sectionYardIssue(g:Game,dockId:number,d:SectionDef):string|null{
 for(const w of d.yard)if(!hasWork(g,dockId,w))return `${d.name}: this dock lacks the ${PORT_WORK_SPECS[w].name.toLowerCase()}`;
 return null;
}
/** Pitch, canvas and cable are asked for only where the land grows them (ladder B worlds). */
const NAVAL_GOODS=['pitch','sailcloth','heavyRope'];
function costHere(g:Game,d:SectionDef){const c=sectionCost(d);if(g.state.ladderB!==1)for(const k of NAVAL_GOODS)if(c.items[k]){c.items.cordage=(c.items.cordage||0)+c.items[k];delete c.items[k];}return c;}
export function sectionGoodsIssue(g:Game,team:number,d:SectionDef):string|null{
 const t=g.tribe(team),c=costHere(g,d),items=(t.items??{}) as Record<string,number>;
 const short:string[]=[];
 if((t.wood||0)<c.wood)short.push(`${c.wood} timber`);if((t.stone||0)<c.stone)short.push(`${c.stone} stone`);if((t.copper||0)<c.copper)short.push(`${c.copper} copper`);if((t.iron||0)<c.iron)short.push(`${c.iron} iron`);
 for(const[k,n]of Object.entries(c.items))if((items[k]||0)<n)short.push(`${n} ${ITEM_NAMES[k as keyof typeof ITEM_NAMES]??k}`);
 return short.length?`${d.name}: needs ${short.join(', ')} in store`:null;
}
function paySection(g:Game,b:ShipBuild,d:SectionDef){
 const t=g.tribe(b.team),c=costHere(g,d),paid=b.paid as Record<string,number>;
 t.wood-=c.wood;t.stone-=c.stone;t.copper-=c.copper;if(c.iron){t.iron-=c.iron;paid.iron=(paid.iron||0)+c.iron;}paid.wood=(paid.wood||0)+c.wood;paid.stone=(paid.stone||0)+c.stone;paid.copper=(paid.copper||0)+c.copper;
 for(const[k,n]of Object.entries(c.items)){const items=(t.items??={}) as Record<string,number>;items[k]=(items[k]||0)-n;paid[k]=(paid[k]||0)+n;}
 b.sectionPaid=true;
}

const activeAt=(g:Game,dockId:number,except?:ShipBuild)=>ss(g)?.builds.some(b=>b!==except&&b.dockId===dockId&&b.phase!=='paused')||navalState(g)?.commissions.some(c=>c.dockId===dockId&&c.phase==='building');
function buildersIssue(g:Game,ids:readonly number[],team:number):string|null{
 if(!ids.length)return 'Choose at least one shipwright';if(ids.length>SHIPS_STATE_RULES.maxBuilders)return `At most ${SHIPS_STATE_RULES.maxBuilders} builders on one hull`;
 if(new Set(ids).size!==ids.length)return 'Each builder once';
 for(const id of ids){const u=g.state.units.find(u=>u.id===id);if(!navalBuilderAvailable(g,u,team))return 'Each builder must be a free, healthy adult on land';}
 return null;
}
export function sectionalBuildIssue(g:Game,dockId:number,planId:string,builderIds:readonly number[],team=0):string|null{
 const s=ss(g);if(!s)return 'Sectional ships are not part of this game';
 const plan=planTemplate(planId);if(!plan)return 'Unknown hull plan';
 const dock=dockOf(g,dockId);if(!dock||dock.team!==team)return 'Choose one of your finished docks';
 for(const id of plan.sections){const d=sectionDef(id)!;const m=sectionMethodIssue(g,team,d);if(m)return m;}
 for(const id of plan.sections){const y=sectionYardIssue(g,dockId,sectionDef(id)!);if(y)return y;}
 const depth=harbourOf(g,dock),need=deriveHull(plan.sections).draftM;if(need>depth.draft+.05&&need>HARBOUR_RULES.beachDraft)return `${plan.name}: the water at this quay is ${depth.draft.toFixed(1)} m deep and she needs ${need.toFixed(1)} m`;
 if(activeAt(g,dockId))return 'This slip already has a hull on it';
 if(s.builds.length>=SHIPS_STATE_RULES.maxBuilds)return 'Too many hulls on the slips';
 if((g.state.boats??[]).filter(b=>b.team===team&&b.hp>0).length+s.builds.filter(b=>b.team===team).length>=hullLimit(g,team))return 'No berth is free for another ship';
 return buildersIssue(g,builderIds,team);
}
function assign(g:Game,b:ShipBuild,ids:readonly number[]){
 for(const id of ids){const u=g.state.units.find(u=>u.id===id)!;g.interruptMission(u);u.shipSectionId=b.id;u.order='hold';u.node=null;u.target=null;}
 b.builderIds=[...ids];
}
/** Lays down a hull of a fixed plan at this dock. No goods move yet: each section pays for itself when work on it begins. */
export function beginSectionalBuild(g:Game,dockId:number,planId:string,builderIds:readonly number[],team=0):ShipOutcome{
 const issue=sectionalBuildIssue(g,dockId,planId,builderIds,team);if(issue)return no(issue);
 const plan=planTemplate(planId)!,b:ShipBuild={id:g.id(),team,planId,dockId,index:0,progress:0,builderIds:[],paid:{wood:0,stone:0,copper:0},phase:'laying',startedAt:g.state.time,sectionPaid:false};
 ss(g)!.builds.push(b);assign(g,b,builderIds);
 return{accepted:true,reason:`${plan.name} begun: the builders walk to the slip to lay the keel`,id:b.id};
}
export function resumeSectionalBuildIssue(g:Game,buildId:number,builderIds:readonly number[],team=0):string|null{
 const b=shipBuildOf(g,buildId);if(!b||b.team!==team||b.phase!=='paused')return 'No paused hull of your society with that id';
 const dock=dockOf(g,b.dockId);if(!dock||dock.team!==team)return 'The original dock is no longer available';
 if(activeAt(g,b.dockId,b))return 'This slip already has another hull on it';
 return buildersIssue(g,builderIds,team);
}
/** New builders take up a paused hull. Nothing is charged again. */
export function resumeSectionalBuild(g:Game,buildId:number,builderIds:readonly number[],team=0):ShipOutcome{
 const issue=resumeSectionalBuildIssue(g,buildId,builderIds,team);if(issue)return no(issue);
 const b=shipBuildOf(g,buildId)!;assign(g,b,builderIds);b.phase=phaseOf(b);delete b.waiting;
 return{accepted:true,reason:'Work on the hull resumes; paid goods and finished sections are kept',id:b.id};
}
function phaseOf(b:ShipBuild):ShipBuild['phase']{const plan=planTemplate(b.planId),d=sectionDef(plan?.sections[b.index]??'');return d?slotPhase(d.slot):'fitting';}
function release(g:Game,u:Unit){delete u.shipSectionId;u.order='idle';u.node=null;u.target=null;}
function pauseBuild(g:Game,b:ShipBuild,why:string){
 for(const id of b.builderIds){const u=g.state.units.find(u=>u.id===id);if(u?.shipSectionId===b.id)release(g,u);}
 b.builderIds=[];b.phase='paused';b.waiting=why;
}
/** Called from Game.interruptMission: the person leaves the hull; the build pauses when no builder is left. */
export function leaveShipBuild(g:Game,u:Unit){
 const id=u.shipSectionId;if(id===undefined)return;delete u.shipSectionId;
 const b=shipBuildOf(g,id);if(!b)return;b.builderIds=b.builderIds.filter(x=>x!==u.id);
 if(!b.builderIds.length&&b.phase!=='paused'){b.phase='paused';b.waiting='No builder left on the hull';}
}
/** True while the yard tick drives this person (sim.ts skips their ordinary AI). */
export function shipBuilderCommitted(g:Game,u:Unit){
 const id=u.shipSectionId;if(id===undefined)return false;
 const b=shipBuildOf(g,id);if(!b||b.phase==='paused'||b.team!==u.team||!b.builderIds.includes(u.id)||u.boat||u.prisoner||u.emergency||u.recalled){leaveShipBuild(g,u);return false;}
 return true;
}
const usable=(u:Unit|undefined,b:ShipBuild)=>!!u&&u.hp>0&&u.team===b.team&&!u.prisoner&&!u.boat&&!u.emergency&&!u.recalled&&u.shipSectionId===b.id;

function launch(g:Game,b:ShipBuild,plan:PlanTemplate):boolean{
 const dock=dockOf(g,b.dockId)!,before=g.state.boats?.length??0;
 if(!launchRiverboat(g,dock,plan.baseHull)||(g.state.boats?.length??0)===before)return false;
 const boat=g.state.boats![g.state.boats!.length-1];boat.planId=plan.id;
 // SHP2: the hull sails on its sections: seats and hit points from its derived profile (boatClass reads planId for the rest).
 const prof=planBoatProfile(plan.id)!;boat.capacity=prof.seats;boat.hp=prof.maxHp;
 const s=ss(g)!;const hull:ShipHull={boatId:boat.id,team:b.team,planId:plan.id,sections:[...plan.sections],dockId:b.dockId,launchedAt:g.state.time,builderIds:[...b.builderIds]};
 s.hulls.push(hull);while(s.hulls.length>SHIPS_STATE_RULES.maxHulls)s.hulls.shift();
 for(const id of b.builderIds){const u=g.state.units.find(u=>u.id===id);if(u?.shipSectionId===b.id)release(g,u);}
 s.builds=s.builds.filter(x=>x!==b);
 if(b.team===0)g.banner(`${plan.name} launched: ${plan.sections.length} sections joined`,4);
 return true;
}
/** Tick hook: returns at once without state.ships. */
export function shipsTick(g:Game,dt:number){
 const s=ss(g);if(!s||!s.builds.length||!(dt>0))return;
 const boatIds=new Set((g.state.boats??[]).map(b=>b.id));s.hulls=s.hulls.filter(h=>boatIds.has(h.boatId));
 for(const b of s.builds.slice()){
  if(b.phase==='paused')continue;
  const plan=planTemplate(b.planId),dock=dockOf(g,b.dockId);
  if(!plan||!dock||dock.team!==b.team){pauseBuild(g,b,'The dock is gone or no longer ours');continue;}
  const crew=b.builderIds.map(id=>g.state.units.find(u=>u.id===id)).filter(u=>usable(u,b)) as Unit[];
  for(const id of b.builderIds){const u=g.state.units.find(u=>u.id===id);if(u&&!crew.includes(u)&&u.shipSectionId===b.id)delete u.shipSectionId;}
  b.builderIds=crew.map(u=>u.id);
  if(!crew.length){pauseBuild(g,b,'No builder left on the hull');continue;}
  if(b.index>=plan.sections.length){if(!launch(g,b,plan))b.waiting='No open water beside the dock to launch into';continue;}
  const d=sectionDef(plan.sections[b.index])!;b.phase=slotPhase(d.slot);
  if(!b.sectionPaid){
   const why=sectionMethodIssue(g,b.team,d)??sectionYardIssue(g,b.dockId,d)??sectionGoodsIssue(g,b.team,d);
   if(why){b.waiting=why;continue;}
   // a people that governs itself keeps its logs for the workshop the next age needs, and lays the next strake afterwards
   if(governsItself(g.state,b.team)&&heldForCraft(g,b.team,'ship',costHere(g,d))){b.waiting='The logs are kept for a new workshop';continue;}
   paySection(g,b,d);delete b.waiting;
  }
  let work=0;
  for(const u of crew){
   const spot=g.interactionSpot(u,dock);if(!spot)continue;
   if(dist(u,spot)<=NAVAL_RULES.builderReachMeters){u.order='hold';work+=dt*unitSkillSpeed(g,u,'shipwright');recordPractice(g,u,'shipwright',dt);}
   else{u.order='move';u.tx=spot.x;u.tz=spot.z;g.steer(u,dt);}
  }
  b.progress+=work;
  if(b.progress+1e-9<d.workSeconds)continue;
  b.index++;b.progress=0;b.sectionPaid=false;
  if(b.index>=plan.sections.length&&!launch(g,b,plan))b.waiting='No open water beside the dock to launch into';
 }
}

// -- read models for the UI --------------------------------------------------------------------------------------------
export type SectionRow={id:string;name:string;slot:string;state:'done'|'current'|'pending';cost:string;workSeconds:number};
const costWords=(d:SectionDef)=>{const c=sectionCost(d);return[c.wood&&`${c.wood} timber`,c.stone&&`${c.stone} stone`,c.copper&&`${c.copper} copper`,c.iron&&`${c.iron} iron`,...Object.entries(c.items).map(([k,n])=>`${n} ${k}`)].filter(Boolean).join(' · ');};
export function sectionRows(sections:readonly string[],index:number):SectionRow[]{
 return sections.map((id,i)=>{const d=sectionDef(id)!;return{id,name:d.name,slot:SLOT_NAMES[d.slot],state:i<index?'done':i===index?'current':'pending',cost:costWords(d),workSeconds:d.workSeconds};});
}
export type ShipBuildView={id:number;planName:string;phase:string;rows:SectionRow[];progress:number;waiting?:string;paused:boolean;builders:number};
export function shipBuildViews(g:Game,dockId:number,team=0):ShipBuildView[]{
 return(ss(g)?.builds??[]).filter(b=>b.team===team&&b.dockId===dockId).map(b=>{const plan=planTemplate(b.planId)!,d=sectionDef(plan.sections[b.index]??'');
  return{id:b.id,planName:plan.name,phase:b.phase,rows:sectionRows(plan.sections,b.index),progress:d?Math.min(1,b.progress/d.workSeconds):1,waiting:b.waiting,paused:b.phase==='paused',builders:b.builderIds.length};});
}
export type ShipCardView={planName:string;rows:SectionRow[];derived:DerivedHull;launchedAt:number};
/** Ship card: the sections a launched hull is made of. null for an ordinary hull or with the feature off. */
export function shipCardView(g:Game,boatId:number):ShipCardView|null{
 const h=shipHullOf(g,boatId);if(!h)return null;const plan=planTemplate(h.planId);
 return{planName:plan?.name??h.planId,rows:sectionRows(h.sections,h.sections.length),derived:deriveHull(h.sections),launchedAt:h.launchedAt};
}
export type PlanOffer={id:string;name:string;note:string;sections:number;cost:string;workSeconds:number;issue:string|null};
/** Plans the yard proposes at this dock, with the first reason each cannot start (builders aside). */
export function planOffers(g:Game,dockId:number,team=0):PlanOffer[]{
 return Object.values(PLAN_TEMPLATES).map(p=>{const c=planCost(p),issue=sectionalBuildIssue(g,dockId,p.id,[-1],team);
  return{id:p.id,name:p.name,note:p.note,sections:p.sections.length,workSeconds:planWorkSeconds(p),issue:issue&&/builder/i.test(issue)?null:issue,
   cost:[`${c.wood} timber`,c.stone&&`${c.stone} stone`,c.copper&&`${c.copper} copper`,c.iron&&`${c.iron} iron`,...Object.entries(c.items).map(([k,n])=>`${n} ${k}`)].filter(Boolean).join(' · ')};});
}
