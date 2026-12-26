/** Coal below the water. Every load hewn lets more water in. Bail it by hand, or let an engine do it: at the pit its coal costs nothing to carry, which is why steam pays here first.
 *  Bad air in a pit catches fire now and then. */
import type {Game} from '../../sim';
import {registerCounterReader,registerProductionPracticeHook,registerRecipeIssue,registerTickHook} from '../../extensions';
import {simulationDaySeconds} from '../../calendarPacing';
import {lifeEvent} from '../../communities';
import {markFatal} from '../../losses';
import {noteFor} from '../seams';
import {modernOf,modernState,modernTeam} from '../modern';
import {pitPumpKnown,steamKnown} from '../steam';
import {sicknessRoll} from '../sickness';
import {strikeIssue} from './hands';
export const PIT={hew:.2,seep:.02,bail:.4,full:.95,/** one load in this many */fire:18,burn:.55} as const;
export const pitWater=(g:Game,id:number)=>g.state.modern?.pits[id]??0;
for(const r of ['hewCoal','hewIronstone'] as const)registerRecipeIssue(r,(g,team,b)=>pitWater(g,b.id)>=PIT.full?'The pit is flooded. Bail it by hand, or pump it with steam':strikeIssue(g,team));
registerRecipeIssue('bailPit',(g,_t,b)=>pitWater(g,b.id)<PIT.hew/2?'The pit is dry':null);
registerRecipeIssue('pumpPit',(g,team,b)=>!steamKnown(g,team)?'Nobody here can build a steam pump yet':!pitPumpKnown(g,team)&&(g.tribe(team).items?.steamEngine??0)<1?'Needs a steam engine in store':pitWater(g,b.id)<PIT.hew/2?'The pit is dry':null);
registerProductionPracticeHook('modern:pit',(g,ev)=>{
 if(ev.recipe!=='hewCoal'&&ev.recipe!=='hewIronstone'&&ev.recipe!=='bailPit'&&ev.recipe!=='pumpPit')return;const pits=modernState(g.state).pits,id=ev.project.workplace,was=pits[id]??0;
 if(ev.recipe==='bailPit'){pits[id]=Math.max(0,was-PIT.bail);return;}if(ev.recipe==='pumpPit'){pits[id]=0;return;}
 pits[id]=Math.min(1,was+PIT.hew);const t=modernTeam(g.state,ev.team);t.coal+=ev.outputs.coal??0;if(was<PIT.full&&pits[id]>=PIT.full){t.flooded++;if(ev.team===0)g.banner('Water has filled the coal pit. Bail it or pump it',5);}
 if(sicknessRoll(ev.project.id,id)<1/PIT.fire){const u=g.state.units.find(u=>u.id===ev.makerId);if(u){u.hp-=u.maxHp*PIT.burn;const dead=u.hp<=0;if(dead){u.hp=0;markFatal(u,'other');}lifeEvent(g,ev.team,`Bad air caught fire in the coal pit. A miner was ${dead?'killed':'burnt'}`,u.x,u.z);}}
});
/** 'pit:flooded' and 'pit:coal': what presses a people towards a pump. */
registerCounterReader('pit',(g,team,key)=>key==='flooded'?modernOf(g.state,team).flooded:key==='coal'?modernOf(g.state,team).coal:0);
noteFor('coalPit',(g,b)=>{const w=pitWater(g,b.id);return w>=PIT.full?'Flooded: no coal until it is bailed or pumped':w>0?`Water: ${Math.round(w*100)}% of the way up`:'The pit is dry';});
const day=new WeakMap<Game,number>();
registerTickHook('modern:pit',g=>{const d=Math.floor(g.state.time/simulationDaySeconds),last=day.get(g);if(last===d)return;day.set(g,d);const pits=g.state.modern?.pits;if(last===undefined||!pits)return;for(const k of Object.keys(pits)){if(!g.state.buildings.some(b=>String(b.id)===k&&b.hp>0))delete pits[k];else if(pits[k]>0)pits[k]=Math.min(1,pits[k]+PIT.seep);}});
