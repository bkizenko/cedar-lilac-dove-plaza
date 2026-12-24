import type {Game} from '../game/sim';
import {bridgeHeight,type BridgeSpan} from '../game/transport';
/** Mesh and ghost use the two actual elevated walking endpoints rather than
 * the terrain underneath them. The rigid model interpolates those endpoints;
 * both can be flat even on uneven banks when a perched river raises the deck. */
export function bridgeDeckPose(g:Game,s:BridgeSpan){
 const dx=s.bx-s.ax,dz=s.bz-s.az,length=Math.hypot(dx,dz);
 const a=bridgeHeight(g,s,s.ax,s.az),b=bridgeHeight(g,s,s.bx,s.bz),rise=b-a;
 return{x:(s.ax+s.bx)/2,z:(s.az+s.bz)/2,y:(a+b)/2,yaw:Math.atan2(dx,dz),pitch:-Math.atan2(rise,length),scaleZ:Math.hypot(length,rise)/12};
}
