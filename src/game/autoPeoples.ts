/** Auto for every other people, through the very functions the player's village uses. Called at each people's own thinking pace (sim.rivalTick:
 *  staggered, and quicker or slower with the difficulty); every planner below keeps its own review clock for each people. */
import type {Game} from './sim';
import {sharedAuto} from './autoScope';
import {foodGuardPullHands} from './foodGuard';
import {planFoodField} from './foodPlan';
import {urgentFoodResponse} from './foodGuard';
import {tickAutoClothing} from './autoClothing';
export function runPeopleAuto(g:Game,team:number):void{
 if(team===0||!sharedAuto(g,team))return;
 foodGuardPullHands(g,team);
 g.quietly(()=>{
  planFoodField(g,team);
  if(!urgentFoodResponse(g,undefined,team))tickAutoClothing(g,team);
 });
}
