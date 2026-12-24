/**
 * Autopilot provisioning (AUTO1). With Auto work on in a game that keeps realm records, every finished hall of the player (the home
 * village, colonies, chartered towns, daughter cities) gets, once, a steward policy and the standing orders a village needs to look
 * after itself while nobody is watching: a famine warning, a warning when enemy fighters approach, and repair of the hall. Nothing here moves
 * goods or people: the orders act through the ordinary command path (orders.ts, intents.ts) and the player's own orders still win.
 * Each hall is provisioned once (RealmState.provisioned), so an order the player deletes stays deleted. Outlying halls can continue when Auto Work is off at the capital.
 */
import type {Game} from '../sim';
import {ORDER_PRESETS,addStandingOrder} from './orders';
import {delegateTown,ensurePolicy,policyFor} from './policy';
import {REALM_RULES,type Scope,type StandingOrder} from './schema';

export const AUTOPILOT_RULES={version:1,checkSeconds:30,presets:['famine','danger','hall']} as const;
const lastCheck=new WeakMap<Game,number>();
const sameOrder=(o:StandingOrder,scope:Scope,when:string,then:string)=>o.scope.kind==='village'&&scope.kind==='village'&&o.scope.hallId===scope.hallId&&o.when.k===when&&o.then.k===then;

/** Install all missing defaults together. A failed attempt must leave no partial
 * defaults that a later retry could mistake for player edits. Existing completion
 * records are authoritative, including when the player removed the last order. */
export function provisionHall(g:Game,hallId:number):number{
 const realm=g.state.realm;if(!realm||realm.provisioned?.includes(hallId))return 0;
 // The v1 save sanitizer retains at most 256 provisioned ids. Never evict a
 // prior completion to make room, as that would resurrect deleted orders.
 if((realm.provisioned?.length??0)>=256)return 0;
 const scope:Scope={kind:'village',hallId};
 if(!policyFor(realm,scope)&&realm.policies.length>=REALM_RULES.maxPolicies)return 0;
 const missing:typeof ORDER_PRESETS=[];
 for(const id of AUTOPILOT_RULES.presets){
  const p=ORDER_PRESETS.find(x=>x.id===id);if(!p)return 0;
  if(!realm.orders.some(o=>sameOrder(o,scope,p.when.k,p.then.k)))missing.push(p);
 }
 const before=realm.orders.length,firstId=realm.nextId;
 if(before+missing.length>REALM_RULES.maxOrders)return 0;
 for(const p of missing){
  if(typeof addStandingOrder(g,scope,p.when,p.then,p.cooldownSeconds)==='string'){
   realm.orders.length=before;realm.nextId=firstId;return 0;
  }
 }
 ensurePolicy(realm,scope);
 (realm.provisioned??=[]).push(hallId);
 return missing.length;
}
/** Returns the number of newly provisioned halls, including halls that already
 * had all three orders. Retry capacity failures on the next normal review. */
export function tickAutopilot(g:Game,force=false):number{
 const realm=g.state.realm;if(!realm)return 0;
 const bucket=Math.floor(g.state.time/AUTOPILOT_RULES.checkSeconds);if(!force&&lastCheck.get(g)===bucket)return 0;lastCheck.set(g,bucket);
 // Existing saves used an indistinguishable default war-focus order for each provisioned hall.
 // Convert only that exact legacy preset; leave separately configured orders intact.
 for(const o of realm.orders)if(o.scope.kind==='village'&&realm.provisioned?.includes(o.scope.hallId)&&o.when.k==='threatAbove'&&o.when.level===.3&&o.then.k==='setFocus'&&o.then.mode==='war'&&o.cooldownSeconds===120)o.then={k:'alert',severity:'alarm'};
 let n=0;
 for(const b of g.state.buildings){
  if(b.team!==0||b.type!=='townhall'||b.hp<=0||!g.finished(b)||realm.provisioned?.includes(b.id))continue;
  if(g.state.autoWorkEnabled!==true&&!g.state.settlements?.halls.some(h=>h.hall===b.id&&!h.intent))continue;
  provisionHall(g,b.id);
  if(realm.provisioned?.includes(b.id)){delegateTown(g,b.id);n++;}
 }
 return n;
}
