/**
 * Rumours of arrivals (design section 4.4, "warning stage"). Pure text and filtering over CivsState.rumours.
 * From a trader of a known society when the player has one in contact, otherwise from a lookout. Reporting
 * (realm reports or banners) is wiring and belongs to package C2.
 */
import {ARRIVAL_DEFS} from './arrivals';
import type {CivsState,Rumour,RumourSide} from './schema';

const SIDE_WORD:Record<RumourSide,string>={n:'north',e:'east',s:'south',w:'west'};
const TRADER_LINE:Record<Rumour['kind'],string>={
 landSeekers:'Traders say families with their herds are moving in from the {side}, looking for land.',
 tradersPost:'Traders say merchants from beyond the {side} are looking for a harbour to trade from.',
 exiles:'Traders say a defeated house is coming from the {side}, looking for a hearth.',
 seaRaiders:'Traders say a people in long boats is working in from the {side}.',
 veteransColony:'Traders say armed settlers are marching in from the {side} to hold a frontier.',
};
const LOOKOUT_LINE:Record<Rumour['kind'],string>={
 landSeekers:'A lookout sees dust and many travellers on the {side} horizon.',
 tradersPost:'A lookout sees sails of an unknown cut off the {side}.',
 exiles:'A lookout sees a worn band coming slowly from the {side}.',
 seaRaiders:'A lookout sees long hulls off the {side} coast.',
 veteransColony:'A lookout sees columns under arms on the {side} road.',
};
const WHY_LINE:Record<NonNullable<Rumour['why']>,string>={hunger:' The harvests failed there.',war:' They were beaten in a war.',crowding:' There is no land left there.',riches:' They have heard of this coast.'};
export type RumourReport={id:number;at:number;lands:number;side:RumourSide;kind:Rumour['kind'];source:'trader'|'lookout';text:string;label:string};
export function rumourReport(r:Rumour):RumourReport{
 const trader=r.heardFrom!==undefined,line=(trader?TRADER_LINE:LOOKOUT_LINE)[r.kind].replace('{side}',SIDE_WORD[r.side])+(r.why?WHY_LINE[r.why]:'');
 return {id:r.id,at:r.at,lands:r.lands,side:r.side,kind:r.kind,source:trader?'trader':'lookout',text:line,label:ARRIVAL_DEFS[r.kind].label};
}
/** Rumours the player may show now: written, not yet landed. */
export const liveRumours=(civs:CivsState,time:number)=>civs.rumours.filter(r=>r.at<=time&&r.lands>=time).sort((a,b)=>a.at-b.at||a.id-b.id).map(rumourReport);
/** Drops rumours that landed long ago without being consumed (a save repair aid). Mutates; returns how many left. */
export function pruneRumours(civs:CivsState,time:number,staleSeconds=1800){
 const keep=civs.rumours.filter(r=>r.lands+staleSeconds>=time),n=civs.rumours.length-keep.length;civs.rumours=keep;return n;
}
