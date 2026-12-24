/** Powder in barrels. The more of it a people keeps, the worse a fire at the mill. */
import type {Game} from '../../sim';
import type {Building} from '../../types';
import {igniteBuilding,fireEnabled} from '../../forces/fire';
import {registerProductionPracticeHook,registerTickHook} from '../../extensions';
import {markFatal} from '../../losses';
import {lifeEvent} from '../../communities';
import {sicknessRoll} from '../sickness';
export const POWDER={/** one load in this many strikes a spark */spark:40,/** barrels that go up with the mill */least:8,lost:.6,near:9,far:20,/** burnt this far, it goes up */at:.3} as const;
const powder=(g:Game,team:number)=>g.tribe(team)?.items?.gunpowder??0;
export function blowUp(g:Game,b:Building):boolean{
 const have=powder(g,b.team);if(have<POWDER.least)return false;const reach=Math.min(POWDER.far,POWDER.near+have/6),lost=Math.floor(have*POWDER.lost);g.tribe(b.team).items!.gunpowder=have-lost;
 for(const o of g.state.buildings){const d=Math.hypot(o.x-b.x,o.z-b.z);if(o.hp<=0||d>reach)continue;o.hp=Math.max(o.id===b.id?1:o.maxHp*.08,o.hp-o.maxHp*.7*(1-d/reach/1.3));}
 let hurt=0,dead=0;for(const u of g.state.units){const d=Math.hypot(u.x-b.x,u.z-b.z);if(u.hp<=0||d>reach)continue;hurt++;u.hp-=u.maxHp*.9*(1-d/reach);if(u.hp<=0){u.hp=0;dead++;markFatal(u,'other');}}
 const text=`The powder mill blew up: ${lost} powder gone, ${hurt} hurt${dead?`, ${dead} dead`:''}`;lifeEvent(g,b.team,text,b.x,b.z);if(b.team===0)g.banner(text,7);return true;
}
registerProductionPracticeHook('modern:powder',(g,ev)=>{
 if(ev.recipe!=='millPowder'||!fireEnabled(g.state))return;const b=g.state.buildings.find(b=>b.id===ev.project.workplace);
 if(b&&sicknessRoll(ev.project.id,b.id)<1/POWDER.spark)igniteBuilding(g,b,'hearth',true);
});
const blown=new WeakMap<Game,Set<number>>(),at=new WeakMap<Game,number>();
registerTickHook('modern:powder',g=>{
 const list=g.state.fires?.burning;if(!list?.length)return;const w=Math.floor(g.state.time);if(at.get(g)===w)return;at.set(g,w);
 for(const f of list){if(f.type!=='powderMill'||f.progress<POWDER.at)continue;let s=blown.get(g);if(!s)blown.set(g,s=new Set());if(s.has(f.id))continue;s.add(f.id);const b=g.state.buildings.find(b=>b.id===f.bid);if(b)blowUp(g,b);}
});
