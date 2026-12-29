/** Engines eat. A fighting ship burns coal or motor fuel from her people's stores for every stretch she goes; with none left she crawls. Trade steamers pay by the voyage (tradeByWater.ts). */
import type {Game} from '../sim';
import type {Riverboat} from '../boats';
import {planTemplate} from '../ships/sections';
import {boatClass} from '../boatClasses';
import {smokeAt} from '../arms/gunfire';
import {registerTickHook} from '../extensions';
export const BUNKERS={/** metres for which `fuel` of the plan lasts */metres:600,every:1,/** pace on an empty bunker */crawl:.22} as const;
type Fed=Riverboat&{/** metres still paid for */steam?:number;dry?:1};
const last=new WeakMap<Game,{at:number;was:Map<number,{x:number;z:number}>}>();
export const fuelKind=(b:Riverboat)=>planTemplate(b.planId??'')?.burns??'coal';
/** 1, or a crawl for a ship whose fires are out. */
export const enginePace=(b:Riverboat)=>(b as Fed).dry?BUNKERS.crawl:1;
/** What is missing to send her out, in words, or null. */
export function bunkerIssue(g:Game,b:Riverboat):string|null{
 const p=planTemplate(b.planId??'');if(!p?.war||!p.fuel||b.team===3)return null;const kind=fuelKind(b),have=(g.tribe(b.team).items as Record<string,number>|undefined)?.[kind]??0;
 return have>=p.fuel||((b as Fed).steam??0)>BUNKERS.metres*.5?null:`Needs ${p.fuel} ${kind==='coal'?'coal':kind==='fuelRod'?'fuel rods':'motor fuel'}`;
}
registerTickHook('sea:bunkers',g=>{
 const boats=g.state.boats;if(!boats?.length)return;let m=last.get(g);const now=g.state.time;if(!m||now<m.at)last.set(g,m={at:now-BUNKERS.every,was:new Map()});if(now-m.at<BUNKERS.every)return;m.at=now;
 for(const b of boats as Fed[]){const p=planTemplate(b.planId??'');if(!p?.fuel||b.hp<=0)continue;
  const w=m.was.get(b.id),d=w?Math.min(60,Math.hypot(b.x-w.x,b.z-w.z)):0;m.was.set(b.id,{x:b.x,z:b.z});if(b.captain===undefined)continue;
  // a plume over every steamer, thick from coal, thin from oil; a submarine shows none
  if(d>.05&&p.medium==='water'&&p.burns!=='fuelRod'&&!b.dry&&(b.team===0||g.visibleAt(b.x,b.z)))smokeAt(g,b.x,b.y+boatClass(b).length*.28,b.z,b.facing+Math.PI,p.burns?1.1:2,p.burns?4:8);
  if(!p.war||b.team===3)continue;
  if(d>.05)b.steam=Math.max(0,(b.steam??0)-d);if((b.steam??0)>0){delete b.dry;continue;}
  const it=g.tribe(b.team).items as Record<string,number>|undefined,kind=fuelKind(b);
  if(it&&(it[kind]??0)>=1){const n=Math.min(p.fuel,Math.floor(it[kind]));it[kind]-=n;b.steam=BUNKERS.metres*n/p.fuel;delete b.dry;}
  else if(!b.dry){b.dry=1;if(b.team===0)g.banner(`${p.name}: out of ${kind==='coal'?'coal':'fuel'}`,5);}
 }
 if(m.was.size>400)m.was.clear();
});
