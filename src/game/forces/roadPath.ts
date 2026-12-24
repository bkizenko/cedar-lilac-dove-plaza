/** People on a journey take the road when it brings them there sooner. Carts and pack animals go further out of their way for it than walkers do. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {routineTraveller,routeCorridors} from '../routeWear';
import {carrierOf} from './pace';
import {carrierWalkGrid} from './bridges';
import {carrierSlopeGrid} from '../walkSlope';
import {wayByRoad,roadGainOf} from './roadPlan';

export function roadPath(g:Game,u:Unit,tx:number,tz:number):{x:number;z:number}[]|null{
 if(!g.state.forces||!routeCorridors(g).some(c=>c.surface)||u.roadWorkId!==undefined||u.militia||u.emergency||u.type!=='worker')return null;
 if(!routineTraveller(u)&&u.productionProjectId===undefined&&u.order!=='move')return null;
 const k=carrierOf(u);if(!k)return null;const to={x:tx,z:tz},way=wayByRoad(g,u,to,roadGainOf(k));if(!way)return null;
 const grid=carrierWalkGrid(g,u)||g.walk,n0=Math.round(Math.sqrt(grid.length)),steep=carrierSlopeGrid(g,u,n0),half=g.world.size/2;
 const open=(x:number,z:number)=>{const i=Math.floor((z+half)/g.world.size*n0)*n0+Math.floor((x+half)/g.world.size*n0);return !(steep[i]>=4)&&(k==='person'||grid[i]!==0)&&g.canStep(u,x,z);}; // no wheels over a weak bridge or up a face
 let from:{x:number;z:number}=u;
 for(const p of way){const n=Math.max(1,Math.ceil(Math.hypot(p.x-from.x,p.z-from.z)));for(let i=1;i<=n;i++)if(!open(from.x+(p.x-from.x)*i/n,from.z+(p.z-from.z)*i/n))return null;from=p;}
 return way;
}
