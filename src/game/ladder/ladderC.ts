/** Ladder C (ERA3) rules shared by placement, production, trade and rivals. Pure data plus small Game helpers (types only from sim). */
import {knowsStockWork,noteStockWork} from '../methods/stockWork';
import type {Game} from '../sim';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../tradeFood';
import {groundHolds,drawGround} from './ground';
import {ladderHash,type LodeKindC} from './tinLode';
import {DYE_RULES} from './dyeMarble';

export const LADDER_C_RULES={version:1,
 perKm2:{woad:1.4,murex:1.0,marble:.8} as Record<LodeKindC,number>,
 min:{woad:2,murex:1,marble:1} as Record<LodeKindC,number>,
 maxPerKind:8,
 nodesPerSite:{woad:4,murex:4,marble:3} as Record<LodeKindC,number>,
 amount:{woad:[22,30],murex:[18,26],marble:[240,340]} as Record<LodeKindC,[number,number]>,
 /** Woad fields are lowland and near the start; murex beds sit on the shore; marble is upland and far from the start. Fractions of the map side. */
 startAvoid:{woad:.06,murex:.1,marble:.25} as Record<LodeKindC,number>,
 /** Woad and murex regrow (units per second); marble never does. */
 regrowPerSecond:{woad:1/70,murex:1/140} as Partial<Record<LodeKindC,number>>} as const;

const SALT:Record<LodeKindC,number>={woad:59,murex:61,marble:67},SHARE:Record<LodeKindC,number>={woad:420,murex:260,marble:240};
/** Seeded: does this rival society hold a woad field / murex bed / marble outcrop? Never the player. */
export function holdsLodeC(g:Game,team:number,kind:LodeKindC){
 if(team===0||team===3||!ladderCActive(g))return false;
 return groundHolds(g,team,kind,()=>ladderHash(g.state.seed,team+71,SALT[kind])%1000<SHARE[kind]);
}
export const ladderCActive=(g:Game)=>g.state.ladderC===1;

/** Rival stock work: holders dye cloth and cut marble slabs with food-fed labour. Small caps; a finished workplace is not required (same pattern as ladders A and B). */
export function tickLadderCGoods(g:Game){
 if(!ladderCActive(g))return;
 for(const n of g.state.lodes??[]){const r=(LADDER_C_RULES.regrowPerSecond as Record<string,number|undefined>)[n.kind];if(r&&n.amount<n.maxAmt)n.amount=Math.min(n.maxAmt,n.amount+300*r);}
 for(const t of g.state.tribes){
  if(!t.alive||t.id===0)continue;
  const items=t.items??={},it=items as Record<string,number|undefined>;
  const cut=(item:string,recipe:string,age:number,out:number,cap:number,food:number,kind?:string)=>{
   if(!knowsStockWork(g,t.id,recipe,t.age>=age))return;
   const have=it[item]||0;if(have>=cap||(t.food||0)<food*40)return;
   const lots=planFoodWithdrawal(g,t.id,food);if(!lots||!commitFoodWithdrawal(g,t.id,lots))return;
   it[item]=have+out;drawGround(g,t.id,kind,out);noteStockWork(g,t.id,recipe);
  };
  if(holdsLodeC(g,t.id,'woad'))cut('blueCloth','dyeBlueCloth',DYE_RULES.woadAge,DYE_RULES.blueCloth,10,6,'woad');
  {
   if(holdsLodeC(g,t.id,'murex'))cut('purpleCloth','dyePurpleCloth',DYE_RULES.classicalAge,DYE_RULES.purpleCloth,6,8,'murex');
   if(holdsLodeC(g,t.id,'marble'))cut('marbleSlab','dressMarble',DYE_RULES.classicalAge,DYE_RULES.slabOut,12,6,'marble');
  }
 }
}
