import type {Game} from './sim';
import type {Building} from './types';
import {reservedPlot} from './plots';
import {inStep,onceAStep} from './practiceBuilderRegistry';
/** Which buildings could touch a spot, without asking all of a town of a thousand. The index is drawn at most once a step, and again when anything is founded;
 * outside a step (the player's hand over the map) every building is asked. Health, plans and size are always read from the building itself. */
type Entry={b:Building;n:number};
type Index={from:Building[];length:number;cells:Map<number,Entry[]>;wide:Entry[]};
const CELL=16,/** larger than this from its middle, or being enlarged: asked every time */SMALL=8,/** room for an enlargement begun since the index was drawn */GROWTH=6;
const key=(i:number,j:number)=>(i+4096)*8192+j+4096;
function draw(list:Building[]):Index{
 const ix:Index={from:list,length:list.length,cells:new Map(),wide:[]};
 list.forEach((b,n)=>{
  const o=reservedPlot(b),e={b,n};
  if(b.expansion||b.renovation||b.bridge||Math.max(b.w,b.d,o.w,o.d)/2>SMALL){ix.wide.push(e);return;}
  const k=key(Math.floor(b.x/CELL),Math.floor(b.z/CELL)),c=ix.cells.get(k);if(c)c.push(e);else ix.cells.set(k,[e]);
 });
 return ix;
}
/** The first building, in the order of the world's list, that passes `test`. `reach` is how far from the point a building's edge may lie and still matter. */
export function firstNear(g:Game,x:number,z:number,reach:number,test:(b:Building)=>boolean):Building|undefined{
 const list=g.state.buildings;if(!inStep(g)||list.length<64)return list.find(test);
 const held=onceAStep<{ix?:Index}>(g,'buildings',0,()=>({}));let ix=held.ix;
 if(!ix||ix.from!==list||ix.length!==list.length)ix=held.ix=draw(list);
 let best:Entry|undefined;const ask=(entries:readonly Entry[])=>{for(const e of entries){if(best&&e.n>best.n)return;if(test(e.b)){best=e;return;}}};
 ask(ix.wide);
 const r=reach+SMALL+GROWTH,i1=Math.floor((x+r)/CELL),j1=Math.floor((z+r)/CELL);
 for(let i=Math.floor((x-r)/CELL);i<=i1;i++)for(let j=Math.floor((z-r)/CELL);j<=j1;j++){const c=ix.cells.get(key(i,j));if(c)ask(c);}
 return best?.b;
}
export const anyNear=(g:Game,x:number,z:number,reach:number,test:(b:Building)=>boolean)=>firstNear(g,x,z,reach,test)!==undefined;
