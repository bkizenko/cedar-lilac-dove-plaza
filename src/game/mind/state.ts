/** Saved state of the society mind. Optional: `state.mind` exists only in worlds made with the new-game option mindVersion 1 (every New
 * game); absent = the earlier planners run exactly as before, so old saves and seeded classic tests are unchanged. Leaf module. */
import type {Commitment} from './core';
import {GOALS} from './core';
import {KINDS,type Kind,type Lesson,type Lessons} from './foresight';
export type RingCell={x:number;z:number;/** w wall section, g gate, n closed by nature (water or a cliff) */k:'w'|'g'|'n'};
export type RingPlan={cx:number;cz:number;cells:RingCell[];plannedAt:number;/** true once the first section is laid: from then on the line is kept */started?:true;/** time the ring was first found closed */closedAt?:number;/** metres from the hall that counted as town when the line was drawn (absent = MIND_RUNTIME.coreMetres) */core?:number};
/** One town's wall and what it remembers of raids. */
export type TownWall={ring?:RingPlan;/** when armed enemies were last seen near the hall */alarmAt?:number};
/** What a people has learned from its own works: how much a kind of work gives and how much it takes, against what was first believed; the same for the ruler who chose it; the work in
 * hand; and works done whose fruit is still awaited. */
export type AheadMemory={people:Lessons;ruler?:{id:string;lessons:Lessons};held?:{kind:Kind;since:number;from:number;size:number;/** what one of it was to bring */adds:number;est:number};bets:{kind:Kind;due:number;shows:'mouths'|'ready';without:number;withIt:number}[]};
/** The main town's wall sits on the team itself; every other town's is kept under its hall's id. */
export type MindTeam=TownWall&{agenda:Commitment[];reviewAt:number;towns?:Record<string,TownWall>;ahead?:AheadMemory};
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
const kind=(x:unknown):x is Kind=>(KINDS as readonly unknown[]).includes(x);
function readLessons(x:unknown):Lessons{
 const out:Lessons={};if(!x||typeof x!=='object')return out;
 for(const k of KINDS){const l=(x as Record<string,unknown>)[k] as Partial<Lesson>|undefined;if(l&&fin(l.gives)&&fin(l.takes)&&l.gives>0&&l.takes>0)out[k]={gives:Math.min(3,l.gives),takes:Math.min(3,l.takes),...(fin(l.tries)&&l.tries>0?{tries:Math.min(1e6,Math.floor(l.tries))}:{})};}
 return out;
}
function readAhead(x:unknown):AheadMemory|undefined{
 if(!x||typeof x!=='object')return undefined;const y=x as Record<string,unknown>,out:AheadMemory={people:readLessons(y.people),bets:[]},r=y.ruler as {id?:unknown;lessons?:unknown}|undefined,h=y.held as AheadMemory['held'];
 if(r&&typeof r==='object'&&typeof r.id==='string'&&r.id.length<=80)out.ruler={id:r.id,lessons:readLessons(r.lessons)};
 if(h&&typeof h==='object'&&kind(h.kind)&&fin(h.since)&&fin(h.from)&&fin(h.size)&&fin(h.adds)&&fin(h.est)&&h.est>0)out.held={kind:h.kind,since:h.since,from:h.from,size:h.size,adds:h.adds,est:h.est};
 if(Array.isArray(y.bets))for(const b of y.bets.slice(0,8) as AheadMemory['bets'])if(b&&kind(b.kind)&&fin(b.due)&&fin(b.without)&&fin(b.withIt)&&(b.shows==='mouths'||b.shows==='ready'))out.bets.push({kind:b.kind,due:b.due,shows:b.shows,without:b.without,withIt:b.withIt});
 return out;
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
  const ahead=readAhead(x.ahead);if(ahead)team.ahead=ahead;
  if(x.towns&&typeof x.towns==='object'&&!Array.isArray(x.towns)){
   const towns:Record<string,TownWall>={};
   for(const [hall,w] of Object.entries(x.towns as Record<string,unknown>).slice(0,64))if(/^\d{1,12}$/.test(hall)&&w&&typeof w==='object')towns[hall]=readWall(w as Record<string,unknown>);
   if(Object.keys(towns).length)team.towns=towns;
  }
  teams[key]=team;
 }
 s.mind={version:1,teams};
}
