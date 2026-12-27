import type {Game} from '../game/sim';
import type {Building} from '../game/types';
import type {GraphicsQuality} from '../game/graphics';
import {survivalFireActive} from '../game/survivalNeeds';
import {hallLife} from './villageActivity';
import {workingHearths} from './buildingCharacter';

/** Basic fire/smoke/glow art remains visible at all tiers. Actual Three point
 * lights add to the shader's lighting loop over every lit fragment, even
 * when their intensity is zero. Lower tiers therefore physically remove
 * those lights from the render list, not merely turn their intensity down. */
export const VILLAGE_FIRE_BUDGETS={
 low:{pointHearth:false,pointTorches:0,smokeSources:4,puffs:3,decorativeTorches:10,personTorches:10,glows:12},
 med:{pointHearth:true,pointTorches:2,smokeSources:12,puffs:5,decorativeTorches:24,personTorches:18,glows:28},
 high:{pointHearth:true,pointTorches:6,smokeSources:24,puffs:8,decorativeTorches:40,personTorches:28,glows:48}
} as const satisfies Readonly<Record<GraphicsQuality,{pointHearth:boolean;pointTorches:number;smokeSources:number;puffs:number;decorativeTorches:number;personTorches:number;glows:number}>>;
export function applyVillagePointLightBudget(quality:GraphicsQuality,hearth:{visible:boolean},torches:readonly {visible:boolean}[],own=false){
 const budget=VILLAGE_FIRE_BUDGETS[quality];
 hearth.visible=budget.pointHearth;
 torches.forEach((light,i)=>{light.visible=i<Math.max(budget.pointTorches,own?1:0);});
}
const TORCH_TYPES=new Set(['hut','house','watchtower','keep','lumber','barracks']);
const BAKING=new Set(['bakeBreadOven','bakeBreadDouble','bakeBreadBulk']);
/** Draw candidates only; heating, food batches, visibility and stock are
 * never changed. Remote lit hearths still suppress the old team-level fallback
 * hall fire exactly as before. An empty own hall is no longer a fake hearth. */
export function villageFireSources(g:Game,admit:(b:Building)=>boolean,cam:{x:number;z:number},quality:GraphicsQuality,night:boolean){
 const budget=VILLAGE_FIRE_BUDGETS[quality],lit=workingHearths(g),baking=new Set<number>();
 for(const p of g.state.production?.projects??[])if(BAKING.has(p.recipe)&&p.phase==='working'&&!p.blockedReason)baking.add(p.workplace);
 const heatedTeams=new Set<number>();
 for(const b of g.state.buildings)if(lit.has(b.id))heatedTeams.add(b.team);
 let inhabited:Set<number>|undefined;
 const occupiedShelters=night||budget.pointTorches>0?new Set(g.state.units.filter(u=>u.hp>0&&u.shelterId!==undefined).map(u=>u.shelterId!)):new Set<number>();
 const halls:Building[]=[],sources:Building[]=[],hearths:Building[]=[],torches:Building[]=[];
 for(const b of g.state.buildings){
  // Most mature-village buildings are fields, pens, stores and unused
  // workplaces. Do not run residency/frustum/fog tests for impossible effects.
  const isLit=lit.has(b.id),isBaking=baking.has(b.id),hall=b.type==='townhall';
  const torch=(night||budget.pointTorches>0)&&TORCH_TYPES.has(b.type);
  if(!hall&&!isLit&&!isBaking&&!torch)continue;
  if(b.hp<=0||!g.finished(b)||!admit(b))continue;
  if(hall){
   if(survivalFireActive(g,b.team)&&!heatedTeams.has(b.team)){
    if(b.team===0)inhabited??=new Set(hallLife(g).filter(r=>r.life==='occupied').map(r=>r.hall.id));
    if(b.team!==0||inhabited?.has(b.id))halls.push(b);
   }
  }else if(torch&&((b.type!=='hut'&&b.type!=='house')||b.team!==0||occupiedShelters.has(b.id)))torches.push(b);
  if(isLit||isBaking){sources.push(b);if(isLit)hearths.push(b);}
 }
 const byDistance=(a:Building,b:Building)=>(a.x-cam.x)**2+(a.z-cam.z)**2-(b.x-cam.x)**2-(b.z-cam.z)**2||a.id-b.id;
 halls.sort(byDistance);hearths.sort(byDistance);sources.sort(byDistance);torches.sort(byDistance);
 return {halls,hearths,sources:sources.slice(0,budget.smokeSources),torches:torches.slice(0,budget.decorativeTorches),budget};
}
