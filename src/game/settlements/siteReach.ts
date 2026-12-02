/**
 * Founding-site reach (AUTO2). A new hearth is built by people who walk there, clear its trees and carry the wood home, so a site that
 * sits across a river or lake, a few dozen metres away as the crow flies but hundreds by the only dry route, stalls for ever with the hall
 * paid for and at build 0. This is the one place that runs a real walking search for that question; the settlements runtime itself never
 * does (routes.ts estimates). It is only called for choosing/validating a site and for the stall rescue, never in a per-tick review.
 */
import type {Game} from '../sim';
import {findPath} from '../navigation';

export const SITE_REACH_RULES={detourRatio:1.6,detourSlackMetres:30,budget:60000,snapCells:6} as const;
type P={x:number;z:number};
const cellOf=(g:Game,p:P)=>{const W=g.walkW,c=g.world.size/W,ix=Math.max(0,Math.min(W-1,Math.floor((p.x+g.world.size/2)/c))),iz=Math.max(0,Math.min(W-1,Math.floor((p.z+g.world.size/2)/c)));return{ix,iz,W,c};};
/** The walkable cell nearest to p (within snapCells), as a grid index, or -1. */
function snap(g:Game,p:P):number{
 const {ix,iz,W}=cellOf(g,p);if(g.walk[iz*W+ix])return iz*W+ix;
 let best=-1,bd=Infinity;const R=SITE_REACH_RULES.snapCells;
 for(let dz=-R;dz<=R;dz++)for(let dx=-R;dx<=R;dx++){const x=ix+dx,z=iz+dz;if(x<0||z<0||x>=W||z>=W||!g.walk[z*W+x])continue;const d=dx*dx+dz*dz;if(d<bd){bd=d;best=z*W+x;}}
 return best;
}
/** Walking metres along the real walkable grid from a to b, or null when there is no dry route (or the search budget runs out). */
export function walkRouteMetres(g:Game,a:P,b:P):number|null{
 const s=snap(g,a),e=snap(g,b);if(s<0||e<0)return null;if(s===e)return Math.hypot(a.x-b.x,a.z-b.z);
 const path=findPath(g.walk,g.walkW,s,e,SITE_REACH_RULES.budget);if(!path)return null;
 const c=g.world.size/g.walkW;let prev=s,m=0;for(const n of path){m+=((n%g.walkW!==prev%g.walkW)&&(Math.floor(n/g.walkW)!==Math.floor(prev/g.walkW))?Math.SQRT2:1)*c;prev=n;}
 return m;
}
/** True when a site is reachable on foot from `from` by a route not absurdly longer than the straight line (a river detour fails). */
export function siteReachable(g:Game,from:P,site:P):boolean{
 const d=Math.hypot(site.x-from.x,site.z-from.z),m=walkRouteMetres(g,from,site);
 return m!==null&&m<=d*SITE_REACH_RULES.detourRatio+SITE_REACH_RULES.detourSlackMetres;
}
/** True when there is any dry route at all (the lenient test for a site the player chose by hand). */
export function siteConnected(g:Game,from:P,site:P):boolean{return walkRouteMetres(g,from,site)!==null;}

