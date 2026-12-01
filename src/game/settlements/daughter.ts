/**
 * Charters and daughter cities (DESIGN-languages-civs-settlements.md sections 5.3, 5.5).
 *
 * A daughter city is independent from the day it can stand: the player pays the party (the residents who go) and the first stores (the
 * executor's share of stores in proportion to its people, taken from the player, never created). It becomes a new society through the
 * same executor as secession, with the friendliest parting: high trust, a truce, a daughter of the player's language and a standing
 * trade route. Until it has enough free residents (BREAKAWAY_SOCIETY_RULES.minResidents) the hall carries intent 'daughter': it is not
 * tracked, adds no overstretch and sends no levy, and the review founds it as soon as the executor accepts.
 */
import type {Game} from '../sim';
import {BREAKAWAY_SOCIETY_RULES,breakawayResidents} from '../societyBreakaway';
import {CHARTERS,type Charter,type HallRecord} from './schema';
import {effectiveLevy} from './charters';
import {secedeHall,type SecessionResult} from './secession';

export type CharterResult={ok:boolean;reason:string};
export function newHallRecord(hall:number,charter:Exclude<Charter,'daughter'>,now:number):HallRecord{
 return{hall,charter,foundedAt:now,motive:'land',levy:0,allegiance:60,stage:'loyal',terms:[],routeMetres:0,routeRev:-1};
}
/**
 * Sets (at founding, on the site or the finished hall) or regrants a hall's charter. 'daughter' marks it to leave as a daughter city.
 * Regranting is how the 'regrant as a chartered town' choice is answered at autonomous. The capital has no charter.
 */
export function setHallCharter(g:Game,hall:number,charter:Charter):CharterResult{
 const st=g.state.settlements;if(!st)return{ok:false,reason:'Settlement records are off in this game'};
 if(!(CHARTERS as readonly string[]).includes(charter))return{ok:false,reason:'Unknown charter'};
 if(hall===st.capital)return{ok:false,reason:'The capital is not chartered'};
 const b=g.state.buildings.find(x=>x.id===hall&&x.type==='townhall'&&x.team===0&&x.hp>0);if(!b)return{ok:false,reason:'Not a hall of yours'};
 let rec=st.halls.find(h=>h.hall===hall);
 if(!rec){rec=newHallRecord(hall,charter==='daughter'?'town':charter,g.state.time);st.halls.push(rec);}
 if(charter==='daughter'){rec.intent='daughter';return{ok:true,reason:'This hall will leave as a daughter city once enough people live there'};}
 delete rec.intent;rec.charter=charter;rec.levy=effectiveLevy(charter,rec.levy);
 return{ok:true,reason:`Chartered as ${charter==='town'?'a chartered town':charter==='outpost'?'an outpost':'a colony'}`};
}
/** Whether the hall has enough free residents for a daughter city. */
export const daughterReady=(g:Game,hall:number)=>breakawayResidents(g,0,hall).length>=BREAKAWAY_SOCIETY_RULES.minResidents;
/** Founds the daughter city now. Refused (nothing changes) if the executor would split custody or the hall has too few free residents. */
export function foundDaughterCity(g:Game,hall:number):SecessionResult{
 if(!g.state.settlements)return{ok:false,reason:'Settlement records are off in this game'};
 if(!daughterReady(g,hall))return{ok:false,reason:`A daughter city needs at least ${BREAKAWAY_SOCIETY_RULES.minResidents} free residents living at the hall`};
 return secedeHall(g,hall,'daughter');
}
