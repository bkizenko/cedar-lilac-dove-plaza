import type {Game} from '../sim';
import {METHOD_DEFS} from './defs';
import {ensureMethodRecord,ensureTeam,methodInWorld,methodWorking,methodsOn,pushProvenance,stageWorks,teamTracked} from './state';
/** Everything up to an age, as a people knows it that has lived there for generations. */
export function handDown(g:Game,team:number,age:number){
 ensureTeam(g,team);
 for(const d of METHOD_DEFS){if(!d.parents.length||d.eraHint>age||!methodInWorld(g,d.id))continue;const m=ensureMethodRecord(g,team,d.id);if(!m||stageWorks(m.stage))continue;m.stage='working';m.insight=1;m.ceiling=1;m.workingAt=g.state.time;pushProvenance(m,{kind:'unrecorded',at:g.state.time,summary:'Handed down from their forebears',method:d.id});}
}
/** What people of that age wear. Skins and bare backs are for those who came by foot from nowhere. */
export function clothe(g:Game,team:number,age:number){
 const t=g.tribe(team);let n=0;
 for(const u of g.state.units)if(u.team===team&&u.hp>0){n++;if(!u.garment||u.garment.item==='skinClothes')u.garment={item:age<2&&u.id%2?'leatherClothes':'lightClothes',condition:.7+((u.id*37)%28)/100};}
 const items=t.items??={};items.woolCoat=Math.max(items.woolCoat??0,Math.ceil(n*.4));
}
/** Who enters an age by doing knows at least three of its crafts (ages.ts). Before 28 December 2026 worlds that began in a later age gave their peoples none of them:
 *  such a people lacks them for age after age, which nobody can who has walked the way. It is given what it should have had. */
const mended=new WeakSet<object>();
export function mendLateStart(g:Game):number{
 if(mended.has(g.state)||!methodsOn(g))return 0;mended.add(g.state);let n=0;
 for(const t of g.state.tribes){if(!t.alive||t.id===3||t.age<1||!teamTracked(g,t.id))continue;let short=0;
  for(let a=1;a<=t.age;a++){const own=METHOD_DEFS.filter(d=>d.eraHint===a&&!d.anyAge&&d.parents.length>0&&methodInWorld(g,d.id));if(own.filter(d=>methodWorking(g,t.id,d.id)).length<Math.min(3,own.length))short++;}
  if(short>=3){handDown(g,t.id,t.age);n++;}
  const own=g.state.units.filter(u=>u.team===t.id&&u.hp>0),bare=own.filter(u=>!u.garment||u.garment.item==='skinClothes').length;if(t.age>=3&&bare>own.length*.6)clothe(g,t.id,t.age);} // nobody works iron with a bare back
 return n;
}
