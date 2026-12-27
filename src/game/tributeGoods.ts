/** What tribute is paid in: food when those who take it are short of it and those who give it have it to spare, otherwise timber. One rule for every people, so that a village can live from what it has conquered. */
import type {Game} from './sim';
import type {Unit} from './types';
import {receiveFood} from './pantry';
import {reserveSeconds} from './settlement';
export const TRIBUTE_GOODS={/** seconds of food in store below which an overlord asks for food */wants:900,/** seconds the givers keep for themselves */keeps:150} as const;
export function tributeKind(g:Game,from:number,to:number,amount:number):'food'|'wood'{return reserveSeconds(g,to)<TRIBUTE_GOODS.wants&&reserveSeconds(g,from)>TRIBUTE_GOODS.keeps&&g.tribe(from).food>=amount+20?'food':'wood';}
/** Out of their store and into the carrier's hands. */
export function loadTribute(g:Game,u:Unit,to:number,most:number,least=1):number{
 const t=g.tribe(u.team),kind=tributeKind(g,u.team,to,most),n=Math.floor(Math.min(most,Math.max(0,t[kind]||0)));if(n<least)return 0;
 t[kind]-=n;u.carry=n;u.carryType=kind;u.carryFood=kind==='food'?'provisions':undefined;return n;
}
export const isTribute=(u:Unit)=>u.carryType==='wood'||u.carryType==='food';
/** Set down in a store: the overlord's, or home again. */
export function setTributeDown(g:Game,u:Unit,team:number,n:number){if(u.carryType==='food')receiveFood(g,team,n,u.carryFood);else g.tribe(team).wood+=n;u.carry-=n;if(u.carry<=0){u.carry=0;u.carryType=null;u.carryFood=undefined;}}
export const tributeWord=(u:Unit)=>u.carryType==='food'?'food':'logs';
