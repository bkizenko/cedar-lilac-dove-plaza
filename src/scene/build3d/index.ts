/** Entry of the rebuilt buildings (ages 0 to 3 here; later ages plug in beside `earlySpec`). Specs are drawn on demand, one level of detail at a time:
 *  nothing but the finished geometry stays in memory. */
import type {BuildingSpec,LodTier,Part} from '../buildingParts';
import {CIVS,type CivId,type CivMaterials} from '../civStyles';
import {earnTable} from '../eraPalette';
import type {PaletteAllowance} from '../../game/palette/rules';
import {Build} from './shell';
import {matTable,type Ground} from './materials';
import {CAMP,PEOPLES3D,type Drawn} from './early/peoples';
import {yard} from './early/yard';
import type {Site} from './early/plans';
import {WORKS,type WorkCtx} from './early/works';

export type EarlyInput={type:string;civ:CivId;era:number;seed:number;footprint:{w:number;d:number};wealth:number;/** 0 sound .. 1 falling apart */wear:number;floors:number;faced?:boolean;palette?:CivMaterials;camp?:boolean;climate?:Ground;lit?:boolean;progress?:number;earned?:PaletteAllowance;mark?:number;gateOpen?:boolean;join?:number;axis?:string;waterSide?:string;mourning?:boolean};
export const EARLY_HOMES=new Set(['hut','house']);
export const isEarly=(type:string,era:number)=>era<=3&&(EARLY_HOMES.has(type)||type in WORKS);

function draw(i:EarlyInput,q:LodTier):Build{
 const b=new Build(i.seed,q,i.wear,i.progress??9),S:Site={w:i.footprint.w,d:i.footprint.d,era:i.era,wealth:i.wealth,floors:Math.max(1,i.floors)},p=PEOPLES3D[i.civ];
 if(EARLY_HOMES.has(i.type)){
  const list=i.camp?CAMP[i.climate??p.ground]:p[i.type as 'hut'|'house'][Math.min(3,Math.max(0,i.era))],S2=i.camp?{...S,floors:1}:S;
  const d:Drawn=b.choose('plan',list)(b,S2);
  yard(b,S,d,i.camp?['hide','wood','meat','basket','stones']:p.yard,p.ground,i.camp?2:2+Math.round(b.one('many')*1.4+i.wealth*1.2));
 }else WORKS[i.type]({b,S,civ:i.civ,people:p,lit:i.lit!==false,open:!!i.gateOpen,join:i.join,axis:i.axis,waterSide:i.waterSide,mourning:!!i.mourning} as WorkCtx);
 return b;
}
export function earlySpec(i:EarlyInput,key:string):BuildingSpec{
 const p=PEOPLES3D[i.civ],raw=matTable(i.climate??p.ground,i.palette??CIVS[i.civ].materials,i.seed,i.era,i.wealth,p.own),materials=i.earned?earnTable(raw,i.earned):raw;
 // the plan is drawn once coarsely to learn how much it must shrink to stay inside the plot, so every level shrinks alike
 const probe=draw(i,1),k=probe.finish(i.footprint),e=probe.entry,g=probe.ground;
 const tier=(q:LodTier):Part[]=>{const b=draw(i,q);b.finish(i.footprint);if(!b.parts.length){const m=b.m('b.timber');m.box(0,0,0,.2,.2,.2);b.finish();}return b.parts;};
 const spec:BuildingSpec={family:'early:'+i.type,variantKey:key,footprint:i.footprint,materials,parts:[],tier,tex:{era:i.era,wear:.12+.7*i.wear},notes:{reference:`${CIVS[i.civ].name}: ${CIVS[i.civ].inspiration}`},
  ground:{polys:g.polys.map(o=>o.map(v=>({x:v.x*k,z:v.z*k}))),piers:g.piers.map(v=>({x:v.x*k,z:v.z*k,r:v.r})),raised:g.raised,round:g.round},
  ...(e?{entry:{x:e.x*k,z:Math.min(e.z*k,i.footprint.d/2),width:e.width}}:{})};
 Object.defineProperty(spec,'parts',{enumerable:true,get:()=>[...tier(0),...tier(1),...tier(2)]});
 return spec;
}
