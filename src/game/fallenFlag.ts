import type {Game} from './sim';
import type {Unit} from './types';
import {commandersState,refreshCommanders,type Commander} from './commanders';
import {nerveOf,setNerve} from './battle';
import {isRouted} from './battleState';
/** The flag of a company lies where its bearer fell. One of theirs who raises it leads the company on; an enemy who takes it breaks their hearts. */
export const FLAG={seconds:150,hear:45,lift:.35,shame:.4} as const;
const near=(a:{x:number;z:number},x:number,z:number,r:number)=>Math.hypot(a.x-x,a.z-z)<=r;
export function fallenFlag(g:Game,x:number,z:number,r:number):Commander|undefined{
 return commandersState(g)?.roster.find(c=>c.status==='fallen'&&c.kind==='army'&&c.replacedBy===undefined&&!c.flagGone&&c.lastSeen&&g.state.time-(c.fellAt??-1e9)<FLAG.seconds&&near(c.lastSeen,x,z,r));
}
export function raiseFlag(g:Game,u:Unit,id:number):string|null{
 const c=commandersState(g)?.roster.find(c=>c.id===id);if(!c||c.status!=='fallen'||c.flagGone||c.replacedBy!==undefined)return null;
 const men=g.state.units.filter(o=>o.team===c.team&&o.hp>0&&!o.prisoner&&near(o,u.x,u.z,FLAG.hear));
 if(c.team===u.team){
  const ids=new Set(c.orphans??[]);c.status='serving';c.unitId=u.id;c.name=u.name||c.name;c.memberIds=g.state.units.filter(o=>ids.has(o.id)&&o!==u&&o.hp>0&&o.team===u.team&&!o.prisoner).map(o=>o.id);delete c.orphans;delete c.fellAt;c.lastSeen={x:u.x,z:u.z};
  for(const o of men)if(!isRouted(o))setNerve(o,Math.min(1,nerveOf(o)+FLAG.lift));refreshCommanders(g);return 'The flag flies again. They follow you';
 }
 c.flagGone=true;for(const o of men)if(!isRouted(o))setNerve(o,Math.max(0,nerveOf(o)-FLAG.shame));return `You took the flag of ${g.tribe(c.team)?.name??'the enemy'}`;
}
