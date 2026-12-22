import {matchesWorkplace,workplaceBlueprint} from './workplaceTypes';
/** Read-only guide to ordinary recipes. Each order uses the same stock, work and
 * delivery path as the workplace. No parallel queue or inventory. */
import type {Game} from './sim';
import type {Building} from './types';
import type {EngineDispatchCommand} from './engineDispatch';
import {BUILDINGS} from './constants';
import {buildingCost,planStatus} from './construction';
import {buildingEraIssue} from './methodGates';
import {availableInput} from './buildingStores';
import {isDependent} from './settlement';
import {personName} from './people';
import {potteryOrigin,POTTERY_RULES} from './pottery';
import {textileRecipeIssue} from './textiles';
import {FIBRE_RULES} from './fibre';
import {PRODUCTION_RECIPES,productionWorkSeconds,type ProductionRecipe,type ItemKind} from './production';
import {stockForOrder,type Plan} from './batchOrders';

export const HOUSEHOLD={
 pottery:{name:'Pottery',use:'Carry more water on each trip.',recipes:['fireClay','fireClayHand']},
 lightClothes:{name:'Light tunic',use:'Light clothing for warm days.',recipes:['sewLightClothes','sewFibreClothes']},
 skinClothes:{name:'Hide clothing',use:'One tunic per person.',recipes:['sewSkinClothes','sewHideClothes']},
} satisfies Record<string,{name:string;use:string;recipes:ProductionRecipe[]}>;
export type HouseholdGood=keyof typeof HOUSEHOLD;

export function householdOrder(g:Game,good:HouseholdGood){
 const tribe=g.tribe(0),pot=good==='pottery',bast=good==='lightClothes';
 const sites=g.state.buildings.filter(b=>b.team===0&&b.hp>0);
 const choices:ProductionRecipe[]=HOUSEHOLD[good].recipes;
 const existing=g.state.batchOrders?.find(q=>q.plan&&choices.includes(q.recipe)&&sites.some(b=>b.id===q.site&&g.finished(b)));
 const steps:{name:string;recipe:ProductionRecipe;site?:Building;type:Building['type'];seconds:number}[]=[];
 function step(name:string,options:ProductionRecipe[],at?:number){
  const candidates=options.flatMap(recipe=>{
   const r=PRODUCTION_RECIPES[recipe],kind=Object.keys(r.inputs)[0] as ItemKind;
   return sites.filter(b=>matchesWorkplace(b.type,r.workplace)&&g.finished(b)&&(at===undefined||b.id===at))
    .map(site=>({site,recipe,ready:availableInput(g,site,kind)>=(r.inputs[kind]??0)&&!textileRecipeIssue(g,0,recipe)}));
  });
  const pick=candidates.find(x=>x.ready)??candidates.find(x=>x.recipe==='sewHideClothes'||x.recipe==='sewFibreClothes')??candidates[0];
  const recipe=pick?.recipe??options[options.length-1],r=PRODUCTION_RECIPES[recipe];
  const s={name,site:pick?.site,recipe,type:workplaceBlueprint(r.workplace),seconds:productionWorkSeconds(recipe,pick?.site)+r.exposureSeconds};
  steps.unshift(s);
  return s;
 }
 const final=step(pot?'Fire':'Sew',existing?[existing.recipe]:choices,existing?.site);
 const spec=PRODUCTION_RECIPES[final.recipe],yieldCount=spec.outputs[good]!;
 const held=(s:typeof final,k:ItemKind)=>s.site?availableInput(g,s.site,k):tribe.items?.[k]??0;
 const needsDry=pot&&held(final,'dryWare')<spec.inputs.dryWare!;
 const dry=needsDry?step('Dry',['dryClayCovered','dryClay']):null;
 const form=dry&&held(dry,'greenware')<PRODUCTION_RECIPES[dry.recipe].inputs.greenware!?step('Shape',['formClay','formClayHand']):null;
 const woven=final.recipe==='sewLightClothes';
 const weave=woven&&held(final,'cloth')<spec.inputs.cloth!?step('Weave',['weaveCloth']):null;
 const spin=weave&&held(weave,'yarn')<PRODUCTION_RECIPES.weaveCloth.inputs.yarn!?step('Spin',['spinYarn','spinYarnHand']):null;
 const materials:{label:string;have:number;need:number}[]=[];
 const ingredients=form??spin??weave??final;
 const input=pot?(form?'clay':dry?'greenware':'dryWare'):bast?(!woven||spin?'plantFibre':weave?'yarn':'cloth'):final.recipe==='sewSkinClothes'?'driedSkin':'rawHide';
 const source=dry&&!form?dry:ingredients;
 const need=PRODUCTION_RECIPES[source.recipe].inputs[input]!;
 const have=held(source,input);
 const raw=input==='clay'||input==='plantFibre';
 materials.push({label:pot?(form?'Clay':dry?'Wet pots':'Dry pots'):bast?(input==='yarn'?'Yarn':input==='cloth'?'Woven cloth':'Plant fibre'):input==='driedSkin'?'Dried skins':'Raw hides',have,need});
 if(form)materials.push({label:'Water (L)',have:tribe.survival?.waterLiters??0,need:PRODUCTION_RECIPES[form.recipe].water});
 if(spec.wood)materials.push({label:'Logs',have:tribe.wood,need:spec.wood});
 const missing=steps.find(s=>!s.site);
 const unfinished=missing&&sites.find(b=>matchesWorkplace(b.type,missing.type)&&!g.finished(b));
 const locked=missing?buildingEraIssue(g,missing.type):null;
 const cost=missing?Object.entries(buildingCost(missing.type,g,0)).filter(([,n])=>Number(n)>0).map(([k,n])=>n+' '+(k==='wood'?'logs':k)).join(' · '):'';
 const known=pot?g.state.clay?.deposits.some(d=>d.surveyedBy.includes(0)&&d.remaining>=POTTERY_RULES.clayBatch):
   g.state.fibre?.patches.some(p=>p.knownTeams.includes(0)&&p.remaining>=FIBRE_RULES.batch&&g.state.trees.some(t=>t.id===p.treeId&&t.amount>=FIBRE_RULES.standingWoodPerBatch));
 const surveyNeeded=raw&&have<need&&!known;
 const adult=surveyNeeded?(g.state.units.find(u=>u.selected&&u.team===0&&u.hp>0&&!u.prisoner&&!isDependent(g,u))??
  g.state.units.find(u=>u.team===0&&u.hp>0&&!u.prisoner&&!isDependent(g,u))):undefined;
 const survey:EngineDispatchCommand|undefined=adult?{kind:pot?'survey-clay':'survey-fibre',unitId:adult.id}:undefined;
 const paid=g.state.production?.projects.filter(p=>p.team===0&&p.phase!=='complete'&&p.phase!=='lost'&&steps.some(s=>s.recipe===p.recipe&&s.site?.id===p.workplace))??[];
 const project=paid[0];
 const guide=project?.blockedReason||
  (unfinished?'Finish '+BUILDINGS[unfinished.type].name.toLowerCase()+'. '+planStatus(g,unfinished):
  locked|| (missing?'First place a '+BUILDINGS[missing.type].name.toLowerCase()+'. '+cost:
  surveyNeeded?(pot?'Move an adult near a low freshwater bank, then survey.':'Move an adult near living woodland, then survey.') :
  input==='rawHide'&&have<need?'Hunt deer or slaughter livestock for hides.':
  form&&materials[1].have<materials[1].need?'Water carriers need a reachable freshwater source.':
  raw&&have<need?'A free worker can gather from a surveyed source for this order.':
  pot&&tribe.wood<spec.wood?'Waiting for fuel.':
  'Workers collect materials and deliver the finished goods.'));
 function command(plan:Plan|null):EngineDispatchCommand|null{
  return final.site?{kind:'begin-production',recipe:final.recipe,workplaceId:final.site.id,plan}:null;
 }
 const stock=stockForOrder(g,final.recipe)??0;
 return {good,steps,materials,guide,missing,canPlace:!!missing&&!unfinished&&!locked,survey,surveyor:adult&&personName(adult),
  style:pot&&final.site?potteryOrigin(g,0,final.site.id).style.split(' · ').pop():undefined,
  stock,inStore:tribe.items?.[good]??0,project,plan:existing?.plan,command,yieldCount};
}
