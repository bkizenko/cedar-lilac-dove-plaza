import {reservedPlot} from './plots';
import type {Game} from './sim.ts';
import type {Building} from './types.ts';
import {fieldTopographyIssue} from './plotTopography.ts';
import {terrainV2,terrainV3} from './terraceRuntime.ts';
import {TERRACE_CLIFF_GRADE} from './terraceFarming.ts';
import {soilQuality,habitatAt} from './ecology.ts';
import {fertilityGreenness} from './fertilityPreview.ts';
import {buildingCost} from './construction.ts';
import {sitePreparationSurvey,SITE_PREPARATION_RULES} from './sitePreparation.ts';
import {FIELD_SHAPE_RULES,shapeCellCentre,shapeHas,shapeContains,type FieldShape} from './fieldShape.ts';

/** Free-form painted fields. The player drags a round brush over ground; every touched cell on the world-aligned grid joins the
 * painted set. Each cell is judged by the same rules a rectangle uses (dry foundation, cliff grade, other buildings and fields,
 * stone outcrops; trees, stumps and bushes are cleared by site preparation), the surviving cells are split into connected
 * pieces, and each piece of at least FIELD_SHAPE_RULES.minimumCells becomes one ordinary farm Building whose `shape` is its
 * footprint. It then plants, grows, is staffed and harvested through the same code as a rectangle; area (plotArea) drives
 * yield, work, crew slots and seed cost. Everything here is a pure read except placePaintedFields, which goes through
 * Game.placeBuilding like every other field. */
export const FIELD_PAINT_RULES={version:1,minimumBrush:1,maximumBrush:8,defaultBrush:2,/** painted-cell cap per stroke session, to bound preview and planning work */maximumPaintedCells:2400} as const;
const CELL=FIELD_SHAPE_RULES.cellMetres;
export const paintKey=(i:number,j:number)=>`${i},${j}`;
const parse=(k:string)=>{const c=k.indexOf(',');return{i:+k.slice(0,c),j:+k.slice(c+1)};};
export const cellCentre=(i:number,j:number)=>({x:(i+.5)*CELL,z:(j+.5)*CELL});
export const clampBrush=(n:number)=>Math.max(FIELD_PAINT_RULES.minimumBrush,Math.min(FIELD_PAINT_RULES.maximumBrush,Math.round(n)));
/** Cells under a round brush of `size` cells across, centred on a world point. The cell under the centre is always included. */
export function brushCells(x:number,z:number,size:number):string[]{
 const r=clampBrush(size)*CELL/2,i0=Math.floor((x-r)/CELL),i1=Math.floor((x+r)/CELL),j0=Math.floor((z-r)/CELL),j1=Math.floor((z+r)/CELL),out:string[]=[];
 const ci=Math.floor(x/CELL),cj=Math.floor(z/CELL);
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const c=cellCentre(i,j);if((c.x-x)**2+(c.z-z)**2<=r*r+1e-9||(i===ci&&j===cj))out.push(paintKey(i,j));}
 return out;
}
/** Adds the brush stamp, and the straight run of stamps from the previous pointer position so a fast drag leaves no gaps. Returns how many cells are new. */
export function paintStroke(painted:Set<string>,from:{x:number;z:number}|null,to:{x:number;z:number},size:number){
 const before=painted.size,len=from?Math.hypot(to.x-from.x,to.z-from.z):0,steps=Math.max(1,Math.ceil(len/(CELL*.5)));
 for(let s=0;s<=steps&&painted.size<FIELD_PAINT_RULES.maximumPaintedCells;s++){
  const t=from?s/steps:1,x=from?from.x+(to.x-from.x)*t:to.x,z=from?from.z+(to.z-from.z)*t:to.z;
  for(const k of brushCells(x,z,size)){if(painted.size>=FIELD_PAINT_RULES.maximumPaintedCells)break;painted.add(k);}
 }
 return painted.size-before;
}

type Ctx={buildings:Building[];hard:{x:number;z:number}[]};
function context(g:Game,i0:number,j0:number,i1:number,j1:number,ignoreId?:number):Ctx{
 const x0=i0*CELL-1,x1=(i1+1)*CELL+1,z0=j0*CELL-1,z1=(j1+1)*CELL+1,m=SITE_PREPARATION_RULES.footprintMarginMetres;
 const buildings=g.state.buildings.filter(b=>{if(b.hp<=0||b.id===ignoreId)return false;const {x,z,w,d}=reservedPlot(b);return x+w/2+1>x0&&x-w/2-1<x1&&z+d/2+1>z0&&z-d/2-1<z1;});
 const hard=g.state.stones.filter(n=>n.amount>0&&n.maxAmt>SITE_PREPARATION_RULES.maximumLooseStoneStock&&n.x>x0-m&&n.x<x1+m&&n.z>z0-m&&n.z<z1+m);
 return{buildings,hard};
}
/** The rectangle rules, applied to one cell. `null` = the cell may be cultivated. */
function cellIssue(g:Game,x:number,z:number,team:number,ctx:Ctx):string|null{
 const h=CELL/2;
 if(team===0)for(const [px,pz] of [[x,z],[x-h,z-h],[x+h,z-h],[x-h,z+h],[x+h,z+h]])if(!g.exploredAt(px,pz))return 'Explore the whole plot first';
 if(!g.dryFoundation('farm',x,z,0,{w:CELL,d:CELL}))return "Can't raise that in the water";
 if(!g.world.options&&Math.hypot(x,z)>g.world.islandR-10)return 'Too close to the shore';
 for(const b of ctx.buildings){
  const gap=b.type==='farm'&&b.team===team?-.06:.25;
  if(b.shape&&!b.expansion){
   // Another painted field only blocks where it actually has a cultivated cell.
   if(shapeContains(b,x,z,CELL/2+gap)){
    const s=b.shape,ox=b.x-b.w/2,oz=b.z-b.d/2;let hit=false;
    for(let r=Math.max(0,Math.floor((z-CELL-oz)/CELL));r<=Math.min(s.rows-1,Math.floor((z+CELL-oz)/CELL))&&!hit;r++)for(let c=Math.max(0,Math.floor((x-CELL-ox)/CELL));c<=Math.min(s.cols-1,Math.floor((x+CELL-ox)/CELL));c++){
     if(!shapeHas(s,c,r))continue;const p=shapeCellCentre(b,s,c,r);if(Math.abs(p.x-x)<CELL+gap&&Math.abs(p.z-z)<CELL+gap){hit=true;break;}
    }
    if(hit)return 'Too close to another building';
   }
   continue;
  }
  const o=reservedPlot(b),{w,d}=o;
  if(Math.abs(o.x-x)<(w+CELL)/2+gap&&Math.abs(o.z-z)<(d+CELL)/2+gap)return 'Too close to another building';
 }
 for(const n of ctx.hard)if(Math.abs(n.x-x)<h+SITE_PREPARATION_RULES.footprintMarginMetres&&Math.abs(n.z-z)<h+SITE_PREPARATION_RULES.footprintMarginMetres)return 'A substantial stone outcrop needs a different site or deliberate excavation';
 return fieldTopographyIssue(g,{x,z,w:CELL,d:CELL},terrainV2(g)&&(!terrainV3(g)||team===0)?TERRACE_CLIFF_GRADE:undefined);
}
function greenness(g:Game,x:number,z:number){return g.exploredAt(x,z)?fertilityGreenness(soilQuality(g,x,z),habitatAt(g,x,z).crops):null;}

export interface PaintCell{i:number;j:number;x:number;z:number;issue:string|null;fertility:number|null}
export interface PaintedField{x:number;z:number;w:number;d:number;shape:FieldShape;cells:number;/** base plots */area:number;seeds:number}
export interface PaintPlan{
 cells:PaintCell[];fields:PaintedField[];
 /** open cells that did not make a field, with why (too small to farm, or no room left under the size cap) */
 dropped:{cells:number;reason:string}[];
 blocked:number;seeds:number;
}
export type PaintCache=Map<string,{issue:string|null;fertility:number|null}>;

/** Connected (4-neighbour) groups of cells, each in a stable top-left-first order. */
function components(keys:Iterable<string>):string[][]{
 const open=new Set(keys),out:string[][]=[];
 for(const start of [...open].sort((a,b)=>{const p=parse(a),q=parse(b);return p.j-q.j||p.i-q.i;})){
  if(!open.has(start))continue;
  const comp=[start];open.delete(start);
  for(let n=0;n<comp.length;n++){const {i,j}=parse(comp[n]);for(const k of [paintKey(i+1,j),paintKey(i-1,j),paintKey(i,j+1),paintKey(i,j-1)])if(open.has(k)){open.delete(k);comp.push(k);}}
  out.push(comp);
 }
 return out;
}
/** Peel one field off a connected group: breadth-first from its first cell, never more than the cell cap and never wider than the
 * largest plot box. Returns the chosen cells (connected) and what is left. */
function peel(comp:string[]):{chunk:string[];rest:string[]}{
 const R=FIELD_SHAPE_RULES;
 if(comp.length<=R.maximumCells){const cs=comp.map(parse);const span=(a:number[])=>Math.max(...a)-Math.min(...a)+1;if(span(cs.map(c=>c.i))<=R.maximumAxisCells&&span(cs.map(c=>c.j))<=R.maximumAxisCells)return{chunk:comp,rest:[]};}
 const take=new Set<string>();let i0=Infinity,i1=-Infinity,j0=Infinity,j1=-Infinity;
 for(const k of comp){
  if(take.size>=R.maximumCells)break;const {i,j}=parse(k),a=Math.min(i0,i),b=Math.max(i1,i),c=Math.min(j0,j),d=Math.max(j1,j);
  if(b-a+1>R.maximumAxisCells||d-c+1>R.maximumAxisCells)continue;
  take.add(k);i0=a;i1=b;j0=c;j1=d;
 }
 const chunk=components(take)[0];const used=new Set(chunk);
 return{chunk,rest:comp.filter(k=>!used.has(k))};
}
export function buildShape(keys:string[]):{x:number;z:number;w:number;d:number;shape:FieldShape}{
 const R=FIELD_SHAPE_RULES,cs=keys.map(parse),mi=Math.min(...cs.map(c=>c.i)),ma=Math.max(...cs.map(c=>c.i)),mj=Math.min(...cs.map(c=>c.j)),mb=Math.max(...cs.map(c=>c.j));
 // The box is padded (evenly, with empty cells) up to one base plot per axis so it satisfies the ordinary plot size rule.
 const cols=Math.max(R.minimumAxisCells,ma-mi+1),rows=Math.max(R.minimumAxisCells,mb-mj+1),i0=mi-Math.floor((cols-(ma-mi+1))/2),j0=mj-Math.floor((rows-(mb-mj+1))/2);
 const bits=new Array<string>(cols*rows).fill('0');for(const c of cs)bits[(c.j-j0)*cols+(c.i-i0)]='1';
 const w=cols*CELL,d=rows*CELL;
 return{x:i0*CELL+w/2,z:j0*CELL+d/2,w,d,shape:{cell:CELL,cols,rows,bits:bits.join('')}};
}

/** Judge the painted cells and split the usable ones into fields. Pure read. `cache` (optional) remembers each cell's verdict across calls. */
export function planPaintedFields(g:Game,painted:Iterable<string>,team=0,cache?:PaintCache):PaintPlan{
 const keys=[...painted];if(!keys.length)return{cells:[],fields:[],dropped:[],blocked:0,seeds:0};
 const cs=keys.map(parse);
 let ctx:Ctx|null=null;
 const cells:PaintCell[]=[];
 for(const {i,j} of cs){
  const k=paintKey(i,j),c=cellCentre(i,j);let v=cache?.get(k);
  if(!v){ctx??=context(g,Math.min(...cs.map(c=>c.i)),Math.min(...cs.map(c=>c.j)),Math.max(...cs.map(c=>c.i)),Math.max(...cs.map(c=>c.j)));v={issue:cellIssue(g,c.x,c.z,team,ctx),fertility:greenness(g,c.x,c.z)};cache?.set(k,v);}
  cells.push({i,j,x:c.x,z:c.z,...v});
 }
 const open=cells.filter(c=>!c.issue).map(c=>paintKey(c.i,c.j)),fields:PaintedField[]=[],dropped:{cells:number;reason:string}[]=[];let seeds=0;
 const queue=components(open);
 while(queue.length){
  const comp=queue.shift()!,{chunk,rest}=peel(comp);
  if(rest.length)queue.unshift(...components(rest));
  if(chunk.length<FIELD_SHAPE_RULES.minimumCells){dropped.push({cells:chunk.length,reason:`Too small to farm (${chunk.length} of ${FIELD_SHAPE_RULES.minimumCells} cells)`});continue;}
  const f=buildShape(chunk),area=chunk.length/FIELD_SHAPE_RULES.cellsPerPlot,cost=buildingCost('farm',g,team,{w:f.w,d:f.d,shape:f.shape}).seeds??0;
  fields.push({...f,cells:chunk.length,area,seeds:cost});seeds+=cost;
 }
 return{cells,fields,dropped,blocked:cells.length-open.length,seeds};
}

/** The placement verdict for a painted field's own footprint: what Game.placementIssue returns when a farm is given a `shape`. */
export function paintedFieldIssue(g:Game,b:{x:number;z:number;w:number;d:number;shape:FieldShape},team=0,ignoreId?:number):string|null{
 const s=b.shape,ox=b.x-b.w/2,oz=b.z-b.d/2,i0=Math.round(ox/CELL),j0=Math.round(oz/CELL);
 if(Math.abs(i0*CELL-ox)>1e-6||Math.abs(j0*CELL-oz)>1e-6)return 'Painted fields sit on the field grid';
 const ctx=context(g,i0,j0,i0+s.cols-1,j0+s.rows-1,ignoreId);
 for(let r=0;r<s.rows;r++)for(let c=0;c<s.cols;c++){
  if(!shapeHas(s,c,r))continue;const p=cellCentre(i0+c,j0+r),issue=cellIssue(g,p.x,p.z,team,ctx);if(issue)return issue;
 }
 return team===0&&ignoreId===undefined?sitePreparationSurvey(g,{...b,team} as Building).issue:null;
}

/** Commit every field of the plan through the ordinary placement path (re-validated per field; seed shortage stops like a rectangle). */
export function placePaintedFields(g:Game,plan:PaintPlan,team=0){
 const placed:PaintedField[]=[];
 for(const f of plan.fields){if(!g.placeBuilding('farm',f.x,f.z,team,{w:f.w,d:f.d,shape:f.shape}))break;placed.push(f);}
 return placed;
}
/** Why red cells are red: the most common refusal among blocked cells. '' when nothing is blocked. */
export function paintRefusalSummary(plan:PaintPlan):string{
 const counts=new Map<string,number>();for(const c of plan.cells)if(c.issue)counts.set(c.issue,(counts.get(c.issue)||0)+1);
 if(!counts.size)return'';const [top,n]=[...counts.entries()].sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1))[0];
 return`${n} blocked cell${n>1?'s':''}: ${top.length>48?top.slice(0,47)+'…':top}${counts.size>1?` +${counts.size-1} other`:''}`;
}

/** Cells of the field grid whose middle lies in the rectangle a→b. */
export function rectCells(a:{x:number;z:number},b:{x:number;z:number}):string[]{
 const out:string[]=[],x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),z0=Math.min(a.z,b.z),z1=Math.max(a.z,b.z);
 for(let j=Math.floor(z0/CELL);j<=Math.floor(z1/CELL);j++)for(let i=Math.floor(x0/CELL);i<=Math.floor(x1/CELL);i++){const c=cellCentre(i,j);if(c.x>=x0&&c.x<=x1&&c.z>=z0&&c.z<=z1)out.push(paintKey(i,j));}
 return out;
}
/** The cells that will really be planted: those of the fields laid out, without the blocked ones and the scraps too small to farm. */
export function plantedCells(plan:PaintPlan):{x:number;z:number;w:number;d:number;green?:number}[]{
 const by=new Map(plan.cells.map(c=>[paintKey(c.i,c.j),c]));
 return plan.fields.flatMap(f=>{const out=[];for(let r=0;r<f.shape.rows;r++)for(let c=0;c<f.shape.cols;c++)if(shapeHas(f.shape,c,r)){const p=shapeCellCentre(f,f.shape,c,r),green=by.get(paintKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL)))?.fertility;out.push({...p,w:CELL,d:CELL,...(green!=null?{green}:{})});}return out;});
}
