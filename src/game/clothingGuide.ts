/** Plain-language clothing help: what hides and fibre are in stock, what uses them, what is missing and where to get it,
 *  plus the rule that keeps scarce hides for simple clothes while people are unclothed in cold weather. Pure reads. */
import type {Game} from './sim';
import {sharedAuto} from './autoScope';
import type {Unit} from './types';
import {ambientTemperature} from './survivalNeeds';
import {clothingNeed,clothingSeasonAt} from './clothingNeed';
export const HIDE_RULES={hidesPerSimpleClothes:2,hidesPerHideCoat:3} as const;
export type HideStock={raw:number;clean:number;dried:number;leather:number;total:number};
export function hideStock(g:Game,team=0):HideStock{
 const i=g.tribe(team).items||{},raw=i.rawHide||0,clean=i.cleanHide||0,dried=i.driedSkin||0,leather=i.leather||0;
 return{raw,clean,dried,leather,total:raw+clean+dried+leather};
}
export const HIDE_USES:readonly string[]=['Simple clothes: 2 raw hides, sewn directly at the tailor (warm, light work)','Leather clothes need 2 leather and feel heavy in heat','Lined hide coat: 2 dried skins + 1 leather, warmest, only worth it once everyone has simple clothes','Patches to repair worn clothes'];
export const LIGHT_VS_HEAVY='Light clothes (plant fibre or cloth) are for hot weather and barely keep you warm. Heavy clothes (hides, leather, wool) are for cold weather and tire people working in the heat.';
/** Recipes that would spend hides on something other than simple clothes while people are unclothed: heavy clothing, and fleshing raw hides (which are the very input of simple clothes). */
export const HIDE_RESERVED_RECIPES:readonly string[]=['sewHideCoat','fleshHide'];
export type HideAllocation={/** residents without a garment and with no finished garment waiting in stores */missing:number;hidesNeeded:number;hidesInStock:number;simpleSets:number;/** hides are scarce: simple clothes come first */reserved:boolean;lines:string[]};
/** How scarce hides are split: in a cold spell with unclothed residents, hides go to simple clothes first. Null when nobody needs clothes. */
export function hideAllocation(g:Game,team=0,celsius?:number):HideAllocation|null{
 const n=celsius===undefined?clothingNeed(g,team):clothingNeed(g,team,celsius);if(n.season!=='cold'||n.without<=0)return null;
 const i=g.tribe(team).items||{},ready=(i.skinClothes||0)+(i.leatherClothes||0)+(i.hideCoat||0)+(i.woolCoat||0),missing=n.without-ready;if(missing<=0)return null;
 const h=hideStock(g,team),needed=missing*HIDE_RULES.hidesPerSimpleClothes,sets=Math.min(missing,Math.floor(h.raw/2)+Math.floor(h.dried/2)),reserved=sets<missing;
 const lines=reserved?['Hides for tunics first · '+sets+' of '+missing+' ready to sew.','Leather can be sewn separately.']:['Enough for everyone. The rest may go to heavier clothing.'];
 return{missing,hidesNeeded:needed,hidesInStock:h.total,simpleSets:sets,reserved,lines};
}
/** Heavy hide recipes (and fleshing raw hides) wait while hides are too scarce to clothe everyone in a cold spell. */
export function hideReserveIssue(g:Game,team:number,recipe:string){
 if(team!==0&&!sharedAuto(g,team)||!HIDE_RESERVED_RECIPES.includes(recipe)||recipe==='sewLeatherClothes')return null;
 const a=hideAllocation(g,team);if(!a?.reserved)return null;
 return`Hides are scarce and ${a.missing} residents lack clothes in the cold: make simple clothes from hides first (${a.hidesInStock} hides in stock)`;
}
export type ClothingGuide={hides:HideStock;fibre:number;hints:string[];explain:string;allocation:HideAllocation|null};
export function clothingGuide(g:Game,team=0):ClothingGuide{
 const n=clothingNeed(g,team),h=hideStock(g,team),fibre=g.tribe(team).items?.plantFibre||0,hints:string[]=[];
 if(n.without>0){
  const ready=(g.tribe(team).items?.skinClothes||0)+(g.tribe(team).items?.lightClothes||0)+(g.tribe(team).items?.leatherClothes||0)+(g.tribe(team).items?.hideCoat||0)+(g.tribe(team).items?.woolCoat||0);
  if(ready>0)hints.push(`${ready} finished garments are in the stores: pick a resident and press Wear.`);
  if(n.season==='hot'||n.season==='mild'){
   if(fibre<4&&(g.tribe(team).items?.cloth||0)<2)hints.push('Light clothes need 4 plant fibre. Survey living trees for inner bark.');
   else hints.push('Sew light clothes at a tailor: 4 plant fibre makes one set.');
  }else{
   if(h.dried>=2)hints.push('Sew a tunic from two dried skins.');
   else if(h.raw<2)hints.push('For raw hides, hunt deer or slaughter livestock.');
   else hints.push(`Sew simple clothes at a tailor: ${HIDE_RULES.hidesPerSimpleClothes} raw hides make one set (${h.raw} raw hides in stock).`);
   if(h.raw>0&&h.total>0)hints.push('Raw hides spoil in a few minutes; sew them soon.');
  }
 }
 return{hides:h,fibre,hints,explain:LIGHT_VS_HEAVY,allocation:hideAllocation(g,team)};
}
/** People who walk in from elsewhere come dressed for the weather they walked through, in worn but sound clothes. */
export function arriveClothed(g:Game,u:Unit){
 if(u.garment||g.state.survivalVersion!==1)return;
 const season=clothingSeasonAt(ambientTemperature(g));
 u.garment={item:season==='hot'?'lightClothes':'skinClothes',condition:.55+((u.id*37)%36)/100};
}
/** New worlds only (clothingVersion 1): the first villagers arrive in worn skin clothes that wear out and must be replaced.
 *  Condition is deterministic from the unit id; saves without the flag are never given garments on load. */
export function initializeStartingClothes(g:Game){
 if(g.state.clothingVersion===1)return;
 g.state.clothingVersion=1;
 // Keep the carried spare slot free for player choices. The light outfits are
 // actual stored goods, fitted only after someone reaches a supply entrance.
 const workers=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker');
 for(const u of workers)u.garment??={item:'skinClothes',condition:.35+((u.id*37)%41)/100};
 if(workers.length){
  const stock=g.tribe(0).items??={};
  stock.lightClothes=(stock.lightClothes??0)+workers.length;
 }
}
