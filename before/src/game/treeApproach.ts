import type {Game} from './sim';
import type {Unit,ResourceNode} from './types';

/** A distant tree can be on a different contour from the cutter. Applying
 * the single-step climb limit to that whole journey keeps moving the goal
 * as the worker climbs. Survey the trunk at its own elevation. Steering
 * still checks every physical step and gathering still requires contact. */
export function treeApproach(g:Game,u:Unit,tree:ResourceNode,maxStepHeight:number){
  const {x,z}=tree;
  if(g.state.worldOptions?.flowFieldVersion===1&&!u.haulage&&!u.boat&&!u.hullRecovery){
    const y=g.travelHeight(x,z);
    if(Math.abs(y-u.y)>maxStepHeight&&g.walkable(x,z)&&g.canStep({...u,y},x,z)&&
       g.workBoard.connected(g,u.x,u.z,x,z))return {x,z};
  }
  return g.nearestWalk(u,x,z);
}
