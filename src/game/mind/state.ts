/** Saved state of the society mind. Optional: `state.mind` exists only in worlds made with the new-game option mindVersion 1 (every New
 * game); absent = the earlier planners run exactly as before, so old saves and seeded classic tests are unchanged. Leaf module. */
import type {Commitment} from './core';
import {GOALS} from './core';
export type RingCell={x:number;z:number;/** w wall section, g gate, n closed by nature (water or a cliff) */k:'w'|'g'|'n'};
export type RingPlan={cx:number;cz:number;cells:RingCell[];plannedAt:number;/** true once the first section is laid: from then on the line is kept */started?:true;/** time the ring was first found closed */closedAt?:number;/** metres from the hall that counted as town when the line was drawn (absent = MIND_RUNTIME.coreMetres) */core?:number};
/** One town's wall and what it remembers of raids. */
export type TownWall={ring?:RingPlan;/** when armed enemies were last seen near the hall */alarmAt?:number};
/** The main town's wall sits on the team itself; every other town's is kept under its hall's id. */
export type MindTeam=TownWall&{agenda:Commitment[];reviewAt:number;towns?:Record<string,TownWall>};
export type MindState={version:1;teams:Record<string,MindTeam>};
export const emptyMindState=():MindState=>({version:1,teams:{}});
export function ensureMindState(s:{mind?:MindState}):MindState{s.mind??=emptyMindState();return s.mind;}
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
function readWall(x:Record<string,unknown>):TownWall{
 const wall:TownWall=fin(x.alarmAt)?{alarmAt:x.alarmAt}:{},r=x.ring as Record<string,unknown>|undefined;
 if(r&&typeof r==='object'&&fin(r.cx)&&fin(r.cz)&&Array.isArray(r.cells)){
  const cells:RingCell[]=[];
  for(const c of r.cells.slice(0,400)){const y=c as Record<string,unknown>;if(y&&fin(y.x)&&fin(y.z)&&(y.k==='w'||y.k==='g'||y.k==='n'))cells.push({x:y.x,z:y.z,k:y.k});}
  if(cells.length>=4)wall.ring={cx:r.cx,cz:r.cz,cells,plannedAt:fin(r.plannedAt)?r.plannedAt:0,...(r.started===true?{started:true as const}:{}),...(fin(r.closedAt)?{closedAt:r.closedAt}:{}),...(fin(r.core)&&r.core>=20&&r.core<=120?{core:r.core}:{})};
 }
 return wall;
}
/** Repairs or drops a decoded record in place; never rejects a save. */
export function sanitizeMindState(s:{mind?:unknown}){
 const raw=s.mind;if(raw===undefined)return;
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||(raw as {version?:unknown}).version!==1){delete s.mind;return;}
 const teams:Record<string,MindTeam>={},src=(raw as {teams?:unknown}).teams;
 if(src&&typeof src==='object'&&!Array.isArray(src))for(const [key,v] of Object.entries(src as Record<string,unknown>)){
  if(!/^\d{1,4}$/.test(key)||!v||typeof v!=='object')continue;const x=v as Record<string,unknown>;
  const agenda:Commitment[]=[];
  if(Array.isArray(x.agenda))for(const c of x.agenda.slice(0,8)){const y=c as Record<string,unknown>;if(y&&typeof y.id==='string'&&y.id.length<=64&&(GOALS as readonly string[]).includes(y.goal as string)&&fin(y.since)&&fin(y.score))agenda.push({id:y.id,goal:y.goal as Commitment['goal'],since:y.since,score:y.score});}
  const team:MindTeam={agenda,reviewAt:fin(x.reviewAt)?x.reviewAt:0,...readWall(x)};
  if(x.towns&&typeof x.towns==='object'&&!Array.isArray(x.towns)){
   const towns:Record<string,TownWall>={};
   for(const [hall,w] of Object.entries(x.towns as Record<string,unknown>).slice(0,64))if(/^\d{1,12}$/.test(hall)&&w&&typeof w==='object')towns[hall]=readWall(w as Record<string,unknown>);
   if(Object.keys(towns).length)team.towns=towns;
  }
  teams[key]=team;
 }
 s.mind={version:1,teams};
}
