/**
 * Ruin exploration (WLD-16 finish). ruinsWorld.ts already holds the sites, decay and finite loot; this adds what makes a ruin worth walking to
 * and worth walking back to:
 *  - Survey: any player person at a ruin's rim reads it once (a note is kept): what it was, what is still in it, and a faint method hint
 *    from carved marks (a small gain of insight on one method, never more than the record channel allows).
 *  - Lore: when a worker takes a lore fragment (ruinsWorld seam in extensions.ts) a method is copied from it: a fallen society's ruin teaches
 *    one of the methods that society really held; an ancient site hints a craft the old makers practised. Insight only, through
 *    grantMethodInsight on the 'record' channel, so it still has to be tried and proved by practice.
 *  - Revisit: decay opens deeper slots over time (floor pits, wall niches, foundations); when more has opened since the last look the
 *    player is told, and the ruin shows as worth another visit.
 * Everything is inert when state.neighbours is absent.
 */
import type {Game} from '../sim';
import type {RuinSite} from '../ruinsWorld';
import {ruinsOf,ruinDecay,SLOT_RULES} from '../ruinsWorld';
import {registerRuinFindHook} from '../extensions';
import {hash32} from '../rulerCore';
import {lifeEvent} from '../communities';
import {LEARNED_METHODS} from '../methods/defs';
import {methodsOn,methodWorking,methodAdjacent,grantMethodInsight} from '../methods/state';
import {TEAM_NAMES} from '../constants';
import {NB_RULES as R,type NeighboursState,type RuinNote} from './schema';

const label=(s:RuinSite)=>s.kind==='ancient'?'an ancient site':s.kind==='wonder'?'a fallen great work':`a ruined ${s.was}`;
const openNow=(g:Game,s:RuinSite)=>{const d=ruinDecay(s,g.state.time);return s.loot.filter(l=>!l.taken&&SLOT_RULES[l.slot].open<=d).length;};
/** The method a ruin points at. A real fallen society teaches what it held; an ancient site hints a craft the player does not yet have. Pure. */
export function methodHintFor(g:Game,site:RuinSite):string|undefined{
 if(!methodsOn(g))return undefined;
 if(site.team>0){
  const held=Object.entries(g.state.methods?.teams[String(site.team)]??{}).filter(([id,m])=>(m.stage==='working'||m.stage==='refined')&&!methodWorking(g,0,id)).map(([id])=>id).sort();
  if(held.length)return held[hash32('ruin-hint',site.seed)%held.length];
 }
 const pool=LEARNED_METHODS.filter(m=>!methodWorking(g,0,m.id)).sort((a,b)=>(+methodAdjacent(g,0,b.id))-(+methodAdjacent(g,0,a.id))||(a.id<b.id?-1:1));
 const near=pool.filter(m=>methodAdjacent(g,0,m.id)),from=near.length?near:pool;
 return from.length?from[hash32('ruin-hint',site.seed)%from.length].id:undefined;
}
function giveHint(g:Game,st:NeighboursState,site:RuinSite,note:RuinNote,amount:number,how:string){
 const id=methodHintFor(g,site);if(!id)return false;
 const prov={summary:`${how} in ${label(site)}`,...(site.team>0?{sourceTeam:site.team}:{})};
 const got=grantMethodInsight(g,0,id,amount,'record',prov);if(got>0){note.hint=id;note.hintAt=g.state.time;st.stats.hints++;}return got>0;
}
const noteOf=(st:NeighboursState,id:number,g:Game,site:RuinSite):RuinNote=>{
 let n=st.ruins.find(x=>x.site===id);if(n)return n;
 n={site:id,visits:0,lastVisit:-1e9,openSeen:0,surveyed:false};st.ruins.push(n);while(st.ruins.length>R.maxRuinNotes)st.ruins.shift();return n;
};
/** A player person at the rim reads the ruin. Exported for tests. */
export function surveyRuin(g:Game,site:RuinSite):boolean{
 const st=g.state.neighbours;if(!st)return false;const now=g.state.time,n=noteOf(st,site.id,g,site);
 if(n.surveyed&&now-n.lastVisit<R.revisitSeconds)return false;
 const first=!n.surveyed;n.visits++;n.lastVisit=now;n.surveyed=true;n.openSeen=openNow(g,site);
 if(first){
  const left=site.loot.filter(l=>!l.taken).length,lore=site.loot.some(l=>!l.taken&&l.kind==='lore');
  lifeEvent(g,0,`You pick over ${label(site)}: ${left} finds remain${lore?', and carved marks run along a wall':''}`,site.x,site.z);
  if(lore)giveHint(g,st,site,n,R.hintInsight.survey,'Marks read');
 }
 return true;
}
const clock=new WeakMap<Game,number>();
export function tickRuinExplore(g:Game,dt:number){
 const st=g.state.neighbours;if(!st)return;
 const t=(clock.get(g)??0)+dt;if(t<5){clock.set(g,t);return;}clock.set(g,0);
 const mine=g.state.units.filter(u=>u.team===0&&u.hp>0);if(!mine.length)return;
 for(const site of ruinsOf(g)){
  const r=Math.max(site.w,site.d)/2+R.surveyReach;
  if(mine.some(u=>Math.hypot(u.x-site.x,u.z-site.z)<=r)){surveyRuin(g,site);continue;}
  const n=st.ruins.find(x=>x.site===site.id);if(!n||!n.surveyed)continue;
  const o=openNow(g,site);
  if(o>n.openSeen){n.openSeen=o;lifeEvent(g,0,`The weather has laid more bare in ${label(site)}: worth another look`,site.x,site.z);}
  else if(o<n.openSeen)n.openSeen=o; // finds were taken
 }
}
registerRuinFindHook('neighbours:lore',(g,site,find)=>{
 const st=g.state.neighbours;if(!st)return;const n=noteOf(st,site.id,g,site);
 n.openSeen=openNow(g,site);
 if(find.kind!=='lore')return;
 st.stats.lore++;
 const fell=site.team>0&&(st.fallen.includes(site.team)||!g.state.tribes.find(t=>t.id===site.team)?.alive);
 const ok=giveHint(g,st,site,n,fell?R.hintInsight.fallenLore:R.hintInsight.lore,'A carved record copied');
 if(ok&&n.hint)lifeEvent(g,0,`Your people copy a record from ${label(site)}${site.team>0?` of ${(TEAM_NAMES as readonly string[])[site.team]??'a lost people'}`:''}`,site.x,site.z);
});
export type RuinRow={id:number;label:string;x:number;z:number;stage:string;left:number;open:number;visits:number;revisit:boolean;hint?:string};
/** Ruins the player has surveyed, for the card. */
export function ruinRows(g:Game):RuinRow[]{
 const st=g.state.neighbours;if(!st)return[];
 return st.ruins.filter(n=>n.surveyed).flatMap(n=>{const s=ruinsOf(g).find(x=>x.id===n.site);if(!s)return[];
  const open=openNow(g,s),left=s.loot.filter(l=>!l.taken).length;
  return[{id:s.id,label:label(s),x:s.x,z:s.z,stage:'',left,open,visits:n.visits,revisit:open>0,hint:n.hint}];}).slice(0,8);
}
