/**
 * Successor states and scatter (design section 4.3). Package C2.
 * When a society with two or more halls collapses, each hall (other than the one it keeps) that still has at least
 * four residents becomes its own small society through the same executor as a recognised breakaway
 * (foundSocietyFromBreakaway: conserved stores, real people and buildings, refusing whenever paid work or custody
 * would be split), up to the society cap of 8. Each successor takes a daughter language of its parent. People of the
 * fallen society with no hall left scatter as hunger refugees toward the player's hall, through refugees.ts' own
 * walking state. Nothing is spawned or deleted.
 */
import type {Game} from '../sim';
import {foundSocietyFromBreakaway,breakawayResidents,BREAKAWAY_SOCIETY_RULES} from '../societyBreakaway';
import {decisionsEnabled} from '../societyRuntime';
import {societyRelation} from '../societyRelations';
import {addDaughter} from '../languages/drift';
import {ensureRecord} from './phase';
import {roomFor} from './room';
import {lifeEvent} from '../communities';
import {rulersEnabled} from '../rulersRuntime';
import {isDependent} from '../settlement';
import type {Unit} from '../types';

export const SUCCESSOR_RULES={version:1,get cap(){return BREAKAWAY_SOCIETY_RULES.maxSocieties;},get minResidents(){return BREAKAWAY_SOCIETY_RULES.minResidents;},
 /** most people who scatter as refugees from one fall */scatterMax:6} as const;

const hallsOf=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
const busy=(u:Unit)=>!!(u.foundingJourney||u.envoy||u.scout||u.visit||u.expedition||u.trade||u.tributeJourney||u.recalled||u.emergency||u.prisoner||u.buildOrder!==undefined||u.escortId!==undefined||u.refugee);

export type SuccessorResult={successors:number[];refused:number[];scattered:number[]};
/**
 * Splits a collapsing society. The hall with the most residents stays with the parent (the rump); every other hall
 * with enough residents is offered to foundSocietyFromBreakaway in id order until the cap is reached.
 */
export function successorStates(g:Game,team:number):SuccessorResult{
 const out:SuccessorResult={successors:[],refused:[],scattered:[]};const s=g.state;
 if(!s.civs||team===0||team===3||!g.tribe(team)?.alive)return out;
 const halls=hallsOf(g,team).map(h=>({h,n:breakawayResidents(g,team,h.id).length})).sort((a,b)=>b.n-a.n||a.h.id-b.h.id);
 if(halls.length>=2&&decisionsEnabled(g)){
  for(const {h,n} of halls.slice(1).sort((a,b)=>a.h.id-b.h.id)){
   if(n<SUCCESSOR_RULES.minResidents)continue;
   if(s.tribes.length>=SUCCESSOR_RULES.cap&&!roomFor(s)){out.refused.push(h.id);continue;}
   const id=foundSocietyFromBreakaway(g,h.id);
   if(id===null){out.refused.push(h.id);continue;}
   out.successors.push(id);
   const rec=ensureRecord(s.civs,id,s.time,'successor');rec.phase='settled';rec.phaseSince=s.time;
   const L=s.languages,pl=L?.byTeam[String(team)];
   if(L&&pl!==undefined){const d=addDaughter(L,pl,s.time,g.tribe(id).name,{x:h.x,z:h.z});if(d!==undefined)L.byTeam[String(id)]=d;}
   lifeEvent(g,0,`${g.tribe(team).name} broke apart: ${g.tribe(id).name} stands on its own`,h.x,h.z);
  }
 }
 out.scattered=scatter(g,team).map(u=>u.id);
 return out;
}
/** People whose hall is gone leave as hunger refugees for the player's hall when the player is known and at peace with them. */
export function scatter(g:Game,team:number):Unit[]{
 const s=g.state,live=new Set(hallsOf(g,team).map(h=>h.id));
 const homeless=s.units.filter(u=>u.team===team&&u.hp>0&&!busy(u)&&(u.homeHall===undefined||!live.has(u.homeHall)));
 if(!homeless.length||!rulersEnabled(g))return [];
 const hall=s.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(!hall)return [];
 const rel=societyRelation(g,team,0),back=societyRelation(g,0,team);
 if(rel.hostile||back.hostile||g.isFoe(0,team)||!(rel.known||back.known))return [];
 const year=(s as unknown as {rulers?:{year:number}}).rulers?.year??0;
 const party=homeless.sort((a,b)=>Number(isDependent(g,a))-Number(isDependent(g,b))||a.id-b.id).slice(0,SUCCESSOR_RULES.scatterMax);
 for(const u of party){const dx=u.x<hall.x?-1:1,dz=u.z<hall.z?-1:1;
  u.refugee={home:team,phase:'walking',year};u.foundingJourney={x:hall.x+dx*6,z:hall.z+dz*6,leader:u===party[0]};u.order='move';u.tx=hall.x+dx*6;u.tz=hall.z+dz*6;u.stuckT=0;u.workReason='Walking to another hearth: our own has fallen';}
 lifeEvent(g,0,`${g.tribe(team).name} has fallen apart: ${party.length} of its people walk toward your hall, asking to be taken in`,party[0].x,party[0].z);
 return party;
}
