// AGE6 (AGE-06 slice 1): Auto villages use flint. The crafting shelter is laid out once the larder is rich and nothing else is under construction, one hand knaps flint from quarried
// stone when the tool stock is short, and flint axes and picks are made into the stores; equipWorkTool already draws the best stocked tool for every woodcutter and miner.
// Every step is an existing paid recipe (knapFlint, makeFlintAxe, makeFlintPick) with its real cost; stone is only spent while the stores keep a floor above the batch.
// Team 0, Auto work on, shared-routes (flowFieldVersion 1) worlds with survival only (age6On + autoWorkEnabled); default and hash worlds are untouched. No saved state: the review clock is a WeakMap.
import type {Game} from './sim';
import type {BldType} from './types';
import {reserveSeconds} from './settlement';
import {beginProduction,productionIssue} from './production';
import {AGE6_RULES,age6On} from './ladder/age6';
import {freeHand,atStores,walkToStores,busyAt,clockOf} from './autoWool';

const R=AGE6_RULES;
export const age6AutoOn=(g:Game)=>R.auto&&age6On(g)&&g.state.autoWorkEnabled===true&&g.state.survivalVersion===1&&!g.state.ended&&!!g.tribe(0)?.alive;
const items_=(g:Game)=>(g.tribe(0).items||{}) as Record<string,number>;
const mine=(g:Game,type:string)=>g.state.buildings.filter(b=>b.team===0&&b.type===type&&b.hp>0);
/** Auto growth asks for a crafting shelter when the village can spare one. Pure read. */
export function flintBuildWanted(g:Game):BldType|null{
 if(!age6AutoOn(g)||g.popNow(0)<R.minPop||mine(g,'workshop').length)return null;
 if(!mine(g,'hearth').some(b=>g.finished(b)))return null;
 // the shelter is 18 logs and 2 stone: it may start beside up to `openSites` other open sites (the village is almost always building something)
 if(g.state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type!=='farm'&&!g.finished(b)).length>R.openSites)return null;
 if(reserveSeconds(g,0)<R.buildReserve||(g.tribe(0).stone||0)<R.minStone)return null;
 return 'workshop';
}
/** The next flint recipe the stock calls for, or null. Pure read. */
export function flintStep(g:Game):'makeFlintAxe'|'makeFlintPick'|'knapFlint'|null{
 const i=items_(g),stone=g.tribe(0).stone||0;
 if((i.flintAxe||0)<R.axeStock&&(i.flint||0)>=R.axeFlint)return 'makeFlintAxe';
 if((i.flintPick||0)<R.pickStock&&(i.flint||0)>=R.pickFlint)return 'makeFlintPick';
 const short=(i.flintAxe||0)<R.axeStock||(i.flintPick||0)<R.pickStock;
 if(short&&(i.flint||0)<R.flintCap&&stone>=R.minStone+R.knapStone)return 'knapFlint';
 return null;
}
const next=new WeakMap<Game['state'],number>();
/** Once per second from the main step; reviews every 5 s. */
export function tickAutoFlint(g:Game){
 if(!age6AutoOn(g)||g.state.time<(next.get(g.state)??-Infinity))return false;
 next.set(g.state,g.state.time+5);
 const recipe=flintStep(g);if(!recipe||reserveSeconds(g,0)<R.minReserve)return true;
 const b=mine(g,'workshop').find(b=>g.finished(b)&&!busyAt(g,b));if(!b)return true;
 const c=clockOf(g);
 const hands=g.state.units.filter(u=>freeHand(g,u)&&u.order!=='gather'&&!u.productionProjectId);
 const here=hands.filter(u=>atStores(g,u)).sort((a,b2)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(b2.x-b.x,b2.z-b.z));
 for(const u of here){if(productionIssue(g,recipe,b.id,u.id))continue;if(beginProduction(g,recipe,b.id,u.id))return true;}
 if(here.length)return true;
 const idle=hands.find(u=>u.order==='idle'&&!atStores(g,u));if(idle)walkToStores(g,idle,c);
 return true;
}
