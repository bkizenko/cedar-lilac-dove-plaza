// AUTO5 (BT9-7): Auto work left wood and stone starved. BT9 seed 178642132: jobs were 24-30 food of 30-37, 0-6 wood, 0-2 stone from t2754 on, a lookout trial waited on 2 stone for 4000 s,
// and in winter 15 of 37 were cold. The work board scores timber at 95 - 0.35 x stock and stone at 65 - 0.4 x stock against forage at 80+, so a village with a hundred logs and a few
// stone never sends anyone. Here the player society's Auto work names a stock floor for each (a few logs per head, more as the cold season nears; a little stone) and, while the stock is
// under its floor and food is safe, lends a bounded crew a priority bonus above routine food work. Shared-routes worlds with Auto work on only (default/hash worlds are untouched).
import type {Game} from './sim';
import type {Unit} from './types';
import {calendar,isDependent,reserveSeconds} from './settlement';
import {sharedRoutes} from './entrances';

export const AUTO_LABOUR_RULES={woodBase:40,woodPerPerson:4,/** extra logs per head from autumn: winter heating draws on the same stock */coldSeasonPerPerson:4,stoneBase:30,stonePerPerson:.5,
 /** priority added to the board's score for a task of an under-floor kind; routine food work scores ~80-210, a food emergency 180-320 and still wins */boost:130,
 /** the largest share of the adults the bonus may draw to one kind at a time */woodShare:.25,stoneShare:.15,/** below this many seconds of ready food nothing is boosted */minReserve:240} as const;
const R=AUTO_LABOUR_RULES;
export type LabourBoost={wood:number;stone:number};
export const labourFloors=(g:Game,pop=g.popNow(0))=>({wood:R.woodBase+(R.woodPerPerson+(calendar(g).phase>=2?R.coldSeasonPerPerson:0))*pop,stone:R.stoneBase+R.stonePerPerson*pop});
/** Priority bonuses for `u`'s next assignment: nonzero for a kind whose stock is under its floor while fewer than the crew cap already work it. */
export function labourBoosts(g:Game,u:Unit):LabourBoost|null{
 if(u.team!==0||g.state.autoWorkEnabled!==true||!sharedRoutes(g)||u.jobLock||reserveSeconds(g,0)<R.minReserve)return null;
 const t=g.tribe(0);if(!t)return null;
 const pop=g.popNow(0),f=labourFloors(g,pop);
 const wantWood=(t.wood||0)<f.wood,wantStone=(t.stone||0)<f.stone;if(!wantWood&&!wantStone)return null;
 let adults=0,wood=0,stone=0;
 for(const p of g.state.units){
  if(p.team!==0||p.hp<=0||p.type!=='worker'||p.militia||isDependent(g,p))continue;
  adults++;if(p===u||p.order!=='gather')continue;
  if(p.job==='wood')wood++;else if(p.job==='stone')stone++;
 }
 return {wood:wantWood&&wood<Math.max(1,Math.ceil(adults*R.woodShare))?R.boost:0,stone:wantStone&&stone<Math.max(1,Math.ceil(adults*R.stoneShare))?R.boost:0};
}
/** Auto work on a shared-routes world with the stone stock under its floor: the trigger for an anchor miner and a quarry plan when no outcrop is worked. */
export const stoneShort=(g:Game)=>g.state.autoWorkEnabled===true&&sharedRoutes(g)&&(g.tribe(0)?.stone||0)<labourFloors(g).stone;
