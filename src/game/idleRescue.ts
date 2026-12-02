// STAB1 (BT4-3): with Auto work off nobody works until told, and a default start lost its five people by t~1200 with only a chip to say so.
// This is the loud half of that hint and a last-resort rescue. Once, shortly after the start, a banner says nobody is working; if people are
// still waiting for orders while the larder is about to run out, they are put on Food through the ordinary Food order (the player can re-order
// them at once). Auto work on, or anybody already working, leaves everything alone. Optional state: none (rate limits live beside the game).
import type {Game} from './sim';
import {reserveSeconds,isDependent} from './settlement';

export const IDLE_RESCUE_RULES={alertAfter:45,rescueBelowSeconds:240,rescueEvery:30} as const;
const R=IDLE_RESCUE_RULES;
const alerted=new WeakSet<Game['state']>(),lastRescue=new WeakMap<Game['state'],number>();

const waitingAdults=(g:Game)=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)&&!u.jobLock&&!u.expedition&&!u.scout&&!u.trade&&(u.order==='hold'||u.order==='idle'));
const adultCount=(g:Game)=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)).length;

/** Once a second from the economy tick. Returns the number of people sent to Food (0 mostly). */
export function tickIdleRescue(g:Game):number{
 const st=g.state;if(st.autoWorkEnabled!==false||st.ended||st.paused||!g.tribe(0)?.alive||st.founding||g.awaitingStart)return 0;
 const waiting=waitingAdults(g);if(!waiting.length)return 0;
 const everyone=waiting.length>=adultCount(g);
 if(everyone&&st.time>=R.alertAfter&&!alerted.has(st)){alerted.add(st);g.banner(`Nobody is working: Auto work is off. Select your people and press Food, or turn Auto work on.`,10);}
 if(reserveSeconds(g,0)>=R.rescueBelowSeconds||(lastRescue.get(st)??-Infinity)+R.rescueEvery>st.time)return 0;
 lastRescue.set(st,st.time);
 const before=g.selectedUnits().map(u=>u.id);
 g.clearSelect();for(const u of waiting)u.selected=true;
 g.assignJob('food');
 g.clearSelect();for(const u of g.state.units)if(before.includes(u.id))u.selected=true;
 g.banner(`Food is running out and ${waiting.length===1?'one person was':`${waiting.length} people were`} idle: sent to gather food. Select them to give other orders.`,8);
 return waiting.length;
}
