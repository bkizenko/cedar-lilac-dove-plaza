import {ageOfKind,type Army,type FieldKind} from './battleField';
/** The troops each time offers on the battle page, and how many stand ready. Ships and planes are kinds like the rest. */
export const TIMES:{name:string;kinds:FieldKind[];ready:number[];/** the people are of this age, whatever they carry */age?:number;/** what sails, and how many stand ready */ships:FieldKind[];fleet:number[]}[]=[
 {name:'Ancient',ships:['longCanoe', 'longship', 'warGalley'],fleet:[2, 2, 2],kinds:['spearman','longSpear','swordsman','curvedSword','archer','chariot','lightHorse','horseArcher','elephant','boltThrower','stoneThrower','ram'],ready:[25,15,15,5,20,4,6,6,3,2,1,1]},
 {name:'Medieval',ships:['longship', 'cog', 'warGalley'],fleet:[3, 2, 0],kinds:['pikeman','swordsman','curvedSword','archer','lancer','horseArcher','trebuchet','ram'],ready:[30,15,5,25,16,8,1,1]},
 {name:'Gunpowder',ships:['gunShip', 'oceanShip'],fleet:[4, 1],kinds:['pikeman','swordsman','matchlock','cavalry','cannon'],ready:[25,10,40,15,3]},
 {name:'Industrial',ships:['ironclad', 'gunShip'],fleet:[3, 1],kinds:['rifledMusket','repeater','cavalry','howitzer','balloon'],ready:[50,10,12,3,1]},
 {name:'Modern',ships:['battleship', 'destroyer', 'submarine', 'carrier'],fleet:[1, 3, 1, 1],kinds:['boltRifle','machineGun','submachineGun','shotgun','sniperRifle','cavalry','quickGun','heavyHowitzer','airGun','biplane','biplaneBomber','tank'],ready:[50,4,10,0,3,0,2,0,2,3,1,2]},
 {name:'Atomic',ships:['battleship', 'destroyer', 'submarine', 'carrier'],fleet:[1, 3, 2, 1],kinds:['assaultRifle','machineGun','marksmanRifle','sniperRifle','submachineGun','shotgun','modernHowitzer','airGun','fighter','bomber','tank','rocketLauncher'],ready:[50,4,6,2,0,0,2,2,2,1,3,4]},
 {name:'Solar',ships:['railCruiser','beamFrigate','deepHunter','carrier'],fleet:[1, 3, 2, 1],age:10,kinds:['beamRifle','swordsman','sniperRifle','machineGun','rocketLauncher','tank','modernHowitzer','airGun','fighter','bomber'],ready:[45,20,2,4,5,4,2,2,2,1]}];
export const ageOfArmies=(armies:readonly Army[])=>Math.max(3,...armies.flatMap(a=>a.groups.map(g=>ageOfKind(g.type))));
export const armyOf=(n:Partial<Record<FieldKind,number>>,skill:number,armour?:number):Army=>({skill,...(armour!==undefined?{armour}:{}),groups:(Object.keys(n) as FieldKind[]).filter(k=>n[k]!>0).map(type=>({type,count:n[type]!}))});
export const readyOf=(time:number,sea=false)=>Object.fromEntries(sea?TIMES[time].ships.map((k,i)=>[k,TIMES[time].fleet[i]]):TIMES[time].kinds.map((k,i)=>[k,TIMES[time].ready[i]])) as Partial<Record<FieldKind,number>>;
