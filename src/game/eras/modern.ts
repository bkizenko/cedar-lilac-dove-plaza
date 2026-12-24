/** Saved facts of the Renaissance and Industrial ages. One optional field, made on first use; absent in old saves, repaired on load, never rejects a save. */
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
/** All shares run from 0 to 1. */
export type ModernTeam={/** who hold to the new teaching */split:number;/** hand weavers who lost their work */loom:number;/** how close the hands are to a strike */strain:number;strikeAt?:number;/** homes whose floors were dug lately */dug:number;/** lengths of drain laid */drains:number;/** has worked a steam mill */milled?:true;/** coal wound, and times a pit was lost to water */coal:number;flooded:number};
export type Debt={/** lender */from:number;team:number;each:number;left:number;dueAt:number;missed:number};
export type Outbreak={strain:string;name:string;team:number;startedAt:number;next:number;spread:number;kills:number;dead:number;folk:number;/** everyone who has had it */had:number[]};
export type ModernState={version:1;teams:Record<string,ModernTeam>;debts:Debt[];outbreaks:Outbreak[];/** strain -> peoples who have lived through it */seasoned:Record<string,number[]>;/** pit -> how full of water */pits:Record<string,number>;/** stretch of shore -> bird dung taken */mounds:Record<string,number>;/** newest sea trade looked at */seaTrade:number};
const fin=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v),obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const c01=(v:unknown)=>fin(v)?Math.max(0,Math.min(1,v)):0,count=(v:unknown,max:number)=>fin(v)?Math.max(0,Math.min(max,Math.floor(v))):0;
export const MODERN_CAPS={debts:32,outbreaks:16,strains:32,pits:128,mounds:512} as const;
const blank=():ModernTeam=>({split:0,loom:0,strain:0,dug:0,drains:0,coal:0,flooded:0});
export const modernState=(s:GameState):ModernState=>s.modern??={version:1,teams:{},debts:[],outbreaks:[],seasoned:{},pits:{},mounds:{},seaTrade:0};
/** For changing. */
export const modernTeam=(s:GameState,team:number):ModernTeam=>modernState(s).teams[String(team)]??=blank();
const NONE:Readonly<ModernTeam>=Object.freeze(blank());
/** For reading: makes nothing. */
export const modernOf=(s:GameState,team:number):Readonly<ModernTeam>=>s.modern?.teams[String(team)]??NONE;
export function sanitizeModern(s:GameState){
 const raw=(s as {modern?:unknown}).modern;if(raw===undefined)return;if(!obj(raw)||raw.version!==1){delete s.modern;return;}
 const n=(s.tribes??[]).length,now=s.time||0,ids=new Set((s.units??[]).map(u=>u.id)),pits=new Set((s.buildings??[]).filter(b=>b?.type==='coalPit').map(b=>String(b.id))),team=(v:unknown):v is number=>Number.isSafeInteger(v)&&(v as number)>=0&&(v as number)<n;
 const out:ModernState={version:1,teams:{},debts:[],outbreaks:[],seasoned:{},pits:{},mounds:{},seaTrade:count(raw.seaTrade,1e12)};
 if(obj(raw.teams))for(const[k,v]of Object.entries(raw.teams))if(team(Number(k))&&String(Number(k))===k&&obj(v)){const t:ModernTeam={split:c01(v.split),loom:c01(v.loom),strain:c01(v.strain),dug:fin(v.dug)?Math.max(0,Math.min(500,v.dug)):0,drains:count(v.drains,500),coal:count(v.coal,1e9),flooded:count(v.flooded,1e6)};if(fin(v.strikeAt))t.strikeAt=Math.max(0,Math.min(now,v.strikeAt));if(v.milled===true)t.milled=true;out.teams[k]=t;}
 if(Array.isArray(raw.debts))for(const d of raw.debts.slice(0,MODERN_CAPS.debts))if(obj(d)&&team(d.from)&&team(d.team)&&d.from!==d.team&&[d.each,d.left,d.dueAt,d.missed].every(x=>fin(x)&&x>=0))out.debts.push({from:d.from,team:d.team,each:Math.min(200,d.each as number),left:count(d.left,40),dueAt:d.dueAt as number,missed:count(d.missed,10)});
 if(Array.isArray(raw.outbreaks))for(const o of raw.outbreaks.slice(0,MODERN_CAPS.outbreaks))if(obj(o)&&team(o.team)&&typeof o.strain==='string'&&o.strain.length<=40&&typeof o.name==='string'&&Array.isArray(o.had)&&fin(o.startedAt))
  out.outbreaks.push({strain:o.strain,name:o.name.slice(0,60),team:o.team,startedAt:Math.max(0,Math.min(now,o.startedAt)),next:c01(o.next),spread:fin(o.spread)?Math.max(0,Math.min(3,o.spread)):1,kills:c01(o.kills),dead:count(o.dead,1e4),folk:count(o.folk,1e5),had:[...new Set(o.had as number[])].filter(i=>ids.has(i))});
 if(obj(raw.seasoned))for(const[k,v]of Object.entries(raw.seasoned).slice(0,MODERN_CAPS.strains))if(k.length<=40&&Array.isArray(v))out.seasoned[k]=[...new Set(v.filter(team))];
 if(obj(raw.pits))for(const[k,v]of Object.entries(raw.pits).slice(0,MODERN_CAPS.pits))if(pits.has(k))out.pits[k]=c01(v);
 if(obj(raw.mounds))for(const[k,v]of Object.entries(raw.mounds).slice(0,MODERN_CAPS.mounds))if(/^-?\d+:-?\d+$/.test(k)&&fin(v)&&v>0)out.mounds[k]=Math.min(1e4,v);
 s.modern=out;
}
registerStateSanitizer('modern:schema',sanitizeModern);
