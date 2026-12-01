import type {Game} from '../sim';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../tradeFood';
import {SALT_RECIPES,SALT_RULES} from './salt';
import {SILVER_RECIPES,SILVER_RULES} from './silverLead';
import {LADDER_A_RULES,LODE_MIN_AGE,TIN_RULES,ladderHash,type LodeKind} from './tinLode';
import type {ResourceNode} from '../types';
export type {LodeKind} from './tinLode';
export {LADDER_A_RULES,LODE_KINDS,LODE_ITEM,LODE_NAME,LODE_MIN_AGE,TIN_RULES,lodeOf,isLodeKind} from './tinLode';
export {SALT_RULES,SILVER_RULES};

/** Recipes added by ladder A and the age each needs (production.ts gates on this). */
export const LADDER_RECIPE_AGE={boilBrine:SALT_RULES.minimumAge,saltCureMeat:SALT_RULES.minimumAge,smeltLead:SILVER_RULES.minimumAge,cupelSilver:SILVER_RULES.minimumAge,castLeadedBronze:TIN_RULES.minimumAge} as const;
export const LADDER_RECIPES=[...SALT_RECIPES,...SILVER_RECIPES,'castLeadedBronze'] as readonly string[];
export const isLadderRecipe=(r:string)=>LADDER_RECIPES.includes(r);
export function ladderAgeIssue(g:Game,team:number,recipe:string):string|null{
 const t=g.tribe(team),need=(LADDER_RECIPE_AGE as Record<string,number>)[recipe];if(!t)return 'No such society';if(need===undefined||t.age>=need)return null;
 return need>=3?'This craft needs the Classical Age':'This craft needs the Iron Age';
}
export const lodesOf=(g:Game):ResourceNode[]=>g.state.lodes??[];
/** Lode age gate for extraction: the deposit stays visible, the craft of working it comes with the age. */
export function lodeAgeIssue(g:Game,team:number,kind:LodeKind):string|null{
 const age=g.tribe(team)?.age??0,need=LODE_MIN_AGE[kind];
 return age>=need?null:`The ${['Stone','Bronze','Iron','Classical'][need]} Age unlocks working a ${kind==='tin'?'tin lode':kind==='brine'?'brine spring':'silver-lead lode'}. The deposit remains marked.`;
}
/** Seeded: does this rival society own a brine spring / a silver-lead lode (they ration or sell what they cut)? Never the player. */
export function holdsLode(g:Game,team:number,kind:'brine'|'silverLead'){
 if(team===0||team===3)return false;
 const h=ladderHash(g.state.seed,team+31,kind==='brine'?11:23);
 return h%1000<(kind==='brine'?420:260);
}
const reviewed=new WeakMap<object,number>();
/** Rival lode holders work a small stock of salt loaves / lead / silver with their own food-fed labour (same pattern as tin ore), and brine springs refill. */
export function tickLadderGoods(g:Game){
 const at=Math.floor(g.state.time/300);
 if(reviewed.get(g)===at)return;reviewed.set(g,at);
 for(const n of g.state.lodes??[])if(n.kind==='brine'&&n.amount<n.maxAmt)n.amount=Math.min(n.maxAmt,n.amount+300*LADDER_A_RULES.brineRefillPerSecond);
 for(const t of g.state.tribes){
  if(!t.alive||t.id===0)continue;
  const items=t.items??={};
  const cut=(item:'saltLoaf'|'lead'|'silver',out:number,cap:number,food:number)=>{
   if((items[item]||0)>=cap||(t.food||0)<food*40)return;
   const lots=planFoodWithdrawal(g,t.id,food);if(!lots||!commitFoodWithdrawal(g,t.id,lots))return;
   items[item]=(items[item]||0)+out;
  };
  if(t.age>=SALT_RULES.minimumAge&&holdsLode(g,t.id,'brine'))cut('saltLoaf',SALT_RULES.loafOut,16,6);
  if(t.age>=SILVER_RULES.minimumAge&&holdsLode(g,t.id,'silverLead')){cut('lead',SILVER_RULES.leadOut,12,6);if((items.silver||0)<4&&(items.lead||0)>=SILVER_RULES.cupelLead&&Math.floor(g.state.time/300)%3===0)cut('silver',SILVER_RULES.silverOut,4,8);}
 }
}
