/** One ship leads each fleet and wears the great flag. Her people load faster and so do the ships near her; when she is lost, the fleet falters for a while.
 * The commander's ship leads if he is aboard one; else the strongest. The same for every people. */
import type {Game} from '../sim';
import type {Riverboat} from '../boats';
import type {Unit} from '../types';
import {boatClass} from '../boatClasses';
import {planTemplate} from '../ships/sections';
export const FLAGSHIP={/** ships that make a fleet */fleet:2,near:70,/** loading time near her, and after her loss */load:.88,falter:1.3,falterSeconds:40,/** how much sooner a crew gives up after her loss */heart:.72}as const;
type Mem={state:object;by:Map<number,{id:number;hp:number}>;lost:Map<number,number>};
const mems=new WeakMap<Game,Mem>();
const mem=(g:Game)=>{let m=mems.get(g);if(!m||m.state!==g.state)mems.set(g,m={state:g.state,by:new Map(),lost:new Map()});return m;};
const war=(b:Riverboat)=>!!planTemplate(b.planId??'')?.war;
/** Chosen anew only when she is lost or taken, or the commander goes aboard another. */
export function tickFlagships(g:Game,crew:ReadonlyMap<number,readonly Unit[]>){
 const m=mem(g),fleets=new Map<number,Riverboat[]>();for(const b of g.state.boats??[])if(b.hp>0&&crew.has(b.id)&&war(b)){const l=fleets.get(b.team);if(l)l.push(b);else fleets.set(b.team,[b]);}
 for(const [team,f] of [...m.by]){const b=(g.state.boats??[]).find(o=>o.id===f.id);if(b&&b.hp>0&&b.team===team&&crew.has(b.id))continue;m.by.delete(team);
  // she went down, was taken or lies there without a soul aboard: tied up at home is no loss
  const sunk=!b||b.hp<=0||b.team!==team;if(!sunk||!fleets.has(team)&&team!==0)continue;m.lost.set(team,g.state.time);if(team===0)g.banner('Our flagship is lost. The fleet falters',6);else if([...crew].some(([id])=>(g.state.boats??[]).some(o=>o.id===id&&o.team===0)))g.banner('Their flagship is lost. Their fleet falters',6);}
 const cmd=(g.state as {commanders?:{roster:{kind:string;status:string;team:number;unitId:number}[]}}).commanders?.roster??[];
 for(const [team,l] of fleets){if(l.length<FLAGSHIP.fleet){if(l.length===1&&m.by.get(team)?.id!==l[0].id)m.by.delete(team);continue;}
  const led=cmd.filter(c=>c.team===team&&c.kind==='fleet'&&c.status==='serving'),his=l.find(b=>crew.get(b.id)!.some(u=>u.type==='leader'||led.some(c=>c.unitId===u.id)));
  if(his)m.by.set(team,{id:his.id,hp:his.hp});else if(!m.by.has(team)&&!faltering(g,team)){const b=[...l].sort((p,q)=>boatClass(q).maxHp-boatClass(p).maxHp||p.id-q.id)[0];m.by.set(team,{id:b.id,hp:b.hp});}}
}
export const isFlagship=(g:Game,b:{id:number;team:number})=>mem(g).by.get(b.team)?.id===b.id;
export const flagshipOf=(g:Game,team:number)=>{const f=mem(g).by.get(team);return f&&(g.state.boats??[]).find(b=>b.id===f.id);};
export const faltering=(g:Game,team:number)=>{const t=mem(g).lost.get(team);return t!==undefined&&g.state.time-t<FLAGSHIP.falterSeconds;};
/** Seconds between shots, as a share of the usual. */
export function loading(g:Game,b:Riverboat){if(faltering(g,b.team))return FLAGSHIP.falter;const f=flagshipOf(g,b.team);return f&&Math.hypot(f.x-b.x,f.z-b.z)<=FLAGSHIP.near?FLAGSHIP.load:1;}
