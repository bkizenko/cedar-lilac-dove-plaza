/** Entry of the rebuilt buildings (ages 0 to 3 here; later ages plug in beside `earlySpec`). Specs are drawn on demand, one level of detail at a time:
 *  nothing but the finished geometry stays in memory. */
import type {BuildingSpec,LodTier,Part} from '../buildingParts';
import {CIVS,type CivId,type CivMaterials} from '../civStyles';
import {earnTable,SOOT_MAT,wearsDye} from '../eraPalette';
import type {PaletteAllowance} from '../../game/palette/rules';
import {Build} from './shell';
import {matTable,type Ground} from './materials';
import {CAMP,PEOPLES3D,type Drawn} from './early/peoples';
import {yard} from './early/yard';
import type {Site} from './early/plans';
import {WORKS,type WorkCtx} from './early/works';
import {LINES} from './early/lines';

export type EarlyInput={type:string;civ:CivId;era:number;seed:number;footprint:{w:number;d:number};wealth:number;/** 0 sound .. 1 falling apart */wear:number;floors:number;faced?:boolean;palette?:CivMaterials;camp?:boolean;climate?:Ground;lit?:boolean;progress?:number;earned?:PaletteAllowance;marks?:{shape:number;trim:number;banner:number};gateOpen?:boolean;join?:number;axis?:string;waterSide?:string;mourning?:boolean};
export const EARLY_HOMES=new Set(['hut','house']);
/** Cells that join into one line: all of a kind share one drawing per join. */
export const isLine=(type:string)=>type in LINES;
/** Dug in the ground the same way in every age. */
const EVERY_AGE=new Set(['stakePit','graves']);
export const isEarly=(type:string,era:number)=>EVERY_AGE.has(type)||era<=3&&(EARLY_HOMES.has(type)||type in WORKS||type in LINES);

/** Sheds and yards stand a little askew, as they were put up. */
const TURNED=new Set(['workshop','forge','kiln','potter','fibreWorkshop','tailor','tanner','butcher','dryrack','smokehouse','oven','hearth','grindingStone','press','well']);
function draw(i:EarlyInput,q:LodTier):Build{
 if(i.era>3)i={...i,era:3};
 const b=new Build(i.seed,q,i.wear,i.progress??9),S:Site={w:i.footprint.w,d:i.footprint.d,era:i.era,wealth:i.wealth,floors:Math.max(1,i.floors)},p=PEOPLES3D[i.civ];
 b.marks=i.marks??null;b.dyed=!i.earned||wearsDye(i.earned);
 if(i.type in LINES){LINES[i.type]({b,S,civ:i.civ,people:p,lit:true,open:!!i.gateOpen,join:i.join,axis:i.axis,mourning:!!i.mourning} as WorkCtx);return b;}
 if(i.progress!==undefined)b.step(0,()=>pegs(b,S),.32);
 if(EARLY_HOMES.has(i.type)){
  const list=i.camp?CAMP[i.climate??p.ground]:p[i.type as 'hut'|'house'][Math.min(3,Math.max(0,i.era))],S2=i.camp?{...S,floors:1}:S;
  const d:Drawn=b.choose('plan',list)(b,S2);
  yard(b,S,d,i.camp?['hide','wood','meat','basket','stones']:p.yard,p.ground,i.camp?2:2+Math.round(b.one('many')*1.4+i.wealth*1.2));
 }else b.frame(0,0,TURNED.has(i.type)?b.one('turn',-.07,.07):0,()=>WORKS[i.type]({b,S:i.type==='warehouse'?S:{...S,w:S.w*b.one('wide',.94,1),d:S.d*b.one('deep',.94,1)},civ:i.civ,people:p,lit:i.lit!==false,open:!!i.gateOpen,join:i.join,axis:i.axis,waterSide:i.waterSide,mourning:!!i.mourning} as WorkCtx));
 if(!b.ground.polys.length&&!b.ground.piers.length){const x=S.w/2-.5,z=S.d/2-.5;b.ground.polys.push([{x:-x,z:-z},{x,z:-z},{x,z},{x:-x,z}]);}
 if(i.wear>.3&&i.progress===undefined)decay(b,S,i.wear);
 return b;
}
/** What falls off a neglected house and lies where it fell. */
function decay(b:Build,S:Site,wear:number){if(!b.small)return;const n=Math.round(wear*b.n(12,5));for(let i=0;i<n;i++){const a=b.one('fall'+i)*6.283,r=b.one('fallr'+i,.84,.97),x=Math.cos(a)*S.w/2*r,z=Math.sin(a)*S.d/2*r,k=b.one('fallk'+i);if(b.entry&&z>0&&Math.abs(x-b.entry.x)<.8)continue;if(k<.45)b.m('b.daub').lathe(x,0,z,[[.24*k+.12,0],[.1,.12],[0,.17]],5,{smooth:false});else if(k<.75)b.m('b.thatch').lathe(x,0,z,[[.34*k,0],[.2*k,.1],[0,.14]],6,{squash:.7});else{const u=b.one('fallu'+i)*3.1;b.m('b.timber').log([x*.96-Math.cos(u)*.3,.05,z*.96-Math.sin(u)*.3],[x*.96+Math.cos(u)*.3,.1,z*.96+Math.sin(u)*.3],.05,.04,4);}}}
/** The plan marked out on the ground before anything stands: pegs and a line. */
function pegs(b:Build,S:Site){const w=S.w/2-.4,d=S.d/2-.4,c:[number,number][]=[[-w,d],[w,d],[w,-d],[-w,-d]];c.forEach(([x,z],i)=>{const [u,v]=c[(i+1)%4];b.m('b.timber').log([x,0,z],[x,.5,z],.045,.035,b.n(5,4));b.m('b.pale').log([x,.36,z],[u,.36,v],.014,.014,3,{cap:false});});b.m('b.timber').log([-w*.4,.12,-d*.3],[w*.5,.12,-d*.2],.12,.1,b.n(6,4));b.m('b.timber').log([-w*.42,.12,-d*.02],[w*.48,.12,.05],.11,.1,b.n(6,4));}
export function earlySpec(i:EarlyInput,key:string):BuildingSpec{
 if(i.era>3)i={...i,era:3};
 const p=PEOPLES3D[i.civ],raw=matTable(i.climate??p.ground,i.palette??CIVS[i.civ].materials,i.seed,i.era,i.wealth,p.own,CIVS[i.civ].materials),materials={...(i.earned?earnTable(raw,i.earned):raw),[SOOT_MAT]:{hex:'#2f2a26',roughness:1}};
 // the far level is drawn at once: it gives the door, the footings and the far card, and is so small that it may stay in memory
 const probe=draw(i,2),fit=i.type in LINES?undefined:i.footprint,k=probe.finish(fit),e=probe.entry,g=probe.ground;
 const tier=(q:LodTier):Part[]=>{if(q===2&&probe.parts.length)return probe.parts;const b=draw(i,q);b.finish(fit);if(!b.parts.length){const m=b.m('b.timber');m.box(0,0,0,.2,.2,.2);b.finish();}return b.parts;};
 const spec:BuildingSpec={family:'early:'+i.type,variantKey:key,footprint:i.footprint,materials,parts:[],tier,tex:{era:i.era,wear:.12+.7*i.wear},notes:{reference:`${CIVS[i.civ].name}: ${CIVS[i.civ].inspiration}`},
  ground:{polys:g.polys.map(o=>o.map(v=>({x:v.x*k,z:v.z*k}))),piers:g.piers.map(v=>({x:v.x*k,z:v.z*k,r:v.r})),raised:g.raised,round:g.round},
  ...(e?{entry:{x:e.x*k,z:Math.min(e.z*k,i.footprint.d/2),width:e.width}}:{})};
 Object.defineProperty(spec,'parts',{enumerable:true,get:()=>[...tier(0),...tier(1),...tier(2)]});
 return spec;
}
