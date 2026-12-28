import type {Game} from '@/game/sim';
import {reserveSeconds} from '@/game/settlement';
import {yearSecondsOf} from '@/game/calendarPacing';
import {epochsUntil,type EpochKind} from '@/game/yearClimate';
import {harvestNote} from '../firstHarvest';
import type {CropKind} from '@/game/types';
import {methodDef} from '@/game/methods/defs';
import {stageWorks} from '@/game/methods/state';
import {methodHow} from '@/game/methods/news';
import {methodBenefit} from '@/game/methods/benefits';
import {personName} from '@/game/people';
import {cropName,FAILED,LEARNT,seedStory} from '@/game/foragers/plots';
import {explorationFinds,type ExplorationFind} from '@/game/explorationFinds';
import {achievementFact} from '@/game/achievementFacts';
/** Seconds after which a food warning is old news, and the reserve (seconds of meals) at which it no longer holds. */
export const FOOD_NEWS={stale:240,eased:420} as const;
export type Moment={
 id:string;at:number;title:string;body:string;kind:'discovery'|'urgent'|'major'|'ordinary';
 find?:ExplorationFind;point?:{x:number;z:number};expires?:number;panel?:'halls'|'realm'|'food';craft?:boolean;silent?:boolean;/** a warning about the larder: told with today's stores beside it */food?:boolean;/** offer to try this plant in the ground */seed?:CropKind;/** offer to lay out the first field */field?:boolean;
};
const memory:Record<string,string>={
 FIRST_FIRE:'Fire is theirs. It warms the night, cooks the meat, keeps beasts away, and will one day bake clay and melt copper.',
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
export const majorDeed=(key:string)=>achievementFact(key)?.group==='Ages'||['FIRST_FIRE','FIRST_POT','FIRST_TRADE','FIRST_BOAT','SECOND_HALL','FIRST_WONDER','FIRST_WINTER','FIRST_COAT'].includes(key);
const CLIMATE:Record<EpochKind,[string,string,string,string]>={
 ice:['An ice age begins','Each year is colder than the last. Fields will fail early, and the great herds follow the cold. Lay in wood, coats and dried meat.','The ice age ends','The snow goes back to the hills. Fields bear again.'],
 cold:['The years turn cold','Summers are short. Store more food and firewood than you did.','The cold years are over','Summers are long again.'],
 warm:['The years turn warm','Summers are long and dry. Crops ripen sooner; wells run low.','The warm years are over','The air is as it was.']};
/** The long swings of the climate, told when they come and when they go. */
function skyMoments(g:Game):Moment[]{const Y=yearSecondsOf(g.state),year=Math.floor(g.state.time/Y),out:Moment[]=[];
 for(const e of epochsUntil(g.state.seed,year)){const [a,b,c,d]=CLIMATE[e.kind];out.push({id:'climate-'+e.from,at:e.from*Y,kind:'major',title:a,body:b,food:true});if(e.to<=year)out.push({id:'climate-end-'+e.to,at:e.to*Y,kind:'major',title:c,body:d});}return out;}
/** The great beasts of the first age are worth knowing of: where they graze, and what it takes to bring one down. */
function herdMoments(g:Game):Moment[]{const at=100;if(!g.state.megafauna||g.state.time<at||g.state.time>at+900||g.tribe(0).age>1)return[];const c=g.campOf(0);let best:{x:number;z:number}|null=null,low=420;
 for(const w of g.state.wildlife)if(w.species==='mammoth'&&w.hp>0){const d=Math.hypot(w.x-c.x,w.z-c.z);if(d<low){low=d;best=w;}}
 if(!best)return[];const side=Math.abs(best.x-c.x)>Math.abs(best.z-c.z)?best.x>c.x?'east':'west':best.z>c.z?'south':'north';
 return[{id:'mammoths',at,kind:'major',title:'Mammoth tracks',body:`A herd grazes to the ${side}. Go with five spears or more: hit one and they all charge. One feeds the camp for a season.`,point:{x:best.x,z:best.z}}];}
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
  const silent=key==='FIRST_FIELD'||(a.group==='Buildings'&&key!=='FIRST_BOAT');
  rows.push({id:'deed-'+key,at,silent,kind:major?'major':'ordinary',title:a.title,body:memory[key]??("Achieved · "+a.text),craft:['FIRST_POT','FIRST_COAT','FIRST_LEATHER','FIRST_WOOL_CLOTH'].includes(key)});
 }
 rows.push(...skyMoments(g),...herdMoments(g));
 rows.push(...seedMoments(g),...methodMoments(g));
 for(const r of s.realm?.reports??[]){
  // Volunteer decisions have their own dedicated countdown and buttons.
  if(!journal&&r.cause==='settlements:volunteers')continue;
  if(r.expiresAt!==undefined&&r.expiresAt<=s.time)continue;
  const halls=r.cause.startsWith('settlements:')||r.cause.startsWith('settlements-party');
  if(r.severity!=='alarm'&&!(r.severity==='decision'&&r.expiresAt!==undefined)&&r.cause!=='settlements:autonomous')continue;
  if(r.cause==='food:outlook'){
   // The card is for a warning that still holds. Once the larder is good again, or a season has gone, only the journal keeps it.
   if(!journal&&(s.time-r.at>FOOD_NEWS.stale||reserveSeconds(g,0)>FOOD_NEWS.eased))continue;
   rows.push({id:'report-'+r.id,at:r.at,title:/^Food crisis/.test(r.text)?'Food is running out':'Food will run short',body:journal?r.text:shortFood(r.text),kind:'urgent',point:r.jump,panel:'food',food:true});continue;
  }
  rows.push({id:'report-'+r.id,at:r.at,title:r.severity==='alarm'?'Village report':halls?'A hall needs your answer':'A decision awaits',body:r.text,kind:'urgent',expires:r.expiresAt,point:r.jump,panel:halls?'halls':'realm'});
 }
 return rows.sort((a,b)=>b.at-a.at);
}
/** A new way that works, and a try that failed. */
export function methodMoments(g:Game):Moment[]{
 const out:Moment[]=[],now=g.state.time;for(const [id,m] of Object.entries(g.state.methods?.teams['0']??{})){const d=methodDef(id);if(!d)continue;const name=d.name.replace(/\s*\([^)]*\)/g,'');
  if(m.workingAt!==undefined&&stageWorks(m.stage)&&now-m.workingAt<3600){const u=g.state.units.find(u=>u.id===m.holders[0]);out.push({id:`way-${id}-${Math.round(m.workingAt)}`,at:m.workingAt,kind:'major',title:`New: ${name.toLowerCase()}`,body:`${u?personName(u):'Somebody'} learnt it ${methodHow(d,m)}. We can now ${methodBenefit(d)}.`,...(u?{point:{x:u.x,z:u.z}}:{})});}
  if(m.lastFault&&m.lastFailedAt!==undefined&&!stageWorks(m.stage))out.push({id:`try-${id}-${Math.round(m.lastFailedAt)}`,at:m.lastFailedAt,kind:'ordinary',title:`${name}: not yet`,body:`${m.lastFault[0].toUpperCase()+m.lastFault.slice(1)}. Now we know.`});}
 return out;
}
/** What the people found out about plants, each told once: it grows by the heap, a try went wrong, the first harvest of their own. */
export function seedMoments(g:Game):Moment[]{
 const out:Moment[]=[],lines=g.state.foragers?.crops?.[0];if(!lines)return out;const known=g.tribe(0)?.cultivated??[];
 for(const kind of ['grain','pulses','tubers'] as const){
  const l=lines[kind];if(!l)continue;const first=!known.length||known[0]===kind,name=cropName(g,0,kind);
  if(l.idea)out.push({id:`seed-idea-${kind}`,at:l.idea.at,kind:first?'major':'ordinary',title:l.idea.how==='midden'?`Look: ${name}, by our own heap`:`A new plant to grow: ${name}`,body:l.idea.how==='midden'?`${l.idea.who??'Somebody'} found it coming up where it was spilled. Would it grow if we put it in the ground?`:seedStory(g,kind),point:l.idea,...(known.includes(kind)?{}:{seed:kind})});
  if(l.fail)out.push({id:`seed-fail-${kind}-${Math.round(l.fail.at)}`,at:l.fail.at,kind:first&&!l.works?'major':'ordinary',title:`The ${name} ${FAILED[l.fail.why]}`,body:`${LEARNT[l.fail.why]}.`,point:l.fail});
  if(l.works)out.push({id:`seed-works-${kind}`,at:l.works.at,kind:first?'major':'ordinary',title:`We can grow ${name}`,body:`${l.works.who??'Somebody'} put a few handfuls in the ground and reaped many. Now it can be a field.`,point:l.works,...(first&&!g.state.buildings.some(b=>b.team===0&&b.type==='farm'&&b.hp>0)?{field:true}:{})});
 }
 return out;
}
/** One plain sentence: what is wrong. The counts of the last days stay in the journal. */
export const shortFood=(text:string)=>{const t=text.replace(/^Food (crisis|shortage ahead): /,'').replace(/ Recent: .*$/,''),one=t.match(/^.*?[.!?](?=\s|$)/)?.[0]??t;const said=one.length<=120?one:one.replace(/[:;(].*$/,'').trimEnd()+'.';return said.charAt(0).toUpperCase()+said.slice(1);};
export const NEWS_TIMING={milestone:6,cooldown:90,urgent:12,hold:30} as const;
export type Feed={seen:Set<string>;queue:Moment[];remaining:number;cooldown:number;time:number;/** seconds a resting pointer has kept the card */held?:number};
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
 const kept=(prev.held??0)+(held&&visible?elapsed:0),remaining=prev.remaining-(held&&kept<NEWS_TIMING.hold||!visible?0:elapsed);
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
 if(top.id===current?.id){next.remaining=remaining;next.held=kept;}
 else{
  next.remaining=top.kind==='urgent'?NEWS_TIMING.urgent:NEWS_TIMING.milestone;
  next.cooldown=NEWS_TIMING.cooldown;
 }
 return next;
}
