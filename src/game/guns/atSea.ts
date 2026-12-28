import type {Game} from '../sim';
/** What bursts beside a ship harms her hull. Set by the war at sea (sea/war.ts); a leaf, so that both can load in any order. */
/** Is she under water and unseen from so far? */
export const hidden:{under?:(g:Game,b:{planId?:string},metres:number)=>boolean}={};
export const atSea:{hit?:(g:Game,team:number,x:number,z:number,r:number,harm:number,by:number)=>void}={};
