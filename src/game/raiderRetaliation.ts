import {tooBusyToAnswer} from './raidChaos';
import type {Game} from './sim';
import type {Unit,Building} from './types';
import {missionMayTargetCivilian} from './conflictIntent';
import {defenseNeighbors} from './defenseNeighbors';
import {isDependent} from './settlement';
import {peacefulFrontierVisitor} from './frontierRaids';
import {peacefulTraderFor} from './traderInteraction';
import {contactYieldingTo} from './encounters';
import {isSocietyPeaceMessengerFor} from './rivalActivity';

export const RAIDER_RETALIATION={seconds:4,maximumReachMeters:16,maximumPursuitMeters:12} as const;
type Prior=Pick<Unit,'order'|'target'|'tx'|'tz'|'workReason'>;
type Response={attacker:Unit;until:number;x:number;z:number;prior?:Prior;applied?:Unit};
// Brief, local combat reaction; no inventory, new mission or durable claim.
const replies=new WeakMap<Unit,Response>();
const distance=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
function able(g:Game,u:Unit){return u.team===3&&u.hp>0&&!u.prisoner&&!isDependent(g,u)&&(u.type!=='worker'||!!u.militia)&&!u.shelterId&&!u.hullRecovery&&u.boat?.phase!=='aboard'&&!(u.haulage==='canoe'&&g.height(u.x,u.z)<g.waterAt(u.x,u.z))&&!peacefulFrontierVisitor(u)&&(!u.frontierArrival||u.frontierArrival.phase==='raid');}
function permissible(g:Game,u:Unit,e:Unit){return e.hp>0&&e.team!==u.team&&g.isFoe(u.team,e.team)&&!e.prisoner&&!e.shelterId&&e.boat?.phase!=='aboard'&&!isDependent(g,e)&&!contactYieldingTo(g,e,u.team)&&!peacefulTraderFor(g,e,u.team)&&!isSocietyPeaceMessengerFor(g,e,u.team)&&missionMayTargetCivilian(g,u,e);}
function remember(g:Game,u:Unit,e:Unit){const old=replies.get(u);if(old?.attacker===e){old.until=g.state.time+RAIDER_RETALIATION.seconds;return old;}const response={attacker:e,until:g.state.time+RAIDER_RETALIATION.seconds,x:u.x,z:u.z,prior:old?.prior??{order:u.order,target:u.target,tx:u.tx,tz:u.tz,workReason:u.workReason},applied:old?.applied};replies.set(u,response);return response;}
/** An actual hit supplies the identity of the attacker (including a projectile
 * whose source currently targets something else); never pick an innocent bystander. */
export function noteRaiderAttacked(g:Game,victim:Unit|Building,attacker:Unit|Building|undefined){if(victim.kind!=='unit'||attacker?.kind!=='unit'||!able(g,victim)||!permissible(g,victim,attacker))return;remember(g,victim,attacker);}
function end(u:Unit,response:Response){replies.delete(u);if(response.prior&&response.applied&&(u.target===response.applied||u.order==='attack'&&!u.target)){Object.assign(u,response.prior);if(u.target?.hp===0)u.target=null;}}
/** Answer real aggression before a raid/cargo/retreat AI can erase its target.
 * Flight remains valid; an injured or returning raider only fights in reach,
 * while a waiting or trapped raider may move a short distance to its attacker. */
export function raiderRetaliationAI(g:Game,u:Unit,dt:number){
 if(u.team!==3||tooBusyToAnswer(g,u)||u.hp<=u.maxHp*.2&&u.seaRaid?.phase==='retreat'){replies.delete(u);return false;}
 let response=replies.get(u);
 if(!able(g,u)){if(response)end(u,response);return false;}
 if(response&&(response.until<g.state.time||!permissible(g,u,response.attacker)||distance(u,response)>RAIDER_RETALIATION.maximumPursuitMeters)){end(u,response);response=undefined;}
 // A restored game can re-derive an actual incoming attack from the saved
 // target/order. An armed person who is only standing nearby does not qualify.
 if(!response){let nearest:Unit|undefined,best=Infinity;for(const e of defenseNeighbors(g,u,u.team)){const d=distance(u,e);if(d>=best||d>Math.min(RAIDER_RETALIATION.maximumReachMeters,Math.max(6,e.range+2))||e.order!=='attack'||e.target!==u||!permissible(g,u,e))continue;nearest=e;best=d;}if(nearest)response=remember(g,u,nearest);}
 if(!response)return false;
 const enemy=response.attacker,range=u.range+enemy.r+.35,distanceTo=distance(u,enemy);
 const returning=u.seaRaid?.phase==='retreat'||!!u.seaRaidReturn||!!u.campReport||!!u.recalled;
 const waiting=u.stuckT>3||u.order==='hold'||!!response.prior&&response.prior.order==='hold';
 const canApproach=u.hp>=u.maxHp*.32&&(!returning||waiting)&&distanceTo<=RAIDER_RETALIATION.maximumReachMeters&&g.workBoard.connected(g,u.x,u.z,enemy.x,enemy.z);
 if(distanceTo>range&&!canApproach){end(u,response);return false;}
 response.prior??={order:u.order,target:u.target,tx:u.tx,tz:u.tz,workReason:u.workReason};
 response.applied=enemy;u.target=enemy;u.order='attack';u.workReason='Repelling an actual attacker';g.combatAI(u,dt);return true;
}
