/** The one small sign each people sets in metal: the same motif it weaves and carves, drawn as a line. Boxes are 24 by 12. */
import type {Motif} from '@/scene/cultureGrammar';
export const ORNAMENT:Record<Motif,string>={
 zigzag:'M0 10 4 2 8 10 12 2 16 10 20 2 24 10',
 radiate:'M12 11 12 1M12 11 5 3M12 11 19 3M12 11 0 8M12 11 24 8',
 knot:'M0 6C5-2 9 0 12 6S19 14 24 6M0 6C5 14 9 12 12 6S19-2 24 6',
 meander:'M0 11V1H10V8H4V5M24 11V1H14V8H20V5M0 11H24',
 stepped:'M0 11H4V8H8V5H11V1H13V5H16V8H20V11H24',
 wave:'M0 9C4 9 4 2 9 2 12 2 13 6 10 7M12 9C16 9 16 2 21 2 24 2 25 6 22 7',
 spiral:'M0 11C7 11 13 9 13 5A4 4 0 0 0 5 5 2.6 2.6 0 0 0 10 5.6M13 6C14 10 19 11 24 11',
 scroll:'M0 10C6 10 6 2 11 2 15 2 15 8 11 8 9 8 9 5 11 5M13 9C17 11 21 8 24 2',
 lozenge:'M12 0 19 6 12 12 5 6ZM12 4 14.4 6 12 8 9.6 6ZM0 6H5M19 6H24',
 dots:'M3 6H3.01M8 6H8.01M16 6H16.01M21 6H21.01M12 3V9',
 comb:'M0 2H24M3 2V8M7.5 2V10M12 2V11.5M16.5 2V10M21 2V8',
 lattice:'M0 0 12 12 24 0M0 12 12 0 24 12',
 chevron:'M3 1 8 6 3 11M9 1 14 6 9 11M15 1 20 6 15 11',
 cloud:'M1 10H23M4 10A4 4 0 0 1 7 4 5 5 0 0 1 17 4 4 4 0 0 1 20 10',
 reed:'M5 11V3M9 11V1M12 11V0M15 11V1M19 11V3M3 7H21',
 feather:'M12 12V0M12 10 4 5M12 10 20 5M12 6 6 2M12 6 18 2',
};
/** Corner by material: cut timber, stepped stone, scooped cloth, rounded plaster. */
export type Corner='cut'|'step'|'scoop'|'round';
export function outline(w:number,h:number,c:Corner,k:number,i:number){
 const a=i,b=w-i,t=i,u=h-i,n=(x:number,y:number)=>x.toFixed(1)+' '+y.toFixed(1);
 if(c==='round')return `M${n(a+k,t)}H${b-k}A${k} ${k} 0 0 1 ${n(b,t+k)}V${u-k}A${k} ${k} 0 0 1 ${n(b-k,u)}H${a+k}A${k} ${k} 0 0 1 ${n(a,u-k)}V${t+k}A${k} ${k} 0 0 1 ${n(a+k,t)}Z`;
 if(c==='scoop')return `M${n(a+k,t)}H${b-k}A${k} ${k} 0 0 0 ${n(b,t+k)}V${u-k}A${k} ${k} 0 0 0 ${n(b-k,u)}H${a+k}A${k} ${k} 0 0 0 ${n(a,u-k)}V${t+k}A${k} ${k} 0 0 0 ${n(a+k,t)}Z`;
 if(c==='step'){const s=k/2;return `M${n(a+k,t)}H${b-k}V${t+s}H${b-s}V${t+k}H${b}V${u-k}H${b-s}V${u-s}H${b-k}V${u}H${a+k}V${u-s}H${a+s}V${u-k}H${a}V${t+k}H${a+s}V${t+s}H${a+k}Z`;}
 return `M${n(a+k,t)}H${b-k}L${n(b,t+k)}V${u-k}L${n(b-k,u)}H${a+k}L${n(a,u-k)}V${t+k}Z`;
}
