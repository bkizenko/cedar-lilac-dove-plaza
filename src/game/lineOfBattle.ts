import type {Game} from './sim';
import type {Unit} from './types';
import {formationOf,unitCombatRole} from './combatDoctrine';
import {isLeaving} from './battleState';
import {eachNear} from './strike';
import {fighter} from './battle';

/** Several companies told to attack: each keeps its own front and goes for whoever stands opposite, side by side, the horse round the open end. The same for every people. */
export const FRONT_RULES={sight:70,/** a company past the end of their line comes in on that end */over:4,/** horse rides so far outside their line, and so far behind its front */outside:7,behind:5,/** bodies farther apart than this do not fight in one line */apart:75} as const;
type P={x:number;z:number};
const mean=(l:readonly P[]):P=>{let x=0,z=0;for(const p of l){x+=p.x;z+=p.z;}return{x:x/(l.length||1),z:z/(l.length||1)};};
export function opposite(g:Game,bodies:readonly (readonly Unit[])[],target:P):P[]{
 const all=bodies.flat(),us=mean(all),d=Math.hypot(target.x-us.x,target.z-us.z);if(!all.length||d<6)return bodies.map(()=>target);
 const fx=(target.x-us.x)/d,fz=(target.z-us.z)/d,side=(p:P)=>(p.x-target.x)*-fz+(p.z-target.z)*fx,foes:number[]=[];
 eachNear(g,target.x,target.z,FRONT_RULES.sight,o=>{if(o.team!==all[0].team&&fighter(o)&&!isLeaving(o)&&g.isFoe(all[0].team,o.team)&&(all[0].team!==0||g.visibleAt(o.x,o.z)))foes.push(side(o));});
 if(!foes.length)return bodies.map(()=>target);
 foes.sort((a,b)=>a-b);const lo=foes[Math.floor(foes.length*.06)],hi=foes[Math.ceil(foes.length*.94)-1];
 return bodies.map(b=>{
  const c=mean(b),at=side(c);if(Math.abs(at-side(us))>FRONT_RULES.apart)return target;
  const horse=b.filter(u=>unitCombatRole(u)==='mounted').length*2>b.length;
  // Where the ends of the two lines meet, no company aims past the last of theirs.
  const s=horse?(at>=(lo+hi)/2?Math.max(at*.5+hi*.5,hi+FRONT_RULES.outside):Math.min(at*.5+lo*.5,lo-FRONT_RULES.outside)):Math.max(lo+FRONT_RULES.over,Math.min(hi-FRONT_RULES.over,at)),on=horse?FRONT_RULES.behind:0;
  const p={x:target.x-fz*s+fx*on,z:target.z+fx*s+fz*on};return g.walkable(p.x,p.z)?p:target;
 });
}
/** The companies among these people; whoever is in none counts as one more. */
export function companiesOf(g:Game,list:readonly Unit[]):Unit[][]{const m=new Map<number,Unit[]>();for(const u of list){const k=formationOf(g,u)?.id??-1,l=m.get(k);if(l)l.push(u);else m.set(k,[u]);}return [...m.values()];}
