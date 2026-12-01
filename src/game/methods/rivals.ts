/**
 * RP1 / backlog P9 (rival parity, methods side). In a methods game (state.methods present) every living rival society gets a method record, so the
 * same method gates the player meets (recipes, buildings, units, trade hulls, the age advance) apply to rivals instead of the bare age rules.
 *
 *  - Home methods: on first sight a rival starts with one or two methods of the first eras working, picked by seed and team, so neighbours differ.
 *  - Pace: once per sim day each rival may learn ONE adjacent method (a parent working) up to one era above its age. Chance = base x the rival's
 *    economy multiplier (rivalCompetence), higher when a society it is in contact with already holds the method (copying), cut or blocked by the
 *    methods transfer modifiers (languages) and by hostility (nobody teaches an enemy). Deterministic: hash32 of seed, team, day and method.
 *  - A method that names a site building is learned at noSiteFactor of the pace while the rival has none finished (rival build order is not
 *    allowed to stall its progress, and a rival cannot make use of what it lacks the building for); the holders are real adult workers of that society (so the player can
 *    watch them and so a rival method can lapse in the normal way only through losing every worker, which a living rival does not).
 * No goods are created. Without state.methods nothing here runs, so default games are unchanged. Rivals never lapse a method while alive.
 */
import type {Game} from '../sim';
import {isRivalTeam} from '../factions';
import {hash32} from '../rulerCore';
import {rivalMultipliers} from '../rivalCompetence';
import {societiesAreFoes,societyRelation} from '../societyRelations';
import {simulationDaySeconds} from '../calendarPacing';
import {BUILDINGS} from '../constants';
import type {BldType} from '../types';
import type {MethodDef} from './schema';
import {LEARNED_METHODS,methodDef} from './defs';
import {ensureTeam,ensureMethodRecord,methodAdjacent,methodRecord,methodTransferFactor,methodPeople,pushProvenance,stageWorks,methodsOn,teamTracked} from './state';

export const RIVAL_METHOD_RULES={dailyChance:.1,copyBoost:2.5,perDay:1,homeMethods:2,homeEra:1,holders:2,eraAhead:1,noSiteFactor:.4} as const;
const unit=(n:number)=>n/4294967296;
/** Societies that are rivals, alive, and have at least one adult worker. */
export const rivalTeams=(g:Game)=>g.state.tribes.filter(t=>isRivalTeam(t.id)&&t.alive).map(t=>t.id);

function siteMet(g:Game,team:number,d:MethodDef){
 const site=d.needs.site;if(!site||!Object.hasOwn(BUILDINGS,site))return true;
 return g.state.buildings.some(b=>b.team===team&&b.type===(site as BldType)&&b.hp>0&&g.finished(b));
}
function makeWorking(g:Game,team:number,d:MethodDef,summary:string,sourceTeam?:number){
 const m=ensureMethodRecord(g,team,d.id);if(!m||stageWorks(m.stage))return false;
 m.stage='working';m.insight=1;m.ceiling=1;m.workingAt=g.state.time;m.orphanedAt=undefined;m.lastPractisedAt=g.state.time;
 pushProvenance(m,{kind:sourceTeam===undefined?'unrecorded':'taught',at:g.state.time,summary,method:d.id,...(sourceTeam!==undefined?{sourceTeam,sourceName:g.state.tribes[sourceTeam]?.name}:{})});
 seatHolders(g,team,d);return true;
}
/** Up to RIVAL_METHOD_RULES.holders adult workers (lowest ids) hold the method. */
function seatHolders(g:Game,team:number,d:MethodDef){
 const m=methodRecord(g,team,d.id);if(!m)return;
 const alive=new Set(methodPeople(g,team).map(u=>u.id));m.holders=m.holders.filter(h=>alive.has(h));
 if(m.holders.length>=RIVAL_METHOD_RULES.holders)return;
 for(const u of methodPeople(g,team).sort((a,b)=>a.id-b.id)){if(m.holders.length>=RIVAL_METHOD_RULES.holders)break;if(!m.holders.includes(u.id))m.holders.push(u.id);}
}
/** First sight of a rival: a record, and its home methods. Idempotent (a tracked rival is left alone). */
export function ensureRivalMethods(g:Game,team:number):boolean{
 if(!methodsOn(g)||!isRivalTeam(team)||!g.tribe(team)?.alive||teamTracked(g,team))return false;
 ensureTeam(g,team);
 const pool=LEARNED_METHODS.filter(d=>d.eraHint<=RIVAL_METHOD_RULES.homeEra&&methodAdjacent(g,team,d.id));
 const ranked=pool.map(d=>({d,h:hash32('rival-home',g.state.seed,team,hashId(d.id))})).sort((a,b)=>a.h-b.h||a.d.id.localeCompare(b.d.id));
 let n=0;for(const{d}of ranked){if(n>=RIVAL_METHOD_RULES.homeMethods)break;if(makeWorking(g,team,d,'A home practice of this people from before the record'))n++;}
 return true;
}
const hashId=(id:string)=>{let h=2166136261;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);return h>>>0;};

/** Best copying source: a society (not an enemy, in contact) with the method working and a holder. Returns the team and the transfer factor. */
function copySource(g:Game,team:number,id:string):{from:number;factor:number}|undefined{
 const teams=g.state.methods?.teams;if(!teams)return undefined;let best:{from:number;factor:number}|undefined;
 for(const key of Object.keys(teams)){const from=Number(key);if(from===team||from===3)continue;
  const m=teams[key][id];if(!m||!stageWorks(m.stage)||!m.holders.length||!g.tribe(from)?.alive)continue;
  if(societiesAreFoes(g,team,from))continue; // an enemy will not teach
  if(!societyRelation(g,team,from).known&&!societyRelation(g,from,team).known)continue; // no contact, nothing to copy
  const factor=methodTransferFactor(g,{fromTeam:from,toTeam:team,methodId:id,channel:'example'});
  if(factor>0&&(!best||factor>best.factor||factor===best.factor&&from<best.from))best={from,factor};}
 return best;
}
/** One day for one rival: refresh holders, then at most perDay methods are learned. Returns the ids learned. */
export function rivalMethodDay(g:Game,team:number):string[]{
 if(!ensureRivalMethodsOrTracked(g,team))return [];
 const t=g.tribe(team),k=rivalMultipliers(g,team).econ,day=Math.floor(g.state.time/simulationDaySeconds),learned:string[]=[];
 const map=g.state.methods!.teams[String(team)];
 for(const[id,m]of Object.entries(map)){const d=methodDef(id);if(!d||!stageWorks(m.stage))continue;seatHolders(g,team,d);}
 // a method that reached the trial stage through insight is proven here once its site stands (the rival's own paid trial)
 for(const d of LEARNED_METHODS){const m=map[d.id];if(m?.stage==='trial'&&siteMet(g,team,d)&&learned.length<RIVAL_METHOD_RULES.perDay&&makeWorking(g,team,d,'Proven by trial',undefined))learned.push(d.id);}
 for(const d of LEARNED_METHODS){
  if(learned.length>=RIVAL_METHOD_RULES.perDay)break;
  if(d.eraHint>t.age+RIVAL_METHOD_RULES.eraAhead||!methodAdjacent(g,team,d.id)||methodRecord(g,team,d.id)&&stageWorks(methodRecord(g,team,d.id)!.stage))continue;
  const src=copySource(g,team,d.id);
  const chance=Math.min(.6,RIVAL_METHOD_RULES.dailyChance*k*(d.eraHint>t.age?.6:1)*(siteMet(g,team,d)?1:RIVAL_METHOD_RULES.noSiteFactor)*(src?RIVAL_METHOD_RULES.copyBoost*Math.min(1.5,src.factor):1));
  if(unit(hash32('rival-method',g.state.seed,team,day,hashId(d.id)))<chance&&makeWorking(g,team,d,src?`Copied from ${g.state.tribes[src.from]?.name??'a neighbour'}`:'Worked out by its own craftsmen',src?.from))learned.push(d.id);
 }
 return learned;
}
const ensureRivalMethodsOrTracked=(g:Game,team:number)=>{if(!methodsOn(g)||!isRivalTeam(team)||!g.tribe(team)?.alive)return false;ensureRivalMethods(g,team);return teamTracked(g,team);};
const crossed=(time:number,dt:number,period:number)=>Math.floor(time/period)>Math.floor((time-Math.max(0,dt))/period);
/** Tick hook: records appear for new rivals within a few seconds; the learning step runs once per sim day. */
export function rivalMethodsTick(g:Game,dt:number){
 if(!methodsOn(g))return;
 const daily=crossed(g.state.time,dt,simulationDaySeconds);
 for(const team of rivalTeams(g)){
  if(!teamTracked(g,team))ensureRivalMethods(g,team);
  if(daily)rivalMethodDay(g,team);
 }
}
