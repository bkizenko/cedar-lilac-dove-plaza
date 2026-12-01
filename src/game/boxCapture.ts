import type {Game} from './sim';
import type {Critter} from './types';
import {HERD} from './husbandry';
import {HERD_SPECIES} from './animalSpecies';
import type {HusbandryCommand} from './husbandryCommands';
/** A clicked or boxed animal is led home from farther than a pen-side search; the route must still be walkable. */
export const MAX_LEAD_METERS=HERD.searchRadiusMeters*2;
/** Most animals one drag-box can order at once (each needs its own handler, food and pen place anyway). */
export const BOX_CAPTURE_LIMIT=8;
/** One ordinary capture order per boxed, visible, herd-capable wild animal, aimed at its nearest pen within lead range.
 *  Admission, food, handlers and pen room are still judged per animal by the existing capture executor. */
export function boxCaptureCommands(g:Game,animals:readonly Critter[]):HusbandryCommand[]{
 const pens=g.state.buildings.filter(b=>b.team===0&&b.type==='pen'&&b.hp>0&&g.finished(b));
 const out:HusbandryCommand[]=[];
 for(const a of animals){
  if(out.length>=BOX_CAPTURE_LIMIT)break;
  if(a.hp<=0||!g.state.wildlife.includes(a)||!(HERD_SPECIES as readonly string[]).includes(a.species))continue;
  let best:{id:number;d:number}|null=null;
  for(const p of pens){const d=Math.hypot(p.x-a.x,p.z-a.z);if(d<MAX_LEAD_METERS&&(!best||d<best.d))best={id:p.id,d};}
  if(best)out.push({kind:'husbandry-order',penId:best.id,action:'capture',species:a.species as HusbandryCommand['species'],animalId:a.id});
 }
 return out;
}
/** One-line on-screen rule for a plain drag box (no modifier key; Macs have no handy Alt). */
export const BOX_CAPTURE_HINT='Drag a box over wild herd animals to capture them into the nearest pen; a box that holds your own people selects them instead (unless a pen or wild herd animal is selected).';
export type BoxDragIntent={mode:'capture';orders:HusbandryCommand[]}|{mode:'select'};
/** Decide what a plain drag box means from what is inside it.
 *  Capture when the box holds wild herd animals a finished pen can take AND either no own people are boxed,
 *  or the player is already in a capture context (a pen or a wild herd animal selected, or Alt held).
 *  Otherwise the drag is an ordinary selection / gather box. Logging mode always marks trees. */
export function boxDragIntent(g:Game,box:{animals:readonly Critter[];ownUnitsBoxed:number;altKey?:boolean;loggingMode?:boolean}):BoxDragIntent{
 if(box.loggingMode||!box.animals.length)return{mode:'select'};
 const orders=boxCaptureCommands(g,box.animals);
 if(!orders.length)return{mode:'select'};
 const sb=g.state.selBld,selPen=!!sb&&sb.team===0&&sb.type==='pen';
 const selHerd=!!g.selectedCritter&&(HERD_SPECIES as readonly string[]).includes(g.selectedCritter.species);
 const context=!!box.altKey||selPen||selHerd;
 return box.ownUnitsBoxed===0||context?{mode:'capture',orders}:{mode:'select'};
}
