/**
 * Frontier claims: expansion incentives rooted in the border systems that already exist (frontiers.ts guard counts and observed settlements,
 * motives/measure.ts M6). Boris: claiming land beside a rival before they do must pay, and a thin claim must cost something visible.
 * Only under state.settlements; reviewed every CLAIM_RULES.reviewSeconds by the incentives tick.
 *
 * A player hall or frontier post with a known rival settlement within 180 m (frontiers.ts mild range) is a claim. Its strength is the
 * frontiers.ts strength (.25 + .75 x guards/needed) plus firstBonus when ours was raised before the rival's (building ids are issued in order).
 *  holds   (strength >= holdStrength): rivals cannot found a hall or post within CLAIM_BLOCK_METERS of it (communities.ts site search);
 *          each holding claim facing a rival lowers that rival's appetite to invade us (raids must pass it); and where a pact allows (an
 *          alliance pact, a transit agreement or a compact) and the rival's traffic runs past the claim, a toll in real wood moves from the
 *          rival's stock to ours every tollSeconds (never minted; only above the rival's reserve).
 *  thin    (strength < thinStrength) for longer than thinGraceSeconds: the claim is pressed. A notice names the guards it lacks, the
 *          protections lapse, and the rival sees an easy mark (its invasion appetite rises). Garrison it again and the claim recovers.
 */
import type {Game} from '../sim';
import type {Building} from '../types';
import {frontierStatus} from '../frontiers';
import {activePact} from '../alliances';
import {findAgreement} from '../transit';
import {routeCorridors} from '../routeWear';
import {registerInvasionModifier} from '../invasionModifiers';
import {fileReport} from '../realm/reports';
import {lifeEvent} from '../communities';
import {CLAIM_BLOCK_METERS,INCENTIVE_LIMITS,type FrontierClaim} from './incentivesState';

export const CLAIM_RULES={reviewSeconds:10,frontierMeters:180,firstBonus:.2,holdStrength:.75,thinStrength:.5,thinGraceSeconds:300,
 buffer:-.25,bufferCap:-.5,pressedBait:.2,tollSeconds:120,tollWood:3,tollReserve:40,trafficMeters:60,blockMeters:CLAIM_BLOCK_METERS} as const;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const nameOf=(g:Game,team:number)=>g.tribe(team)?.name??`society ${team}`;
const placeName=(g:Game,b:Building)=>b.type==='townhall'?g.state.communities?.find(c=>c.hall===b.id)?.name??'your hall':'your frontier post';

/** Whether a pact lets us toll the rival's traffic: an active alliance pact, transit agreement or compact, or an ally. */
export function tollAllowed(g:Game,rival:number):boolean{
 const t=g.tribe(rival);if(!t||t.hostile)return false;
 return !!activePact(g,0,rival)||!!findAgreement(g,0,rival)||(t.compactUntil??0)>g.state.time||!!t.ally;
}
/** The rival's worn traffic passes the claim (a route corridor it uses runs within trafficMeters). */
export function rivalTrafficPasses(g:Game,rival:number,p:{x:number;z:number}):boolean{
 for(const c of routeCorridors(g)){if(!(c.byTeam[String(rival)]>0))continue;
  const dx=c.bx-c.ax,dz=c.bz-c.az,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((p.x-c.ax)*dx+(p.z-c.az)*dz)/l2));
  if(Math.hypot(p.x-(c.ax+dx*t),p.z-(c.az+dz*t))<=CLAIM_RULES.trafficMeters)return true;}
 return false;
}
/** Pure: claim strength with the first-claimer bonus, and whether it holds or is thin. */
export function claimStanding(baseStrength:number,first:boolean){
 const strength=Math.min(1,Math.max(0,baseStrength)+(first?CLAIM_RULES.firstBonus:0));
 return{strength:Math.round(strength*1000)/1000,holds:strength>=CLAIM_RULES.holdStrength,thin:strength<CLAIM_RULES.thinStrength};
}

/** Recomputes every claim (adds new ones, drops gone ones), applies the thin-claim cost and collects tolls. */
export function reviewClaims(g:Game){
 const st=g.state.settlements;if(!st)return;
 const now=g.state.time,old=st.claims??[],out:FrontierClaim[]=[];
 const seen=(g.state.observedSettlements??[]).filter(o=>o.observer===0&&o.owner!==0&&o.owner!==3&&o.active&&g.tribe(o.owner)?.alive!==false);
 const sites=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&g.finished(b)&&(b.type==='townhall'||b.type==='cornerstone')).sort((a,b)=>a.id-b.id);
 for(const b of sites){
  if(out.length>=INCENTIVE_LIMITS.claims)break;
  let near:typeof seen[number]|undefined,nd=Infinity;for(const o of seen){const d=dist(o,b);if(d<nd||(d===nd&&near&&o.owner<near.owner)){near=o;nd=d;}}
  if(!near||nd>=CLAIM_RULES.frontierMeters)continue;
  const fs=frontierStatus(g,b),prev=old.find(c=>c.site===b.id&&c.rival===near!.owner);
  const first=prev?prev.first:b.id<near.siteId;
  const s=claimStanding(fs.strength,first);
  const c:FrontierClaim={site:b.id,kind:b.type==='townhall'?'hall':'post',rival:near.owner,x:b.x,z:b.z,since:prev?.since??now,strength:s.strength,guards:fs.guards,needed:fs.needed,first,holds:false};
  for(const k of ['thinSince','pressedAt','heldAt','toll','tollAt'] as const)if(prev?.[k]!==undefined)c[k]=prev[k] as number;
  if(s.thin){c.thinSince??=now;}else{delete c.thinSince;if(c.pressedAt!==undefined&&s.holds){delete c.pressedAt;lifeEvent(g,0,`${placeName(g,b)} is garrisoned again; the claim against the ${nameOf(g,near.owner)} holds`,b.x,b.z);}}
  const pressed=c.thinSince!==undefined&&now-c.thinSince>=CLAIM_RULES.thinGraceSeconds;
  if(pressed&&c.pressedAt===undefined){
   c.pressedAt=now;
   const text=`The ${nameOf(g,near.owner)} press on your thin claim at ${placeName(g,b)}: ${fs.guards} of ${fs.needed} guards. Until it is garrisoned they may settle beside it, it shields nothing, and raiders see an easy mark.`;
   if(!fileReport(g,{scope:b.type==='townhall'?{kind:'village',hallId:b.id}:{kind:'realm'},severity:'alarm',cause:'settlements:thinClaim',text,jump:{x:b.x,z:b.z}}))g.banner(text,5);
  }
  c.holds=s.holds&&c.pressedAt===undefined;
  if(c.holds&&c.heldAt===undefined){c.heldAt=now;lifeEvent(g,0,`${placeName(g,b)} holds its claim against the ${nameOf(g,near.owner)}: they cannot settle within ${CLAIM_RULES.blockMeters} m and raids must pass it`,b.x,b.z);}
  if(c.holds&&(c.tollAt===undefined||now-c.tollAt>=CLAIM_RULES.tollSeconds)&&tollAllowed(g,near.owner)&&rivalTrafficPasses(g,near.owner,b)){
   const r=g.tribe(near.owner),n=Math.min(CLAIM_RULES.tollWood,Math.max(0,Math.floor((r.wood||0)-CLAIM_RULES.tollReserve)));
   if(n>0){r.wood-=n;g.tribe(0).wood+=n;c.toll=(c.toll??0)+n;}c.tollAt=now;
  }
  out.push(c);
 }
 if(out.length)st.claims=out;else delete st.claims;
}
/** Invasion appetite of `from` against the player: holding claims facing it make us a harder target; pressed thin claims an easier one. */
export function claimInvasionModifier(g:Game,from:number,to:number):number{
 const cs=g.state.settlements?.claims;if(to!==0||!cs)return 0;
 let held=0,pressed=0;for(const c of cs){if(c.rival!==from)continue;if(c.holds)held++;else if(c.pressedAt!==undefined)pressed++;}
 return Math.max(CLAIM_RULES.bufferCap,CLAIM_RULES.buffer*held)+(pressed?CLAIM_RULES.pressedBait:0);
}
/** What a claim at a spot beside `rival` would give, for the founding card. */
export function claimStakes(g:Game,rival:number|null):string[]{
 if(rival===null)return[];
 const name=nameOf(g,rival),out=[`Held first and garrisoned, the claim keeps the ${name} from settling within ${CLAIM_RULES.blockMeters} m`,
  `Each held claim makes the ${name} less eager to raid you`];
 out.push(tollAllowed(g,rival)?`Your pact lets the claim toll the ${name}'s traffic past it (${CLAIM_RULES.tollWood} wood every ${CLAIM_RULES.tollSeconds} s)`:`With a pact, the claim would toll the ${name}'s traffic`);
 out.push(`Left thin for ${CLAIM_RULES.thinGraceSeconds} s, the claim is pressed: the protections lapse and raiders see an easy mark`);
 return out;
}
let registered=false;
/** Registers the invasion modifier (called from the incentives tick: registering at module load trips the sim.ts import cycle). Idempotent. */
export function ensureClaimModifier(){if(!registered){registered=true;registerInvasionModifier(claimInvasionModifier);}}
