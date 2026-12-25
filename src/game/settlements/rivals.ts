/** Another people's town on the same scale as the player's (terms.ts, bonds.ts): its record is brought up to date and read. */
import type {Game} from '../sim';
import {firstTown} from './purpose';
import {keepBond,realmOf,viewTown} from './bonds';
import {evaluateHall,independenceReady,topTerms,type HallView} from './terms';

export function rivalFeeling(g:Game,team:number,hallId:number):{allegiance:number;reasons:string[];view:HallView}|null{
 const b=g.state.buildings.find(x=>x.id===hallId&&x.team===team&&x.type==='townhall'&&x.hp>0),cap=firstTown(g,team);if(!b||!cap||cap===b)return null;
 keepBond(g,b,cap);const view=viewTown(g,b,cap),ev=evaluateHall(view,realmOf(g,team,cap));
 return{allegiance:ev.allegiance,view,reasons:topTerms(ev.terms.filter(t=>ev.allegiance>45?t.value>0:t.value<0)).map(t=>t.cause)};
}
export {independenceReady};
