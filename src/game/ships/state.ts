/**
 * SHP1 save record for sectional ships: state.ships (optional). Absent = feature off: old saves and default games are
 * unchanged. New-game world option shipsVersion 1 creates it. The sanitizer repairs or drops records, never rejects a save.
 */
import type {GameState} from '../types';
import type {HullBuild} from './schema';
import {validPlanId} from './schema';
import {planTemplate,sectionDef} from './sections';

/** A hull on the slip. index = the section being built (sections.length once all are done and it waits to launch).
 * progress = work seconds on that section. sectionPaid = its goods have left the stores. paid = all goods paid so far. */
export type ShipBuild=HullBuild&{id:number;team:number;startedAt:number;sectionPaid:boolean;/** why work is held (goods, works, method) */waiting?:string};
/** A launched sectional hull: the boat it became and the sections it is made of. */
export type ShipHull={boatId:number;team:number;planId:string;sections:string[];dockId:number;launchedAt:number;builderIds:number[]};
export type ShipsState={version:1;builds:ShipBuild[];hulls:ShipHull[]};
export const SHIPS_STATE_RULES={version:1,maxBuilds:48,maxHulls:400,maxBuilders:4} as const;

export const emptyShipsState=():ShipsState=>({version:1,builds:[],hulls:[]});
const obj=(x:unknown):x is Record<string,any>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const int=(x:unknown):x is number=>Number.isSafeInteger(x);
const PHASES=['laying','building','fitting','trial','paused'];

export function sanitizeShipsState(s:GameState){
 const raw=(s as {ships?:unknown}).ships;if(raw===undefined)return;
 if(!obj(raw)||raw.version!==1){delete s.ships;return;}
 const nTeams=Array.isArray(s.tribes)?s.tribes.length:0,t=fin(s.time)?Math.max(0,s.time):0,okTeam=(x:unknown)=>int(x)&&x>=0&&x<nTeams;
 const units=new Map<number,{team:number}>();if(Array.isArray(s.units))for(const u of s.units)if(u&&int(u.id))units.set(u.id,u);
 const builds:ShipBuild[]=[],ids=new Set<number>();
 if(Array.isArray(raw.builds))for(const b of raw.builds as unknown[]){
  if(builds.length>=SHIPS_STATE_RULES.maxBuilds)break;
  if(!obj(b)||!int(b.id)||ids.has(b.id)||!okTeam(b.team)||!validPlanId(b.planId)||!int(b.dockId))continue;
  const plan=planTemplate(b.planId);if(!plan)continue;
  const index=int(b.index)?Math.max(0,Math.min(plan.sections.length,b.index)):0,sec=sectionDef(plan.sections[index]??'');
  const paid:ShipBuild['paid']={wood:0,stone:0,copper:0};
  if(obj(b.paid))for(const[k,v]of Object.entries(b.paid))if(k.length<=64&&fin(v)&&v>0)(paid as Record<string,number>)[k]=v;
  const builderIds=Array.isArray(b.builderIds)?[...new Set((b.builderIds as unknown[]).filter((id):id is number=>int(id)&&units.get(id)?.team===b.team))].slice(0,SHIPS_STATE_RULES.maxBuilders):[];
  const out:ShipBuild={id:b.id,team:b.team,planId:b.planId,dockId:b.dockId,index,progress:fin(b.progress)?Math.max(0,Math.min(sec?.workSeconds??0,b.progress)):0,
   builderIds,paid,phase:PHASES.includes(b.phase)?b.phase:'paused',startedAt:fin(b.startedAt)?Math.max(0,Math.min(t,b.startedAt)):0,sectionPaid:b.sectionPaid===true};
  if(!builderIds.length)out.phase='paused';
  if(typeof b.waiting==='string'&&b.waiting.length<=200)out.waiting=b.waiting;
  ids.add(b.id);builds.push(out);
 }
 const hulls:ShipHull[]=[],boats=new Set<number>();
 if(Array.isArray(raw.hulls))for(const h of raw.hulls as unknown[]){
  if(hulls.length>=SHIPS_STATE_RULES.maxHulls)break;
  if(!obj(h)||!int(h.boatId)||boats.has(h.boatId)||!okTeam(h.team)||!validPlanId(h.planId)||!planTemplate(h.planId)||!Array.isArray(h.sections))continue;
  const sections=(h.sections as unknown[]).filter((x):x is string=>typeof x==='string'&&!!sectionDef(x)).slice(0,32);if(!sections.length)continue;
  boats.add(h.boatId);
  hulls.push({boatId:h.boatId,team:h.team,planId:h.planId,sections,dockId:int(h.dockId)?h.dockId:0,launchedAt:fin(h.launchedAt)?Math.max(0,Math.min(t,h.launchedAt)):0,
   builderIds:Array.isArray(h.builderIds)?(h.builderIds as unknown[]).filter(int).slice(0,SHIPS_STATE_RULES.maxBuilders) as number[]:[]});
 }
 s.ships={version:1,builds,hulls};
 // A worker's link to a build that no longer lists them is dropped (the worker returns to ordinary work).
 if(Array.isArray(s.units))for(const u of s.units){if(!u||u.shipSectionId===undefined)continue;const b=builds.find(b=>b.id===u.shipSectionId);if(!b||!b.builderIds.includes(u.id)||b.phase==='paused')delete u.shipSectionId;}
}
/** Workers that carry shipSectionId in a save without state.ships lose it. */
export function sanitizeShipWorkers(s:GameState){if(s.ships!==undefined||!Array.isArray(s.units))return;for(const u of s.units)if(u&&u.shipSectionId!==undefined)delete u.shipSectionId;}
