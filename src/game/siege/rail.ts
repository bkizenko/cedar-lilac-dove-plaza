/** Rails near a place: a railway gun is built beside them and never leaves them. */
import type {Game} from '../sim';
import {routeCorridors} from '../routeWear';
import {railLaid} from '../ladder/rail';
export function nearestLineTo(g:Game,b:{x:number;z:number},reach=60):boolean{
 for(const c of routeCorridors(g))if(railLaid(c))for(let i=0;i+1<c.pts.length;i+=2)if(Math.hypot(b.x-c.pts[i],b.z-c.pts[i+1])<=reach)return true;
 return false;
}
