/**
 * Volunteer parties (DESIGN-languages-civs-settlements.md motives M3 land hunger and M4 exile, section 6.3). Only under state.settlements.
 *
 * Land: a hall at its hearth capacity (hearthCap.ts) is Crowded; at most once per offerSeconds a few households of that hall, named, ask
 * leave to found a hearth, with the reason and a suggested site. Exile: with rulers on and unrest at agitation or worse (unrest.ts
 * exileOffered), the discontented offer to leave: the "let them go and found a hearth" counter.
 * The answer is a realm report option (banner and council history without the realm): found as colony, town or daughter city (the party
 * walks out and builds; foundingCard.ts foundHearth), house them elsewhere (land only, when other halls have room), or refuse. Refusing,
 * or letting the offer expire, raises unrest by EXILE_RULES.refuseLand / refuseExile (a fading shift). An exile party that leaves takes
 * unrest with it at once (exileRelief: its share of the unrest), and its new hall starts with an old quarrel (the grievance term).
 */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {isDependent} from '../settlement';
import {personName} from '../people';
import {fileReport,dismissReport} from '../realm/reports';
import {remember} from '../societyRuntime';
import {lifeEvent} from '../communities';
import {rulersEnabled,unrestOf} from '../rulersRuntime';
import {activeGovernors} from '../governance';
import {EXILE_RULES,exileOffered,exileRelief,type Stage as UnrestStage} from '../unrest';
import {measureMotives,bestBorderSite} from '../motives/measure';
import {LIVE_THRESHOLD} from '../motives/index';
import {hearthLedger,rehome,type HallHearth} from './hearthCap';
import {foundHearth,type FoundResult} from './foundingCard';
import {siteReachable} from './siteReach';
import {INCENTIVE_LIMITS,type VolunteerParty} from './incentivesState';
import type {Charter} from './schema';

export const VOLUNTEER_RULES={offerSeconds:600,expirySeconds:300,partyAdults:3,minAdults:2,exileShare:.15,exileMax:8,siteRing:[110,150],siteBearings:12,/** STAB1: only tried when the standard ring finds nothing reachable (island or river-split homes): nearer, then farther rings on finer bearings */wideRing:[80,180,230,300],wideBearings:24,cause:'settlements:volunteers'} as const;
export const PARTY_CHOICES=['found-colony','found-town','found-daughter','elsewhere','refuse'] as const;
export type PartyChoice=typeof PARTY_CHOICES[number];
export const partyOptionId=(id:number,c:PartyChoice)=>`settlements-party:${id}:${c}`;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const freeAdult=(g:Game,u:Unit)=>u.team===0&&u.hp>0&&!u.prisoner&&u.type==='worker'&&!isDependent(g,u)&&!u.expedition&&!u.envoy&&!u.visit&&!u.scout&&!u.trade&&!u.foundingJourney&&!u.tributeJourney&&!u.emergency;
const names=(g:Game,ids:readonly number[])=>{const n=ids.map(id=>g.state.units.find(u=>u.id===id)).filter((u):u is Unit=>!!u).map(personName);return n.length<=1?n.join(''):`${n.slice(0,-1).join(', ')} and ${n[n.length-1]}`;};
const withKids=(g:Game,adults:readonly Unit[])=>{const ids=new Set(adults.map(u=>u.id));for(const u of g.state.units)if(u.team===0&&u.hp>0&&isDependent(g,u)&&u.parents?.some(p=>ids.has(p)))ids.add(u.id);return[...ids];};
const bearing=(from:{x:number;z:number},to:{x:number;z:number})=>{const a=Math.atan2(to.z-from.z,to.x-from.x),i=((Math.round(a/(Math.PI/4))%8)+8)%8;return['east','south-east','south','south-west','west','north-west','north','north-east'][i];};

/** A site for a new hearth near a hall: the best ground beside a rival if that motive is live, else the ring spot with the most live motive. */
export function suggestSite(g:Game,from:{x:number;z:number}):{x:number;z:number;why:string}|undefined{
 const R=VOLUNTEER_RULES,border=bestBorderSite(g,0),ring:{x:number;z:number}[]=[];
 if(border&&border.reading.live)ring.push(border.site);
 for(const r of R.siteRing)for(let i=0;i<R.siteBearings;i++){const a=i/R.siteBearings*Math.PI*2;ring.push({x:from.x+Math.cos(a)*r,z:from.z+Math.sin(a)*r});}
 const found=bestReachable(g,from,ring);if(found)return found;
 // STAB1: the standard ring had no reachable ground (the home sits on an island or between rivers); widen it, which never changes a game that already had a site
 const wide:{x:number;z:number}[]=[];
 for(const r of R.wideRing)for(let i=0;i<R.wideBearings;i++){const a=(i+.5)/R.wideBearings*Math.PI*2;wide.push({x:from.x+Math.cos(a)*r,z:from.z+Math.sin(a)*r});}
 return bestReachable(g,from,wide,16);
}
function bestReachable(g:Game,from:{x:number;z:number},cands:readonly {x:number;z:number}[],maxSearches=Infinity):{x:number;z:number;why:string}|undefined{
 // best-first, and only the leading candidates pay for a real walking search: a ring spot across water scores like any other
 const scored:{x:number;z:number;why:string;score:number}[]=[];
 for(const c of cands){
  if(!g.exploredAt(c.x,c.z)||g.placementIssue('townhall',c.x,c.z,0))continue;
  const ms=measureMotives(g,0,c).filter(m=>m.score>=LIVE_THRESHOLD).sort((a,b)=>b.score-a.score),score=ms.reduce((n,m)=>n+m.score,0)+.01;
  scored.push({x:c.x,z:c.z,score,why:ms[0]?.cause??'open ground'});
 }
 // a stable sort keeps the old tie-break (the earliest candidate wins an equal score)
 const order=scored.map((c,i)=>({c,i})).sort((a,b)=>b.c.score-a.c.score||a.i-b.i);
 for(const {c} of order.slice(0,maxSearches))if(siteReachable(g,from,c))return{x:c.x,z:c.z,why:c.why};
 return undefined;
}
function fileParty(g:Game,p:VolunteerParty,at:{x:number;z:number}){
 const elsewhere=p.motive==='land';
 const opts:{id:string;label:string}[]=[{id:partyOptionId(p.id,'found-colony'),label:'Send them: found a colony'},{id:partyOptionId(p.id,'found-town'),label:'Send them: found a chartered town (+10, runs itself)'},
  {id:partyOptionId(p.id,'found-daughter'),label:'Send them: found a daughter city (independent, same tongue)'},
  ...(elsewhere?[{id:partyOptionId(p.id,'elsewhere'),label:'House them in another hall'}]:[]),
  {id:partyOptionId(p.id,'refuse'),label:`Refuse (unrest +${p.motive==='exile'?EXILE_RULES.refuseExile:EXILE_RULES.refuseLand})`}];
 const row=fileReport(g,{scope:{kind:'village',hallId:p.hall},severity:'decision',cause:VOLUNTEER_RULES.cause,text:p.reason,jump:p.site??at,options:opts,expiresAt:p.expiresAt});
 if(!row){g.banner(p.reason,6);remember(g,0,'settle',p.reason.slice(0,120));}
 p.reportId=row?.id??0;
}
function newParty(g:Game,hall:Building,motive:'land'|'exile',members:number[],reason:string,share?:number):VolunteerParty{
 const st=g.state.settlements!,id=st.nextPartyId??1;st.nextPartyId=id+1;
 const site=suggestSite(g,hall);
 const p:VolunteerParty={id,hall:hall.id,motive,members,leader:members[0],reason:site?`${reason} They would settle ${Math.round(dist(site,hall))} m ${bearing(hall,site)}: ${site.why}.`:reason,
  at:g.state.time,expiresAt:g.state.time+VOLUNTEER_RULES.expirySeconds,reportId:0,...(share!==undefined?{share}:{}),...(site?{site:{x:site.x,z:site.z}}:{})};
 (st.parties??=[]).push(p);if(st.parties.length>INCENTIVE_LIMITS.parties)st.parties.shift();
 const offers=(st.offers??=[]).filter(o=>o.hall!==hall.id);offers.push({hall:hall.id,at:g.state.time});st.offers=offers.slice(-INCENTIVE_LIMITS.offers);
 fileParty(g,p,hall);return p;
}
const busyIds=(g:Game)=>new Set((g.state.settlements?.parties??[]).flatMap(p=>p.members));
/** A land party from a crowded hall, or undefined (not crowded, already asked lately, too few free adults). */
export function offerLandParty(g:Game,h:HallHearth,force=false):VolunteerParty|undefined{
 const st=g.state.settlements;if(!st||!h.crowded)return undefined;const now=g.state.time;
 if(st.parties?.some(p=>p.hall===h.hall&&p.motive==='land'))return undefined;
 const last=st.offers?.find(o=>o.hall===h.hall)?.at;if(!force&&last!==undefined&&now-last<VOLUNTEER_RULES.offerSeconds)return undefined;
 const gov=new Set(activeGovernors(g,0).map(x=>x.unit)),busy=busyIds(g);
 const adults=g.state.units.filter(u=>freeAdult(g,u)&&u.homeHall===h.hall&&!gov.has(u.id)&&!busy.has(u.id)).sort((a,b)=>a.ageT-b.ageT||a.id-b.id).slice(0,VOLUNTEER_RULES.partyAdults);
 if(adults.length<VOLUNTEER_RULES.minAdults)return undefined;
 const hall=g.state.buildings.find(b=>b.id===h.hall)!,members=withKids(g,adults);
 return newParty(g,hall,'land',members,`${h.name} is crowded: ${h.residents} of ${h.capacity}. ${names(g,adults.map(u=>u.id))} (${members.length} people) ask leave to found a hearth.`);
}
/** An exile party when unrest is at agitation or worse (rulers on), or undefined. */
export function offerExileParty(g:Game,force=false):VolunteerParty|undefined{
 const st=g.state.settlements;if(!st||!rulersEnabled(g))return undefined;
 const u=unrestOf(g,0);if(!u||!exileOffered(u.stage as UnrestStage))return undefined;
 if(st.parties?.some(p=>p.motive==='exile'))return undefined;
 const now=g.state.time,last=st.offers?.find(o=>o.hall===-1)?.at;if(!force&&last!==undefined&&now-last<VOLUNTEER_RULES.offerSeconds)return undefined;
 const gov=new Set(activeGovernors(g,0).map(x=>x.unit)),busy=busyIds(g),adults=g.state.units.filter(x=>freeAdult(g,x)&&!gov.has(x.id)&&!busy.has(x.id));
 const total=g.state.units.filter(x=>x.team===0&&x.hp>0&&!x.prisoner&&!isDependent(g,x)).length;
 const n=Math.min(VOLUNTEER_RULES.exileMax,Math.max(VOLUNTEER_RULES.minAdults,Math.round(total*VOLUNTEER_RULES.exileShare)));
 // the discontented first: the enslaved and those taken from other peoples, then the youngest adults
 const faction=adults.sort((a,b)=>Number(b.enslavedFrom!==undefined)-Number(a.enslavedFrom!==undefined)||(b.captivityUnrest??0)-(a.captivityUnrest??0)||a.ageT-b.ageT||a.id-b.id).slice(0,n);
 if(faction.length<VOLUNTEER_RULES.minAdults)return undefined;
 const homes=new Map<number,number>();for(const x of faction)if(x.homeHall!==undefined)homes.set(x.homeHall,(homes.get(x.homeHall)??0)+1);
 const hallId=[...homes].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0],hall=g.state.buildings.find(b=>b.id===hallId&&b.type==='townhall');if(!hall)return undefined;
 const share=total>0?faction.length/total:0;
 const p=newParty(g,hall,'exile',withKids(g,faction),`Unrest is at ${u.stage} (${u.value}). The discontented, led by ${names(g,faction.slice(0,3).map(x=>x.id))}, offer to leave and found a hearth: about ${exileRelief(u.value,share)} points of unrest would go with them.`,share);
 const offers=(st.offers??[]).filter(o=>o.hall!==-1);offers.push({hall:-1,at:now});st.offers=offers.slice(-INCENTIVE_LIMITS.offers);
 return p;
}
function addShift(g:Game,value:number,fade:number,cause:string){
 const st=g.state.settlements!;(st.unrestShifts??=[]).push({team:0,value,at:g.state.time,fade,cause});
 st.unrestShifts=st.unrestShifts.filter(s=>g.state.time-s.at<s.fade).slice(-INCENTIVE_LIMITS.shifts);
}
function closeParty(g:Game,p:VolunteerParty){const st=g.state.settlements!;st.parties=(st.parties??[]).filter(x=>x.id!==p.id);if(!st.parties.length)delete st.parties;if(p.reportId)dismissReport(g,p.reportId);}
export type PartyResult={ok:boolean;reason:string;found?:FoundResult;unrestChange?:number};
/** The player's answer to a volunteer party. `site` overrides the suggested site for a founding. */
export function answerParty(g:Game,id:number,choice:PartyChoice,site?:{x:number;z:number}):PartyResult{
 const st=g.state.settlements;if(!st)return{ok:false,reason:'Settlement records are off in this game'};
 const p=st.parties?.find(x=>x.id===id);if(!p)return{ok:false,reason:'That party is no longer waiting'};
 const members=p.members.filter(m=>g.state.units.some(u=>u.id===m&&u.team===0&&u.hp>0&&!u.prisoner));
 if(choice==='refuse'){
  const v=p.motive==='exile'?EXILE_RULES.refuseExile:EXILE_RULES.refuseLand;addShift(g,v,EXILE_RULES.refuseFadeSeconds,`refused ${p.motive} party`);closeParty(g,p);
  remember(g,0,'settle',`refused leave to a party that would found a hearth`);return{ok:true,reason:`Refused: they stay, and unrest rises by ${v}`,unrestChange:v};
 }
 if(choice==='elsewhere'){
  if(p.motive!=='land')return{ok:false,reason:'Only households crowded out of a hall can be housed elsewhere'};
  const r=rehome(g,members,p.hall);if(!r.ok)return{ok:false,reason:r.reason};closeParty(g,p);return{ok:true,reason:r.reason};
 }
 const charter=choice.slice('found-'.length) as Charter;
 const at=site??p.site??suggestSite(g,g.state.buildings.find(b=>b.id===p.hall)??g.campOf(0));if(!at)return{ok:false,reason:'No open ground found near the hall: pick a site'};
 const before=p.motive==='exile'?unrestOf(g,0)?.value??0:0;
 const f=foundHearth(g,at,charter,{party:members,motive:p.motive});if(!f.ok)return{ok:false,reason:f.reason,found:f};
 let change=0;
 if(p.motive==='exile'){change=-exileRelief(before,p.share??0);if(change<0)addShift(g,change,EXILE_RULES.reliefFadeSeconds,'exiles left');
  const rec=st.halls.find(h=>h.hall===f.hall);if(rec)rec.coercedAt=g.state.time;}
 closeParty(g,p);const hb=g.state.buildings.find(b=>b.id===f.hall);
 lifeEvent(g,0,`${names(g,members.slice(0,3))} set out to found a new hearth`,hb?.x,hb?.z);
 return{ok:true,reason:f.reason,found:f,unrestChange:change};
}
/** Answers a report option id 'settlements-party:<id>:<choice>'; undefined when the id is not a party option. */
export function answerPartyOption(g:Game,optionId:string):PartyResult|undefined{
 const m=/^settlements-party:(\d+):([a-z-]+)$/.exec(optionId);if(!m||!(PARTY_CHOICES as readonly string[]).includes(m[2]))return undefined;
 return answerParty(g,Number(m[1]),m[2] as PartyChoice);
}
/** Review step: expire waiting parties (an expiry is a refusal), then offer at most one new party. */
export function reviewVolunteers(g:Game){
 const st=g.state.settlements;if(!st)return;const now=g.state.time;
 for(const p of [...(st.parties??[])])if(now>=p.expiresAt)answerParty(g,p.id,'refuse');
 for(const h of hearthLedger(g,0))if(offerLandParty(g,h))return;
 offerExileParty(g);
}
