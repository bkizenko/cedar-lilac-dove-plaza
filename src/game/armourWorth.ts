import type {Game} from './sim';
import type {Unit} from './types';
import {ARMOR_BY_KIND,type ArmorKind} from './armorRules';
import {armourRole} from './armorIssue';
/** What a piece is worth to this soldier: the blows it stops, from the arms his people have to fear, less what it slows him. Below `least` nobody bothers: so plate goes out of use by itself once everybody shoots. */
export const ARMOUR_WORTH={slow:1.2,least:.11,/** share of shot among what flies at him, by the age of the strongest neighbour */shot:(age:number)=>age<5?0:age===5?.5:.9} as const;
const W=ARMOUR_WORTH,feared=new WeakMap<Game,{at:number;by:Map<number,number>}>();
export function fearedAge(g:Game,team:number){let f=feared.get(g);if(!f||g.state.time<f.at||g.state.time-f.at>20)feared.set(g,f={at:g.state.time,by:new Map()});let a=f.by.get(team);if(a===undefined){a=Math.max(g.tribe(team)?.age??0,...g.state.tribes.filter(t=>t&&t.alive&&t.id!==team&&t.id!==3).map(t=>t.age));f.by.set(team,a);}return a;}
export function armourWorth(g:Game,u:Unit,k:ArmorKind):number{
 const a=ARMOR_BY_KIND[k],role=armourRole(u),shot=W.shot(fearedAge(g,u.team));
 // an arm that has to draw, load or ride fast carries nothing heavy, until armour itself grew light
 if(a.pace<.94&&(role==='bow'||role==='gun'||role==='crew'||role==='light'))return 0;
 return a.protection*(1-shot+shot*a.shot)-(1-a.pace)*W.slow;
}
