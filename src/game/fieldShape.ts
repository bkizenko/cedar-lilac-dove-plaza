import {BUILDINGS} from './constants.ts';

/** Painted (free-form) field footprint. Pure data and geometry; no Game dependency, so plots/persistence/renderer can all use it.
 * The field is still one farm Building: x,z,w,d is the bounding box (a whole number of cells per axis, at least one base plot),
 * and `bits` says which cells of that box are cultivated. Row 0 is the smallest z, column 0 the smallest x. Cells sit on one
 * world-aligned grid, so separately painted fields line up. Absent on rectangular fields and on old saves. */
export interface FieldShape{cell:number;cols:number;rows:number;bits:string}
const CELL=BUILDINGS.farm.w/4;
export const FIELD_SHAPE_RULES={version:1,cellMetres:CELL,/** 4×4 cells = one base plot */cellsPerPlot:16,/** a patch this small is still worth hoeing on broken ground */minimumCells:6,/** at most 36 base plots in one painted field (rectangles reach 256) */maximumCells:576,maximumAxisCells:64,minimumAxisCells:4} as const;

export const shapeCellCount=(s:FieldShape)=>{let n=0;for(let i=0;i<s.bits.length;i++)if(s.bits.charCodeAt(i)===49)n++;return n;};
/** Area in base plots (what plotArea reports): filled cells over cells-per-plot. */
export const shapeAreaPlots=(s:FieldShape)=>Math.max(1/FIELD_SHAPE_RULES.cellsPerPlot,shapeCellCount(s)/FIELD_SHAPE_RULES.cellsPerPlot);
export const shapeHas=(s:FieldShape,col:number,row:number)=>col>=0&&row>=0&&col<s.cols&&row<s.rows&&s.bits.charCodeAt(row*s.cols+col)===49;
/** Column/row of a world point, or null outside the bounding box. */
export function shapeCellAt(b:{x:number;z:number;w:number;d:number},s:FieldShape,x:number,z:number){
 const col=Math.floor((x-(b.x-b.w/2))/s.cell+1e-9),row=Math.floor((z-(b.z-b.d/2))/s.cell+1e-9);
 return col<0||row<0||col>=s.cols||row>=s.rows?null:{col,row};
}
export function shapeCellCentre(b:{x:number;z:number;w:number;d:number},s:FieldShape,col:number,row:number){return{x:b.x-b.w/2+(col+.5)*s.cell,z:b.z-b.d/2+(row+.5)*s.cell};}
/** True when the point lies on a filled cell (grown by `margin` metres). Rectangular fields (no shape) contain their whole box. */
export function shapeContains(b:{x:number;z:number;w:number;d:number;shape?:FieldShape},x:number,z:number,margin=0){
 const s=b.shape;if(!s)return Math.abs(x-b.x)<b.w/2+margin&&Math.abs(z-b.z)<b.d/2+margin;
 const ox=b.x-b.w/2,oz=b.z-b.d/2,c0=Math.floor((x-margin-ox)/s.cell),c1=Math.floor((x+margin-ox)/s.cell),r0=Math.floor((z-margin-oz)/s.cell),r1=Math.floor((z+margin-oz)/s.cell);
 for(let r=Math.max(0,r0);r<=Math.min(s.rows-1,r1);r++)for(let c=Math.max(0,c0);c<=Math.min(s.cols-1,c1);c++)if(shapeHas(s,c,r))return true;
 return false;
}
/** Filled cell centre nearest to a point (used to keep field-work stations on cultivated ground). */
export function nearestShapeCentre(b:{x:number;z:number;w:number;d:number},s:FieldShape,x:number,z:number){
 let best:{x:number;z:number}|null=null,bd=Infinity;
 for(let r=0;r<s.rows;r++)for(let c=0;c<s.cols;c++){if(!shapeHas(s,c,r))continue;const p=shapeCellCentre(b,s,c,r),d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;best=p;}}
 return best;
}
/** Evenly spread filled-cell centres (at most n) for terrain sampling. */
export function shapeSamples(b:{x:number;z:number;w:number;d:number},s:FieldShape,n:number){
 const all:{x:number;z:number}[]=[];for(let r=0;r<s.rows;r++)for(let c=0;c<s.cols;c++)if(shapeHas(s,c,r))all.push(shapeCellCentre(b,s,c,r));
 if(all.length<=n)return all;return Array.from({length:n},(_,i)=>all[Math.floor((i+.5)*all.length/n)]);
}
/** Strict structural check, shared by validPlot and the save validator. `box` is the owning building's w/d. */
export function validFieldShape(value:unknown,box?:{w:number;d:number}):value is FieldShape{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const s=value as FieldShape,R=FIELD_SHAPE_RULES;
 if(Object.keys(s).some(k=>!['cell','cols','rows','bits'].includes(k))||s.cell!==R.cellMetres)return false;
 if(!Number.isInteger(s.cols)||!Number.isInteger(s.rows)||s.cols<R.minimumAxisCells||s.rows<R.minimumAxisCells||s.cols>R.maximumAxisCells||s.rows>R.maximumAxisCells)return false;
 if(typeof s.bits!=='string'||s.bits.length!==s.cols*s.rows||/[^01]/.test(s.bits))return false;
 const n=shapeCellCount(s);if(n<R.minimumCells||n>R.maximumCells)return false;
 // Every edge row/column of the box must touch a filled cell (the box is the tight, padded-to-minimum bounds).
 if(box&&(Math.abs(box.w-s.cols*s.cell)>1e-6||Math.abs(box.d-s.rows*s.cell)>1e-6))return false;
 return true;
}
