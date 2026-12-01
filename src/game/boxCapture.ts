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
