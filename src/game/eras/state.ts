/** Saved facts of the later ages (iron, writing, steam and after). One optional field, made on first use: absent in old saves, repaired on load, never rejects a save. */
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
/** How much of a field's sowing this year was done with iron shares. */
export type FieldShare={w:number;i:number};
export type HiredBand={from:number;team:number;ids:number[];paidUntil:number};
export type ErasState={version:1;fields:Record<string,FieldShare>;hired:HiredBand[];/** team -> end of the served term */until:Record<string,number>};
const fin=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export const ERAS_CAPS={fields:512,bands:24,people:12,terms:256} as const;
export function erasState(s:GameState):ErasState{return s.eras??={version:1,fields:{},hired:[],until:{}};}
/** A named term that runs until some time ('letters:2'), shared by every system here so that each needs no field of its own. */
export const termOn=(s:GameState,key:string)=>(s.eras?.until[key]??0)>s.time;
export const termLeft=(s:GameState,key:string)=>Math.max(0,(s.eras?.until[key]??0)-s.time);
export function setTerm(s:GameState,key:string,seconds:number){
 const u=erasState(s).until;for(const k of Object.keys(u))if(u[k]<=s.time)delete u[k];
 if(key in u||Object.keys(u).length<ERAS_CAPS.terms)u[key]=Math.max(u[key]??0,s.time)+seconds;
}
registerStateSanitizer('eras:schema',s=>{
 const raw=(s as {eras?:unknown}).eras;if(raw===undefined)return;if(!obj(raw)||raw.version!==1){delete s.eras;return;}
 const out:ErasState={version:1,fields:{},hired:[],until:{}},farms=new Set((s.buildings??[]).filter(b=>b?.type==='farm').map(b=>String(b.id))),units=new Map((s.units??[]).map(u=>[u.id,u])),teams=(s.tribes??[]).length;
 if(obj(raw.fields))for(const[k,v]of Object.entries(raw.fields).slice(0,ERAS_CAPS.fields))if(farms.has(k)&&obj(v)&&fin(v.w)&&fin(v.i)&&v.w>=0&&v.i>=0)out.fields[k]={w:v.w,i:Math.min(v.i,v.w)};
 if(Array.isArray(raw.hired))for(const b of raw.hired.slice(0,ERAS_CAPS.bands)){
  if(!obj(b)||![b.from,b.team].every(t=>Number.isSafeInteger(t)&&(t as number)>=0&&(t as number)<teams)||!fin(b.paidUntil)||!Array.isArray(b.ids))continue;
  const ids=[...new Set(b.ids as number[])].filter(id=>units.get(id)?.team===b.team).slice(0,ERAS_CAPS.people);if(ids.length)out.hired.push({from:b.from as number,team:b.team as number,ids,paidUntil:b.paidUntil});
 }
 if(obj(raw.until))for(const[k,v]of Object.entries(raw.until).slice(0,ERAS_CAPS.terms))if(k.length<=64&&fin(v)&&v>0)out.until[k]=Math.min(v,(s.time||0)+40000);
 s.eras=out;
});
