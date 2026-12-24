import {knowsStockWork,noteStockWork,stuffWanted} from '../methods/stockWork';
import type {Game} from '../sim';
import {resolveGate} from '../extensions';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../tradeFood';
import {groundHolds,drawGround,deposit} from './ground';
import {SALT_RECIPES,SALT_RULES} from './salt';
import {saltNeed} from './saltUses';
import {SILVER_RECIPES,SILVER_RULES} from './silverLead';
import {LADDER_A_RULES,LODE_ITEM,LODE_MIN_AGE,LODE_NAME,TIN_RULES,ladderHash,type LodeKind,type LodeKindB,type LodeKindC,type LodeKindD,type LodeKindE,type LodeKindG} from './tinLode';
import {NAVAL_RECIPES,NAVAL_RULES} from './navalStores';
import {NITRE_RECIPES,NITRE_RULES} from './nitre';
import {holdsLodeB,tickLadderBGoods} from './ladderB';
import {holdsLodeC,tickLadderCGoods,ladderCActive} from './ladderC';
import {DYE_RECIPES,DYE_RULES} from './dyeMarble';
import {holdsLodeD,tickLadderDGoods,ladderDActive} from './ladderD';
import {MEDIEVAL_RECIPES,MEDIEVAL_RULES} from './medieval';
import {INDUSTRY_RECIPES,INDUSTRY_RECIPE_AGE,AGE_NAMES} from './industry';
import {holdsLodeE,tickLadderEGoods,ladderEActive} from './ladderE';
import {ELECTRIC_RECIPES,ELECTRIC_RECIPE_AGE} from './electric';
import {ladderFActive,tickLadderFGoods} from './ladderF';
import type {ResourceNode} from '../types';
export type {LodeKind} from './tinLode';
export {LADDER_A_RULES,LODE_SHORT,LODE_KINDS,LODE_KINDS_B,LODE_ITEM,LODE_NAME,LODE_MIN_AGE,TIN_RULES,lodeOf,isLodeKind} from './tinLode';
export {SALT_RULES,SILVER_RULES};
export {DYE_RULES,MEDIEVAL_RULES};

/** Recipes added by ladder A and the age each needs (production.ts gates on this). */
export const LADDER_RECIPE_AGE={boilBrine:SALT_RULES.minimumAge,saltCureMeat:SALT_RULES.minimumAge,saltCureFish:SALT_RULES.minimumAge,saltCheese:SALT_RULES.minimumAge,smeltLead:SILVER_RULES.minimumAge,cupelSilver:SILVER_RULES.minimumAge,castLeadedBronze:TIN_RULES.minimumAge,
 burnPitch:NAVAL_RULES.minimumAge,twistHeavyRope:NAVAL_RULES.minimumAge,weaveSailcloth:NAVAL_RULES.minimumAge,leachNitreBed:NITRE_RULES.minimumAge,mixGunpowder:NITRE_RULES.minimumAge,dyeBlueCloth:DYE_RULES.woadAge,dyePurpleCloth:DYE_RULES.classicalAge,dressMarble:DYE_RULES.classicalAge,fixBroadcloth:MEDIEVAL_RULES.medievalAge,blowGlass:MEDIEVAL_RULES.medievalAge,brewInk:MEDIEVAL_RULES.renaissanceAge,brewInkAtInkhouse:MEDIEVAL_RULES.renaissanceAge,...INDUSTRY_RECIPE_AGE,...ELECTRIC_RECIPE_AGE} as const;
export const LADDER_RECIPES=[...SALT_RECIPES,...SILVER_RECIPES,'castLeadedBronze',...NAVAL_RECIPES,...NITRE_RECIPES,...DYE_RECIPES,...MEDIEVAL_RECIPES,...INDUSTRY_RECIPES,...ELECTRIC_RECIPES] as readonly string[];
const AGE_WORD=AGE_NAMES;
export const isLadderRecipe=(r:string)=>LADDER_RECIPES.includes(r);
export function ladderAgeIssue(g:Game,team:number,recipe:string):string|null{
 const t=g.tribe(team),need=(LADDER_RECIPE_AGE as Record<string,number>)[recipe];if(!t)return 'No such society';
 if((DYE_RECIPES as readonly string[]).includes(recipe)&&!ladderCActive(g))return 'This world has no woad, murex or marble sources';
 if((MEDIEVAL_RECIPES as readonly string[]).includes(recipe)&&!ladderDActive(g))return 'This world has no alum, glass sand or oak gall sources';
 if((ELECTRIC_RECIPES as readonly string[]).includes(recipe)&&!ladderFActive(g))return 'This world has no electric power';
 if((INDUSTRY_RECIPES as readonly string[]).includes(recipe)&&!ladderEActive(g))return 'This world has no coal seams';{const m=resolveGate(g,team,`recipe:${recipe}`);if(m!==undefined)return m;} // methods games: the recipe's method decides
 if(need===undefined||t.age>=need)return null;
 return `This craft needs the ${AGE_WORD[need]||'a later'} Age`;
}
export const lodesOf=(g:Game):ResourceNode[]=>g.state.lodes??[];
/** Lode age gate for extraction: the deposit stays visible, the craft of working it comes with the age. */
export function lodeAgeIssue(g:Game,team:number,kind:LodeKind):string|null{
 const age=g.tribe(team)?.age??0,need=LODE_MIN_AGE[kind];
 if(age<need&&stuffWanted(g,team,LODE_ITEM[kind]))return null; // methods games: whoever could learn the craft may gather its stuff
 return age>=need?null:`The ${AGE_WORD[need]} Age unlocks working a ${LODE_NAME[kind]}. The deposit remains marked.`;
}
/** Seeded: does this rival society own a brine spring / a silver-lead lode (they ration or sell what they cut)? Never the player. */
export function holdsLode(g:Game,team:number,kind:'brine'|'silverLead'|LodeKindB|LodeKindC|LodeKindD|LodeKindE|LodeKindG){
 if(kind==='oil'||kind==='uranium')return team!==3&&!!deposit(g,team,kind);
 if(kind==='coal')return holdsLodeE(g,team,kind);
 if(kind==='alum'||kind==='sand'||kind==='gall')return holdsLodeD(g,team,kind);
 if(kind==='woad'||kind==='murex'||kind==='marble')return holdsLodeC(g,team,kind);
 if(kind!=='brine'&&kind!=='silverLead')return holdsLodeB(g,team,kind);
 if(team===0||team===3)return false;
 return groundHolds(g,team,kind,()=>ladderHash(g.state.seed,team+31,kind==='brine'?11:23)%1000<(kind==='brine'?420:260));
}
const reviewed=new WeakMap<object,number>();
/** Rival lode holders work a small stock of salt loaves / lead / silver with their own food-fed labour (same pattern as tin ore), and brine springs refill. */
export function tickLadderGoods(g:Game){
 const at=Math.floor(g.state.time/300);
 if(reviewed.get(g)===at)return;reviewed.set(g,at);
 for(const n of g.state.lodes??[])if(n.kind==='brine'&&n.amount<n.maxAmt)n.amount=Math.min(n.maxAmt,n.amount+300*LADDER_A_RULES.brineRefillPerSecond);
 tickLadderBGoods(g);tickLadderCGoods(g);tickLadderDGoods(g);tickLadderEGoods(g);tickLadderFGoods(g);
 for(const t of g.state.tribes){
  if(!t.alive||t.id===0)continue;
  const items=t.items??={};
  const cut=(item:'saltLoaf'|'lead'|'silver'|'gold',recipe:string,out:number,cap:number,food:number,kind?:string)=>{
   if((items[item]||0)>=cap||(t.food||0)<food*40)return;
   const lots=planFoodWithdrawal(g,t.id,food);if(!lots||!commitFoodWithdrawal(g,t.id,lots))return;
   items[item]=(items[item]||0)+out;drawGround(g,t.id,kind,out);if(recipe)noteStockWork(g,t.id,recipe);
  };
  // gold needs no fire to be wanted: nuggets are picked from the ground in any age
  if(deposit(g,t.id,'gold'))cut('gold','',1,12,10,'gold');
  if(holdsLode(g,t.id,'brine')&&knowsStockWork(g,t.id,'boilBrine',t.age>=SALT_RULES.minimumAge))cut('saltLoaf','boilBrine',SALT_RULES.loafOut,16+saltNeed(g,t.id),6,'brine');
  if(holdsLode(g,t.id,'silverLead')&&knowsStockWork(g,t.id,'smeltLead',t.age>=SILVER_RULES.minimumAge)){cut('lead','smeltLead',SILVER_RULES.leadOut,12,6,'silverLead');if((items.silver||0)<4&&(items.lead||0)>=SILVER_RULES.cupelLead&&Math.floor(g.state.time/300)%3===0&&knowsStockWork(g,t.id,'cupelSilver',true))cut('silver','cupelSilver',SILVER_RULES.silverOut,4,8);}
 }
}
