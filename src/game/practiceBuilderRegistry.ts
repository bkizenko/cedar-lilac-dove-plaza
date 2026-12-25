import type {Game} from './sim';
import type {Unit} from './types';
/** Leaf module (no runtime imports): the practice-builder picker registry. It lives here, not in autoLabour.ts, because autoDefence.ts registers on load: in the production bundle autoDefence's
 * top-level code ran before autoLabour's `let`/`const` declarations existed ('Vgt is not a function', BT11), while the unit-test loader happened to order the modules the other way. */
// Optional material headcount belongs to one synchronous labour decision.
// A picker that does not need a scan leaves it for the caller to collect.
export type CrewCount={worker:Unit;adults:number;wood:number;stone:number;counted:boolean};
type Picker=(g:Game,crew?:CrewCount,team?:number)=>Unit|null;
let practicePicker:Picker=()=>null;
export const registerPracticeBuilderPicker=(f:Picker)=>{practicePicker=f;};
export const practiceBuilder=(g:Game,crew?:CrewCount,team=0)=>{
 const roll=crew?null:crewRoll(g,team);if(!roll)return practicePicker(g,crew,team);
 return roll.builder===undefined?roll.builder=practicePicker(g,undefined,team):roll.builder;
};

/** One count of the people a step. Every idle person asks how many cut wood and mine, who learns building and where the enemies are; counting all people anew for each made a crowd cost its square.
 * It lives only inside Game.step. The builder, the head count and who is grown are read once a step; the crews follow every job given within it, so a crowd still never piles onto one trade. */
type Trade=0|1|2;
type Roll={pop:number;adults:number;wood:number;stone:number;trades:Map<Unit,Trade>;last:Unit|null;builder:Unit|null|undefined};
type Count={units:Unit[];length:number;teams:Map<number,Unit[]>;rolls:Map<number,Roll>};
const tallies=new WeakMap<Game,{count:Count|null;known:Map<string,unknown>}>();
export function beginCrewCount(g:Game){tallies.set(g,{count:null,known:new Map()});}
/** What a people's stores and plans ask for is worked out once a step and then told to each of its idle hands. Outside a step it is worked out each time. Do not change what you are given. */
export function onceAStep<T>(g:Game,what:string,team:number,work:()=>T):T{
 const known=tallies.get(g)?.known;if(!known)return work();
 const key=what+team;if(known.has(key))return known.get(key) as T;const v=work();known.set(key,v);return v;
}
export const inStep=(g:Game)=>tallies.has(g);
export function endCrewCount(g:Game){tallies.delete(g);}
const tradeOf=(p:Unit):Trade=>p.order!=='gather'?0:p.job==='wood'?1:p.job==='stone'?2:0;
function countOf(g:Game):Count|null{
 const tally=tallies.get(g);if(!tally)return null;
 const units=g.state.units;let c=tally.count;if(c&&c.units===units&&c.length===units.length)return c;
 const teams=new Map<number,Unit[]>();for(const p of units){const l=teams.get(p.team);if(l)l.push(p);else teams.set(p.team,[p]);}
 return tally.count={units,length:units.length,teams,rolls:new Map()};
}
/** Everyone by people, or null outside a step. Check hp and team again: both can change within it. */
export const peopleByTeam=(g:Game):ReadonlyMap<number,readonly Unit[]>|null=>countOf(g)?.teams??null;
export function crewRoll(g:Game,team:number):Roll|null{
 const c=countOf(g);if(!c)return null;let r=c.rolls.get(team);if(r)return r;
 r={pop:0,adults:0,wood:0,stone:0,trades:new Map(),last:null,builder:undefined};
 for(const p of c.teams.get(team)??[]){
  if(p.hp<=0)continue;if(p.type!=='leader')r.pop++;
  if(p.type!=='worker'||p.militia||p.maturesAt!==undefined&&p.maturesAt>g.state.time)continue;
  const t=tradeOf(p);r.adults++;r.trades.set(p,t);if(t===1)r.wood++;else if(t===2)r.stone++;
 }
 c.rolls.set(team,r);return r;
}
function follow(r:Roll,p:Unit){
 const old=r.trades.get(p);if(old===undefined)return;const now=tradeOf(p);if(old===now)return;
 if(old===1)r.wood--;else if(old===2)r.stone--;if(now===1)r.wood++;else if(now===2)r.stone++;r.trades.set(p,now);
}
/** Fill `crew` for the person now choosing: everyone else's trades, with the job the last asker took. */
export function crewFromRoll(g:Game,crew:CrewCount,team:number){
 const r=crewRoll(g,team);if(!r)return false;
 if(r.last)follow(r,r.last);follow(r,crew.worker);r.last=crew.worker;
 const own=r.trades.get(crew.worker);crew.adults=r.adults;crew.wood=r.wood-(own===1?1:0);crew.stone=r.stone-(own===2?1:0);return crew.counted=true;
}
