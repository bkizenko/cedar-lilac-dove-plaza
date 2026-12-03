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
/** PLAY1 (BT10-1): sites waiting for a material are demand too. The barracks sat 1300 s on 16 stone because the stock (9-25) was 'near' a floor sized for the head count and the crew
 * cap (15% of the adults) was tuned for upkeep, not for a 40-stone building: a site that cannot pay now raises the target to everything the waiting plans cost together,
 * lowers the food-reserve bar and widens the crew. Plans pay in full from stock, so the stock has to reach their sum, not their shortfall. */
export const SITE_LABOUR_RULES={/** food reserve (seconds) below which even a waiting site does not draw hands */minReserve:120,woodShare:.45,stoneShare:.4,/** at least this many hands on a material a site is waiting for */minCrew:3,/** stock held above the plans' sum so the next plan is not starved the moment one pays */slack:6} as const;
export function siteNeeds(g:Game,team=0):{wood:number;stone:number}{
 const out={wood:0,stone:0},t=g.tribe(team);if(!t)return out;
 for(const b of g.state.buildings){
  if(b.team!==team||b.hp<=0||b.planPaused)continue;
  const c=b.plannedCost;if(!c)continue;
  if((c.wood||0)>(t.wood||0)||(c.stone||0)>(t.stone||0)){out.wood+=c.wood||0;out.stone+=c.stone||0;}
 }
 return out;
}
/** Per kind: is some plan waiting for it? (A plan that needs only logs does not widen the stone crew.) */
const siteWaits=(g:Game,team=0)=>{const t=g.tribe(team);const w={wood:false,stone:false};if(!t)return w;for(const b of g.state.buildings){if(b.team!==team||b.hp<=0||b.planPaused||!b.plannedCost)continue;if((b.plannedCost.wood||0)>(t.wood||0))w.wood=true;if((b.plannedCost.stone||0)>(t.stone||0))w.stone=true;}return w;};
export const labourFloors=(g:Game,pop=g.popNow(0))=>{const n=siteNeeds(g,0);return {wood:Math.max(R.woodBase+(R.woodPerPerson+(calendar(g).phase>=2?R.coldSeasonPerPerson:0))*pop,n.wood?n.wood+SITE_LABOUR_RULES.slack:0),stone:Math.max(R.stoneBase+R.stonePerPerson*pop,n.stone?n.stone+SITE_LABOUR_RULES.slack:0)};};
/** Priority bonuses for `u`'s next assignment: nonzero for a kind whose stock is under its floor while fewer than the crew cap already work it. */
export function labourBoosts(g:Game,u:Unit):LabourBoost|null{
 if(u.team!==0||g.state.autoWorkEnabled!==true||!sharedRoutes(g)||u.jobLock)return null;
 const reserve=reserveSeconds(g,0),waits=siteWaits(g,0);if(reserve<(waits.wood||waits.stone?SITE_LABOUR_RULES.minReserve:R.minReserve))return null;
 const t=g.tribe(0);if(!t)return null;
 const pop=g.popNow(0),f=labourFloors(g,pop);
 const wantWood=(t.wood||0)<f.wood&&(reserve>=R.minReserve||waits.wood),wantStone=(t.stone||0)<f.stone&&(reserve>=R.minReserve||waits.stone);if(!wantWood&&!wantStone)return null;
 let adults=0,wood=0,stone=0;
 for(const p of g.state.units){
  if(p.team!==0||p.hp<=0||p.type!=='worker'||p.militia||isDependent(g,p))continue;
  adults++;if(p===u||p.order!=='gather')continue;
  if(p.job==='wood')wood++;else if(p.job==='stone')stone++;
 }
 const S=SITE_LABOUR_RULES,woodCap=Math.max(waits.wood?S.minCrew:1,Math.ceil(adults*(waits.wood?S.woodShare:R.woodShare))),stoneCap=Math.max(waits.stone?S.minCrew:1,Math.ceil(adults*(waits.stone?S.stoneShare:R.stoneShare)));
 return {wood:wantWood&&wood<woodCap?R.boost:0,stone:wantStone&&stone<stoneCap?R.boost:0};
}
/** Auto work on a shared-routes world with the stone stock under its floor: the trigger for an anchor miner and a quarry plan when no outcrop is worked. */
export const stoneShort=(g:Game)=>g.state.autoWorkEnabled===true&&sharedRoutes(g)&&(g.tribe(0)?.stone||0)<labourFloors(g).stone;
