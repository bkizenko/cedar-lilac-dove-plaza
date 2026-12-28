import type {Game} from './sim';
import type {Building,Unit} from './types';
import {raidWarOn,raidWarAblaze} from './raidWar';
import {flammability} from './forces/fire';
import {kindle,KINDLE_WORDS,willNotBurn} from './forces/kindling';
import {FORCES} from './forces/rules';
import {eachNear,moments} from './strike';
import {isLeaving} from './battleState';

/** A raid is not a parade. Inside the village a destroying band splits up: some run from roof to roof with torches, riders sweep through
 * and out again, the rest fight whoever comes. Nothing here draws random numbers. */
export const CHAOS_RULES={/** a torch is thrown onto the thatch; metres from the mark at which the band breaks up */insideMeters:75,torchReach:5,torchSeconds:1.2,/** roofs one torch-bearer lights */roofs:2,/** a band sets fire to this share of the village at most, and to two roofs at least: a raid hurts a village, it does not end it */burnShare:.12,searchMeters:60,/** each defender beside a roof makes it look this much further */crowdedRoof:4,
 /** a torch-bearer this close to an armed foe drops it and fights */pressedMeters:3,dashMeters:30,grabMeters:25,/** a rider rides on this far after a blow */rideOut:20,rideOutSeconds:4,riderSight:45} as const;
const R=CHAOS_RULES;
type Mind={roof?:Building;lit:number;at:number;out?:{x:number;z:number;until:number};struckAt:number};
const minds=new WeakMap<Unit,Mind>();
const mind=(u:Unit)=>{let m=minds.get(u);if(!m)minds.set(u,m={lit:0,at:0,struckAt:-1e9});return m;};
const destroying=(u:Unit)=>{const i=u.seaRaid?.plan?.intent;return u.conflictIntent!=='occupy'&&(i==='destructive'||i==='annihilation');};
export const carriesTorch=(u:Unit)=>destroying(u)&&u.type!=='cavalry'&&u.type!=='archer'&&u.id%2===0;
const steerTo=(g:Game,u:Unit,x:number,z:number,dt:number,why:string)=>{u.target=null;u.order='move';u.tx=x;u.tz=z;u.workReason=why;g.steer(u,dt);return true;};

function torchAI(g:Game,u:Unit,dt:number):boolean{
 const m=mind(u);if(!raidWarOn(g)||m.lit>=R.roofs||(g.state.forces?.wet??0)>=FORCES.fireGrid.torchWetFrom)return false;
 // Fire spreads by itself: enough is enough, except for those who came to wipe the village out.
 if(u.seaRaid?.plan?.intent!=='annihilation'){let lit=0,homes=0;for(const o of g.state.units)if(o.team===u.team&&o.seaRaid)lit+=minds.get(o)?.lit??0;for(const b of g.state.buildings)if(b.hp>0&&g.isFoe(u.team,b.team)&&Math.hypot(b.x-u.seaRaid!.goalX,b.z-u.seaRaid!.goalZ)<R.insideMeters)homes++;if(lit>=Math.max(2,Math.ceil(homes*R.burnShare)))return false;}
 let pressed=false;eachNear(g,u.x,u.z,R.pressedMeters,o=>{if(o.team!==u.team&&!o.prisoner&&o.type!=='leader'&&(o.militia||o.type!=='worker'||o.target===u)&&g.isFoe(u.team,o.team)&&!isLeaving(o))pressed=true;});

 if(m.roof&&(m.roof.hp<=0||raidWarAblaze(g,m.roof)||u.stuckT>5)){m.roof=undefined;m.at=0;}
 if(!m.roof){
  const taken=new Set<Building>();for(const o of g.state.units)if(o!==u&&o.team===u.team&&o.hp>0){const b=minds.get(o)?.roof;if(b)taken.add(b);}
  let low=Infinity;for(const b of g.state.buildings){if(b.hp<=0||taken.has(b)||!g.isFoe(u.team,b.team)||!g.finished(b)||flammability(b)<=0||raidWarAblaze(g,b))continue;let d=Math.hypot(b.x-u.x,b.z-u.z);if(d>=R.searchMeters||d>=low)continue;eachNear(g,b.x,b.z,9,o=>{if(o.team!==u.team&&g.isFoe(u.team,o.team))d+=R.crowdedRoof;});if(d<low&&g.interactionSpot(u,b)){low=d;m.roof=b;}}
  if(!m.roof)return false;m.at=0;u.stuckT=0;
 }
 const b=m.roof,gap=g.attackDistance(u,b);
 // Pressed far from the roof they must fight; close to it they get the throw in first.
 if(pressed&&gap>R.dashMeters)return false;
 if(gap>u.r+R.torchReach&&!g.buildingWorkReached(u,b)){const spot=g.interactionSpot(u,b);if(!spot){m.roof=undefined;return false;}return steerTo(g,u,spot.x,spot.z,dt,'Running with a torch');}
 u.target=null;u.order='hold';u.facing=Math.atan2(b.x-u.x,b.z-u.z);u.workReason=KINDLE_WORDS;m.at+=dt;
 if(willNotBurn(g,b)){m.lit=R.roofs;m.roof=undefined;m.at=0;}else if(kindle(g,u.id,b,dt)){m.lit++;m.roof=undefined;m.at=0;}
 return true;
}
function riderAI(g:Game,u:Unit,dt:number):boolean{
 const m=mind(u),t=g.state.time,blow=moments.get(u)?.blowAt??-1e9;
 if(m.out){if(t<m.out.until&&Math.hypot(u.x-m.out.x,u.z-m.out.z)>3&&u.stuckT<1)return steerTo(g,u,m.out.x,m.out.z,dt,'Riding through');m.out=undefined;u.stuckT=0;}
 if(blow>m.struckAt&&t-blow<1.5){
  // One blow, then on through the crowd and round again, before the spears close in.
  m.struckAt=blow;for(const turn of [0,.5,-.5,1,-1,1.6,-1.6]){const a=u.facing+turn,x=u.x+Math.sin(a)*R.rideOut,z=u.z+Math.cos(a)*R.rideOut;
   if(g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z)){m.out={x,z,until:t+R.rideOutSeconds};return steerTo(g,u,x,z,dt,'Riding through');}}
 }
 // Riders pick those who cannot stop a horse: bowmen, people without weapons, people already running. They go round spears.
 let mark:Unit|undefined,best=Infinity;
 eachNear(g,u.x,u.z,R.riderSight,(o,d)=>{if(o.team===u.team||o.prisoner||o.shelterId||!g.isFoe(u.team,o.team)||o.maturesAt!==undefined&&o.maturesAt>t)return;
  let score=d;if(['spearman','hoplite','pikeman'].includes(o.type))score+=30;else if(isLeaving(o))score-=12;else if(o.type==='archer')score-=10;if(score<best){best=score;mark=o;}});
 if(!mark)return false;
 u.target=mark;u.order='attack';u.tx=mark.x;u.tz=mark.z;u.workReason='Riding them down';g.combatAI(u,dt);return true;
}
/** Riders keep moving and torch-bearers near a roof throw first: neither stops to trade blows with whoever hit them. */
export function tooBusyToAnswer(g:Game,u:Unit){
 const raid=u.seaRaid;
 // Thieves came for goods: close to a store they grab and run, whoever is hitting them.
 if(raid?.phase==='raid'&&raid.plan?.intent==='loot'&&u.hp>u.maxHp*.4&&g.state.buildings.some(b=>b.id===raid.plan!.targetId&&b.hp>0&&g.attackDistance(u,b)<=R.grabMeters))return true;
 if(!raid||raid.phase!=='raid'||!destroying(u)||Math.hypot(u.x-raid.goalX,u.z-raid.goalZ)>R.insideMeters)return false;
 if(u.type==='cavalry')return true;const m=minds.get(u);return !!m?.roof&&m.roof.hp>0&&g.attackDistance(u,m.roof)<=R.dashMeters&&u.hp>u.maxHp*.35;
}
export function raidChaosAI(g:Game,u:Unit,dt:number):boolean{
 const raid=u.seaRaid;if(!raid||raid.phase!=='raid'||!destroying(u)||Math.hypot(u.x-raid.goalX,u.z-raid.goalZ)>R.insideMeters)return false;
 return u.type==='cavalry'?riderAI(g,u,dt):carriesTorch(u)&&torchAI(g,u,dt);
}
