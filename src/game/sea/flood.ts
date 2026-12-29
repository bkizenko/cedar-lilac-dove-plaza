/** WATER IN THE HULL. Most ships are not burnt but filled: a ram's hole, a ball between wind and water. She settles, heels over and goes down, or her people bail and stop the hole. The same for every ship on the sea. */
import type {Game} from '../sim';
import type {Riverboat} from '../boats';
import {boatClass} from '../boatClasses';
import {boatCrew} from '../boats';
import {noteEvent} from '../navalPorts';
/** `leak`: the share of her that the water takes each second. */
export const FLOOD={most:.06,/** what one pair of hands stops each second */bail:.00012,/** a hole that no crew can keep up with */past:.02} as const;
export function springLeak(b:Riverboat,share:number){if(!(share>0))return;b.leak=Math.min(FLOOD.most,(b.leak??0)+share);}
export function takeWater(g:Game,b:Riverboat,dt:number){
 if(!b.leak||b.hp<=0)return;const hands=boatCrew(g,b.id).length;b.hp=Math.max(0,b.hp-boatClass(b).maxHp*b.leak*dt);if(b.hp<=0){delete b.leak;delete b.burning;noteEvent(g,{kind:'sunk',team:b.team,text:'Filled with water and went down'});return;}
 if(b.leak<FLOOD.past){b.leak-=FLOOD.bail*Math.sqrt(hands)*dt;if(b.leak<=0)delete b.leak;}else b.leak=Math.max(FLOOD.past*.98,b.leak-FLOOD.bail*Math.sqrt(hands)*dt);
}
/** How many hulls each ship has struck since she was launched or the game was loaded. */
const struck=new WeakMap<object,number>();
export const strikesOf=(b:object):number=>struck.get(b)??0;
export const struckOne=(b:object):void=>{struck.set(b,strikesOf(b)+1);};
