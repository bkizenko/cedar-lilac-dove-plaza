/** Shared settlement reach in metres. Keep pure for production and realm initialization. */
export const SCOPE_RADIUS=90;
export function closestHall<T extends {x:number;z:number;id:number}>(halls:readonly T[],point:{x:number;z:number}){
 let best:T|undefined,d=Infinity;
 for(const h of halls){
  const n=(h.x-point.x)**2+(h.z-point.z)**2;
  if(n<d||n===d&&best&&h.id<best.id){best=h;d=n;}
 }
 return best;
}
