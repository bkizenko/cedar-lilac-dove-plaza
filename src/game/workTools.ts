import type {Game} from './sim';
import type {Unit} from './types';
import type {ItemKind,ItemStock} from './production';
import type {BldType} from './types';

/** Data-driven craftable work tools. Every number a player can feel lives here:
 * `speed` multiplies the task's work rate (bare hands = 1), `extraCatch` is the chance of an extra fish per
 * successful catch (nets), `lifeSeconds` is the work time before the tool breaks. Tools are made by the normal
 * paid production recipes (see WORK_TOOL_RECIPES) into the village stores and issued to a worker who starts the task. */
export type WorkToolClass='axe'|'pickaxe'|'fishing';
export type WorkToolTier='bone'|'stone'|'flint'|'copper'|'bronze'|'iron';
export type WorkToolSpec={name:string;cls:WorkToolClass;tier:WorkToolTier;speed:number;extraCatch:number;lifeSeconds:number;
  /** crafting recipe */workplace:BldType;inputs:ItemStock;wood:number;stone:number;copper:number;workSeconds:number;hint:string};
const T=(name:string,cls:WorkToolClass,tier:WorkToolTier,speed:number,lifeSeconds:number,workplace:BldType,recipe:{inputs?:ItemStock;wood?:number;stone?:number;copper?:number;workSeconds:number},hint:string,extraCatch=0):WorkToolSpec=>
  ({name,cls,tier,speed,extraCatch,lifeSeconds,workplace,inputs:recipe.inputs??{},wood:recipe.wood??0,stone:recipe.stone??0,copper:recipe.copper??0,workSeconds:recipe.workSeconds,hint});
/* Axe speeds follow felling trials: bronze fells as well as steel, and stone takes several times as long (Mathieu & Meyer 1997, J. Field Archaeology 24:333). So bronze is the great leap,
 * worth sending far for tin; iron's gift is ore in every hill, not a better edge. Copper is soft: quick, but soon blunt. */
export const WORK_TOOLS={
  stoneAxe:T('Stone axe','axe','stone',1.5,420,'workshop',{wood:2,stone:1,workSeconds:40},'Hafted stone head: fells and cuts up trees half again faster than bare hands.'),
  flintAxe:T('Flint axe','axe','flint',1.8,520,'workshop',{wood:2,inputs:{flint:2},workSeconds:45},'Knapped flint head: fells and cuts up trees nearly twice as fast as bare hands, and wears slower than plain stone.'),
  copperAxe:T('Copper axe','axe','copper',2.6,480,'forge',{wood:2,copper:2,workSeconds:50},'Copper head: fast but soft, and soon blunt.'),
  bronzeAxe:T('Bronze axe','axe','bronze',4,1000,'forge',{wood:2,inputs:{bronze:1},workSeconds:55},'Bronze head: four times the woodcutting speed.'),
  ironAxe:T('Iron axe','axe','iron',4.1,1200,'forge',{wood:2,inputs:{ironMetal:1},workSeconds:60},'Iron head: cuts as well as bronze, from ore found almost anywhere.'),
  antlerPick:T('Antler pick','pickaxe','bone',1.6,300,'workshop',{wood:1,inputs:{bone:2},workSeconds:35},'Antler or bone pick: breaks surface stone 60% faster than bare hands.'),
  stonePick:T('Stone pickaxe','pickaxe','stone',2.1,420,'workshop',{wood:2,stone:2,workSeconds:45},'Hafted hard-stone pick: more than twice as fast as bare hands.'),
  flintPick:T('Flint pickaxe','pickaxe','flint',2.4,520,'workshop',{wood:2,inputs:{flint:3},workSeconds:50},'Knapped flint pick: breaks stone more than twice as fast as bare hands and outlasts the plain stone pick.'),
  copperPick:T('Copper pickaxe','pickaxe','copper',2.8,640,'forge',{wood:2,copper:2,workSeconds:55},'Copper pick: 2.8x mining speed.'),
  bronzePick:T('Bronze pickaxe','pickaxe','bronze',3.4,900,'forge',{wood:2,inputs:{bronze:1},workSeconds:60},'Bronze pick: 3.4x mining speed.'),
  ironPick:T('Iron pickaxe','pickaxe','iron',4.2,1300,'forge',{wood:2,inputs:{ironMetal:1},workSeconds:65},'Iron pick: 4.2x mining speed and the longest edge.'),
  fishingSpear:T('Fishing spear','fishing','bone',1.2,360,'workshop',{wood:1,inputs:{bone:1},workSeconds:30},'Bone-tipped spear: a little faster than bare hands in the shallows.'),
  boneHook:T('Bone fish hook','fishing','bone',1.5,360,'workshop',{inputs:{bone:1,cordage:1},workSeconds:30},'Hook and line: clearly better than a bare spear.'),
  copperHook:T('Copper fish hook','fishing','copper',1.7,600,'forge',{copper:1,inputs:{cordage:1},workSeconds:35},'Copper hook: stronger and holds bigger fish.'),
  bronzeHook:T('Bronze fish hook','fishing','bronze',1.9,800,'forge',{inputs:{bronze:1,cordage:1},workSeconds:40},'Bronze hook: the best single line.'),
  fishingNet:T('Fishing net','fishing','stone',1.8,480,'workshop',{stone:2,inputs:{cordage:8},workSeconds:90},'Weighted net: faster than any single hook and often brings in an extra fish per haul.',.5),
} as const satisfies Record<string,WorkToolSpec>;
export type WorkToolId=keyof typeof WORK_TOOLS;
export const WORK_TOOL_IDS=Object.keys(WORK_TOOLS) as WorkToolId[];
export const isWorkToolId=(v:unknown):v is WorkToolId=>typeof v==='string'&&Object.hasOwn(WORK_TOOLS,v);
export const isWorkToolRecipe=(recipe:string)=>recipe.startsWith('make')&&isWorkToolId(recipe.slice(4,5).toLowerCase()+recipe.slice(5));
export type WorkToolRecipeId=`make${Capitalize<WorkToolId>}`;
export const workToolRecipeId=(id:WorkToolId)=>`make${id[0].toUpperCase()}${id.slice(1)}` as WorkToolRecipeId;
/** Recipe table fragment merged into PRODUCTION_RECIPES (recipe() fills the rest). */
export const WORK_TOOL_RECIPES=Object.fromEntries(WORK_TOOL_IDS.map(id=>{const s=WORK_TOOLS[id];
  return[workToolRecipeId(id),{name:`Make ${s.name.toLowerCase()}`,workplace:s.workplace,inputs:{...s.inputs,},wood:s.wood,stone:s.stone,copper:s.copper,water:0,workSeconds:s.workSeconds,outputs:{[id]:1} as ItemStock,food:0}];})) as Record<WorkToolRecipeId,{name:string;workplace:BldType;inputs:ItemStock;wood:number;stone:number;copper:number;water:0;workSeconds:number;outputs:ItemStock;food:0}>;

export type CarriedWorkTool={id:WorkToolId;left:number};
/** Unit.workTools: at most one tool per class, with its remaining work seconds. */
export type UnitWorkTools=Partial<Record<WorkToolClass,CarriedWorkTool>>;
export type WorkToolsUnit=Unit&{workTools?:UnitWorkTools};
const bestFirst=(cls:WorkToolClass)=>WORK_TOOL_IDS.filter(id=>WORK_TOOLS[id].cls===cls).sort((a,b)=>WORK_TOOLS[b].speed-WORK_TOOLS[a].speed);
/** Which tool class a gather step uses (null = none). `t` is the resource kind. */
// Actual hard mineral nodes use a pick; brine, sand and plant/shell
// collections do not. Retain the existing bare-hand ore pace, not the extra
// surface-stone penalty, and apply the same finite issued tool to every team.
const HARD_MINERAL_NODES=new Set(['stone','copper','iron','gold','tin','silverLead','coal','marble','uranium']);
export function toolClassFor(t:string,node:{kind?:string;type?:string}|null|undefined):WorkToolClass|null{
  if(node&&(node.type==='dock'||node.kind==='fish'))return 'fishing';
  if(t==='wood'&&node?.kind==='tree')return 'axe';
  if(node&&(node.type==='quarry'||HARD_MINERAL_NODES.has(node.kind??'')))return 'pickaxe';
  return null;
}
/** Issue the best stocked tool of a class to this worker when they hold none (or a worse one that is nearly gone). Returns what they hold. */
export function equipWorkTool(g:Game,u:WorkToolsUnit,cls:WorkToolClass):CarriedWorkTool|undefined{
  if(u.type!=='worker')return undefined;
  const held=u.workTools?.[cls],stock=g.tribe(u.team)?.items,now=held&&held.left>0?WORK_TOOLS[held.id].speed:0;if(!stock)return now?held:undefined;
  for(const id of bestFirst(cls)){
    if(WORK_TOOLS[id].speed<now*1.25)return held; // nobody lays down a good tool for one hardly better
    if((stock[id as ItemKind]||0)>=1){stock[id as ItemKind]=(stock[id as ItemKind]||0)-1;(u.workTools??={})[cls]={id,left:WORK_TOOLS[id].lifeSeconds};
      if(u.team===0)g.addFloater(u.x,u.y+2.2,u.z,WORK_TOOLS[id].name,'#d8c690');return u.workTools![cls];}
  }
  if(now)return held;if(held)delete u.workTools![cls];
  return undefined;
}
export function workToolSpeed(g:Game,u:WorkToolsUnit,cls:WorkToolClass):number{
  const held=equipWorkTool(g,u,cls);return held?WORK_TOOLS[held.id].speed:1;
}
export function workToolExtraCatch(u:WorkToolsUnit):number{const held=u.workTools?.fishing;return held&&held.left>0?WORK_TOOLS[held.id].extraCatch:0;}
/** Wear the held tool by `dt` work seconds; a broken tool is gone and the worker draws another from stores next step. */
export function wearWorkTool(g:Game,u:WorkToolsUnit,cls:WorkToolClass,dt:number){
  const held=u.workTools?.[cls];if(!held||!(dt>0))return;
  const spec=WORK_TOOLS[held.id],threshold=spec.lifeSeconds*.25;
  if(u.team===0&&held.left>threshold&&held.left-dt<=threshold){
   const stock=g.tribe(0).items?.[held.id]??0,recipe=workToolRecipeId(held.id);
   const site=g.state.buildings.find(b=>b.team===0&&b.hp>0&&b.type===spec.workplace&&g.finished(b));
   if(site&&!stock&&!g.state.production?.projects.some(p=>p.team===0&&p.recipe===recipe&&p.phase!=='complete'&&p.phase!=='lost')){
    const queue=g.state.batchOrders??=[];
    if(queue.length<64&&!queue.some(o=>o.recipe===recipe))queue.push({site:site.id,recipe});
   }
  }
  held.left-=dt;
  if(held.left<=0){delete u.workTools![cls];if(u.team===0)g.addFloater(u.x,u.y+2.2,u.z,`${WORK_TOOLS[held.id].name} broke`,'#e98265');}
}
/** Tool class, speed and wear for one gather step. Returns the multiplier to apply to the work rate. */
export function gatherToolStep(g:Game,u:WorkToolsUnit,t:string,node:{kind?:string;type?:string},dt:number):number{
  const cls=toolClassFor(t,node);if(!cls)return 1;const speed=workToolSpeed(g,u,cls);wearWorkTool(g,u,cls,dt);return speed;
}
/** Mining is slow by hand: one unit of stone takes this many times the old pace before tool speed is applied. */
export const MINING_RULES=Object.freeze({bareHandTimeFactor:8,swingSeconds:1.7});
export function miningTimeFactor(t:string,node:{kind?:string;type?:string}):number{
  return t==='stone'&&(node.type==='quarry'||node.kind==='stone')?MINING_RULES.bareHandTimeFactor:1;
}
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
/** Only the cloned read payload. Before b05a5540 copper and iron axes lasted
 * longer. Preserve remaining life as a fraction only for unmistakably old
 * values. Values in today's range may be current and must never wear twice. */
export function migrateLegacyAxeWear(v:unknown):void {
  if(!rec(v)||!rec(v.workTools)||!rec(v.workTools.axe))return;
  const axe=v.workTools.axe;
  if((axe.id!=='copperAxe'&&axe.id!=='ironAxe')||typeof axe.left!=='number')return;
  const oldLife=axe.id==='copperAxe'?640:1300,life=WORK_TOOLS[axe.id].lifeSeconds;
  if(axe.left>life&&axe.left<=oldLife)axe.left=axe.left/oldLife*life;
}
export function validWorkToolsUnit(v:unknown):boolean{
  if(!rec(v)||v.workTools===undefined)return true;const w=v.workTools;if(!rec(w))return false;
  return Object.entries(w).every(([cls,t])=>['axe','pickaxe','fishing'].includes(cls)&&rec(t)&&isWorkToolId(t.id)&&WORK_TOOLS[t.id].cls===cls&&typeof t.left==='number'&&Number.isFinite(t.left)&&t.left>=0&&t.left<=WORK_TOOLS[t.id].lifeSeconds);
}
