import type {Game} from '../game/sim';
import type {Building} from '../game/types';
import {BUILDINGS} from '../game/constants';
import {foodInventory} from '../game/pantry';
import {productionFuelAvailable} from '../game/mealFuel';
import {PRODUCTION_RECIPES,type ProductionProject} from '../game/production';
import {mealStock} from './FoodStoreReadout';

/** Shared stock, local workplaces. A paid batch in transit is neither a
 * working cook nor a finished meal in stores. */
export function FoodPreparation({game:g,sites,jobs,focus}:{game:Game;sites:Building[];jobs:ProductionProject[];focus:(b:Building)=>void}){
 const t=g.tribe(0),lots=foodInventory(t);
 const {ready,raw,fish,meat,flour}=mealStock({food:t.food,foodLots:lots},t.items);
 const kitchens=sites.filter(b=>b.type==='hearth'||b.type==='oven'||b.type==='smokehouse'||b.type==='dryrack');
 const meals=jobs.filter(p=>/^(?:cook(?:Fish|Meat|Porridge)|bakeBread|(?:smoke|airDry|manualSmoke)(?:Fish|Meat))/.test(p.recipe));
 const actors=new Map(g.state.units.filter(u=>u.hp>0&&u.team===0&&u.productionProjectId!==undefined).map(u=>[u.id,u.productionProjectId]));
 const working=meals.filter(p=>p.phase==='working'&&p.actorId!==null&&actors.get(p.actorId)===p.id&&!p.blockedReason);
 const cooks=new Set(working.map(p=>p.actorId)).size;
 const returning=meals.filter(p=>p.phase==='returning'&&!p.blockedReason).length;
 const loading=meals.filter(p=>['carrying','collecting','unloading'].includes(p.phase)&&!p.blockedReason).length;
 const blocked=meals.find(p=>p.blockedReason||p.phase==='paused'||p.phase==='stored');
 const hearth=kitchens.find(b=>b.type==='hearth'),oven=kitchens.find(b=>b.type==='oven');
 const batch=PRODUCTION_RECIPES.bakeBread,canCook=fish>=4||meat>=4,canBake=flour>=(batch.inputs.flour??4);
 const grain=lots.grain??0,porridge=PRODUCTION_RECIPES.cookPorridge;
 const canBoil=grain>=porridge.grain;
 const target=kitchens.find(b=>b.id===blocked?.workplace)??(canCook||(!canBake&&canBoil)?hearth:oven??hearth);
 let hint='';
 if(!cooks&&!loading&&!returning){
  if(blocked)hint=blocked.blockedReason||'Resume the waiting batch.';
  else if(canCook&&!hearth)hint='Build a hearth to cook meat and fish.';
  else if(canBake&&!canCook&&!oven&&!hearth)hint='Build a hearth or oven to bake bread.';
  else if((canCook||canBake)&&!productionFuelAvailable(g,0,'cookFish',1))hint='Bring fuel to start cooking.';
  else if(canBake&&!canCook&&(t.survival?.waterLiters??0)<batch.water)hint='Collect water to bake bread.';
  else if(!canBake&&!canCook&&canBoil){
   if(!hearth)hint='Build a hearth to cook porridge.';
   else if((t.survival?.waterLiters??0)<porridge.water)hint='Collect water to cook porridge.';
   else if(!productionFuelAvailable(g,0,'cookPorridge',porridge.wood))hint='Bring fuel to cook porridge.';
   else hint='Cook grain into porridge at the hearth.';
  }
  else if(canCook||canBake)hint=canCook?(fish>=meat?'Cook fish at a hearth.':'Cook meat at a hearth.'):'Bake bread at a hearth or oven.';
 }
 const progress=[cooks&&`${cooks} ${cooks===1?'cook':'cooks'} working`,loading&&`${loading} loading`,returning&&`${returning} on the way`].filter(Boolean).join(' · ');
 return <section aria-label="Meals and ingredients" className="py-2">
  <div className="flex justify-between gap-2"><b>Ready to eat</b><b>{ready.toLocaleString()}</b></div>
  <div className="flex justify-between gap-2"><span>Meat &amp; fish to cook</span><b>{raw.toLocaleString()}</b></div>
  <div className="flex justify-between gap-2"><span>Flour to bake</span><b>{Math.floor(flour).toLocaleString()}</b></div>
  {grain>=1&&<div className="flex justify-between gap-2"><span>Grain to cook or mill</span><b>{Math.floor(grain).toLocaleString()}</b></div>}
  {progress&&<p className="hw-sub">{progress}</p>}
  {hint&&<p>{hint}</p>}
  {kitchens.length>0&&<details><summary>Kitchen details</summary>
   <p className="hw-sub">{Math.floor(meat).toLocaleString()} raw meat · {Math.floor(fish).toLocaleString()} fresh fish</p>
   {kitchens.map(b=>{
    const here=meals.filter(p=>p.workplace===b.id),count=working.filter(p=>p.workplace===b.id).length;
    return <button type="button" key={b.id} className="block w-full text-left py-1" onClick={()=>focus(b)}>{BUILDINGS[b.type].name} #{b.id} · {count?count+' working':here.length?here[0].phase:'Idle'}</button>;
   })}
  </details>}
  {hint&&target&&<button type="button" className="hw-btn-wide" onClick={()=>focus(target)}>Find {BUILDINGS[target.type].name.toLowerCase()}</button>}
 </section>;
}
