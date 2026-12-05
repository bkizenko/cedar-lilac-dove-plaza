import {WORK_TOOLS,WORK_TOOL_IDS,workToolRecipeId,toolClassFor,type WorkToolClass,type WorkToolId,type WorkToolsUnit} from '../game/workTools';
import type {ProductionRecipe} from '../game/production';

/** Pure view-model for work-tool wear, stock, replacement orders and the "out of tools" alert. No Game mutation. */
export const WORK_TOOL_CLASSES:readonly WorkToolClass[]=['axe','pickaxe','fishing'];
export const WORK_TOOL_CLASS_LABEL:Record<WorkToolClass,string>={axe:'Axes',pickaxe:'Picks',fishing:'Fishing gear'};
const TASK_LABEL:Record<WorkToolClass,string>={axe:'woodcutting',pickaxe:'mining',fishing:'fishing'};
export const WORK_TOOL_WORN_BELOW=.2;
const TIER_ORDER=['bone','stone','flint','copper','bronze','iron'] as const;

export type ToolWearRow={cls:WorkToolClass;id:WorkToolId|null;name:string;left:number;life:number;fraction:number;state:'none'|'ok'|'worn'};
/** One row per class the resident carries, or (when `all`) a row for each class including empty hands. */
export function residentToolRows(u:WorkToolsUnit,all=false):ToolWearRow[]{
  const rows:ToolWearRow[]=[];
  for(const cls of WORK_TOOL_CLASSES){
    const held=u.workTools?.[cls];
    if(held&&held.left>0&&WORK_TOOLS[held.id]){const life=WORK_TOOLS[held.id].lifeSeconds,fraction=Math.max(0,Math.min(1,held.left/life));
      rows.push({cls,id:held.id,name:WORK_TOOLS[held.id].name,left:held.left,life,fraction,state:fraction<WORK_TOOL_WORN_BELOW?'worn':'ok'});}
    else if(all)rows.push({cls,id:null,name:'Bare hands',left:0,life:0,fraction:0,state:'none'});
  }
  return rows;
}
export type ToolStockRow={cls:WorkToolClass;label:string;total:number;tiers:{id:WorkToolId;name:string;tier:string;count:number}[]};
export function toolStockRows(items:Partial<Record<string,number>>|undefined):ToolStockRow[]{
  return WORK_TOOL_CLASSES.map(cls=>{
    const tiers=WORK_TOOL_IDS.filter(id=>WORK_TOOLS[id].cls===cls)
      .sort((a,b)=>TIER_ORDER.indexOf(WORK_TOOLS[a].tier)-TIER_ORDER.indexOf(WORK_TOOLS[b].tier)||WORK_TOOLS[a].speed-WORK_TOOLS[b].speed)
      .map(id=>({id,name:WORK_TOOLS[id].name,tier:WORK_TOOLS[id].tier,count:Math.floor(items?.[id]||0)})).filter(t=>t.count>0);
    return{cls,label:WORK_TOOL_CLASS_LABEL[cls],total:tiers.reduce((n,t)=>n+t.count,0),tiers};
  });
}
/** Recipes for a class, best tool first (the order the engine issues tools in). */
export function replacementRecipes(cls:WorkToolClass):{id:WorkToolId;recipe:ProductionRecipe}[]{
  return WORK_TOOL_IDS.filter(id=>WORK_TOOLS[id].cls===cls).sort((a,b)=>WORK_TOOLS[b].speed-WORK_TOOLS[a].speed).map(id=>({id,recipe:workToolRecipeId(id) as ProductionRecipe}));
}
export type ReplacementChoice={cls:WorkToolClass;id:WorkToolId|null;recipe:ProductionRecipe|null;workplaceId:number|null;issue:string|null;label:string};
/** Best craftable replacement for a class: first recipe (best tool first) with a bench and no production issue. `issueFor` is productionIssue.
 * When nothing is craftable the cheapest-to-explain issue (the best tool's) is returned so the button can show why. */
export function replacementChoice(cls:WorkToolClass,workplaces:{id:number;type:string}[],issueFor:(recipe:ProductionRecipe,workplaceId:number)=>string|null,preferredWorkplaceId?:number):ReplacementChoice{
  const list=replacementRecipes(cls);let firstIssue:string|null=null;
  const ordered=[...workplaces].sort((a,b)=>(a.id===preferredWorkplaceId?-1:0)-(b.id===preferredWorkplaceId?-1:0)||a.id-b.id);
  for(const{id,recipe}of list){
    const benches=ordered.filter(w=>w.type===WORK_TOOLS[id].workplace);
    if(!benches.length){firstIssue??=`Build a ${WORK_TOOLS[id].workplace} to make ${WORK_TOOLS[id].name.toLowerCase()}`;continue;}
    for(const w of benches){const issue=issueFor(recipe,w.id);if(!issue)return{cls,id,recipe,workplaceId:w.id,issue:null,label:`Craft ${WORK_TOOLS[id].name.toLowerCase()}`};firstIssue??=issue;}
  }
  return{cls,id:null,recipe:null,workplaceId:null,issue:firstIssue??'No recipe available',label:`Craft ${WORK_TOOL_CLASS_LABEL[cls].toLowerCase()} replacement`};
}
/** Does a unit currently work a task that wants this tool class? `kindOf` is Game.resKind. */
export function unitWantsToolClass(u:WorkToolsUnit&{order?:string;node?:unknown},kindOf:(node:never)=>string|null):WorkToolClass|null{
  if(u.order!=='gather'||!u.node)return null;const t=kindOf(u.node as never);return t?toolClassFor(t,u.node as never):null;
}
/** One alert string per class that has run out: workers on that task hold no tool and none is in stores. */
export function toolShortageAlerts(units:(WorkToolsUnit&{order?:string;node?:unknown;hp:number})[],items:Partial<Record<string,number>>|undefined,kindOf:(node:never)=>string|null):string[]{
  const slowed:Record<WorkToolClass,number>={axe:0,pickaxe:0,fishing:0};
  for(const u of units){if(u.team!==0||u.hp<=0||u.type!=='worker')continue;const cls=unitWantsToolClass(u,kindOf);
    if(cls&&!(u.workTools?.[cls]&&u.workTools[cls]!.left>0))slowed[cls]++;}
  const stock=toolStockRows(items);
  return WORK_TOOL_CLASSES.filter(cls=>slowed[cls]>0&&stock.find(r=>r.cls===cls)!.total===0)
    .map(cls=>`Out of ${cls==='fishing'?'fishing gear':cls==='pickaxe'?'picks':'axes'} · ${slowed[cls]} ${slowed[cls]===1?'worker':'workers'} on bare hands, ${TASK_LABEL[cls]} slowed`);
}
