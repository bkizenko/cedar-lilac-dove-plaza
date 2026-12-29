/** Tells the drawing of a wall piece which side the town lies on and whether steps lean on it, as bits beside its neighbours'. */
import type {Game} from '../game/sim';
import type {Building} from '../game/types';
import {inward} from '../game/wallTop';
import {wallNet} from '../game/wallStairs';
import {FACE} from './build3d/early/lines';
export function wallFace(g:Game,b:Building,/** a piece drawn along its own line stands turned by this much */yaw?:number):number{
 if(b.plannedCost)return 0;const camp=g.state.buildings.find(o=>o.team===b.team&&o.type==='townhall'&&o.hp>0)??g.campOf(b.team),i=inward(g,b),stairs=wallNet(g).stairs.has(b.id);let f:number=FACE.known;
 if(yaw!==undefined){if(i.x*Math.sin(yaw)+i.z*Math.cos(yaw)>0)f|=FACE.inZ;if(stairs){f|=FACE.stairs;if(Math.abs(i.z)*Math.cos(yaw)-Math.abs(i.x)*Math.sin(yaw)<0)f|=FACE.turned;}return f;}
 if((i.z||camp.z-b.z)>0)f|=FACE.inZ;if((i.x||camp.x-b.x)>0)f|=FACE.inX;if(stairs)f|=FACE.stairs;return f;
}
