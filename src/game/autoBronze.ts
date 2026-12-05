// AGE6C: once the human has taken the first age-up (team 0 age >= 1) an Auto village starts the copper chain it never used: a pottery kiln, charcoal from logs, copper ore smelted into usable
// metal, a forge, then copper axes and picks for the woodcutters and miners who lack a better tool (equipWorkTool already draws the best stocked tool). Every step is an existing paid recipe with its real
// cost; ore is only collected from live nodes within reach of the hearth (short trips) and the whole chain is skipped when the ore the village holds plus what it can reach cannot pay for the forge and some tools.
// The forge is only built where the society may place one (a methods game needs the human to have learned Forge hearth; Auto never researches for the player). Auto NEVER takes the age-up: this module is inert while tribe(0).age is 0. Team 0, Auto work on, shared-routes (flowFieldVersion 1) worlds with survival only; rivals have their own copper path (developRivalCopper).
// Rivals: they run their own copper chain (developRivalCopper, materialStudy.ts); this module does not touch them, so the Auto copper chain applies to the player village only for now.
// No saved state: the review clock is a WeakMap. Switch: AGE6C_RULES.
import type {Game} from './sim';
import type {BldType} from './types';
import {reserveSeconds,stoneShortage} from './settlement';
import {constructionDemand} from './construction';
import {WORK_TOOLS,WORK_TOOL_IDS,toolClassFor} from './workTools';
import {beginProduction,productionIssue} from './production';
import {COPPER_METALLURGY_RULES as CU} from './copperMetallurgy';
import {CHARCOAL_RULES} from './charcoal';
import {BUILDINGS} from './constants';
import {buildingEraIssue} from './methodGates';
import {freeHand,atStores,walkToStores,busyAt,clockOf} from './autoWool';

export const AGE6C_RULES={
 /** The whole behaviour. Measured against off on two seeds before shipping, see the commit. */
 auto:true,
 /** Ready-food reserve (s) to start any batch / to lay a kiln or forge, population floor, open sites allowed beside a new one. */
 minReserve:450,buildReserve:600,minPop:12,openSites:3,
 /** Ore trips: live nodes within this many metres of the hearth only. */
 reach:200,
 /** The chain needs ore (held + reachable) worth at least this much metal (the forge's own copper plus a few tools), else it is skipped. */
 minMetal:16,
 /** Tools kept in store per class, wood left over after a charcoal batch, stone floor. */
 axeStock:3,pickStock:2,woodFloor:40,minStone:10,charcoalStock:4,maxOreHands:1} as const;
const R=AGE6C_RULES;
const FORGE_COPPER=(BUILDINGS.forge as {copper?:number}).copper||0;
export const bronzeAutoOn=(g:Game)=>R.auto&&g.state.worldOptions?.flowFieldVersion===1&&g.state.autoWorkEnabled===true&&g.state.survivalVersion===1&&!g.state.ended&&!!g.tribe(0)?.alive&&g.tribe(0).age>=1;
const items_=(g:Game)=>(g.tribe(0).items||{}) as Record<string,number>;
const mine=(g:Game,type:string)=>g.state.buildings.filter(b=>b.team===0&&b.type===type&&b.hp>0);
const done=(g:Game,type:string)=>mine(g,type).filter(b=>g.finished(b));
const COPPER_UP=new Set(['copper','bronze','iron']);
type Cls='axe'|'pickaxe';
/** Gatherers of this class whose held tool is not copper or better. Pure read. */
export function copperLacking(g:Game,cls:Cls):number{
 let n=0;
 for(const u of g.state.units){
  if(u.team!==0||u.hp<=0||u.type!=='worker'||u.order!=='gather'||!u.node)continue;
  const kind=g.resKind(u.node as never);if(!kind||toolClassFor(kind,u.node as never)!==cls)continue;
  const held=u.workTools?.[cls];if(held&&held.left>0&&COPPER_UP.has(WORK_TOOLS[held.id].tier))continue;
  n++;
 }
 return n;
}
const stocked=(g:Game,cls:Cls)=>WORK_TOOL_IDS.filter(id=>WORK_TOOLS[id].cls===cls&&COPPER_UP.has(WORK_TOOLS[id].tier)).reduce((n,id)=>n+(items_(g)[id]||0),0);
/** Copper tools of a class the village still wants: hands lacking a copper-or-better tool, less those waiting in store, capped at the stock size. */
export const copperToolWant=(g:Game,cls:Cls)=>Math.max(0,Math.min(cls==='axe'?R.axeStock:R.pickStock,copperLacking(g,cls)-stocked(g,cls)));
const hearthOf=(g:Game)=>done(g,'hearth')[0]??g.campOf(0);
/** Live copper nodes within reach of the hearth that the village has explored and can walk to. */
export function oreNodesInReach(g:Game){
 const h=hearthOf(g);if(!h)return [];
 return g.state.copper.filter(n=>n.amount>0&&Math.hypot(n.x-h.x,n.z-h.z)<=R.reach&&g.exploredAt(n.x,n.z)&&g.workBoard.connected(g,h.x,h.z,n.x,n.z));
}
const carried=(g:Game)=>g.state.units.reduce((n,u)=>n+(u.team===0&&u.hp>0?u.itemCargo?.copperOre||0:0),0);
const paidSmelts=(g:Game)=>(g.state.production?.projects||[]).filter(p=>p.team===0&&p.recipe==='smeltCopper'&&!['complete','lost'].includes(p.phase)).length;
/** Metal the village holds, has paid for or could still win: stores + paid batches + ore held, carried or reachable (whole batches only). Pure read. */
export function metalPotential(g:Game):number{
 const ore=(items_(g).copperOre||0)+carried(g)+oreNodesInReach(g).reduce((n,x)=>n+x.amount,0);
 return (g.tribe(0).copper||0)+paidSmelts(g)*CU.metalPerBatch+Math.floor(ore/CU.orePerBatch)*CU.metalPerBatch;
}
/** Metal still to win: the forge's copper if there is no forge, plus two per wanted tool. */
export const metalWanted=(g:Game)=>(mine(g,'forge').length?0:FORGE_COPPER)+2*(copperToolWant(g,'axe')+copperToolWant(g,'pickaxe'));
/** The forge is open to this society: in a methods game the human must have learned Forge hearth (Auto never researches for the player); elsewhere the age rule. */
export const forgeOpen=(g:Game)=>mine(g,'forge').length>0||buildingEraIssue(g,'forge',0)===null;
const chainWorth=(g:Game)=>forgeOpen(g)&&metalWanted(g)>0&&metalPotential(g)>=Math.min(R.minMetal,(mine(g,'forge').length?0:FORGE_COPPER)+2*2);
const calm=(g:Game)=>g.popNow(0)>=R.minPop&&done(g,'hearth').length>0&&!stoneShortage(g);
/** Auto growth asks for a kiln, then a forge, when the chain is worth it. Pure read. */
export function bronzeBuildWanted(g:Game):BldType|null{
 if(!bronzeAutoOn(g)||!calm(g))return null;
 if(g.state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type!=='farm'&&!g.finished(b)).length>R.openSites)return null;
 if(reserveSeconds(g,0)<R.buildReserve||(g.tribe(0).stone||0)<R.minStone)return null;
 if(!mine(g,'kiln').length)return chainWorth(g)?'kiln':null;
 if(!mine(g,'forge').length&&done(g,'kiln').length&&forgeOpen(g)&&(g.tribe(0).copper||0)>=FORGE_COPPER&&metalWanted(g)>0)return 'forge';
 return null;
}
export type BronzeStep={kind:'recipe';recipe:'makeCopperAxe'|'makeCopperPick'|'smeltCopper'|'makeCharcoal';site:'forge'|'kiln'|'hearth'}|{kind:'ore'};
/** The next step the stock calls for, or null. Pure read. */
export function bronzeStep(g:Game):BronzeStep|null{
 const t=g.tribe(0),it=items_(g),forge=done(g,'forge').length>0,kiln=done(g,'kiln').length>0;
 const wA=copperToolWant(g,'axe'),wP=copperToolWant(g,'pickaxe');
 if(forge&&(t.copper||0)>=2){if(wA)return{kind:'recipe',recipe:'makeCopperAxe',site:'forge'};if(wP)return{kind:'recipe',recipe:'makeCopperPick',site:'forge'};}
 if(!kiln||metalWanted(g)<=0||!chainWorth(g))return null;
 if(!forge&&(t.copper||0)>=FORGE_COPPER&&metalWanted(g)>0&&!mine(g,'forge').length)return null; // wait for the forge to be laid and built
 const have=(t.copper||0)+paidSmelts(g)*CU.metalPerBatch;
 if(have>=metalWanted(g))return null;
 const ore=it.copperOre||0;
 if(ore>=CU.orePerBatch){
  if((it.charcoal||0)>=CU.charcoalPerBatch)return{kind:'recipe',recipe:'smeltCopper',site:'kiln'};
  if(charcoalWoodOk(g))return{kind:'recipe',recipe:'makeCharcoal',site:'hearth'};
  return null;
 }
 // charcoal ahead of the ore so the first batch is not waiting on a clamp
 if((it.charcoal||0)<R.charcoalStock&&charcoalWoodOk(g)&&oreNodesInReach(g).length&&!charcoalInProgress(g))return{kind:'recipe',recipe:'makeCharcoal',site:'hearth'};
 if(oreNodesInReach(g).length&&ore+carried(g)<CU.orePerBatch)return{kind:'ore'};
 return null;
}
const charcoalInProgress=(g:Game)=>(g.state.production?.projects||[]).some(p=>p.team===0&&p.recipe==='makeCharcoal'&&!['complete','lost'].includes(p.phase));
/** Logs for a clamp: the stores keep a floor above it and no unpaid building plan is waiting on timber. */
const charcoalWoodOk=(g:Game)=>(g.tribe(0).wood||0)>=CHARCOAL_RULES.woodLogs+R.woodFloor&&!constructionDemand(g,0,'wood')&&!charcoalInProgress(g);
const next=new WeakMap<Game['state'],number>();
function fetchOre(g:Game,c:ReturnType<typeof clockOf>):boolean{
 if(g.state.units.some(u=>u.team===0&&u.hp>0&&(u.job==='copper'&&u.order==='gather'||(u.itemCargo?.copperOre||0)>0)))return true;
 const nodes=oreNodesInReach(g);if(!nodes.length)return false;
 const hands=g.state.units.filter(u=>freeHand(g,u)&&!u.productionProjectId);if(!hands.length)return false;
 let best:{u:typeof hands[number];n:typeof nodes[number];d:number}|null=null;
 for(const u of hands)for(const n of nodes){const d=Math.hypot(u.x-n.x,u.z-n.z);if(!best||d<best.d)best={u,n,d};}
 if(!best||(c.walked.get(best.u.id)??-Infinity)>g.state.time)return false;
 const{u,n}=best;
 g.interruptMission(u);u.node=n;u.job='copper';u.jobLock=false;u.order='gather';u.tx=n.x;u.tz=n.z;u.workReason='Collecting copper ore for the forge';g.workBoard.reset();c.walked.set(u.id,g.state.time+60);
 return true;
}
/** Once per second from the main step; reviews every 5 s. */
export function tickAutoBronze(g:Game){
 if(!bronzeAutoOn(g)||g.state.time<(next.get(g.state)??-Infinity))return false;
 next.set(g.state,g.state.time+5);
 const step=bronzeStep(g);if(!step||reserveSeconds(g,0)<R.minReserve||!calm(g))return true;
 const c=clockOf(g);
 if(step.kind==='ore'){fetchOre(g,c);return true;}
 const b=done(g,step.site).find(b=>!busyAt(g,b));if(!b)return true;
 const hands=g.state.units.filter(u=>freeHand(g,u)&&u.order!=='gather'&&!u.productionProjectId);
 const here=hands.filter(u=>atStores(g,u)).sort((a,b2)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(b2.x-b.x,b2.z-b.z));
 for(const u of here){if(productionIssue(g,step.recipe,b.id,u.id))continue;if(beginProduction(g,step.recipe,b.id,u.id))return true;}
 if(here.length)return true;
 const idle=hands.find(u=>u.order==='idle'&&!atStores(g,u));if(idle)walkToStores(g,idle,c);
 return true;
}
