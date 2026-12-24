/** Towns that grow faster than their drains. Past a certain size a town fouls its own wells, and then a single sick stranger is enough. Lay drains, found a new town, or bring water from afar. */
import type {Game} from '../../sim';
import {registerCounterReader,registerProductionPracticeHook,registerTickHook} from '../../extensions';
import {registerCardNote} from '../seams';
import {modernOf,modernTeam} from '../modern';
import {sicknessRoll,startOutbreak} from '../sickness';
export const DRAINS={/** people a town's ground can bear */bear:70,/** and with water piped from afar */piped:35,serves:30,full:70,foul:.6,check:120,chance:.12,spread:1.7,kills:.14} as const;
const kept=new WeakMap<Game,Map<number,{at:number;v:number}>>();
/** 0 clean, 1 as foul as it gets: people beyond what ground, pipes and drains can bear, in the most crowded town. */
export function filth(g:Game,team:number):number{
 let m=kept.get(g);if(!m)kept.set(g,m=new Map());const had=m.get(team);if(had&&g.state.time>=had.at&&g.state.time-had.at<10)return had.v;
 let piped=false;const towns=new Map<number,number>();
 for(const b of g.state.buildings)if(b.team===team&&b.hp>0){if(b.type==='townhall')towns.set(b.id,0);else if(b.type==='aqueduct'&&g.finished(b))piped=true;}
 let loose=0;for(const u of g.state.units)if(u.team===team&&u.hp>0){if(u.homeHall!==undefined&&towns.has(u.homeHall))towns.set(u.homeHall,towns.get(u.homeHall)!+1);else loose++;}
 const over=Math.max(0,...towns.values())+(towns.size===1?loose:0)-DRAINS.bear-(piped?DRAINS.piped:0)-modernOf(g.state,team).drains*DRAINS.serves,v=Math.max(0,Math.min(1,over/DRAINS.full));
 m.set(team,{at:g.state.time,v});return v;
}
registerProductionPracticeHook('modern:drains',(g,ev)=>{if(ev.recipe!=='layDrains')return;modernTeam(g.state,ev.team).drains++;kept.get(g)?.delete(ev.team);});
/** 'town:foul' = percent: what presses a people to think of drains. */
registerCounterReader('town',(g,team,key)=>key==='foul'?Math.round(filth(g,team)*100):0);
registerCardNote('drainWorks',(g,b)=>{const n=modernOf(g.state,b.team).drains,f=filth(g,b.team);return `Drains for ${n*DRAINS.serves} people${f>0?'. The town is still fouling its water':''}`;});
export function tickDrains(g:Game){for(const t of g.state.tribes){if(!t.alive||t.id===3)continue;const f=filth(g,t.id);if(f>.1&&sicknessRoll(Math.floor(g.state.time/DRAINS.check),t.id+g.state.seed%997)<DRAINS.chance*f)startOutbreak(g,t.id,{strain:'flux:'+Math.floor(g.state.time),name:'Cholera',spread:DRAINS.spread,kills:DRAINS.kills});}}
const at=new WeakMap<Game,number>();
registerTickHook('modern:drains',g=>{const w=Math.floor(g.state.time/DRAINS.check);if(at.get(g)===w)return;at.set(g,w);tickDrains(g);});
