/** Observed birth/death events, never inferred from population deltas or migration. */
import type {Game} from './sim';
import type {GameState,Unit} from './types';
import {yearSecondsOf} from './calendarPacing';
type HallOwner={hall:number;team:number};
export type HallDemographicYear=HallOwner&{year:number;from:number;through:number;births:number;deaths:number;interrupted?:true};
export type SettlementDemographicsState={version:1;observedFrom:number;observedThrough:number;active:HallOwner[];annual:HallDemographicYear[]};
const MAX_ROWS=4096,KEEP_YEARS=12,EPS=1e-6;
const ownerKey=(hall:number,team:number)=>hall+':'+team;
const yearKey=(hall:number,team:number,year:number)=>ownerKey(hall,team)+':'+year;
const yearAt=(s:GameState)=>1+Math.floor(s.time/yearSecondsOf(s));
type Index={rows:Map<string,HallDemographicYear>;active:Set<string>;activeList:HallOwner[]};
const indexed=new WeakMap<SettlementDemographicsState,Index>();
function index(d:SettlementDemographicsState){
 let x=indexed.get(d);
 if(!x||x.activeList!==d.active){
  x={rows:new Map(d.annual.map(r=>[yearKey(r.hall,r.team,r.year),r])),active:new Set(d.active.map(r=>ownerKey(r.hall,r.team))),activeList:d.active};
  indexed.set(d,x);
 }
 return x;
}
function homes(g:Game):HallOwner[]{
 const halls=g.state.buildings.filter(b=>b.type==='townhall'&&b.hp>0&&g.finished(b)).map(b=>({hall:b.id,team:b.team}));
 // A hall-less player starts in the very same finished hearth that birth
 // assignment uses. Ordinary cooking hearths are never extra settlements.
 if(!halls.some(h=>h.team===0)){
  const hearth=g.state.buildings.find(b=>b.type==='hearth'&&b.team===0&&b.hp>0&&g.finished(b));
  if(hearth)halls.push({hall:hearth.id,team:0});
 }
 return halls.slice(0,MAX_ROWS);
}
function trim(s:GameState,d:SettlementDemographicsState,x:Index){
 const minimum=yearAt(s)-KEEP_YEARS+1;
 if(d.annual.length<=MAX_ROWS&&!d.annual.some(r=>r.year<minimum))return;
 d.annual=d.annual.filter(r=>r.year>=minimum).sort((a,b)=>a.year-b.year||a.hall-b.hall||a.team-b.team).slice(-MAX_ROWS);
 x.rows=new Map(d.annual.map(r=>[yearKey(r.hall,r.team,r.year),r]));
}
function row(d:SettlementDemographicsState,x:Index,hall:number,team:number,year:number,at:number){
 const key=yearKey(hall,team,year);
 let r=x.rows.get(key);
 if(!r){r={hall,team,year,from:at,through:at,births:0,deaths:0};d.annual.push(r);x.rows.set(key,r);}
 return r;
}
function observeSpan(s:GameState,d:SettlementDemographicsState,x:Index,h:HallOwner,from:number,through:number){
 const Y=yearSecondsOf(s),first=1+Math.floor(from/Y),last=1+Math.floor(through/Y);
 for(let year=first;year<=last;year++){
  const start=Math.max(from,(year-1)*Y),end=Math.min(through,year*Y);
  const r=row(d,x,h.hall,h.team,year,start);
  if(r.through<start-EPS)r.interrupted=true;
  r.from=Math.min(r.from,start);r.through=Math.max(r.through,end);
 }
}
/** Legacy bodies already retained at observation start are historical. */
export function beginSettlementDemographics(g:Game){
 const s=g.state;if(s.settlementDemographics)return;
 const active=homes(g),d:SettlementDemographicsState={version:1,observedFrom:s.time,observedThrough:s.time,active,annual:[]};
 s.settlementDemographics=d;
 for(const u of s.units)if(u.hp<=0)u.demographyDeathRecorded=true;
 const x=index(d);for(const h of active)observeSpan(s,d,x,h,s.time,s.time);
 trim(s,d,x);
}
/** Same owner, same hall, adjacent real simulation slices only. Clock jumps
 * or missed slices leave incomplete coverage rather than assumed zero events. */
export function observeSettlementDemographics(g:Game,previousTime:number){
 beginSettlementDemographics(g);
 const s=g.state,d=s.settlementDemographics!,x=index(d),at=s.time;
 const previous=d.observedThrough,continuous=Math.abs(previous-previousTime)<EPS&&at>=previous&&at-previous<=1+EPS;
 const active=homes(g);
 for(const h of active)observeSpan(s,d,x,h,continuous&&x.active.has(ownerKey(h.hall,h.team))?previous:at,at);
 if(active.length!==d.active.length||active.some((h,i)=>h.hall!==d.active[i].hall||h.team!==d.active[i].team)){
  d.active=active;x.activeList=active;x.active=new Set(active.map(h=>ownerKey(h.hall,h.team)));
 }
 d.observedThrough=at;
 if(yearAt(s)!==1+Math.floor(previous/yearSecondsOf(s))||d.annual.length>MAX_ROWS)trim(s,d,x);
}
function record(g:Game,hall:number,team:number,kind:'births'|'deaths'){
 const s=g.state,d=s.settlementDemographics!,x=index(d),r=row(d,x,hall,team,yearAt(s),s.time);
 if(r.through<s.time-EPS&&(!x.active.has(ownerKey(hall,team))||s.time-d.observedThrough>1+EPS))r.interrupted=true;
 r.through=Math.max(r.through,s.time);r[kind]++;
 if(d.annual.length>MAX_ROWS)trim(s,d,x);
}
/** Called only after a successful birth and assignment to an actual home. */
export function recordSettlementBirth(g:Game,child:Unit){
 beginSettlementDemographics(g);
 if(child.hp<=0||child.homeHall===undefined||!g.state.buildings.some(b=>b.id===child.homeHall&&b.team===child.team&&(b.type==='townhall'||b.type==='hearth')))return;
 record(g,child.homeHall,child.team,'births');
}
/** The once-only witness lives on the retained body across save/reload. The
 * original home is retained by captive custody; no guessed nearest hall. */
export function recordSettlementDeath(g:Game,u:Unit){
 if(u.hp>0||u.demographyDeathRecorded||u.type==='leader')return;
 beginSettlementDemographics(g);
 if(u.demographyDeathRecorded)return;
 u.demographyDeathRecorded=true;
 const hall=u.prisoner?.originHomeHall??u.homeHall,team=u.prisoner?.originTeam??u.team;
 if(hall===undefined)return;
 const s=g.state,d=s.settlementDemographics!,x=index(d);
 if(!x.active.has(ownerKey(hall,team))&&!s.buildings.some(b=>b.id===hall&&b.team===team&&b.hp>0&&(b.type==='townhall'||b.type==='hearth')))return;
 record(g,hall,team,'deaths');
}
export type SettlementDemographicSummary={birthsPerYear:number|null;deathsPerYear:number|null;completedYears:number;observedFrom:number|null;birthsThisYear:number|null;deathsThisYear:number|null};
export function settlementDemographicsFor(s:GameState,hall:number,team:number):SettlementDemographicSummary{
 const current=yearAt(s),Y=yearSecondsOf(s),rows=s.settlementDemographics?.annual.filter(r=>r.hall===hall&&r.team===team)??[];
 const complete=rows.filter(r=>r.year<current&&!r.interrupted&&r.from<=(r.year-1)*Y+EPS&&r.through>=r.year*Y-EPS);
 const now=rows.find(r=>r.year===current),n=complete.length;
 return {birthsPerYear:n?complete.reduce((a,r)=>a+r.births,0)/n:null,deathsPerYear:n?complete.reduce((a,r)=>a+r.deaths,0)/n:null,completedYears:n,
  observedFrom:rows.length?Math.min(...rows.map(r=>r.from)):null,birthsThisYear:now?.births??null,deathsThisYear:now?.deaths??null};
}
export function validSettlementDemographics(s:GameState){
 const d=s.settlementDemographics;if(d===undefined)return true;
 const finite=(v:number)=>typeof v==='number'&&Number.isFinite(v);
 const owner=(r:HallOwner)=>!!r&&Number.isSafeInteger(r.hall)&&r.hall>0&&r.hall<s.nextId&&Number.isSafeInteger(r.team)&&r.team>=0&&r.team<=255;
 if(!d||d.version!==1||!finite(d.observedFrom)||!finite(d.observedThrough)||d.observedFrom<0||d.observedThrough<d.observedFrom||d.observedThrough>s.time+EPS||
  !Array.isArray(d.active)||d.active.length>MAX_ROWS||!Array.isArray(d.annual)||d.annual.length>MAX_ROWS)return false;
 const seen=new Set<string>();
 for(const h of d.active){if(!owner(h)||seen.has(String(h.hall)))return false;seen.add(String(h.hall));}
 seen.clear();const Y=yearSecondsOf(s),year=yearAt(s);
 for(const r of d.annual){
  if(!owner(r)||!Number.isSafeInteger(r.year)||r.year<1||r.year>year||!finite(r.from)||!finite(r.through)||r.from<Math.max(d.observedFrom,(r.year-1)*Y)-EPS||r.through<r.from||r.through>Math.min(s.time,r.year*Y)+EPS||
   !Number.isSafeInteger(r.births)||r.births<0||!Number.isSafeInteger(r.deaths)||r.deaths<0||r.interrupted!==undefined&&r.interrupted!==true||seen.has(yearKey(r.hall,r.team,r.year)))return false;
  seen.add(yearKey(r.hall,r.team,r.year));
 }
 return true;
}
