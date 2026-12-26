/** Which way to stand so that no crown fills the picture. The first look at a new home was through the leaves of its own tree. */
export type Tall={x:number;z:number;/** metres */high?:number};
export const CLEAR_VIEW={ways:16,/** half the width of what matters, near the people and near the eye */half:7,crown:9,/** turning away from the usual side must be worth it */turn:.35} as const;
export function clearYaw(at:{x:number;z:number},talls:readonly Tall[],yaw:number,pitch:number,dist:number):number{
 const R=CLEAR_VIEW,rise=Math.tan(Math.max(.15,pitch)),flat=dist*Math.cos(pitch);
 const hidden=(a:number)=>{const fx=Math.sin(a),fz=Math.cos(a);let n=0;
  for(const t of talls){const dx=t.x-at.x,dz=t.z-at.z,along=dx*fx+dz*fz,side=Math.abs(dx*fz-dz*fx);
   if(along<1.5||along>flat+3||side>R.half)continue;if((t.high??R.crown)<along*rise)continue; // the eye looks over it
   n+=(1-side/(R.half+1))*(1+2*along/Math.max(1,flat));} // the nearer the eye, the more it hides
  return n;};
 let best=yaw,cost=hidden(yaw);
 for(let i=1;i<R.ways;i++){const turn=(i%2?1:-1)*Math.ceil(i/2)*Math.PI*2/R.ways,c=hidden(yaw+turn)+R.turn*Math.abs(turn)/Math.PI;if(c<cost-1e-9){cost=c;best=yaw+turn;}}
 return best;
}
