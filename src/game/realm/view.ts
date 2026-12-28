/** Read model for the Realm panel (src/ui/realm). Pure read of state; null when realm records are off. */
import {wholeOptionId} from '../civs/behaviour';
import type {Game} from '../sim';
import {rankedReports,scopeKey} from './reports';
import {stewardFor,stewardPlaces,STANCE_LABEL,type Stance} from './policy';
import {scopeLabel} from './regions';
import {describeOrder} from './orders';
import type {Scope,Severity} from './schema';

export type RealmView={
 places:{key:string;scope:Scope;label:string;stance:Stance;stanceLabel:string;paused:boolean;steward:string|null;competence:number|null;via:string|null}[];
 reports:{id:number;severity:Severity;text:string;at:number;x:number;z:number;orderId?:number;/** BT3-9: a decision's answers, answered in place */options?:{id:string;label:string}[];/** seconds left before silence answers for you */expiresIn?:number}[];
 orders:{id:number;text:string;enabled:boolean;fired:number;scopeLabel:string}[];
 stewardPlaces:number;
};
export function realmView(g:Game,reportLimit=12):RealmView|null{
 const realm=g.state.realm;if(!realm)return null;
 const halls=g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));
 const scopes:Scope[]=[{kind:'realm'},...halls.map(h=>({kind:'village',hallId:h.id}) as Scope)];
 const places=scopes.map(scope=>{
  const p=realm.policies.find(x=>scopeKey(x.scope)===scopeKey(scope)),st=p?stewardFor(g,p):null,stance=(p?.stance??'hold') as Stance;
  return {key:scopeKey(scope),scope,label:scopeLabel(g,scope),stance,stanceLabel:STANCE_LABEL[stance],paused:!!p?.paused,steward:st?.name??null,competence:st?Math.round(st.competence*100):null,via:st?.via??null};
 });
 return {places,
  reports:rankedReports(realm,g.state.time,reportLimit).map(r=>({id:r.id,severity:r.severity,text:r.text,at:r.at,x:r.jump.x,z:r.jump.z,...(r.orderId!==undefined?{orderId:r.orderId}:{}),...(r.options?.length?{options:r.options.map(o=>({id:wholeOptionId(r.cause,o.id),label:o.label}))}:{}),...(r.expiresAt!==undefined?{expiresIn:Math.max(0,Math.round(r.expiresAt-g.state.time))}:{})})),
  orders:realm.orders.slice(0,32).map(o=>({id:o.id,text:describeOrder(o),enabled:o.enabled,fired:o.fired,scopeLabel:scopeLabel(g,o.scope)})),
  stewardPlaces:stewardPlaces(g)};
}
