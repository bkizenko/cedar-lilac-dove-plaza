/** What a people could find out next, and how it stands, for one simple card (docs/DISCOVERY.md). Read only. Every line of it is a fact of this village:
 *  what set them wondering, who has the hands for it, what stuff it takes, what went wrong so far. */
import type {Game} from '../sim';
import type {MethodDef} from './schema';
import {methodDef} from './defs';
import {methodInWorld,methodRecord,methodsOn,stageWorks} from './state';
import {evidenceNeed,evidenceOf,readCounter} from './insight';
import {topicsOf} from './tinker';
import {goodWords,held,isAsked,pullContext,pullOf} from './pull';
import {craftMastery,craftPeople,spareHands} from './minds';
import {methodBenefit} from './benefits';
import {methodHow} from './news';
import {trialCost} from './trialCost';
import {methodTrialIssue,trialMaker} from './trial';
import {snagsOf,trierOf,tryPlace,type Snag} from './tries';
import {canLend} from '../lend';
import {PRODUCTION_RECIPES,type ProductionRecipe} from '../production';
import {BUILDINGS} from '../constants';
import {personName} from '../people';
import {SKILL_SPECS} from '../skills';
import {SPARKS} from './sparks';

export type Need={/** what picture: a good, a building, or the work */kind:'good'|'building'|'work'|'people';key:string;label:string;have:number;need:number};
export type Hand={id:number;name:string;/** 0 new to it, 1 handy, 2 skilled, 3 master */level:number;busy:boolean};
export type Lead={id:string;name:string;cause:string;gives:string;skill:string;family:string;/** wondering; still work to do first; can be tried; somebody is at it; done; once known */stage:'idea'|'work'|'ready'|'trying'|'known'|'lost';/** the picture */art:{kind:'building'|'good'|'skill';key:string};asked:boolean;
 needs:Need[];goods:Need[];snags:Snag[];hands:Hand[];/** how far the present try is, 0..1 */doing?:number;where:{x:number;z:number};fault?:string;issue:string|null;holders:number;how?:string};
export const HAND_WORDS=['New to it','Handy','Skilled','Master'] as const;
const level=(m:number)=>m>=.75?3:m>=.4?2:m>=.12?1:0;
const cap=(s:string)=>s?s[0].toUpperCase()+s.slice(1):s;
const plain=(s:string)=>s.replace(/\s*\([^)]*\)/g,'');
/** What set them wondering. */
export function causeOf(g:Game,team:number,d:MethodDef,why?:string):string{
 const m=methodRecord(g,team,d.id);for(const k of ['captured','inherited','taught','recorded'] as const){const p=m?.provenance.find(p=>p.kind===k&&p.sourceTeam!==team);if(!p)continue;const who=p.sourceName??(p.sourceTeam!==undefined?g.tribe(p.sourceTeam)?.name:undefined);
  return k==='captured'?`A captive${who?` from ${who}`:''} knows how`:k==='inherited'?`A newcomer${who?` from ${who}`:''} knows how`:k==='taught'?`${who?`${who} showed`:'Somebody showed'} us`:'It stands in an old record';}
 const seen=m?.provenance.find(p=>p.kind==='observed'&&p.sourceTeam!==undefined&&p.sourceTeam!==team);if(seen)return `We saw ${seen.sourceName??g.tribe(seen.sourceTeam!)?.name??'strangers'} do it`;
 const done=evidenceOf(g,team,d).some(e=>readCounter(g,team,e.counter)>0),stuff=(d.needs.items??[]).some(k=>held(g,team,k)>0);
 if(SPARKS[d.id]&&(done||stuff||!d.evidence.length))return SPARKS[d.id];return cap(why??pullOf(g,team,d,pullContext(g,team)).why);
}
function art(d:MethodDef):Lead['art']{
 if(d.effect.kind==='openBuilding')return{kind:'building',key:d.effect.types[0]};if('recipe'in d.trial){const o=Object.keys(PRODUCTION_RECIPES[d.trial.recipe]?.outputs??{})[0];if(o)return{kind:'good',key:o};}
 if(d.effect.kind==='openRecipe'){const o=Object.keys(PRODUCTION_RECIPES[d.effect.recipes[0]]?.outputs??{})[0];if(o)return{kind:'good',key:o};}
 if(d.effect.kind==='openGate')for(const x of d.effect.gates){const[k,v]=x.split(':');if(k==='building'&&v in BUILDINGS)return{kind:'building',key:v};if(k==='mine')return{kind:'good',key:v+'Metal'};}
 return{kind:'skill',key:d.skill};
}
/** The work it grows from: what has been done of it, in pictures. */
export function needsOf(g:Game,team:number,d:MethodDef):Need[]{
 return evidenceOf(g,team,d).map(e=>{const i=e.counter.indexOf(':'),kind=e.counter.slice(0,i),key=e.counter.slice(i+1),have=Math.min(evidenceNeed(g,team,d,e),Math.floor(readCounter(g,team,e.counter))),need=evidenceNeed(g,team,d,e);
  if(kind==='practice'){const r=PRODUCTION_RECIPES[key as ProductionRecipe],o=Object.keys(r?.outputs??{})[0];return{kind:o?'good' as const:'work' as const,key:o??key,label:r?.name??goodWords(key),have,need};}
  return{kind:kind==='built'?'building' as const:kind==='stock'?'good' as const:kind==='units'?'people' as const:'work' as const,key,label:kind==='built'?(BUILDINGS as Record<string,{name:string}>)[key]?.name??goodWords(key):cap(NEED_WORDS[e.counter]??goodWords(key)),have,need};});
}
const NEED_WORDS:Record<string,string>={'memory:load':'More goods than one can remember','memory:foreign':'Writing seen abroad','woods:bare':'Bare hills round the furnaces','pits:flooded':'A flooded pit','pits:coal':'A coal pit','pits:hands':'Hands for the pit','farm:harvests':'Harvests brought in','farm:kinds':'Kinds of crop grown','farm:fallow':'Fields left to rest','farm:ploughed':'Ground dug over','town:foul':'Foul streets','heat:felt':'Hotter summers','soil:worn':'Worn soil','power:made':'Current made','ground:oil':'Oil in our ground','ground:uranium':'Uranium in our ground','fuel:raw':'Raw oil in store'};
export function leadOf(g:Game,d:MethodDef,why?:string,team=0):Lead{
 const m=methodRecord(g,team,d.id),works=!!m&&stageWorks(m.stage),c=trialCost(d),needs=works?[]:needsOf(g,team,d),maker=works?undefined:trialMaker(g,team,d),fight=d.skill==='fighting'||d.skill==='riding',t=g.tribe(team);
 const hands=works?[]:craftPeople(g,team,d.skill).map(u=>({u,m:craftMastery(g,u,d)})).sort((a,b)=>Number(b.u.id===m?.pending?.makerId)-Number(a.u.id===m?.pending?.makerId)||Number(b.u.id===m?.by)-Number(a.u.id===m?.by)||b.m-a.m||a.u.id-b.u.id).slice(0,4).map(h=>({id:h.u.id,name:personName(h.u),level:level(h.m),busy:!canLend(g,h.u,team,false,fight)&&h.u.tryWork?.method!==d.id}));
 const goods:Need[]=c?[...(['wood','stone','copper'] as const).filter(k=>c[k]>0).map(k=>({kind:'good' as const,key:k,label:cap(k==='wood'?'logs':k),have:Math.floor(t[k]||0),need:c[k]})),...Object.entries(c.items).map(([k,n])=>({kind:'good' as const,key:k,label:cap(goodWords(k)),have:Math.floor(held(g,team,k)),need:n||0}))]:[];
 const site=d.needs.site??c?.site;if(site&&!works)goods.unshift({kind:'building',key:site,label:(BUILDINGS as Record<string,{name:string}>)[site]?.name??goodWords(site),have:g.state.buildings.some(b=>b.team===team&&b.hp>0&&g.finished(b)&&tryPlace(g,team,d).site===b)?1:0,need:1});
 const doneAll=needs.every(n=>n.have>=n.need),at=tryPlace(g,team,d),p=m?.pending,trying=!!p||!!trierOf(g,team,d.id);
 const stage:Lead['stage']=works?'known':trying?'trying':m?.stage==='lapsed'&&!doneAll?'lost':!doneAll?'work':(m?.insight??0)<1?'idea':'ready';
 return{id:d.id,name:plain(d.name),cause:works?'':causeOf(g,team,d,why),gives:cap(plain(methodBenefit(d))),skill:SKILL_SPECS[d.skill].label,family:d.family,stage,art:art(d),asked:isAsked(g,team,d.id),needs,goods,snags:works?[]:snagsOf(g,team,d,maker?.m??0),hands,...(p?{doing:p.need?Math.min(1,(p.work??0)/p.need):Math.max(0,Math.min(1,(g.state.time-p.startedAt)/Math.max(1,p.readyAt-p.startedAt)))}:{}),where:{x:at.x,z:at.z},...(m?.lastFault?{fault:m.lastFault}:{}),issue:works?null:methodTrialIssue(g,team,d.id),holders:m?.holders.length??0,...(works?{how:methodHow(d,m!)}:{})};
}
/** Something has set them wondering: they were shown it, they do the work it grows from, or the player asked. */
function stirs(g:Game,team:number,d:MethodDef):boolean{
 const m=methodRecord(g,team,d.id);if(isAsked(g,team,d.id)||m&&(m.pending||m.trials>0||m.stage==='lapsed'||m.provenance.length>0||m.insight>.05))return true;
 return evidenceOf(g,team,d).some(e=>readCounter(g,team,e.counter)>0)||(d.needs.items??[]).some(k=>held(g,team,k)>0);
}
export type LeadsReport={leads:Lead[];known:{id:string;name:string;gives:string;holders:number;how:string;at:number;art:Lead['art']}[];spare:number;hands:number;setting:0|1|2};
export const LEADS=8;
export function leadsReport(g:Game,team=0):LeadsReport{
 if(!methodsOn(g))return{leads:[],known:[],spare:0,hands:0,setting:1};
 const all=topicsOf(g,team).filter(t=>stirs(g,team,t.d)),busy=(d:MethodDef)=>Number(!!methodRecord(g,team,d.id)?.pending),top=all.sort((a,b)=>busy(b.d)-busy(a.d)||Number(isAsked(g,team,b.d.id))-Number(isAsked(g,team,a.d.id))).slice(0,LEADS);
 const known=Object.entries(g.state.methods!.teams[String(team)]??{}).filter(([id,m])=>stageWorks(m.stage)&&methodInWorld(g,id)&&methodDef(id)?.parents.length).map(([id,m])=>{const d=methodDef(id)!;return{id,name:plain(d.name),gives:cap(plain(methodBenefit(d))),holders:m.holders.length,how:methodHow(d,m),at:m.workingAt??m.firstAt,art:art(d)};}).sort((a,b)=>b.at-a.at);
 return{leads:top.map(t=>leadOf(g,t.d,t.pull.why,team)),known,spare:spareHands(g,team),hands:g.state.units.filter(u=>u.team===team&&u.hp>0&&u.tryWork).length,setting:g.state.methods!.spare??1};
}
