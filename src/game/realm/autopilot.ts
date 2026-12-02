/**
 * Autopilot provisioning (AUTO1). With Auto work on in a game that keeps realm records, every finished hall of the player (the home
 * village, colonies, chartered towns, daughter cities) gets, once, a steward policy and the standing orders a village needs to look
 * after itself while nobody is watching: a famine warning, war footing when danger nears, and repair of the hall. Nothing here moves
 * goods or people: the orders act through the ordinary command path (orders.ts, intents.ts) and the player's own orders still win.
 * Each hall is provisioned once (RealmState.provisioned), so an order the player deletes stays deleted. Auto work off: nothing happens.
 */
import type {Game} from '../sim';
import {ORDER_PRESETS,addStandingOrder} from './orders';
import {ensurePolicy,policyFor} from './policy';
import type {Scope,StandingOrder} from './schema';

export const AUTOPILOT_RULES={version:1,checkSeconds:30,presets:['famine','danger','hall']} as const;
const lastCheck=new WeakMap<Game,number>();
const sameOrder=(o:StandingOrder,scope:Scope,when:string,then:string)=>o.scope.kind==='village'&&scope.kind==='village'&&o.scope.hallId===scope.hallId&&o.when.k===when&&o.then.k===then;

/** Gives one hall its policy and default orders (only the ones it does not already have). Returns how many orders were added. */
export function provisionHall(g:Game,hallId:number):number{
 const realm=g.state.realm;if(!realm)return 0;
 const scope:Scope={kind:'village',hallId};
 if(!policyFor(realm,scope))ensurePolicy(realm,scope);
 let added=0;
 for(const id of AUTOPILOT_RULES.presets){
  const p=ORDER_PRESETS.find(x=>x.id===id);if(!p)continue;
  if(realm.orders.some(o=>sameOrder(o,scope,p.when.k,p.then.k)))continue;
  const r=addStandingOrder(g,scope,p.when,p.then,p.cooldownSeconds);if(typeof r!=='string')added++;
 }
 (realm.provisioned??=[]).push(hallId);if(realm.provisioned.length>256)realm.provisioned.shift();
 return added;
}
/** Provisions every finished player hall not yet done. Cheap: one pass over the buildings every checkSeconds. */
export function tickAutopilot(g:Game,force=false):number{
 const realm=g.state.realm;if(!realm||g.state.autoWorkEnabled!==true)return 0;
 const bucket=Math.floor(g.state.time/AUTOPILOT_RULES.checkSeconds);if(!force&&lastCheck.get(g)===bucket)return 0;lastCheck.set(g,bucket);
 let n=0;
 for(const b of g.state.buildings)if(b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b)&&!realm.provisioned?.includes(b.id)){provisionHall(g,b.id);n++;}
 return n;
}
