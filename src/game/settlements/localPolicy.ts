import type {Game} from '../sim';
import type {Unit} from '../types';
import {specialityFamily} from './speciality';
import {localFoodBalance,settlementHalls} from './economy';
export function localAuto(g:Game,id?:number){
 const st=g.state.settlements;
 if(id===undefined||!st||id===st.capital)return false;
 const r=st.halls.find(h=>h.hall===id);
 // A political breakaway notice is not a transfer of the hall: residents still need
 // to feed and house themselves until the record is removed on actual secession.
 return !!r&&!r.intent&&!g.state.realm?.policies.find(p=>p.scope.kind==='village'&&p.scope.hallId===id)?.paused;
}

/** Explicit village pauses win even with the capital on Auto. */
export function workerAuto(g:Game,id?:number){
 const st=g.state.settlements;
 if(id===undefined||!st||st.capital===id||!st.halls.some(h=>h.hall===id&&!h.intent))return g.state.autoWorkEnabled!==false;
 return localAuto(g,id);
}

// Towns share goods but not the physical hunger of their residents. A depleted
// realm stock is not evidence that every autonomous settlement is starving.
// Return undefined for the capital/other shared-policy workers, whose existing
// empire emergency and food-guard rules continue unchanged.
const townHunger=new WeakMap<Game,{state:Game['state'];at:number;halls:Set<number>}>();
export function localTownFoodEmergency(g:Game,hallId?:number):boolean|undefined{
 if(!localAuto(g,hallId))return undefined;
 if(g.state.starvationAlarm===false)return false;
 let row=townHunger.get(g);
 if(!row||row.state!==g.state||row.at>g.state.time||g.state.time-row.at>=3){
  const halls=new Set<number>();
  for(const u of g.state.units)if(u.team===0&&u.hp>0&&!u.prisoner&&u.homeHall!==undefined&&(u.hunger??0)>=45)halls.add(u.homeHall);
  row={state:g.state,at:g.state.time,halls};townHunger.set(g,row);
 }
 return row.halls.has(hallId!);
}

// A general town sustains itself first. An explicitly specialized town keeps
// a smaller food crew; the remaining hands are free to practice its trade.
// The quota is stable across reviews, not a new random assignment every tick.
const foodCrews=new WeakMap<Game,{at:number;state:Game['state'];ids:Set<number>}>();
export function localFoodCrew(g:Game,u:Unit){
 if(u.team!==0||u.jobLock||u.homeHall===undefined||!g.state.settlements)return false;
 let row=foodCrews.get(g);
 if(!row||row.state!==g.state||g.state.time<row.at||g.state.time-row.at>=10){
  const ids=new Set<number>(),groups=new Map<number,Unit[]>();
  for(const x of g.state.units)if(x.team===0&&x.hp>0&&x.type==='worker'&&x.homeHall!==undefined&&!x.jobLock&&!x.militia&&!x.prisoner&&!x.expedition&&!x.scoutProvisions&&!x.standingGuard&&!x.huntOnly&&!x.stationOnArrival&&!x.buildOrder&&!x.constructionQueue&&!x.tradeNeedsId&&!x.productionProjectId&&!x.farmToolWork&&!x.weaponWork&&(x.maturesAt===undefined||x.maturesAt<=g.state.time)){const a=groups.get(x.homeHall)??[];a.push(x);groups.set(x.homeHall,a);}
  const halls=settlementHalls(g,0);
  for(const [hall,people] of groups){
   const r=g.state.settlements.halls.find(h=>h.hall===hall&&!h.intent);if(!r||!localAuto(g,hall))continue;
   const family=specialityFamily(r.speciality)??specialityFamily(g.state.realm?.policies.find(p=>p.scope.kind==='village'&&p.scope.hallId===hall)?.speciality);
   const selfSustaining=!family||['fields','wilds','hearth'].includes(family);
   const h=halls.find(b=>b.id===hall),balance=h?localFoodBalance(g,h):undefined;
   const coverage=balance?.hasFoodHistory?balance.localFood/Math.max(.1,balance.demandPerMinute):undefined;
   // Without history establish a local crew; with evidence adapt to actual
   // consumption shortfalls and surplus. Reserve at least one adult for other
   // essential work in a town of two or more. Specialized towns can import.
   const share=selfSustaining?coverage===undefined?(.7):coverage<.75?.85:coverage<1.15?.65:.4:coverage!==undefined&&coverage<.35?.4:.25;
   // Practice-based allocation: don't displace established cooks/farmers
   // with a previously idle smith merely because the latter has a lower ID.
   const skill=(x:Unit)=>Number(['farming','cooking','fishing','foraging','hunting','herding'].includes(x.profession??''))*2+Number(x.job==='food');
   people.sort((a,b)=>skill(b)-skill(a)||a.id-b.id);
   const target=Math.max(1,Math.min(people.length>=2?people.length-1:people.length,Math.ceil(people.length*share)));
   for(const x of people.slice(0,target))ids.add(x.id);
  }
  row={at:g.state.time,state:g.state,ids};foodCrews.set(g,row);
 }
 return row.ids.has(u.id);
}
