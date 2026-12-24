import type {Game} from './sim';
import type {Building,Projectile,Unit} from './types';
import {hash32} from './skills';
import {armsLevel} from './armsSkill';
import {unitCombatRole} from './combatDoctrine';
import {eachNear} from './strike';
import {isRunning} from './running';

/** An arrow goes where it was sent, near or not so near. Close by nearly everyone hits; far off it takes years. No wind is reckoned. */
export const ARCHERY_RULES={
 /** share that hits with the foe right before you: a beginner, and what a master adds */close:.9,closeSkill:.08,
 /** metres at which half of those still hit: a beginner, and what a master adds */half:14,halfSkill:15,
 /** how much farther each weapon shoots straight */steady:{archer:1,ranger:1.15,arquebusier:.8,rifleman:2,fieldGun:2.4} as Record<string,number>,towerSteady:1.25,towerHand:.35,
 /** a foe at a run, or a rider at speed, is harder to hit */running:.75,riding:.7,
 /** how wide a miss falls, for each metre flown */spread:.09,/** a stray arrow strikes a foe standing this near where it falls */strayMeters:.75,
} as const;
const R=ARCHERY_RULES;
const steadyOf=(from:Unit|Building)=>from.kind==='building'?R.towerSteady:R.steady[from.type]??1;
/** 0..1 that this shot goes home. */
export function hitChance(from:Unit|Building,to:Unit|Building,distance:number):number{
 if(to.kind==='building')return 1;
 const skill=from.kind==='building'?R.towerHand:armsLevel(from,'bow'),half=(R.half+R.halfSkill*skill)*steadyOf(from);
 const moving=isRunning(to)?unitCombatRole(to)==='mounted'?R.riding:R.running:1;
 return Math.min(1,(R.close+R.closeSkill*skill)/(1+(Math.max(0,distance)/half)**2)*moving);
}
let shots=0;
const roll=(g:Game,from:Unit|Building,n:number)=>hash32(g.state.seed|0,from.id*31+n,Math.round(g.state.time*50))/4294967296;
/** Undefined when the shot is true, else where it falls. */
export function strayPoint(g:Game,from:Unit|Building,to:Unit|Building):{x:number;z:number}|undefined{
 const d=Math.hypot(to.x-from.x,to.z-from.z),n=shots=(shots+1)%997;
 if(roll(g,from,n)<hitChance(from,to,d))return undefined;
 const off=to.r!==undefined&&to.kind==='unit'?to.r+.5:.8,a=roll(g,from,n+1000)*Math.PI*2,r=off+R.spread*d*(.4+roll(g,from,n+2000));
 return {x:to.x+Math.cos(a)*r,z:to.z+Math.sin(a)*r};
}
/** Whoever of the other side stands where a stray arrow comes down. */
export function strayHits(g:Game,p:Projectile):Unit|undefined{
 let best:Unit|undefined,near=Infinity;
 eachNear(g,p.tx,p.tz,R.strayMeters+.6,(u,d)=>{if(d<near&&d<=R.strayMeters+u.r*.5&&u.team!==p.team&&!u.prisoner&&!u.shelterId&&g.isFoe(p.team,u.team)&&(u.militia||u.type!=='worker'||u.order==='attack')){near=d;best=u;}});
 return best;
}
