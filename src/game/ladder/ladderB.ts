/** Ladder B (P4) rules shared by placement, production, trade and rivals: pitch pine, hemp, sulphur, saltpetre and powder.
 * Pure data plus small Game helpers; types only from sim so contentExtensions can import the item files without a cycle. */
import {DUNG,dungFor,takeDung} from '../eras/renaissance/dung';
import {knowsStockWork,noteStockWork} from '../methods/stockWork';
import type {Game} from '../sim';
import type {Building} from '../types';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../tradeFood';
import {groundHolds,drawGround} from './ground';
import {ladderHash,type LodeKindB} from './tinLode';
import {NAVAL_RULES} from './navalStores';
import {NITRE_RULES} from './nitre';

/** Placement rules for the three located ladder B resources (see mapgen/ladderNodes.ts). Sites per km2 of map, nodes per site, amount per node. */
export const LADDER_B_RULES={version:1,
 perKm2:{resinPine:1.6,hemp:1.5,sulphur:.7} as Record<LodeKindB,number>,
 min:{resinPine:2,hemp:2,sulphur:1} as Record<LodeKindB,number>,
 nodesPerSite:{resinPine:5,hemp:3,sulphur:3} as Record<LodeKindB,number>,
 amount:{resinPine:[20,28],hemp:[24,34],sulphur:[90,150]} as Record<LodeKindB,[number,number]>,
 /** Pine stands and hemp are surface sites near the start's reach; sulphur is rare high ground far from it (volcanic or hot-spring country). */
 startAvoid:{resinPine:.1,hemp:.08,sulphur:.3},
 /** Pine stands and hemp stands regrow (units per second); sulphur never does. */
 regrowPerSecond:{resinPine:1/90,hemp:1/60} as Partial<Record<LodeKindB,number>>,
 /** A deep mountain seam may expose a further hidden sulphur vein (only in games that have ladder B). */
 prospect:{sulphur:{depth:380,bit:16,chance:15}}} as const;

const SALT:Record<LodeKindB,number>={resinPine:37,hemp:43,sulphur:41},SHARE:Record<LodeKindB,number>={resinPine:380,hemp:450,sulphur:220};
/** Seeded: does this rival society own a pitch pine stand / hemp stand / sulphur vent? Never the player. */
export function holdsLodeB(g:Game,team:number,kind:LodeKindB){
 if(team===0||team===3)return false;
 return groundHolds(g,team,kind,()=>ladderHash(g.state.seed,team+53,SALT[kind])%1000<SHARE[kind]);
}
export const ladderBActive=(g:Game)=>g.state.ladderB===1;

/** Extra production checks for ladder B recipes at a given workplace; null when fine. */
export function ladderBSiteIssue(g:Game,recipe:string,b:Building):string|null{
 if(recipe==='grindGunpowder'&&ladderBActive(g))return 'Real gunpowder replaces this stand-in: mix saltpetre, sulphur and charcoal at a kiln';
 if(recipe==='leachNitreBed'){
  const n=(g.state.livestock||[]).filter(a=>a.hp>0&&a.team===b.team&&a.pen===b.id).length;
  if(n<NITRE_RULES.minAnimals)return `A nitre bed needs at least ${NITRE_RULES.minAnimals} penned animals for dung`;
 }
 return null;
}

/** Rival stock work (ladder B): lode holders cut pitch, cable and sulphur with food-fed labour; any Renaissance society with a penned herd
 * leaches saltpetre; saltpetre and sulphur are mixed into powder. Small caps, a finished workplace is not required (same pattern as ladder A). */
export function tickLadderBGoods(g:Game){
 for(const n of g.state.lodes??[]){const r=(LADDER_B_RULES.regrowPerSecond as Record<string,number|undefined>)[n.kind];if(r&&n.amount<n.maxAmt)n.amount=Math.min(n.maxAmt,n.amount+300*r);}
 for(const t of g.state.tribes){
  if(!t.alive||t.id===0)continue;
  const items=t.items??={};
  const cut=(item:string,recipe:string,out:number,cap:number,food:number,kind?:string)=>{
   if(recipe&&!knowsStockWork(g,t.id,recipe,t.age>=(recipe==='leachNitreBed'?NITRE_RULES.minimumAge:NAVAL_RULES.minimumAge)))return false;const have=((items as Record<string,number|undefined>)[item]||0);
   if(have>=cap||(t.food||0)<food*40)return false;
   const lots=planFoodWithdrawal(g,t.id,food);if(!lots||!commitFoodWithdrawal(g,t.id,lots))return false;
   (items as Record<string,number>)[item]=have+out;drawGround(g,t.id,kind,out);if(recipe)noteStockWork(g,t.id,recipe);return true;
  };
  const it=items as Record<string,number|undefined>;
  {
   if(holdsLodeB(g,t.id,'resinPine'))cut('pitch','burnPitch',NAVAL_RULES.pitchOut,12,6,'resinPine');
   if(holdsLodeB(g,t.id,'hemp'))cut('heavyRope','twistHeavyRope',NAVAL_RULES.ropeOut,10,6,'hemp');
  }
  if(t.age>=NITRE_RULES.minimumAge||knowsStockWork(g,t.id,'leachNitreBed',false)){
   if(holdsLodeB(g,t.id,'sulphur'))cut('sulphur','',2,6,8,'sulphur');
   if((g.state.livestock||[]).filter(a=>a.hp>0&&a.team===t.id).length>=NITRE_RULES.minAnimals&&dungFor(g,t.id,DUNG.pen)&&cut('saltpetre','leachNitreBed',NITRE_RULES.saltpetreOut,12,8))takeDung(g,t.id,DUNG.pen); // out of the fields' heap
   if((it.saltpetre||0)>=NITRE_RULES.powderSaltpetre&&(it.sulphur||0)>=NITRE_RULES.powderSulphur&&(it.gunpowder||0)<16&&/* whoever has a mill mills it there */!g.state.buildings.some(b=>b.team===t.id&&b.type==='powderMill'&&b.hp>0)&&knowsStockWork(g,t.id,'mixGunpowder',t.age>=NITRE_RULES.minimumAge)){
    it.saltpetre!-=NITRE_RULES.powderSaltpetre;it.sulphur!-=NITRE_RULES.powderSulphur;it.gunpowder=(it.gunpowder||0)+NITRE_RULES.powderOut;noteStockWork(g,t.id,'mixGunpowder');
   }
  }
 }
}
