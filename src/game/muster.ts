import type {Game} from './sim';
import type {Unit} from './types';
import {strength} from './battle';
import {isLeaving} from './battleState';
import {combatLevel} from './warfare';
import {isDependent} from './settlement';
import {DEFENSE_RULES,protectedDefenseDuty,threatens,villageCenters} from './defense';

/** The automatic alarm calls as many as the danger needs and leaves the rest at their work, for every people alike.
 * Trained and armed people come first, then the nearest hands that feed nobody. If the fight goes badly, more are called.
 * The player's horn does not pass through here: that calls everyone. */
export const MUSTER_RULES={/** our strength against theirs */strength:1.5,/** and never more heads than this for each of theirs, while it goes well */heads:2,least:4,
 badly:1.6,desperate:2.4,bandMetres:40,callMetres:90,/** those not called still answer an enemy this near */reachMetres:10,/** and people already under arms one this near */armedMetres:16,/** soldiers sent for each enemy */soldiers:2.5,reviewSeconds:.5,levelWorth:.1} as const;
const R=MUSTER_RULES;
/** What a person counts for in a fight: body, weapon, health and practice. */
export const fightingWorth=(u:Unit)=>strength(u.reserve?{...u,...u.reserve}:u)*(1+R.levelWorth*combatLevel(u));
type Band={foes:Set<number>;called:Set<number>;peak:number;/** called and since struck down, badly hurt or broken */spent:Set<number>};
type Muster={at:number;bands:Band[]};
const musters=new WeakMap<Game,Map<number,Muster>>();
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const soldier=(u:Unit)=>!!u.militia||!!u.reserve||u.type!=='worker';

function review(g:Game,team:number,old?:Muster):Muster{
 const now=g.state.time,centres=villageCenters(g,team),ours=g.state.units.filter(u=>u.team===team&&!u.prisoner&&!u.boat),live=ours.filter(u=>u.hp>0);
 const foes=g.state.units.filter(e=>e.hp>0&&e.team!==team&&!e.prisoner&&!e.shelterId&&e.boat?.phase!=='aboard'&&g.isFoe(team,e.team)&&!isLeaving(e)&&(team!==0||g.visibleAt(e.x,e.z))&&
  (centres.some(c=>dist(c,e)<=R.callMetres&&threatens(g,e,team,c))||live.some(u=>dist(u,e)<40&&threatens(g,e,team,u))));
 const byId=new Map(ours.map(u=>[u.id,u])),bands:Band[]=[],taken=new Set<number>(),left=new Set(foes);
 for(const first of foes){
  if(!left.delete(first))continue;const band=[first];
  for(let i=0;i<band.length;i++)for(const e of left)if(dist(e,band[i])<=R.bandMetres){left.delete(e);band.push(e);}
  const ids=new Set(band.map(e=>e.id)),was=old?.bands.filter(b=>[...b.foes].some(id=>ids.has(id)))??[],before=new Set(was.flatMap(b=>[...b.called]));
  const threat=band.reduce((n,e)=>n+fightingWorth(e),0),peak=Math.max(band.length,...was.map(b=>b.peak));
  const spent=new Set(was.flatMap(b=>[...b.spent]));for(const id of before){const u=byId.get(id);if(!u||u.hp<u.maxHp*DEFENSE_RULES.healthyFraction||u.rout)spent.add(id);}
  // Badly means more of ours out of the fight than of theirs.
  const worse=(spent.size-(peak-band.length))/peak,press=worse>.7?R.desperate:worse>.3?R.badly:1;
  const near=(u:Unit)=>band.reduce((n,e)=>Math.min(n,dist(u,e)),Infinity);
  const pool=live.filter(u=>!taken.has(u.id)&&!isDependent(g,u)&&u.hp>=u.maxHp*DEFENSE_RULES.healthyFraction&&!isLeaving(u)&&!protectedDefenseDuty(g,u)).map(u=>({u,d:near(u),w:fightingWorth(u)})).filter(p=>p.d<=R.callMetres||centres.some(c=>dist(c,p.u)<=DEFENSE_RULES.localMobilizationMetres));
  const job=(u:Unit)=>u.emergency?u.emergency.job:u.job,score=(p:{u:Unit;d:number;w:number})=>(soldier(p.u)?200:0)+(before.has(p.u.id)?60:0)+p.w*25-p.d-(job(p.u)==='food'?20:p.u.buildOrder?10:0);
  pool.sort((a,b)=>score(b)-score(a)||a.u.id-b.u.id);
  const called=new Set<number>(),most=Math.max(R.least,Math.ceil(band.length*R.heads*press));let sum=0;
  for(const p of pool){if(called.size>=R.least&&(sum>=threat*R.strength*press||called.size>=most))break;
   if(called.size&&!g.workBoard.connected(g,p.u.x,p.u.z,first.x,first.z))continue;called.add(p.u.id);taken.add(p.u.id);sum+=p.w;}
  bands.push({foes:ids,called,peak,spent});
 }
 return {at:now,bands};
}
/** How many people under arms stand nearer to the enemy than this one. */
const nearerArmed=(g:Game,u:Unit,foes:readonly Unit[])=>{const d=(p:Unit)=>foes.reduce((n,e)=>Math.min(n,dist(p,e)),Infinity),mine=d(u);let n=0;for(const p of g.state.units)if(p!==u&&p.team===u.team&&p.hp>0&&!p.prisoner&&!p.boat&&(p.militia||p.type!=='worker')){const q=d(p);if(q<mine||q===mine&&p.id<u.id)n++;}return n;};
/** Is this person wanted against these enemies, or may they keep to their work? */
export function calledToFight(g:Game,u:Unit,foes:readonly Unit[]):boolean{
 if(!foes.length||u.standingGuard)return true;
 // Soldiers too: as many as it takes. The rest hold their places unless the enemy comes to them.
 if((u.type!=='worker'||u.militia)&&(!!u.emergency||foes.some(e=>e.target===u||dist(u,e)<=R.armedMetres)||nearerArmed(g,u,foes)<Math.max(4,Math.ceil(foes.length*R.soldiers))))return true;
 let teams=musters.get(g);if(!teams)musters.set(g,teams=new Map());
 let m=teams.get(u.team);const now=g.state.time;if(!m||now<m.at||now-m.at>=R.reviewSeconds)teams.set(u.team,m=review(g,u.team,m&&now>=m.at&&now-m.at<20?m:undefined));
 // Enemies in no band are leaving, or no threat to a village at work.
 return m.bands.some(b=>b.called.has(u.id)&&foes.some(e=>b.foes.has(e.id)));
}
/** Those left at work look to themselves only: an enemy upon them, or striking them. */
export const uponMe=(u:Unit,e:Unit)=>e.target===u||dist(u,e)<=R.reachMetres;
