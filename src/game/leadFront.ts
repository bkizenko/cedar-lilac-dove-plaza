/** The player in the front line, in the body of one of the people: those round them hit harder, hold longer and keep better order. */
import type {Game} from './sim';
import type {Unit} from './types';
export const LEAD_FRONT={/** metres round the one who leads */reach:28,/** an enemy this near him: he is in it himself */front:26,blow:1.25,fear:.45,heart:.05,/** order learned a second */order:.004} as const;
const lead=new WeakMap<Game,Unit>(),near=new WeakMap<Game,{at:number;yes:boolean}>();
export const setLead=(g:Game,u:Unit)=>{lead.set(g,u);};export const endLead=(g:Game,u:Unit)=>{if(lead.get(g)===u)lead.delete(g);};
/** Whether this one fights under the player's eyes. */
export function ledInFront(g:Game,u:Unit|undefined):boolean{
 const l=lead.get(g);if(!l||!u||u===l||u.team!==l.team||l.hp<=0||Math.hypot(l.x-u.x,l.z-u.z)>LEAD_FRONT.reach)return false;
 let n=near.get(g);if(!n||g.state.time-n.at>.5||g.state.time<n.at)near.set(g,n={at:g.state.time,yes:g.state.units.some(f=>f.hp>0&&!f.prisoner&&f.team!==l.team&&Math.hypot(f.x-l.x,f.z-l.z)<LEAD_FRONT.front&&g.isFoe(l.team,f.team))});return n.yes;
}
