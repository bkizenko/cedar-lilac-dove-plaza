// AGE6 (AGE-06 slice 1): Auto villages use flint. The crafting shelter is laid out once the larder is rich and nothing else is under construction, one hand knaps flint from quarried
// stone when the tool stock is short, and flint axes and picks are made into the stores; equipWorkTool already draws the best stocked tool for every woodcutter and miner.
// Every step is an existing paid recipe (knapFlint, makeFlintAxe, makeFlintPick) with its real cost; stone is only spent while the stores keep a floor above the batch.
// Team 0, Auto work on, shared-routes (flowFieldVersion 1) worlds with survival only (age6On + autoWorkEnabled); default and hash worlds are untouched. No saved state: the review clock is a WeakMap.
import {mayLeave,seasonSafe} from './autoWorth';
import type {Game} from './sim';
import {sharedAuto,perPeople} from './autoScope';
import type {BldType} from './types';
import {reserveSeconds,stoneShortage} from './settlement';
import {WORK_TOOLS,WORK_TOOL_IDS,toolClassFor} from './workTools';
import {beginProduction,productionIssue} from './production';
import {AGE6_RULES,age6On} from './ladder/age6';
import {fetchFlint,flintWorld,nearestFlint} from './flint';
import {freeHand,atStores,walkToStores,busyAt,clockOf} from './autoWool';

const R=AGE6_RULES;
/** Where flint is picked up instead of cut from quarried stone it is a stone age people's first good tool, so a small band looks for it with a modest larder. */
const need_=(g:Game)=>flintWorld(g)?{minPop:7,buildReserve:300,minReserve:200}:R;
export const age6AutoOn=(g:Game,team=0)=>R.auto&&age6On(g)&&sharedAuto(g,team)&&g.state.survivalVersion===1&&!g.state.ended&&!!g.tribe(team)?.alive;
const items_=(g:Game,team=0)=>(g.tribe(team).items||{}) as Record<string,number>;
const mine=(g:Game,type:string,team=0)=>g.state.buildings.filter(b=>b.team===team&&b.type===type&&b.hp>0);
/** Flint or better: the tiers at or above flint in a woodcutter's or miner's hands. */
const BETTER=new Set(['flint','copper','bronze','iron']);
type Cls='axe'|'pickaxe';
/** Gatherers of this class whose held tool is not flint or better (bare hands, bone or plain stone). Pure read. */
export function toolsLacking(g:Game,cls:Cls,team=0):number{
 let n=0;
 for(const u of g.state.units){
  if(u.team!==team||u.hp<=0||u.type!=='worker'||u.order!=='gather'||!u.node)continue;
  const kind=g.resKind(u.node as never);if(!kind||toolClassFor(kind,u.node as never)!==cls)continue;
  const held=u.workTools?.[cls];if(held&&held.left>0&&BETTER.has(WORK_TOOLS[held.id].tier))continue;
  n++;
 }
 return n;
}
/** Stocked tools of this class that are flint or better, already waiting in the stores. */
export function betterToolsStocked(g:Game,cls:Cls,team=0):number{
 const it=items_(g,team);return WORK_TOOL_IDS.filter(id=>WORK_TOOLS[id].cls===cls&&BETTER.has(WORK_TOOLS[id].tier)).reduce((n,id)=>n+(it[id]||0),0);
}
/** How many flint tools of a class the village still wants: the hands that lack a flint-or-better tool, less what the stores already hold, capped at the stock size. */
export const flintToolWant=(g:Game,cls:Cls,team=0)=>Math.max(0,Math.min(cls==='axe'?R.axeStock:R.pickStock,toolsLacking(g,cls,team)-betterToolsStocked(g,cls,team)));
/** Auto growth asks for a crafting shelter when the larder is rich and woodcutters or miners lack a flint-or-better tool. Pure read. */
export function flintBuildWanted(g:Game,team=0):BldType|null{
 if(!age6AutoOn(g,team)||g.popNow(team)<need_(g).minPop||mine(g,'workshop',team).length)return null;
 if(!mine(g,'hearth',team).some(b=>g.finished(b)))return null;
 // the shelter is 18 logs and 2 stone: it may start beside a few other open sites (the village is almost always building something); no spare-bed condition, the housing want is tried first anyway
 if(g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type!=='farm'&&!g.finished(b)).length>R.openSites)return null;
 if(!seasonSafe(g,team,need_(g).buildReserve)||(g.tribe(team).stone||0)<R.minStone)return null;
 if(!flintToolWant(g,'axe',team)&&!flintToolWant(g,'pickaxe',team)||flintWorld(g)&&!(items_(g,team).flint>0)&&!nearestFlint(g,team))return null;
 return 'workshop';
}
/** The next flint recipe the stock calls for, or null. Pure read. Tools are made only for hands that lack a better one; knapping needs stone no unpaid plan wants. */
export function flintStep(g:Game,team=0):'makeFlintAxe'|'makeFlintPick'|'knapFlint'|null{
 const i=items_(g,team),stone=g.tribe(team).stone||0,flint=i.flint||0,wantAxe=flintToolWant(g,'axe',team),wantPick=flintToolWant(g,'pickaxe',team);
 if(wantAxe&&flint>=R.axeFlint)return 'makeFlintAxe';
 if(wantPick&&flint>=R.pickFlint)return 'makeFlintPick';
 const need=wantAxe*R.axeFlint+wantPick*R.pickFlint;
 if(flintWorld(g))return null; // it is fetched, not cut from any stone
 if(need>flint&&flint<R.flintCap&&stone>=R.minStone+R.knapStone&&!stoneShortage(g,team))return 'knapFlint';
 return null;
}
const next=perPeople();
/** Once per second from the main step; reviews every 5 s. */
export function tickAutoFlint(g:Game,team=0){
 if(!age6AutoOn(g,team)||!next.due(g.state,team,5))return false;
 if(flintWorld(g)&&mayLeave(g,team,need_(g).minReserve,1,60)){const need=flintToolWant(g,'axe',team)*R.axeFlint+flintToolWant(g,'pickaxe',team)*R.pickFlint;if(need>(items_(g,team).flint||0)&&mine(g,'workshop',team).some(b=>g.finished(b)))fetchFlint(g,team);}
 const recipe=flintStep(g,team);if(!recipe||!mayLeave(g,team,need_(g).minReserve,1,60))return true;
 const b=mine(g,'workshop',team).find(b=>g.finished(b)&&!busyAt(g,b,team));if(!b)return true;
 const c=clockOf(g,team);
 const hands=g.state.units.filter(u=>freeHand(g,u,team)&&u.order!=='gather'&&!u.productionProjectId);
 const here=hands.filter(u=>atStores(g,u,team)).sort((a,b2)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(b2.x-b.x,b2.z-b.z));
 for(const u of here){if(productionIssue(g,recipe,b.id,u.id))continue;if(beginProduction(g,recipe,b.id,u.id))return true;}
 if(here.length)return true;
 const idle=hands.find(u=>u.order==='idle'&&!atStores(g,u,team));if(idle)walkToStores(g,idle,c,team);
 return true;
}
