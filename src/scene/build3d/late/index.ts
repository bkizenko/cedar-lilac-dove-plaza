/** The one door from the building layer to the models of the later ages (medieval, 4, to the last age, solar, 10). `lateVariant` answers null for
 *  anything it does not draw, and then the older drawing is used. Pure: same building, same answer. */
import {fitToFootprint,hashSeed,seededRandom,specBounds,type BuildingSpec} from '../../buildingParts';
import type {CivSkin} from '../../civSkin';
import type {CivId} from '../../civStyles';
import type {PaletteAllowance} from '../../../game/palette/rules';
import {Kit} from './kit';
import {lateHome,type Made} from './homes';
import {lateMaterials} from './materials';
import {LATE_STYLES,STYLE_OF_LAND,lookOfAge,type LateLook,type LateStyle} from './styles';
export type LateInput={type:string;era:number;worldSeed:number;id:number;footprint:{w:number;d:number};skin?:CivSkin|null;habitat?:string;storeys?:number;communal?:boolean;prosperity?:number;condition?:number;lit?:boolean;earned?:PaletteAllowance;settlementSeed?:number};
export type LateContext={k:Kit;s:LateStyle;look:LateLook;age:number;civ:CivId;w:number;d:number;floors:number;wealth:number;wear:number;lit:boolean};
export type LateVariant={key:string;make:()=>BuildingSpec};
type Maker=(c:LateContext)=>Made;
/** Different models one people keeps for a type at each level of wealth: enough that a street does not repeat side by side, few enough to share
 *  meshes. Every model on screen is one more draw call, and draw calls are what a small Mac runs out of first. */
const HOMES=5,OTHERS=2;
const MAKERS:Record<string,{from:number;make:Maker;count?:number}>={
 hut:{from:4,count:HOMES,make:c=>lateHome(c.k,c.s,{...c,small:!isLarge(c),communal:isLarge(c),floors:isLarge(c)?Math.max(2,c.floors):c.floors})},
 house:{from:4,count:HOMES,make:c=>lateHome(c.k,c.s,c)},
};
const isLarge=(c:{w:number})=>c.w>6.4;
export const LATE_TYPES=()=>Object.keys(MAKERS);
export const hasLateModel=(type:string,era:number)=>{const m=MAKERS[type];return !!m&&era>=m.from;};
export function lateVariant(i:LateInput):LateVariant|null{
 const m=MAKERS[i.type];if(!m||i.era<m.from)return null;
 const age=Math.max(4,Math.min(10,Math.floor(i.era))),look=lookOfAge(age),civ:CivId=i.skin?.grammar??STYLE_OF_LAND[i.habitat??'plains']??'brythen',s=LATE_STYLES[civ][look];
 const count=m.count??OTHERS,index=hashSeed(i.worldSeed,'late',i.id)%count,wealth=i.prosperity===undefined?.35+.5*(index/Math.max(1,count-1)):i.prosperity<.34?.15:i.prosperity<.67?.5:.9;
 const wear=i.condition===undefined||i.condition>=.7?.1:i.condition>=.4?.4:.75,floors=Math.max(1,Math.min(10,Math.round(i.storeys??1))),w=Math.round(i.footprint.w*100)/100,d=Math.round(i.footprint.d*100)/100;
 const lookKey=look+(m===MAKERS.house||m===MAKERS.hut?'':age),skinKey=i.skin?.palette?i.skin.id+(i.skin.mode==='preset'?'':i.skin.palette.wall.hex+i.skin.palette.roof.hex+i.skin.palette.accent.hex+i.skin.palette.cloth.hex):'-';
 const base=['late',i.type,civ,lookKey,skinKey,i.settlementSeed??0,index,w,d].join('|'),key=[base,wealth,wear,floors,i.lit===false?'cold':'lit',i.earned?.key??''].join('|');
 return {key,make:()=>{
  // the seed leaves out floors, wealth and wear: a house that grows or ages stays the same house
  const seed=hashSeed(i.worldSeed,base),build=(sw:number,sd:number)=>{const k=new Kit(seededRandom(seed),s.frame);return {k,made:m.make({k,s,look,age,civ,w:w*sw,d:d*sd,floors,wealth,wear,lit:i.lit!==false})};};
  // Eaves and balconies may reach past the plot: then the whole house is drawn a little smaller, never squeezed, so roofs keep their pitch.
  let sw=1,sd=1,b=build(1,1);
  for(let n=0;n<4;n++){const q=specBounds({parts:b.k.parts} as BuildingSpec),fx=(w/2-.05)/Math.max(-q.minX,q.maxX),fz=(d/2-.05)/Math.max(-q.minZ,q.maxZ);if(fx>=1&&fz>=1)break;sw*=Math.min(1,fx*.995);sd*=Math.min(1,fz*.995);b=build(sw,sd);}
  const {k,made}=b,spec:BuildingSpec={family:'late',variantKey:key,footprint:{w,d},parts:k.parts,entry:made.entry,notes:{reference:'docs/research/late-buildings.md'},
   materials:lateMaterials(s,look,i.skin,i.earned,seededRandom(seed^0x5bd1),wear),tex:{era:Math.min(5,age),wear}};
  return fitToFootprint(spec,.05);
 }};
}
