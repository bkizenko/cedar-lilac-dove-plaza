/**
 * Package S4: pure view models for the civs UI: life-cycle labels of societies, rumours of arrivals, and the arrival-answer offers (C2).
 * Reads a live Game; never mutates. Every function returns null or [] when state.civs is absent, so the UI renders nothing.
 * Text is addressed to the player. Positions carry a bearing and distance so they read in first-person walk mode too.
 */
import type {Game} from '../sim';
import {PHASE_LABEL,civLine} from './phase';
import {liveRumours} from './rumours';
import {ARRIVAL_DEFS,ARRIVAL_RULES} from './arrivals';
import {ARRIVAL_BEHAVIOURS,BEHAVIOUR_RULES} from './behaviour';
import type {CivRecord,CivPhase,CivOrigin,ArrivalKind,RumourSide} from './schema';
import {whereOf,spanLabel,type Where} from '../settlements/view';

type P={x:number;z:number};
const ORIGIN_LABEL:Record<CivOrigin,string>={native:'',breakaway:'Broke away from a hall',successor:'Rose from a fallen society',outland:'Came from beyond the map'};
const SIDE_WORD:Record<RumourSide,string>={n:'north',e:'east',s:'south',w:'west'};
export const TREND_LABEL=(t:number)=>t>.15?'gaining':t<-.15?'slipping':'steady';
const homePoint=(g:Game,team:number):P=>{const h=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));return h?{x:h.x,z:h.z}:g.campOf(team);};
const playerPoint=(g:Game):P=>homePoint(g,0);

export type CivLine={team:number;name:string;phase:CivPhase;label:string;line:string;vigour:number;trend:string;causes:string[];origin:string;since:number;
 /** a people that is failing or has fallen: the UI shows its causes */troubled:boolean;where:Where};
/** One line per society with a life-cycle record. The player's own society is left out. Failing peoples first. */
export function civLines(g:Game,origin?:P):CivLine[]{
 const c=g.state.civs;if(!c)return[];const from=origin??playerPoint(g);
 return c.records.filter(r=>r.team!==0&&g.tribe(r.team)).map(r=>{
  const name=g.tribe(r.team)?.name??`society ${r.team}`;
  return{team:r.team,name,phase:r.phase,label:PHASE_LABEL[r.phase],line:civLine(name,r),vigour:Math.round(r.vigour*100),trend:TREND_LABEL(r.trend),causes:r.causes.slice(),origin:ORIGIN_LABEL[r.origin],
   since:r.phaseSince??r.since,troubled:r.phase==='declining'||r.phase==='collapsed',where:whereOf(from,homePoint(g,r.team))};
 }).sort((a,b)=>rank(a.phase)-rank(b.phase)||a.team-b.team);
}
const rank=(p:CivPhase)=>({declining:0,arriving:1,collapsed:2,rising:3,settled:4}[p]);

export type RumourLine={id:number;kind:ArrivalKind;label:string;side:RumourSide;direction:string;source:'trader'|'lookout';text:string;
 /** "within about two seasons": never the exact day */soon:string};
/** Rumours of arrivals not yet landed. The landing time stays vague: a season count, not a clock. */
export function rumourLines(g:Game):RumourLine[]{
 const c=g.state.civs;if(!c)return[];
 return liveRumours(c,g.state.time).map(r=>{
  const seasons=Math.max(1,Math.ceil((r.lands-g.state.time-1e-6)/ARRIVAL_RULES.seasonSeconds));
  return{id:r.id,kind:r.kind,label:r.label,side:r.side,direction:`from the ${SIDE_WORD[r.side]}`,source:r.source,text:r.text,soon:seasons<=1?'within a season':`within about ${seasons} seasons`};
 });
}

export type ArrivalOptionView={id:string;label:string;disabled?:boolean;reason?:string};
export type ArrivalOffer={team:number;name:string;kind:ArrivalKind;kindLabel:string;behaviour:string;hostile:boolean;expiresIn:number;options:ArrivalOptionView[];where:Where;
 /** exiles: the society whose anger sheltering them draws */against:string|null};
/** Newcomers waiting on an answer: landed, kind known, offer open, not lapsed. */
export function arrivalOffers(g:Game,origin?:P):ArrivalOffer[]{
 const c=g.state.civs;if(!c)return[];const from=origin??playerPoint(g),now=g.state.time,out:ArrivalOffer[]=[];
 for(const r of c.records){
  const t=g.tribe(r.team);if(!r.kind||!r.offer||r.offer.answer!==undefined||now>r.offer.until||!t?.alive)continue;
  out.push(offerFor(g,r,from));
 }
 return out.sort((a,b)=>a.expiresIn-b.expiresIn||a.team-b.team);
}
function offerFor(g:Game,r:CivRecord,from:P):ArrivalOffer{
 const kind=r.kind!,b=ARRIVAL_BEHAVIOURS[kind],def=ARRIVAL_DEFS[kind],t=g.tribe(0),pays=(c:{food:number;wood:number})=>!!t&&t.food>=c.food&&t.wood>=c.wood;
 const people=g.state.units.filter(u=>u.team===r.team&&u.hp>0).length;
 const opts:ArrivalOptionView[]=b.options.map(o=>{
  const v:ArrivalOptionView={id:o.id,label:o.label};
  if(o.id==='payOff'&&!pays(BEHAVIOUR_RULES.payOff)){v.disabled=true;v.reason=`You need ${BEHAVIOUR_RULES.payOff.food} food and ${BEHAVIOUR_RULES.payOff.wood} wood`;}
  if(o.id==='hire'&&!pays(BEHAVIOUR_RULES.hire)){v.disabled=true;v.reason=`You need ${BEHAVIOUR_RULES.hire.food} food and ${BEHAVIOUR_RULES.hire.wood} wood`;}
  if(o.id==='host'){const room=g.popCap(0)-g.popNow(0);if(room<people){v.disabled=true;v.reason=`Your village has room for ${Math.max(0,room)}, not ${people}`;}}
  return v;});
 const claim=r.offer?.claim;
 return{team:r.team,name:g.tribe(r.team)?.name??`society ${r.team}`,kind,kindLabel:def.label,behaviour:def.behaviour,hostile:b.hostile,expiresIn:Math.max(0,Math.round(r.offer!.until-g.state.time)),
  options:opts,where:whereOf(from,homePoint(g,r.team)),against:claim!==undefined&&g.tribe(claim)?.alive?g.tribe(claim).name:null};
}
/** What the player answered to people who landed, newest first: a record in the panel after the decision is gone. */
export function answeredArrivals(g:Game):{team:number;name:string;kindLabel:string;answer:string;label:string}[]{
 const c=g.state.civs;if(!c)return[];
 return c.records.filter(r=>r.kind&&r.offer?.answer!==undefined).map(r=>{
  const a=r.offer!.answer!,opt=ARRIVAL_BEHAVIOURS[r.kind!].options.find(o=>o.id===a);
  return{team:r.team,name:g.tribe(r.team)?.name??`society ${r.team}`,kindLabel:ARRIVAL_DEFS[r.kind!].label,answer:a,label:a==='none'?'You gave no answer and they went their own way':opt?.label??a};
 }).reverse().slice(0,4);
}

export type CivsView={civs:CivLine[];rumours:RumourLine[];offers:ArrivalOffer[];answered:ReturnType<typeof answeredArrivals>;pending:number;troubled:number};
/** Everything the Peoples panel shows; null when state.civs is absent. */
export function civsView(g:Game,origin?:P):CivsView|null{
 if(!g.state.civs)return null;
 const civs=civLines(g,origin),rumours=rumourLines(g),offers=arrivalOffers(g,origin);
 return{civs,rumours,offers,answered:answeredArrivals(g),pending:offers.length,troubled:civs.filter(c=>c.troubled).length};
}
/** Cheap badge for the collapsed handle. */
export function civsBadge(g:Game):{pending:number;rumours:number}|null{
 const c=g.state.civs;if(!c)return null;const now=g.state.time;
 return{pending:c.records.filter(r=>r.kind&&r.offer&&r.offer.answer===undefined&&now<=r.offer.until).length,rumours:c.rumours.filter(r=>r.at<=now&&r.lands>=now).length};
}
export {spanLabel};
