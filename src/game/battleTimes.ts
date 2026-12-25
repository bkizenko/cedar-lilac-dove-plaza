import {ageOfKind,type Army,type FieldKind} from './battleField';
/** The troops each time offers on the battle page, and how many stand ready. Ships and planes are kinds like the rest. */
export const TIMES:{name:string;kinds:FieldKind[];ready:number[]}[]=[
 {name:'Ancient',kinds:['spearman','swordsman','archer','lightHorse','stoneThrower','ram'],ready:[40,20,20,12,2,1]},
 {name:'Medieval',kinds:['pikeman','swordsman','archer','lancer','trebuchet','ram'],ready:[30,20,25,20,1,1]},
 {name:'Gunpowder',kinds:['pikeman','swordsman','matchlock','cavalry','cannon'],ready:[25,10,40,15,3]},
 {name:'Modern',kinds:['rifledMusket','boltRifle','machineGun','cavalry','quickGun'],ready:[20,40,4,10,3]}];
export const ageOfArmies=(armies:readonly Army[])=>Math.max(3,...armies.flatMap(a=>a.groups.map(g=>ageOfKind(g.type))));
export const armyOf=(time:number,counts:readonly number[],skill:number):Army=>({skill,groups:TIMES[time].kinds.map((type,i)=>({type,count:counts[i]})).filter(g=>g.count>0)});
