/**
 * How a town founded here would feel in ten years if nothing else changed, and the founding-card reasons.
 * Pure core (projectAllegiance, frontierReasons) plus one read-only adapter (projectFoundingAt) that reads state and never writes it.
 * Boris 21:57: 'unclaimed land beside a rival' is reported as a reason so the card can show it. frontiers.ts and defenseNeighbors.ts are read through
 * the same thresholds (a rival settlement under 110 m is a strong frontier, under 180 m a mild one; a hall's reach is 34 m x 1.45 plus a 36 m fade).
 */
import type {Game} from '../sim';
import type {Stage} from '../breakaways';
import {writtenHold} from '../eras/writing/index';
import {adminCapacity,hallLoad,type HallCount} from './capacity';
import {CHARTERS,type Charter} from './schema';
import {CHARTER_DEFS,isTracked} from './charters';
import {TERM_DEFS,evaluateHall,hearing,stageFor,type HallView,type TermRow} from './terms';
import {activeGovernors,governanceOf,govDef} from '../governance';

export const PROJECT_RULES={foundingParty:6,routeFactor:1.25,claimReachMeters:85,strongFrontierMeters:110,mildFrontierMeters:180,/** the card looks this many years ahead: every town is loyal on its first day */years:10} as const;

export type ProjectionRealm={/** tracked halls other than the capital and other than the new one */halls:readonly HallCount[];capacity:number;/** governors seatable beyond those seated (0 = none free) */governorsFree:number};
export type Projection={charter:Charter;tracked:boolean;allegiance:number;
 /** the stage the first review would give (one warned step from loyal) */stage:Stage;
 terms:TermRow[];top:TermRow[];
 /** the founding card's line: the causes that matter most there */summary:string;
 /** hundredths of its hearing a town 5 minutes away loses because this one is added (0 when within capacity) */othersLose:number;
 wouldBeBeyondCapacity:boolean};

const fmt=(t:TermRow)=>`${TERM_DEFS[t.id].label}: ${t.cause}`;
/** Allegiance of a hall about to be founded under one charter. The new hall adds its own load, so the pull it creates is counted for it too. */
export function projectAllegiance(view:Omit<HallView,'charter'>,realm:ProjectionRealm,charter:Charter):Projection{
 const residents=view.residents,tracked=isTracked(charter,residents);
 const before=hallLoad(realm.halls),after=hallLoad([...realm.halls,{charter,residents}]);
 const full:HallView={...view,charter},ev=evaluateHall(full,{load:after,capacity:realm.capacity});
 const othersLose=tracked?Math.round(100*(hearing(300,{load:before,capacity:realm.capacity})-hearing(300,{load:after,capacity:realm.capacity})))||0:0;
 const extra=tracked&&!full.governor&&realm.governorsFree<=0?['no governor free']:[];
 const parts=[...ev.top.slice(0,2).map(fmt),...extra];
 return{charter,tracked,allegiance:ev.allegiance,stage:ev.tracked?stageFor('loyal',ev.allegiance):'loyal',terms:ev.terms,top:ev.top,
  summary:tracked?parts.join(' · '):charter==='daughter'?'independent from the first day: no Allegiance to hold':'no politics under 6 residents',
  othersLose,wouldBeBeyondCapacity:after>realm.capacity+1e-9};
}
/** One projection per charter, in CHARTERS order. */
export const projectAllCharters=(view:Omit<HallView,'charter'>,realm:ProjectionRealm):Projection[]=>CHARTERS.map(c=>projectAllegiance(view,realm,c));

export type FoundingReason={id:'frontier-unclaimed'|'frontier-contested';text:string;rivalMeters:number;rival:number};
type Site={x:number;z:number};
export type RivalSite=Site&{owner:number;name?:string};
const dist=(a:Site,b:Site)=>Math.hypot(a.x-b.x,a.z-b.z);
/**
 * Reasons from the border systems. `claims` are every settlement or post whose reach the spot would overlap (the player's own and the rivals' known ones);
 * `rivals` are the known rival settlements. 'Unclaimed land beside a rival' = nobody's reach covers the spot and a rival site lies within the mild frontier range.
 * Within the strong range it is called contested. Empty when the spot is already claimed or no rival is near.
 */
export function frontierReasons(spot:Site,claims:readonly Site[],rivals:readonly RivalSite[]):FoundingReason[]{
 if(claims.some(c=>dist(c,spot)<PROJECT_RULES.claimReachMeters))return[];
 let best:RivalSite|null=null,bd=Infinity;for(const r of rivals){const d=dist(r,spot);if(d<bd||(d===bd&&best&&r.owner<best.owner)){best=r;bd=d;}}
 if(!best||bd>=PROJECT_RULES.mildFrontierMeters)return[];
 const who=best.name?`the ${best.name}`:'a rival',m=Math.round(bd);
 return bd<PROJECT_RULES.strongFrontierMeters
  ?[{id:'frontier-contested',rivalMeters:m,rival:best.owner,text:`Unclaimed land beside a rival: ${who} is ${m} m away on a contested frontier. Settle it before they do, and keep guards on it.`}]
  :[{id:'frontier-unclaimed',rivalMeters:m,rival:best.owner,text:`Unclaimed land beside a rival: ${who} is ${m} m away. Settle it before they do.`}];
}

/** A town that feeds itself, at peace, without a governor, ten years on. */
export const plainTown=(walk:number,residents:number=PROJECT_RULES.foundingParty):Omit<HallView,'charter'>=>({residents,walk,years:PROJECT_RULES.years,own:1,fed:0,given:0,threat:0,help:0,wrongs:0,alone:.7,bread:.7,governor:null});
export type FoundingProjection={spot:Site;reasons:FoundingReason[];projections:Projection[];rivalMeters:number|null};
/**
 * Read-only adapter for the founding card. Reads buildings, units, observedSettlements (what the player has actually seen), governance and relations;
 * it does not call refreshSettlementSites and writes nothing. Route length is projected as straight-line metres x 1.25 (the runtime caches the real
 * walking-cost distance after founding). A new hall starts with no governor, no link, no kin, no aid and the founding party as residents.
 */
export function projectFoundingAt(g:Game,spot:Site):FoundingProjection{
 const s=g.state,own=s.buildings.filter(b=>b.team===0&&b.hp>0&&(b.type==='townhall'||b.type==='cornerstone')&&g.finished(b));
 const capId=s.settlements&&s.settlements.capital>=0?s.settlements.capital:own.find(b=>b.type==='townhall')?.id??-1;
 const capital=own.find(b=>b.id===capId)??own.find(b=>b.type==='townhall');
 const seen=(s.observedSettlements||[]).filter(o=>o.observer===0&&o.owner!==0&&o.active);
 const rivals:RivalSite[]=seen.map(o=>({x:o.x,z:o.z,owner:o.owner,name:g.tribe(o.owner)?.name}));
 const claims:Site[]=[...own,...seen];
 const reasons=frontierReasons(spot,claims,rivals);
 let rivalMeters:number|null=null;for(const r of rivals){const d=dist(r,spot);if(rivalMeters===null||d<rivalMeters)rivalMeters=d;}
 const gov=governanceOf(g,0),seated=activeGovernors(g,0).length,slots=govDef(gov.gov)?.governors??0;
 const tracked:HallCount[]=s.settlements?s.settlements.halls.filter(h=>h.hall!==capId).map(h=>({charter:h.charter,residents:s.units.filter(u=>u.homeHall===h.hall&&u.hp>0).length}))
  :own.filter(b=>b.type==='townhall'&&b.id!==capId).map(b=>({charter:'colony' as Charter,residents:s.units.filter(u=>u.homeHall===b.id&&u.hp>0).length}));
 const base:Omit<HallView,'charter'>=plainTown(capital?Math.round(dist(capital,spot)*PROJECT_RULES.routeFactor/2.2):0);
 const realm:ProjectionRealm={halls:tracked,capacity:adminCapacity(seated,gov.policies.includes('lawCode'))+writtenHold(g,0),governorsFree:Math.max(0,slots-seated)};
 return{spot,reasons,projections:projectAllCharters(base,realm),rivalMeters};
}
