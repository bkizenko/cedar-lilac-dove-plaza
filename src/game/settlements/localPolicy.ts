import type {Game} from '../sim';
import type {Unit} from '../types';
import {specialityFamily} from './speciality';
import {localFoodBalance,settlementHalls} from './economy';
export function localAuto(g:Game,id?:number){
 const st=g.state.settlements;
 if(id===undefined||!st||id===st.capital)return false;
 const r=st.halls.find(h=>h.hall===id);
 return !!r&&!r.intent&&r.stage!=='breakaway'&&!g.state.realm?.policies.find(p=>p.scope.kind==='village'&&p.scope.hallId===id)?.paused;
}

/** Explicit village pauses win even with the capital on Auto. */
export function workerAuto(g:Game,id?:number){
 const st=g.state.settlements;
 if(id===undefined||!st||st.capital===id||!st.halls.some(h=>h.hall===id&&!h.intent))return g.state.autoWorkEnabled!==false;
 return localAuto(g,id);
}

// A general town sustains itself first. An explicitly specialized town keeps
// a smaller food crew; the remaining hands are free to practice its trade.
// The quota is stable across reviews, not a new random assignment every tick.
const foodCrews=new WeakMap<Game,{at:number;ids:Set<number>}>();
export function localFoodCrew(g:Game,u:Unit){
 if(u.team!==0||u.jobLock||u.homeHall===undefined||!g.state.settlements)return false;
 let row=foodCrews.get(g);
 if(!row||g.state.time<row.at||g.state.time-row.at>=10){
  const ids=new Set<number>(),groups=new Map<number,Unit[]>();
  for(const x of g.state.units)if(x.team===0&&x.hp>0&&x.type==='worker'&&x.homeHall!==undefined&&!x.jobLock&&!x.militia&&!x.prisoner&&!x.expedition&&!x.scoutProvisions&&(x.maturesAt===undefined||x.maturesAt<=g.state.time)){const a=groups.get(x.homeHall)??[];a.push(x);groups.set(x.homeHall,a);}
  const halls=settlementHalls(g,0);
  for(const [hall,people] of groups){
   const r=g.state.settlements.halls.find(h=>h.hall===hall&&!h.intent&&h.stage!=='breakaway');if(!r)continue;
   const family=specialityFamily(r.speciality)??specialityFamily(g.state.realm?.policies.find(p=>p.scope.kind==='village'&&p.scope.hallId===hall)?.speciality);
   const selfSustaining=!family||['fields','wilds','hearth'].includes(family);
   const h=halls.find(b=>b.id===hall),balance=h?localFoodBalance(g,h):undefined;
   const coverage=balance?.hasFoodHistory?balance.localFood/Math.max(.1,balance.demandPerMinute):undefined;
   // Without history establish a local crew; with evidence adapt to actual
   // consumption shortfalls and surplus. Reserve at least one adult for other
   // essential work in a town of three or more. Specialized towns can import.
   const share=selfSustaining?coverage===undefined?(.7):coverage<.75?.85:coverage<1.15?.65:.4:coverage!==undefined&&coverage<.35?.4:.25;
   people.sort((a,b)=>Number(b.job==='food')-Number(a.job==='food')||a.id-b.id);
   const target=Math.max(1,Math.min(people.length>=3?people.length-1:people.length,Math.ceil(people.length*share)));
   for(const x of people.slice(0,target))ids.add(x.id);
  }
  row={at:g.state.time,ids};foodCrews.set(g,row);
 }
 return row.ids.has(u.id);
}
