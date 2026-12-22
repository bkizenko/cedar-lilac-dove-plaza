import {hearthHeating} from '../game/survivalNeeds';
import type {Game} from '../game/sim';
import {PRODUCTION_RECIPES,type ProductionRecipeSpec} from '../game/production';
/** Small stable craftsmanship variation, applied above the foundation only. */
export function buildingCharacter(seed:number,id:number){let n=Math.imul(seed^id,0x45d9f3b);n=(n^(n>>>16))>>>0;return{roofHeight:.98+(n%1001)/1000*.04,tint:.97+((n>>>10)%1001)/1000*.06};}
/** Flames show active heating fuel or a paid cooking batch in progress. */
export function workingHearths(g:Game){
 const ids=new Set<number>(),hearths=new Map<number,Game['state']['buildings'][number]>();
 for(const b of g.state.buildings)if(b.type==='hearth'){if(hearthHeating(g,b.id))ids.add(b.id);if(g.finished(b))hearths.set(b.id,b);}
 if(!hearths.size)return ids;
 // One resident index only if a working hearth recipe needs it, not a scan per active workshop.
 let actors:Map<number,Game['state']['units'][number]>|undefined;
 for(const p of g.state.production?.projects||[]){const b=hearths.get(p.workplace);if(!b||p.phase!=='working'||p.actorId===null)continue;const r=PRODUCTION_RECIPES[p.recipe] as ProductionRecipeSpec|undefined;if(!r||r.wood<=0)continue;
 actors??=new Map(g.state.units.filter(u=>u.hp>0&&u.productionProjectId!==undefined).map(u=>[u.id,u]));
 const actor=actors.get(p.actorId);if(!actor||actor.productionProjectId!==p.id)continue;
 if(Math.hypot(actor.x-b.x,actor.z-b.z)<=5)ids.add(b.id);
 }
 return ids;
}
