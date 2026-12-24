/**
 * Steward policies and stewards (DESIGN-discovery-and-empire-abstraction.md 4.3-4.4).
 * A steward is a named person; competence comes from governance.governorQuality ('leading' mastery).
 * A village's governor (state.governance) is its steward. Otherwise the player may appoint one, but only
 * as many stewards as the government allows governors: a band council delegates nothing, so its villages
 * run on standing orders only.
 */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {activeGovernors,governanceOf,govDef,governorQuality,GOVERNANCE_RULES} from '../governance';
import {LIFE_YEAR_SECONDS} from '../calendarPacing';
import {personName} from '../people';
import {POLICY_WEIGHT_KEYS,STEWARD_STANCES,type RealmState,type Scope,type StewardPolicy} from './schema';
import {scopeKey} from './reports';

export type Stance=typeof STEWARD_STANCES[number];
export type Weights=StewardPolicy['weights'];
export const STANCE_WEIGHTS:Record<Stance,Weights>={
 grow:{food:.3,build:.3,defence:.1,trade:.1,craft:.1,learn:.1},
 hold:{food:.3,build:.2,defence:.2,trade:.1,craft:.1,learn:.1},
 fortify:{food:.2,build:.15,defence:.45,trade:.05,craft:.1,learn:.05},
 specialise:{food:.2,build:.15,defence:.1,trade:.15,craft:.3,learn:.1},
};
export const STANCE_LABEL:Record<Stance,string>={grow:'Grow',hold:'Hold steady',fortify:'Fortify',specialise:'Specialise'};
export const POLICY_RULES={version:1,baseReviewSeconds:60,minReviewSeconds:20,defaultSpendCap:40,maxMissShare:.3} as const;

export function defaultPolicy(scope:Scope,stance:Stance='hold'):StewardPolicy{
 return {v:1,scope,paused:false,stance,weights:{...STANCE_WEIGHTS[stance]},reserves:{},foodSeasons:1,exports:[],
  spendCap:{wood:POLICY_RULES.defaultSpendCap,stone:POLICY_RULES.defaultSpendCap},
  allow:{build:true,levy:false,foreignTrade:false,trials:false},threat:'ask'};
}
export const sameScope=(a:Scope,b:Scope)=>scopeKey(a)===scopeKey(b);
export const policyFor=(realm:RealmState|undefined,scope:Scope)=>realm?.policies.find(p=>sameScope(p.scope,scope));
export function ensurePolicy(realm:RealmState,scope:Scope):StewardPolicy{
 let p=policyFor(realm,scope);if(!p){p=defaultPolicy(scope);realm.policies.push(p);}return p;
}
export type RealmResult={ok:boolean;reason:string};
const no=(reason:string):RealmResult=>({ok:false,reason}),yes=(reason:string):RealmResult=>({ok:true,reason});

export function setPolicyStance(g:Game,scope:Scope,stance:Stance):RealmResult{
 const realm=g.state.realm;if(!realm)return no('Realm records are off in this game');
 if(!STEWARD_STANCES.includes(stance))return no('Unknown stance');
 const p=ensurePolicy(realm,scope);p.stance=stance;p.weights={...STANCE_WEIGHTS[stance]};return yes(`Steward stance: ${STANCE_LABEL[stance]}`);
}
/** "Take over" (paused) or hand back to the steward. */
export function setPolicyPaused(g:Game,scope:Scope,paused:boolean):RealmResult{
 const realm=g.state.realm;if(!realm)return no('Realm records are off in this game');
 const p=ensurePolicy(realm,scope);p.paused=paused;if(!paused)p.nextReviewAt=g.state.time+POLICY_RULES.minReviewSeconds;
 return yes(paused?'You run this yourself; the steward waits':'The steward resumes');
}
export function normaliseWeights(w:Weights):Weights{
 const sum=POLICY_WEIGHT_KEYS.reduce((s,k)=>s+Math.max(0,w[k]||0),0);
 if(sum<=0)return {...STANCE_WEIGHTS.hold};
 return Object.fromEntries(POLICY_WEIGHT_KEYS.map(k=>[k,Math.max(0,w[k]||0)/sum])) as Weights;
}

const adult=(u:Unit)=>u.ageT/LIFE_YEAR_SECONDS+(u.parents?14:0)>=GOVERNANCE_RULES.governorAdultYears;
const eligible=(u:Unit|undefined):u is Unit=>!!u&&u.team===0&&u.hp>0&&!u.prisoner&&u.type!=='leader'&&adult(u);
/** How many appointed stewards the current government allows (its governor places). */
export const stewardPlaces=(g:Game)=>govDef(governanceOf(g,0).gov)?.governors??0;
export type Steward={unitId:number;name:string;competence:number;via:'governor'|'appointed'};
/** The steward actually serving this policy, or null (standing orders only). Deterministic in state. */
export function stewardFor(g:Game,p:StewardPolicy):Steward|null{
 const realm=g.state.realm;if(!realm)return null;
 if(p.scope.kind==='village'||p.scope.kind==='region'){
  const hall=p.scope.kind==='village'?p.scope.hallId:realm.regions.find(r=>r.id===(p.scope as {regionId:number}).regionId)?.seatHallId;
  const gov=hall===undefined?undefined:activeGovernors(g,0).find(a=>a.hall===hall);
  if(gov){const u=g.state.units.find(x=>x.id===gov.unit);if(u)return {unitId:u.id,name:personName(u),competence:gov.quality,via:'governor'};}
 }
 if(p.stewardId===undefined)return null;
 const u=g.state.units.find(x=>x.id===p.stewardId);if(!eligible(u))return null;
 // appointed stewards serve in policy order up to the government's places
 const places=stewardPlaces(g);let rank=0;
 for(const q of realm.policies){if(q===p)break;if(q.stewardId!==undefined&&eligible(g.state.units.find(x=>x.id===q.stewardId)))rank++;}
 if(rank>=places)return null;
 return {unitId:u.id,name:personName(u),competence:governorQuality(g,u.id),via:'appointed'};
}
/** Choose a local adult once on delegation. A later manual dismissal remains in force. */
export function delegateTown(g:Game,hallId:number){
 const realm=g.state.realm;
 const town=g.state.settlements?.halls.find(h=>h.hall===hallId);
 if(!realm||!town||town.intent||town.stage==='breakaway'||!stewardPlaces(g))return;
 const scope={kind:'village' as const,hallId};
 const policy=ensurePolicy(realm,scope);
 if(policy.paused||policy.stewardId!==undefined||stewardFor(g,policy))return;
 const busy=new Set(realm.policies.map(p=>p.stewardId));
 for(const a of activeGovernors(g,0))busy.add(a.unit);
 const candidate=g.state.units.filter(u=>u.homeHall===hallId&&eligible(u)&&!busy.has(u.id)&&!u.expedition&&!u.envoy)
  .map(u=>({id:u.id,quality:governorQuality(g,u.id)})).sort((a,b)=>b.quality-a.quality||a.id-b.id)[0];
 if(candidate)return appointSteward(g,scope,candidate.id);
}
export function appointSteward(g:Game,scope:Scope,unitId:number|null):RealmResult{
 const realm=g.state.realm;if(!realm)return no('Realm records are off in this game');
 const p=ensurePolicy(realm,scope);
 if(unitId===null){delete p.stewardId;return yes('Steward released');}
 const places=stewardPlaces(g),label=govDef(governanceOf(g,0).gov)?.label??'This government';
 if(!places)return no(`A ${label.toLowerCase()} appoints no stewards; its villages run on standing orders only`);
 const u=g.state.units.find(x=>x.id===unitId);if(!eligible(u))return no('A steward must be a living adult of your people, not the ruler');
 if(realm.policies.some(q=>q!==p&&q.stewardId===unitId))return no('Already stewarding another place');
 const used=realm.policies.filter(q=>q!==p&&q.stewardId!==undefined&&eligible(g.state.units.find(x=>x.id===q.stewardId))).length;
 if(used>=places)return no(`A ${label.toLowerCase()} has ${places} steward place${places===1?'':'s'}`);
 p.stewardId=unitId;p.nextReviewAt=g.state.time;return yes(`${personName(u)} now stewards this place`);
}
/** Seconds between reviews: a better steward looks more often. */
export const reviewSeconds=(competence:number)=>Math.max(POLICY_RULES.minReviewSeconds,Math.round(POLICY_RULES.baseReviewSeconds/(.5+Math.max(0,Math.min(1,competence)))));
/** Share of intents a steward overlooks (seeded per intent). */
export const missShare=(competence:number)=>POLICY_RULES.maxMissShare*(1-Math.max(0,Math.min(1,competence)));
