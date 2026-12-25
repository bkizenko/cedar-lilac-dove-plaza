/** What a war is for. One aim, chosen by whoever leads it from what the ruler has resolved on, what was done to them and what they lack; it decides what the host does in the town and when the war is over. */
import type {Game} from '../sim';
import {strategyOf} from '../strategy/state';
import {societyRelation} from '../societyRelations';
import {reserveSeconds} from '../settlement';
import {goalAgainst} from '../townWar';
import type {TownGoal} from '../townGoal';
export const WAR_AIMS=['land','rule','tribute','plunder','people','revenge'] as const;
export type WarAim=typeof WAR_AIMS[number];
export function aimAgainst(g:Game,team:number,target:number):WarAim{
 const course=strategyOf(g.state,team)?.course[target],goal=goalAgainst(g,team,target);
 if(course==='take')return g.popCap(team)-g.popNow(team)<=2?'land':'rule';
 if(reserveSeconds(g,team)<200)return 'plunder';
 if(course==='squeeze')return 'tribute';
 if(societyRelation(g,team,target).grievance>=.45)return 'revenge';
 return goal==='conquer'?'rule':goal==='prisoners'?'people':goal==='burn'?'revenge':'plunder';
}
/** What the people sent there are told to do. */
export const goalFor=(g:Game,team:number,target:number,aim?:WarAim):TownGoal=>aim==='land'||aim==='rule'||aim==='tribute'?'conquer':aim==='plunder'?'raid':aim==='people'?'prisoners':goalAgainst(g,team,target);
/** Said to those it is aimed at. */
export const AIM_WORDS:Record<WarAim,string>={land:'to take your land',rule:'to rule you',tribute:'to make you pay tribute',plunder:'to empty your stores',people:'to take prisoners',revenge:'to answer the wrongs you did them'};
