import type {Game} from '@/game/sim';
import {harvestNote} from '../firstHarvest';
import {explorationFinds,type ExplorationFind} from '@/game/explorationFinds';
import {achievementFact} from '@/game/achievementFacts';
export type Moment={
 id:string;at:number;title:string;body:string;kind:'discovery'|'urgent'|'major'|'ordinary';
 find?:ExplorationFind;point?:{x:number;z:number};expires?:number;panel?:'halls'|'realm';craft?:boolean;silent?:boolean;
};
const memory:Record<string,string>={
 FIRST_FIRE:'Your people have built their first hearth. Keep a supply of wood nearby.',
 FIRST_WINTER:'Your people have lived to see their first winter. Check food, fuel and warm clothes.',
 FIRST_POT:'The first vessel has come out of the fire. Try a small batch for the village.',
 FIRST_COAT:'The first coat is ready. Check who still needs warmth before winter.',
 FIRST_WOOL_CLOTH:'Your weavers have finished their first wool cloth.',
 FIRST_LEATHER:'The first hide has been tanned into leather.',
 FIRST_BOAT:'Your first boat is afloat. Select the crew to explore connected waters.',
 FIRST_TRADE:'Goods have changed hands between your people and a neighbor.',
 FIRST_COPPER:'Your people have smelted their first copper.',
 SECOND_HALL:'A second hall stands. Check which tasks its people will manage.',
};
/** Deeds told on a card of their own; every other one is a small medal (achievements/DeedPopup.tsx). */
export const majorDeed=(key:string)=>achievementFact(key)?.group==='Ages'||['FIRST_POT','FIRST_TRADE','FIRST_BOAT','SECOND_HALL','FIRST_WONDER','FIRST_WINTER','FIRST_COAT'].includes(key);
// Routines stay in the journal. The half-second HUD poll need not sort or
// allocate an entry for every old crop, seam or deed.
export function readMoments(g:Game,journal=true):Moment[]{
 const s=g.state;
 const rows:Moment[]=journal?explorationFinds(g).map(f=>({id:f.id,at:f.time,kind:'discovery',find:f,title:f.title,body:f.text,point:f})):[];
 const delivery=journal&&harvestNote(g);
 if(delivery&&delivery.at<=s.time){
  const {hit,at}=delivery;
  rows.push({id:'first-harvest',at,kind:'ordinary',title:'First harvest',body:hit.line.replace(/^First harvest! /,''),point:{x:hit.x,z:hit.z}});
 }
 for(const [key,at] of Object.entries(s.achievements?.teams?.['0']??{})){
  const a=achievementFact(key);
  if(!a||a.kind!=='deed'||key==='MET_STRANGERS')continue;
  const major=majorDeed(key);
  if(!journal&&!major)continue;
  const silent=key==='FIRST_FIELD'||key==='FIRST_FIRE'||(a.group==='Buildings'&&key!=='FIRST_BOAT');
  rows.push({id:'deed-'+key,at,silent,kind:major?'major':'ordinary',title:a.title,body:memory[key]??("Achieved · "+a.text),craft:['FIRST_POT','FIRST_COAT','FIRST_LEATHER','FIRST_WOOL_CLOTH'].includes(key)});
 }
 for(const r of s.realm?.reports??[]){
  // Volunteer decisions have their own dedicated countdown and buttons.
  if(!journal&&r.cause==='settlements:volunteers')continue;
  if(r.expiresAt!==undefined&&r.expiresAt<=s.time)continue;
  const halls=r.cause.startsWith('settlements:')||r.cause.startsWith('settlements-party');
  if(r.severity!=='alarm'&&!(r.severity==='decision'&&r.expiresAt!==undefined)&&r.cause!=='settlements:autonomous')continue;
  rows.push({id:'report-'+r.id,at:r.at,title:r.severity==='alarm'?'Village report':halls?'A hall needs your answer':'A decision awaits',body:r.text,kind:'urgent',expires:r.expiresAt,point:r.jump,panel:halls?'halls':'realm'});
 }
 return rows.sort((a,b)=>b.at-a.at);
}
export const NEWS_TIMING={milestone:6,cooldown:90,urgent:12} as const;
export type Feed={seen:Set<string>;queue:Moment[];remaining:number;cooldown:number;time:number};
export function startFeed(rows:Moment[],time:number):Feed{
 return {seen:new Set(rows.map(r=>r.id)),queue:[],remaining:0,cooldown:0,time};
}
/** Show at most one card. Never replay bursts after fast-forward, a closed
 * panel or an interruption. The journal keeps every fact independently.
 * Game time governs deadlines, visible wall time governs interruption frequency. */
export function updateFeed(prev:Feed,rows:Moment[],time:number,elapsed:number,held=false,visible=true):Feed{
 const next=startFeed(rows,time);
 if(time<prev.time)return next;
 next.cooldown=Math.max(0,prev.cooldown-elapsed);
 const current=prev.queue[0];
 const remaining=prev.remaining-(held||!visible?0:elapsed);
 let urgent:Moment|undefined,major:Moment|undefined;
 for(const row of rows){
  if(row.expires!==undefined&&row.expires<=time)continue;
  const active=row.id===current?.id&&remaining>0;
  if(!active&&prev.seen.has(row.id))continue;
  if(row.kind==='urgent'){
   // Coalesce simultaneous reports around the nearest deadline. The full list
   // remains in Halls / Realm, including urgent reports that arrived together.
   if(!urgent||(row.expires??Infinity)<(urgent.expires??Infinity)||
      (row.expires===urgent.expires&&active))urgent=row;
  }else if(row.kind==='major'&&visible&&(active||(!current&&!next.cooldown&&!major)))major=row;
 }
 const top=urgent??major;
 if(!top)return next;
 next.queue=[top];
 if(top.id===current?.id)next.remaining=remaining;
 else{
  next.remaining=top.kind==='urgent'?NEWS_TIMING.urgent:NEWS_TIMING.milestone;
  next.cooldown=NEWS_TIMING.cooldown;
 }
 return next;
}
