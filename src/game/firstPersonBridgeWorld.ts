import type {Game} from './sim';
import type {FirstPersonWorld,Circle,SolidRect} from './firstPerson';
import {bridgeHeight,onBridge} from './transport';
/** The same live deck geometry the strategic villagers walk on, but with the
 * actual finished membership rather than an inferred raised river bed.
 * Snapshot the small deck list once per camera frame, not per movement probe. */
export function firstPersonGameWorld(g:Game,solids:readonly SolidRect[],circles:readonly Circle[]=[]):FirstPersonWorld{
 const bridges=g.state.buildings.filter(b=>b.type==='bridge'&&b.bridge&&g.finished(b));
 const bridgeAt=(x:number,z:number)=>bridges.find(b=>onBridge(b.bridge!,x,z))?.bridge;
 return{solids,circles,half:g.world.size/2,bridgeAt,
  height:(x,z)=>{const span=bridgeAt(x,z);return span?bridgeHeight(g,span,x,z):g.height(x,z);},
  water:(x,z)=>g.waterAt(x,z)};
}
