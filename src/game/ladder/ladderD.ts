/** Ladder D (ERA5) rules shared by placement, production, trade and rivals. Pure data plus small Game helpers (types only from sim). */
import {knowsStockWork,noteStockWork} from '../methods/stockWork';
import type {Game} from '../sim';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../tradeFood';
import {groundHolds,drawGround} from './ground';
import {ladderHash,type LodeKindD} from './tinLode';
import {MEDIEVAL_RULES} from './medieval';

export const LADDER_D_RULES={version:1,
 perKm2:{alum:.9,sand:1.2,gall:1.0} as Record<LodeKindD,number>,
 min:{alum:1,sand:2,gall:2} as Record<LodeKindD,number>,
 maxPerKind:8,
 nodesPerSite:{alum:3,sand:4,gall:4} as Record<LodeKindD,number>,
 amount:{alum:[200,300],sand:[28,38],gall:[20,28]} as Record<LodeKindD,[number,number]>,
 /** Alum shale is upland and far from the start; sand sits on shore flats; oak galls grow in lowland woodland near the start. Fractions of the map side. */
 startAvoid:{alum:.2,sand:.08,gall:.06} as Record<LodeKindD,number>,
 /** Sand drifts back slowly and galls regrow; alum never does (units per second). */
 regrowPerSecond:{sand:1/180,gall:1/100} as Partial<Record<LodeKindD,number>>} as const;

const SALT:Record<LodeKindD,number>={alum:73,sand:79,gall:83},SHARE:Record<LodeKindD,number>={alum:240,sand:380,gall:340};
export const ladderDActive=(g:Pick<Game,'state'>)=>g.state.ladderD===1;
/** Seeded: does this rival society hold an alum outcrop / glass sand flat / oak gall grove? Never the player. */
export function holdsLodeD(g:Game,team:number,kind:LodeKindD){
 if(team===0||team===3||!ladderDActive(g))return false;
 return groundHolds(g,team,kind,()=>ladderHash(g.state.seed,team+97,SALT[kind])%1000<SHARE[kind]);
}

/** Rival stock work: holders fix broadcloth, fire panes and (Renaissance) brew ink with food-fed labour. Small caps; no finished workplace is required (same pattern as ladders A to C). */
export function tickLadderDGoods(g:Game){
 if(!ladderDActive(g))return;
 for(const n of g.state.lodes??[]){const r=(LADDER_D_RULES.regrowPerSecond as Record<string,number|undefined>)[n.kind];if(r&&n.amount<n.maxAmt)n.amount=Math.min(n.maxAmt,n.amount+300*r);}
 for(const t of g.state.tribes){
  if(!t.alive||t.id===0)continue;
  const it=(t.items??={}) as Record<string,number|undefined>;
  const cut=(item:string,recipe:string,age:number,out:number,cap:number,food:number,kind?:string)=>{
   if(!knowsStockWork(g,t.id,recipe,t.age>=age))return;
   const have=it[item]||0;if(have>=cap||(t.food||0)<food*40)return;
   const lots=planFoodWithdrawal(g,t.id,food);if(!lots||!commitFoodWithdrawal(g,t.id,lots))return;
   it[item]=have+out;drawGround(g,t.id,kind,out);noteStockWork(g,t.id,recipe);
  };
  {
   if(holdsLodeD(g,t.id,'alum'))cut('broadcloth','fixBroadcloth',MEDIEVAL_RULES.medievalAge,MEDIEVAL_RULES.broadOut,8,8,'alum');
   if(holdsLodeD(g,t.id,'sand'))cut('glassPane','blowGlass',MEDIEVAL_RULES.medievalAge,MEDIEVAL_RULES.glassOut,10,6,'sand');
  }
  if(holdsLodeD(g,t.id,'gall'))cut('ink','brewInk',MEDIEVAL_RULES.renaissanceAge,MEDIEVAL_RULES.inkOut,8,6,'gall');
 }
}
