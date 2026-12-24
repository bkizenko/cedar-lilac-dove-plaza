// AGE6 (AGE-06 slice 1): Auto villages use flint. The crafting shelter is laid out once the larder is rich and nothing else is under construction, one hand knaps flint from quarried
// stone when the tool stock is short, and flint axes and picks are made into the stores; equipWorkTool already draws the best stocked tool for every woodcutter and miner.
// Every step is an existing paid recipe (knapFlint, makeFlintAxe, makeFlintPick) with its real cost; stone is only spent while the stores keep a floor above the batch.
// Team 0, Auto work on, shared-routes (flowFieldVersion 1) worlds with survival only (age6On + autoWorkEnabled); default and hash worlds are untouched. No saved state: the review clock is a WeakMap.
import type {Game} from './sim';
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
export const age6AutoOn=(g:Game)=>R.auto&&age6On(g)&&g.state.autoWorkEnabled===true&&g.state.survivalVersion===1&&!g.state.ended&&!!g.tribe(0)?.alive;
const items_=(g:Game)=>(g.tribe(0).items||{}) as Record<string,number>;
const mine=(g:Game,type:string)=>g.state.buildings.filter(b=>b.team===0&&b.type===type&&b.hp>0);
/** Flint or better: the tiers at or above flint in a woodcutter's or miner's hands. */
const BETTER=new Set(['flint','copper','bronze','iron']);
type Cls='axe'|'pickaxe';
/** Gatherers of this class whose held tool is not flint or better (bare hands, bone or plain stone). Pure read. */
export function toolsLacking(g:Game,cls:Cls):number{
 let n=0;
 for(const u of g.state.units){
  if(u.team!==0||u.hp<=0||u.type!=='worker'||u.order!=='gather'||!u.node)continue;
  const kind=g.resKind(u.node as never);if(!kind||toolClassFor(kind,u.node as never)!==cls)continue;
  const held=u.workTools?.[cls];if(held&&held.left>0&&BETTER.has(WORK_TOOLS[held.id].tier))continue;
  n++;
 }
 return n;
}
/** Stocked tools of this class that are flint or better, already waiting in the stores. */
export function betterToolsStocked(g:Game,cls:Cls):number{
 const it=items_(g);return WORK_TOOL_IDS.filter(id=>WORK_TOOLS[id].cls===cls&&BETTER.has(WORK_TOOLS[id].tier)).reduce((n,id)=>n+(it[id]||0),0);
}
/** How many flint tools of a class the village still wants: the hands that lack a flint-or-better tool, less what the stores already hold, capped at the stock size. */
export const flintToolWant=(g:Game,cls:Cls)=>Math.max(0,Math.min(cls==='axe'?R.axeStock:R.pickStock,toolsLacking(g,cls)-betterToolsStocked(g,cls)));
/** Auto growth asks for a crafting shelter when the larder is rich and woodcutters or miners lack a flint-or-better tool. Pure read. */
export function flintBuildWanted(g:Game):BldType|null{
 if(!age6AutoOn(g)||g.popNow(0)<need_(g).minPop||mine(g,'workshop').length)return null;
 if(!mine(g,'hearth').some(b=>g.finished(b)))return null;
 // the shelter is 18 logs and 2 stone: it may start beside a few other open sites (the village is almost always building something); no spare-bed condition, the housing want is tried first anyway
 if(g.state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type!=='farm'&&!g.finished(b)).length>R.openSites)return null;
 if(reserveSeconds(g,0)<need_(g).buildReserve||(g.tribe(0).stone||0)<R.minStone)return null;
 if(!flintToolWant(g,'axe')&&!flintToolWant(g,'pickaxe')||flintWorld(g)&&!(items_(g).flint>0)&&!nearestFlint(g,0))return null;
 return 'workshop';
}
/** The next flint recipe the stock calls for, or null. Pure read. Tools are made only for hands that lack a better one; knapping needs stone no unpaid plan wants. */
export function flintStep(g:Game):'makeFlintAxe'|'makeFlintPick'|'knapFlint'|null{
 const i=items_(g),stone=g.tribe(0).stone||0,flint=i.flint||0,wantAxe=flintToolWant(g,'axe'),wantPick=flintToolWant(g,'pickaxe');
 if(wantAxe&&flint>=R.axeFlint)return 'makeFlintAxe';
 if(wantPick&&flint>=R.pickFlint)return 'makeFlintPick';
 const need=wantAxe*R.axeFlint+wantPick*R.pickFlint;
 if(flintWorld(g))return null; // it is fetched, not cut from any stone
 if(need>flint&&flint<R.flintCap&&stone>=R.minStone+R.knapStone&&!stoneShortage(g))return 'knapFlint';
 return null;
}
const next=new WeakMap<Game['state'],number>();
/** Once per second from the main step; reviews every 5 s. */
export function tickAutoFlint(g:Game){
 if(!age6AutoOn(g)||g.state.time<(next.get(g.state)??-Infinity))return false;
 next.set(g.state,g.state.time+5);
 if(flintWorld(g)&&reserveSeconds(g,0)>=need_(g).minReserve){const need=flintToolWant(g,'axe')*R.axeFlint+flintToolWant(g,'pickaxe')*R.pickFlint;if(need>(items_(g).flint||0)&&mine(g,'workshop').some(b=>g.finished(b)))fetchFlint(g,0);}
 const recipe=flintStep(g);if(!recipe||reserveSeconds(g,0)<need_(g).minReserve)return true;
 const b=mine(g,'workshop').find(b=>g.finished(b)&&!busyAt(g,b));if(!b)return true;
 const c=clockOf(g);
 const hands=g.state.units.filter(u=>freeHand(g,u)&&u.order!=='gather'&&!u.productionProjectId);
 const here=hands.filter(u=>atStores(g,u)).sort((a,b2)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(b2.x-b.x,b2.z-b.z));
 for(const u of here){if(productionIssue(g,recipe,b.id,u.id))continue;if(beginProduction(g,recipe,b.id,u.id))return true;}
 if(here.length)return true;
 const idle=hands.find(u=>u.order==='idle'&&!atStores(g,u));if(idle)walkToStores(g,idle,c);
 return true;
}
