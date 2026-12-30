/** Craters as real ground. The painter (scene/strangeGround.ts) lights lips and thrown dust from the same reckoning, so what is painted lies on what is there: keep the two alike. Pure. */
const fract=(v:number)=>v-Math.floor(v);
/** aHash of the painter, to the letter */
export function craterHash(x:number,y:number){let a=fract(x*.1031),b=fract(y*.1031),c=fract(x*.1031);const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);a+=d;b+=d;c+=d;return fract((a+b)*c);}
/** cell in metres, share of cells that bear one, how far the net is shifted, depth and lip for a metre of radius */
export const CRATERS=[{cell:210,some:.5,shift:57,deep:.17,lip:.045},{cell:64,some:.6,shift:0,deep:.24,lip:.06},{cell:23,some:.55,shift:31,deep:.22,lip:.05}] as const;
/** The one crater a cell may hold. */
function craterOf(cx:number,cz:number,q:(typeof CRATERS)[number]){const s=q.cell;if(craterHash(cx+s,cz+s)>q.some)return null;const r=.13+.27*craterHash(cx+7.7,cz+7.7),k=1-2*r*1.4;return{x:(cx+craterHash(cx+3.1,cz+3.1)*k+r*1.4)*s-q.shift,z:(cz+craterHash(cx+8.3,cz+8.3)*k+r*1.4)*s-q.shift,r:r*s};}
/** Metres up or down at a place. */
export function craterRelief(x:number,z:number):number{
 let h=0;for(const q of CRATERS){const cx=Math.floor((x+q.shift)/q.cell),cz=Math.floor((z+q.shift)/q.cell),c=craterOf(cx,cz,q);if(!c||c.r<5)continue;const d=Math.hypot(x-c.x,z-c.z)/c.r;if(d>=1.7)continue;
  // a bowl with a level floor, steepest under the lip, and a skirt of thrown ground
  h+=d<1?Math.max(-q.deep*.86,-q.deep*(1-d*d)+q.lip*d**6)*c.r:q.lip*c.r*((1.7-d)/.7)**2;}
 return h;
}
/** Dig them into a made ground; none at the very edge, where the land goes on beyond the map. */
export function digCraters(heights:Float32Array,size:number,share:number){
 const n=Math.round(Math.sqrt(heights.length)),half=size/2,step=size/(n-1),k=.45+.55*share;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=i*step-half,z=j*step-half,edge=Math.min(1,Math.max(0,(half-Math.max(Math.abs(x),Math.abs(z))-12)/40));if(edge>0)heights[j*n+i]+=craterRelief(x,z)*k*edge;}
}
/** How far down the ground of a small world curves away: the radius of the ball one stands on, from how hard it pulls. Shrunk like everything here, so that it can be seen. */
export const ballRadius=(pull:number)=>Math.round(430+Math.max(0,Math.min(1,pull))*2100);
