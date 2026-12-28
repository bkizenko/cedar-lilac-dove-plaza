/** How far the piece of work in hand has come, for the bar in first person: one number from 0 to 1 and a word or two. The numbers are the game's own; nothing is guessed. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {carryingCapacity} from './haulage';
import {PRODUCTION_RECIPES} from './production';
import {kindlingOf} from './forces/kindling';
export type WorkShown={at:number;word:string;fire?:true};
const part=(n:number)=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
export function workShown(g:Game,u:Unit,deed:string|undefined,id:number|undefined):WorkShown|null{
 if(deed==='fire'&&id!==undefined){const k=kindlingOf(g,id);return{at:part(k?.at??0),word:(k?.hands??1)>1?`${k!.hands} torches`:'More torches go faster',fire:true};}
 const w=u.weaponWork;if(w&&!w.paused&&w.duration>0)return{at:part(w.progress/w.duration),word:`${Math.round(part(w.progress/w.duration)*100)}%`};
 const b=id===undefined?undefined:g.state.buildings.find((x:Building)=>x.id===id);
 if(b&&b.build<1&&(deed==='build'||u.order==='build'))return{at:part(b.build),word:`${Math.floor(b.build*100)}% built`};
 const p=g.state.production?.projects.find(p=>p.actorId===u.id&&p.phase==='working'),need=p?PRODUCTION_RECIPES[p.recipe]?.workSeconds??0:0;if(p&&need>0)return{at:part(p.progress/need),word:`${Math.round(part(p.progress/need)*100)}%`};
 if(u.husbandryWork&&u.husbandryWork.progress>0)return{at:part(u.husbandryWork.progress/30),word:'With the animals'};
 if(u.carry>0&&u.carryType){const most=Math.max(1,carryingCapacity(u,u.carryType));return{at:part(u.carry/most),word:`${Math.floor(u.carry)} of ${Math.round(most)} ${u.carryType}`};}
 return deed?{at:0,word:''}:null;
}
