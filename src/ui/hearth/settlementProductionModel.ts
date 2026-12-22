import {placeNames} from '../../game/settlements/placeNames';
import {matchesWorkplace} from '../../game/workplaceTypes';
import type {Game} from '@/game/sim';
import type {Building,FoodKind} from '@/game/types';
import {BUILDINGS} from '@/game/constants';
import {buildingsIn,hallsOf,closestHall,SCOPE_RADIUS} from '@/game/realm/regions';
import {craftingBenches} from '@/game/crafting';
import {productionSlots,PRODUCTION_RECIPES,ITEM_NAMES,type ItemKind,type ProductionRecipe,type ProductionProject} from '@/game/production';
import {FOOD_NAMES} from '@/game/pantry';
import {productionFuelLabel} from '@/game/mealFuel';
import {equipmentAt} from '@/game/equipmentOrders';
import {craftBenefit,equipmentBenefit} from '@/game/craftBenefits';
import {HAULAGE} from '@/game/haulage';
import type {EngineDispatchCommand} from '@/game/engineDispatch';
import type {CraftSiteJob} from '@/game/craftSiteReport';
import type {BatchOrder} from '@/game/batchOrders';
import type {EquipmentOrder} from '@/game/equipmentOrders';

export type Worksite={
 b:Building;name:string;district:string;hallId:number|null;active:number;paused:number;
 batches:BatchOrder[];gear:EquipmentOrder[];history:ProductionProject[];
};
/** One pass over assignments. The detailed craft report and its worker queries are
 * needed for just the highlighted site, even in a realm with hundreds of workshops. */
export function productionDistricts(g:Game,hallId:number|null){
 const halls=hallsOf(g,{kind:'realm'}).filter(h=>g.finished(h)),names=placeNames(g,halls);
 const districts=halls.map((h,i)=>({id:h.id,name:names.get(h.id)||(i===0?'Home village':`Village ${i+1}`)}));
 const byHall=new Map(districts.map(d=>[d.id,d.name])),sites=new Map<number,Worksite>();
 for(const b of buildingsIn(g,{kind:'realm'})){
  if(!g.finished(b)||(!craftingBenches(b)&&!productionSlots(b)&&b.type!=='farm'))continue;
  const h=closestHall(halls,b),owner=h&&Math.hypot(h.x-b.x,h.z-b.z)<=SCOPE_RADIUS?h.id:null;
  if(hallId!==null&&owner!==hallId)continue;
  sites.set(b.id,{b,name:BUILDINGS[b.type].name,district:owner===null?(halls.length?'Outlying site':'Camp'):byHall.get(owner)!,hallId:owner,
   active:0,paused:0,batches:[],gear:[],history:[]});
 }
 for(const o of g.state.batchOrders??[])sites.get(o.site)?.batches.push(o);
 for(const o of g.state.equipmentOrders??[])sites.get(o.site)?.gear.push(o);
 const count=(id:number,paused?:boolean)=>{const site=sites.get(id);if(site)site[paused?'paused':'active']++;};
 for(const p of g.state.production?.projects??[]){
  if(p.team!==0||p.phase==='lost')continue;
  if(p.phase==='complete')sites.get(p.workplace)?.history.push(p);
  else count(p.workplace,p.phase==='paused'||p.phase==='stored');
 }
 const haulage=new Set<number>();
 for(const h of g.state.haulageProjects??[])if(h.team===0){haulage.add(h.id);count(h.work.workplace,h.work.paused);}
 for(const u of g.state.units){
  if(u.hp<=0||u.team!==0)continue;
  for(const task of [u.weaponWork,u.farmToolWork,u.copperStudy])if(task)count(task.workplace,task.paused);
  if(u.practicalHelper)count(u.practicalHelper.workplace,u.practicalHelper.phase==='paused');
  if(u.haulageWork&&!haulage.has(u.haulageWork.projectId??-1))count(u.haulageWork.workplace,u.haulageWork.paused);
  for(const repair of [u.armorRepair,u.garmentRepair])if(repair)count(repair.workplaceId,repair.phase==='paused');
  if(u.order==='gather'&&u.node&&'type' in u.node&&u.node.type==='farm')count(u.node.id);
 }
 const rows=[...sites.values()],waiting=(s:Worksite)=>s.gear.length+s.batches.length;
 const priority=(s:Worksite)=>s.paused?0:s.active?1:waiting(s)?2:3;
 rows.sort((a,b)=>priority(a)-priority(b)||a.name.localeCompare(b.name)||a.b.id-b.b.id);
 const history=rows.flatMap(site=>site.history.map(project=>({site,project}))).sort((a,b)=>(b.project.finished??b.project.started)-(a.project.finished??a.project.started));
 return {districts,rows,history,active:rows.reduce((n,s)=>n+s.active,0),paused:rows.reduce((n,s)=>n+s.paused,0),queued:rows.reduce((n,s)=>n+waiting(s),0)};
}
export function taskControl(site:number,job:CraftSiteJob):EngineDispatchCommand|null{
 const action=job.paused?'resume':'pause';
 if(!job.paused&&!job.canPause)return null;
 if(job.kind==='armor-repair'||job.kind==='garment-repair'){
  if(job.actorId===null)return null;
  return job.kind==='armor-repair'?{kind:'armor-repair-control',unitId:job.actorId,action}:{kind:'garment-repair-control',unitId:job.actorId,action};
 }
 return {kind:'craft-site-control',buildingId:site,jobKind:job.kind,projectId:job.projectId,actorId:job.actorId,action};
}
export function cancelBatch(o:BatchOrder):EngineDispatchCommand{
 return {kind:'begin-production',workplaceId:o.site,recipe:o.recipe,...(o.plan?{plan:null}:{cancelQueued:true})};
}
export type SiteChoice={key:string;name:string;cost:string;result?:string;benefit:string;issue:string|null;recipe?:ProductionRecipe;command:EngineDispatchCommand};
export function siteChoices(g:Game,b:Building):SiteChoice[]{
 const options:SiteChoice[]=[];
 for(const r of equipmentAt(g,b)){
  const sled=r.kind==='cart'&&!g.state.units.some(u=>u.team===0&&u.hp>0&&(u.haulage==='sled'||u.haulageWork?.kind==='sled'))?HAULAGE.sled:null;
  const wood=r.wood+(sled?.wood??0),stone=r.stone+(sled?.stone??0);
  const cost=[wood&&wood+' logs',stone&&stone+' stone',r.copper&&r.copper+' copper',r.iron&&(r.ironInputs?'Forge from '+r.ironInputs:r.iron+' iron')].filter(Boolean).join(' · ');
  options.push({key:r.kind,name:r.name,cost,benefit:equipmentBenefit(r.kind),issue:r.kind==='cart'?null:r.issue,command:{kind:'equipment-order',item:r.kind,workplaceId:b.id}});
 }
 for(const recipe of Object.keys(PRODUCTION_RECIPES) as ProductionRecipe[]){
  const r=PRODUCTION_RECIPES[recipe];if(!matchesWorkplace(b.type,r.workplace))continue;
  const cost=[r.grain&&r.grain+' grain',r.wood&&productionFuelLabel(recipe,r.wood),r.water&&r.water+' L water',r.copper&&r.copper+' copper',r.stone&&r.stone+' stone',
   ...Object.entries(r.foodInputs).map(([k,n])=>n+' '+FOOD_NAMES[k as FoodKind]),...Object.entries(r.inputs).map(([k,n])=>n+' '+ITEM_NAMES[k as ItemKind])].filter(Boolean).join(' · ');
  const firing=recipe==='fireClay'||recipe==='fireClayHand';
  const output=Object.entries(r.outputs).filter(([id])=>!r.inputs[id as ItemKind]).map(([k,n])=>n+' '+ITEM_NAMES[k as ItemKind]);
  const foods=Object.entries(r.foodOutputs).filter(([,n])=>(n??0)>0).map(([k,n])=>n+' '+FOOD_NAMES[k as FoodKind]);
  const result=firing?'Up to 4 fired vessels':[...output,...foods].join(' · ');
  const benefit=r.inputs.pottery&&r.outputs.pottery?'Vessel returned':craftBenefit(r.outputs);
  options.push({key:recipe,name:r.name,cost,result,benefit,issue:null,recipe,command:{kind:'begin-production',recipe,workplaceId:b.id}});
 }
 return options;
}
