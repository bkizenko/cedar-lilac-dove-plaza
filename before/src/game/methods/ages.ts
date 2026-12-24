/**
 * An age is a name for what a people can do and really does, never something bought (games with state.methods).
 * It comes when the work the age is named for is in use, a few more of its crafts are known, and enough people know them.
 * A land without that work still gets there by breadth: a good part of all the age's crafts. The same rule serves every society.
 */
import type {Game} from '../sim';
import {METHOD_DEFS} from './defs';
import {methodInWorld,methodWorking,methodRecord,methodPeople,methodsOn,teamTracked,ensureTeam} from './state';
import {readCounter} from './insight';
import {simulationDaySeconds} from '../calendarPacing';
import {finalAge} from '../ladder/ladderE';
import {lifeEvent} from '../communities';
import {isStoneCamp} from '../stoneStages';

type Mark={id:string;/** proof that it is in use, not only known */use?:[counter:string,amount:number]};
export const AGE_MARKS:Record<number,{words:string;marks:Mark[]}>={
 1:{words:'metal is worked at a forge',marks:[{id:'metal.forgeHearth',use:['built:forge',1]},{id:'metal.alloying'}]},
 2:{words:'iron is smelted',marks:[{id:'metal.ironSmelting',use:['practice:smeltIron',2]}]},
 3:{words:'goods are weighed and sold in a market, or halls stand on columns',marks:[{id:'record.marketplace',use:['built:market',1]},{id:'build.colonnade',use:['built:temple',1]}]},
 4:{words:'steel, great mills or a stone keep are in use',marks:[{id:'metal.carburising',use:['practice:carburizeSteel',2]},{id:'power.windmill',use:['built:windmill',1]},{id:'fort.keep',use:['built:keep',1]},{id:'hull.cog'}]},
 5:{words:'paper, powder or great ships are in use',marks:[{id:'record.papermaking',use:['practice:pressPaper',2]},{id:'arms.powder',use:['practice:grindGunpowder',2]},{id:'arms.mixPowder',use:['practice:mixGunpowder',2]},{id:'hull.galleon'}]},
 6:{words:'steam does the heavy work',marks:[{id:'power.steamEngine',use:['practice:castSteamEngine',1]}]},
 7:{words:'electric power is made and used',marks:[{id:'build.powerStation',use:['built:powerStation',1]}]},
 8:{words:'a reactor gives the current',marks:[{id:'power.reactor',use:['practice:tendReactor',1]}]},
 9:{words:'computers plan the work',marks:[{id:'record.computing',use:['practice:runMachines',2]}]},
 10:{words:'a ship has left the world, or daylight carries the current',marks:[{id:'hull.colonyShip',use:['worlds:sent',1]},{id:'power.solarCell',use:['power:sun',8]}]},
};
export const AGE_BY_DOING={crafts:3,/** part of the age's crafts that makes up for not having its chief work */wide:.4,/** share of grown people who must know some of it */share:.1,minKnowers:2,/** days before the age sets its own course when the player has not chosen one */settleDays:6} as const;
export type AgeProgress={age:number;words:string;mark:boolean;crafts:number;craftsNeeded:number;wide:number;knowers:number;knowersNeeded:number;ready:boolean};
export function ageProgress(g:Game,team:number,age=(g.tribe(team)?.age??0)+1):AgeProgress|null{
 const row=AGE_MARKS[age];if(!row||!methodsOn(g)||!teamTracked(g,team)||age>finalAge(g))return null;
 const defs=METHOD_DEFS.filter(d=>d.eraHint===age&&!d.anyAge&&d.parents.length>0&&methodInWorld(g,d.id)),have=defs.filter(d=>methodWorking(g,team,d.id));
 const mark=row.marks.some(m=>methodWorking(g,team,m.id)&&(!m.use||readCounter(g,team,m.use[0])>=m.use[1]));
 const people=new Set<number>();for(const d of have)for(const h of methodRecord(g,team,d.id)?.holders??[])people.add(h);
 const craftsNeeded=Math.min(AGE_BY_DOING.crafts,defs.length),wide=Math.max(craftsNeeded+1,Math.ceil(defs.length*AGE_BY_DOING.wide)),folk=methodPeople(g,team).length,/* a big people needs masters in its workshops, not one in ten of every farmer and herder */knowersNeeded=Math.max(AGE_BY_DOING.minKnowers,Math.ceil(Math.min(folk*AGE_BY_DOING.share,4+.6*Math.sqrt(folk))));
 return{age,words:row.words,mark,crafts:have.length,craftsNeeded,wide,knowers:people.size,knowersNeeded,ready:people.size>=knowersNeeded&&(mark&&have.length>=craftsNeeded||have.length>=wide)};
}
const plural=(n:number,one:string,many:string)=>`${n} ${n===1?one:many}`;
/** undefined = not a methods game for this people (old rule applies); null = ready; string = what is still missing. */
export function agePracticeIssue(g:Game,team:number):string|null|undefined{
 if(!methodsOn(g)||!teamTracked(g,team))return undefined;
 if(isStoneCamp(g.state,team))return 'Settle in a lasting village first';
 const p=ageProgress(g,team);if(!p)return undefined;if(p.ready)return null;
 if(!p.mark&&p.crafts<p.wide)return `The next age comes when ${p.words}`;
 if(p.crafts<p.craftsNeeded)return `Needs ${plural(p.craftsNeeded-p.crafts,'more craft','more crafts')} of the next age in use (${p.crafts}/${p.craftsNeeded})`;
 return `Only ${plural(p.knowers,'person knows','people know')} the new crafts; ${p.knowersNeeded} are needed`;
}
/** Which way an age leans when nobody chooses: toward arms where much of what is known is arms and walls, else toward work. */
export function ageLeaning(g:Game,team:number):'econ'|'army'{
 let arms=0,all=0;for(const d of METHOD_DEFS)if(d.parents.length&&methodWorking(g,team,d.id)){all++;if(d.family==='arms'||d.family==='fort')arms++;}
 return all>0&&arms/all>=.4?'army':'econ';
}
/** Daily. Other peoples enter the age at once; the player may choose its course for some days, then it settles by what the village does. */
export function agesDay(g:Game,team:number){
 const s=g.state.methods!;ensureTeam(g,team);const due=s.agesDue??={},key=String(team),issue=agePracticeIssue(g,team);
 if(issue!==null){delete due[key];return;}
 const p=ageProgress(g,team)!;
 if(due[key]===undefined){due[key]=g.state.time;lifeEvent(g,team,`${team===0?'A new age has come':g.tribe(team).name+' have entered a new age'}: ${p.words}.`);}
 if(team===0&&g.state.time-due[key]<AGE_BY_DOING.settleDays*simulationDaySeconds)return;
 delete due[key];g.commitAge(team,ageLeaning(g,team));
}
