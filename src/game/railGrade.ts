/** How a line lies: a train climbs little, so a hill in its way is cut open, or bored through where it is high, and a dip is crossed on a trestle. Worked out from the land as it was made, so that it is the same
 *  before and after the digging, for the rules and for the picture. The cuttings themselves are `state.levels` (excavation.ts), marked with the line they belong to. */
import type {Game} from './sim';
import type {LevelGround} from './excavation';
import {sampleWorldHeight} from './worldgen';
export type Rails={x:Float64Array;z:Float64Array;s:Float64Array;len:number};
export type Bore={/** from, to: metres along the line */s0:number;s1:number};
export type Grade={step:number;/** the bed, every `step` metres */y:Float64Array;land:Float64Array;bores:Bore[];cuts:Bore[]};
export const BORE={step:2,/** metres of climb for a metre of way, and the most when there is no other way */grade:.06,most:.22,/** deeper than this under the hill it is bored, not cut */deep:5.2,/** no shorter bore than this */least:14,/** the ends lie as the ground does, for platforms */ends:.3,endMost:34,/** half a cutting's floor, and how far its banks run out */half:2.5,bank:3.6,/** inside of a bore */wide:2.35,high:5.1} as const;
export function alongRails(t:Rails,s:number):{x:number;z:number;yaw:number}{
 let lo=0,hi=t.s.length-1;while(lo+1<hi){const m=(lo+hi)>>1;if(t.s[m]<=s)lo=m;else hi=m;}const f=Math.max(0,Math.min(1,(s-t.s[lo])/((t.s[hi]-t.s[lo])||1)));return{x:t.x[lo]+(t.x[hi]-t.x[lo])*f,z:t.z[lo]+(t.z[hi]-t.z[lo])*f,yaw:Math.atan2(t.x[hi]-t.x[lo],t.z[hi]-t.z[lo])};
}
const slope=(y:Float64Array,rise:number,up:boolean)=>{const n=y.length,o=y.slice();if(up){for(let i=1;i<n;i++)o[i]=Math.max(o[i],o[i-1]-rise);for(let i=n-2;i>=0;i--)o[i]=Math.max(o[i],o[i+1]-rise);}else{for(let i=1;i<n;i++)o[i]=Math.min(o[i],o[i-1]+rise);for(let i=n-2;i>=0;i--)o[i]=Math.min(o[i],o[i+1]+rise);}return o;};
/** Pure: the bed over a way whose land is `land` metres high every `step`. */
export function planGrade(land:Float64Array,step:number,/** no lower than this: the water beside the way */wet?:Float64Array):Grade{
 const n=land.length,end=Math.min(Math.floor(n*BORE.ends),Math.ceil(BORE.endMost/step)),a=Math.max(1,end),b=n-1-Math.max(1,end),span=Math.max(step,(b-a)*step);
 // the platforms lie as the land does, smoothed; between them no steeper than it must be
 const y=land.slice();y.set(slope(land.slice(0,a+1),.16*step,true));y.set(slope(land.slice(b),.16*step,true),b);const soft=y.slice(),need=Math.abs(soft[b]-soft[a])/span,g=Math.min(BORE.most,Math.max(BORE.grade,need*1.12)),rise=g*step;
 if(b>a+2){const mid=land.slice(a,b+1),lowest=slope(mid,rise,false),highest=slope(mid,rise,true);
  for(let i=0;i<mid.length;i++){const m=lowest[i]*.72+highest[i]*.28;y[a+i]=Math.max(soft[a]-rise*i,soft[b]-rise*(mid.length-1-i),Math.min(soft[a]+rise*i,soft[b]+rise*(mid.length-1-i),m));}}
 if(wet)for(let i=0;i<n;i++)if(y[i]<wet[i]&&land[i]-y[i]<=BORE.deep+2)y[i]=Math.min(land[i],wet[i]);
 // what is scratched only a hand deep is laid on the ground instead
 for(let i=0;i<n;i++)if(land[i]-y[i]>0&&land[i]-y[i]<.3)y[i]=land[i];
 const bores:Bore[]=[],cuts:Bore[]=[],run=(i:number,deep:number)=>{let j=i;while(j+1<n&&land[j+1]-y[j+1]>deep)j++;return j;};
 for(let i=0;i<n;i++){if(land[i]-y[i]<=BORE.deep)continue;const j=run(i,BORE.deep);if((j-i)*step>=BORE.least)bores.push({s0:i*step,s1:j*step});i=j;}
 for(let i=0;i<n;i++){if(land[i]-y[i]<=.05)continue;const j=run(i,.05);let s=Math.max(0,i-1)*step;for(const q of bores)if(q.s0>=i*step&&q.s1<=j*step){if(q.s0-s>1)cuts.push({s0:s,s1:q.s0});s=q.s1;}if(Math.min(n-1,j+1)*step-s>1)cuts.push({s0:s,s1:Math.min(n-1,j+1)*step});i=j;}
 return{step,y,land,bores,cuts};
}
const plans=new WeakMap<Rails,{world:object;grade:Grade}>();
export function gradeOf(g:Pick<Game,'world'|'waterAt'>,t:Rails):Grade{
 const had=plans.get(t);if(had?.world===g.world)return had.grade;const n=Math.max(4,Math.ceil(t.len/BORE.step)+1),step=t.len/(n-1),land=new Float64Array(n),wet=new Float64Array(n).fill(-1e9);
 for(let i=0;i<n;i++){const p=alongRails(t,i*step),h=sampleWorldHeight(g.world,p.x,p.z),w=g.waterAt(p.x,p.z);land[i]=Number.isFinite(w)&&w>h-.05?Math.max(h,w+.7):h;for(const [dx,dz] of [[0,0],[7,0],[-7,0],[0,7],[0,-7]]){const v=g.waterAt(p.x+dx,p.z+dz);if(Number.isFinite(v)&&v>wet[i]-.5)wet[i]=Math.max(wet[i],v+.5);}}
 const grade=planGrade(land,step,wet);plans.set(t,{world:g.world,grade});return grade;
}
export const bedAt=(q:Grade,s:number)=>{const f=Math.max(0,Math.min(q.y.length-1.001,s/q.step)),i=Math.floor(f);return q.y[i]+(q.y[i+1]-q.y[i])*(f-i);};
export const inBore=(q:Grade,s:number,slack=0)=>q.bores.some(b=>s>b.s0-slack&&s<b.s1+slack);
/** The boxes to dig for one line, piece by piece round its bends. */
export function cuttings(t:Rails,q:Grade,line:number,id:()=>number):LevelGround[]{
 const out:LevelGround[]=[];for(const c of q.cuts){const n=Math.max(1,Math.round((c.s1-c.s0)/6)),l=(c.s1-c.s0)/n;for(let i=0;i<n;i++){const a=c.s0+i*l,m=a+l/2,p=alongRails(t,m),y0=bedAt(q,a),y1=bedAt(q,a+l);out.push({id:id(),rail:line,x:p.x,z:p.z,yaw:p.yaw,side:1,a0:-l/2-.6,a1:l/2+.6,n0:-BORE.half,n1:BORE.half,y:(y0+y1)/2-.02,ka:(y1-y0)/l,kn:0,ramp:BORE.bank});}}
 return out;
}
/** The two mouths of every bore: where the earth is left open behind the stone face. */
export const mouths=(t:Rails,q:Grade)=>q.bores.flatMap(b=>([[b.s0,1],[b.s1,-1]] as const).map(([s,into])=>{const p=alongRails(t,s);return{x:p.x,z:p.z,y:bedAt(q,s),yaw:into>0?p.yaw:p.yaw+Math.PI,s,into};}));
