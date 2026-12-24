/** The list of systems. Leaf module, so each may enter itself while the game is still loading. */
import type {Game} from '../../sim';
import type {Building} from '../../types';
export type EraCard={title:string;lines:string[];choices?:{id:string;label:string;on?:boolean;issue?:string|null}[]};
type Review=(g:Game,team:number,years:number)=>void;
export type EraPart={/** choice ids start with this and a colon */id:string;review?:Review;card?:(g:Game,b:Building)=>EraCard|null;choose?:(g:Game,team:number,b:Building,choice:string)=>string|null;
 /** points of unrest spared (above 0) or added (below 0) and why */mood?:(g:Game,team:number)=>{calm:number;why:string}|null};
export const parts:EraPart[]=[];
export function registerEraPart(p:EraPart){const i=parts.findIndex(x=>x.id===p.id);if(i>=0)parts[i]=p;else parts.push(p);}
