/** Work shelters: a roof on posts with a back wall, as each people builds one. The trade's own gear stands under it and in front of it (works.ts). */
import type {CivId} from '../../civStyles';
import {type Build,type P2,type V3} from '../shell';
import {gableEnd,outline,rect,softRect,wall} from '../walls';
import {earthRoof,gable,loft} from '../roofs';
import {cover,stuff,type RoofKind,type WallKind} from './plans';

export type Make={kind:'gable'|'shed'|'flat'|'cone';wall:WallKind;roof:RoofKind;pitch:number;post?:string;sag?:number;soft?:number;lift?:number;socle?:string|false};
const m=(kind:Make['kind'],wall:WallKind,roof:RoofKind,pitch=.8,o:Partial<Make>={}):Make=>({kind,wall,roof,pitch,...o});
/** How each people puts up a plain working roof, by age. */
export const MAKE:Record<CivId,readonly [Make,Make,Make,Make]>={
 skoldar:[m('shed','plank','bark',.45),m('gable','plank','thatch',.95),m('gable','plank','turf',.8,{socle:'b.stone'}),m('gable','plank','plank',.95,{socle:'b.stone'})],
 brythen:[m('gable','weave','thatch',1),m('gable','daub','thatch',1),m('gable','daub','thatch',1),m('gable','daub','thatch',1,{socle:'b.stone'})],
 aureline:[m('gable','daub','thatch',.85,{socle:'b.stone'}),m('flat','lime','reed',.1,{socle:'b.stone'}),m('gable','lime','thatch',.75,{socle:'b.stone'}),m('gable','lime','tile',.48,{socle:'b.block'})],
 rusvolt:[m('shed','pole','bark',.45),m('gable','logs','bark',.8),m('gable','logs','thatch',.95),m('gable','logs','plank',.95)],
 sandrill:[m('shed','stone','hide',.3),m('flat','stone','reed',.1,{soft:.2}),m('flat','stone','reed',.1),m('flat','block','reed',.1)],
 tigrane:[m('gable','reed','reed',.7,{sag:-.12}),m('flat','mudbrick','reed',.1,{soft:.15}),m('flat','mudbrick','reed',.1),m('flat','brick','reed',.1)],
 nilemark:[m('flat','reed','reed',.1),m('flat','daub','reed',.1,{soft:.2}),m('flat','lime','reed',.1,{soft:.12}),m('flat','lime','reed',.1)],
 sahelan:[m('cone','daub','thatch',.95),m('gable','daub','thatch',.8,{soft:.3}),m('flat','daub','reed',.1,{soft:.35}),m('flat','daub','reed',.1,{soft:.35})],
 hanrei:[m('gable','weave','thatch',.95),m('gable','daub','thatch',.95),m('gable','daub','thatch',.95),m('gable','frame','tile',.6,{sag:.05})],
 vedara:[m('gable','weave','thatch',.9,{sag:-.12}),m('gable','daub','thatch',.9,{sag:-.12}),m('gable','daub','thatch',.9,{sag:-.14}),m('gable','lime','tile',.55,{socle:'b.brick'})],
 steppan:[m('shed','hide','hide',.4),m('shed','pole','turf',.35),m('shed','felt','felt',.35),m('gable','pole','turf',.55)],
 mekhari:[m('gable','weave','thatch',1.05),m('gable','weave','thatch',1.15,{lift:.15}),m('gable','plank','thatch',1.2,{lift:.25}),m('gable','plank','thatch',1.25,{lift:.3})],
 quillan:[m('gable','stone','thatch',1.05),m('gable','stone','thatch',1.15),m('gable','stone','thatch',1.25),m('gable','block','thatch',1.3)],
 kaaltun:[m('gable','pole','thatch',1.1),m('gable','pole','thatch',1.15),m('gable','daub','thatch',1.2),m('gable','lime','thatch',1.25)],
};
export type Shed={x?:number;z:number;w:number;d:number;h?:number;/** sides that get a wall */walls?:('back'|'left'|'right')[];axis?:'x'|'z';low?:number};
/** Returns the roof's front edge line and height. Walls are on the back and one side unless told otherwise. */
export function shelter(b:Build,k:Make,o:Shed){
 const x=o.x??0,h=o.h??2.35,{w,d,z}=o,walls=o.walls??['back',b.pick('shedside',['left','right'] as const)],pm=k.post??'b.timber',seed=b.one('shed')*9,st=stuff(k.wall,k.socle??false,0,h),axis=o.axis??(k.kind==='gable'&&w<d*.8?'z':'x'),t=Math.max(.1,(st.thick??.2));
 const poly=rect(w,d,x,z);b.ground.polys.push(poly.pts.map(p=>({x:p[0],z:p[1]})));
 const inset=.08,pts:P2[]=[];const nx=Math.max(2,Math.round(w/2)+1);for(let i=0;i<nx;i++)for(const s of [-1,1]){const px=x-w/2+inset+(w-2*inset)*i/(nx-1);if(s<0&&walls.includes('back')&&k.wall!=='weave'&&k.wall!=='reed'&&k.wall!=='pole'&&k.wall!=='hide'&&k.wall!=='felt'&&k.wall!=='plank')continue;pts.push([px,z+s*(d/2-inset)]);}
 b.step(.04,()=>{for(const [px,pz] of pts)b.m(pm).log([px,0,pz],[px,h+.03,pz],.08,.068,b.n(6,4));if(b.small)b.m(pm).bar([x-w/2-.08,h-.05,z+d/2-inset],[x+w/2+.08,h-.05,z+d/2-inset],.12,.13);});
 b.step(.25,()=>{const run=(P:P2[],i:number)=>{const l=outline(P);/* one flank: a thin closed slab */wall(b,l,{...st,h:h-.02,seed:seed+i,rough:st.rough,thick:t,under:.3});};
  if(walls.includes('back'))run([[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z-d/2+t],[x-w/2,z-d/2+t]],1);
  for(const s of ['left','right'] as const)if(walls.includes(s)){const q=s==='left'?-1:1,a=x+q*w/2,c=a-q*t;run([[Math.min(a,c),z-d/2],[Math.max(a,c),z-d/2],[Math.max(a,c),z+d/2-(b.near?.25:.1)],[Math.min(a,c),z+d/2-(b.near?.25:.1)]],q+3);}});
 const rk=cover(k.roof,b);let top=h;
 b.step(.55,()=>{if(b.small){const n=b.n(5,3);for(let i=0;i<=n;i++){const q=i/n;if(k.kind==='gable'){const half=axis==='x'?d/2:w/2,l=axis==='x'?x-w/2+w*q:z-d/2+d*q;for(const s of [-1,1])b.m('b.timber').log(axis==='x'?[l,h-.05,z+s*(half+.15)]:[x+s*(half+.15),h-.05,l],axis==='x'?[l,h+half*k.pitch,z]:[x,h+half*k.pitch,l],.04,.035,4,{cap:false});}else if(k.kind!=='cone')b.m('b.timber').log([x-w/2+w*q,h+(k.kind==='shed'?d*k.pitch:.02),z-d/2],[x-w/2+w*q,h,z+d/2+.2],.045,.04,b.n(5,4));}}});
 b.step(.7,()=>{
  if(k.kind==='gable'){const half=axis==='x'?d/2:w/2,rise=half*k.pitch,L=axis==='x'?w:d,g=gable(b,{...rk,axis,len:L,span:half*2,y:h,rise,eave:.32,verge:.22,cx:x,cz:z,ridge:rk.ridge,seed,sag:k.sag??(rk.sharp?0:-.03),lift:k.lift??(rk.sharp?0:-.05),lined:true});top=g.ridge(0);
   for(const s of [-1,1])if(axis==='x'?walls.includes(s<0?'left':'right'):s<0?walls.includes('back'):false)gableEnd(b,k.wall==='logs'?'b.logs':st.mat,axis,(axis==='x'?x:z)+s*(L/2-.01),h-.03,half,rise,s,{c:axis==='x'?z:x,prof:g.prof});}
  else if(k.kind==='shed'){const rise=d*k.pitch;gable(b,{...rk,axis:'x',len:w,span:d,y:h,rise,eave:.25,verge:.15,cx:x,cz:z,shed:true,lined:true,seed});top=h+rise;if(walls.includes('back'))b.m(st.mat).quad([x-w/2,h-.04,z-d/2+.01],[x+w/2,h-.04,z-d/2+.01],[x+w/2,h+rise,z-d/2+.01],[x-w/2,h+rise,z-d/2+.01],[0,0,-1],.8);for(const s of [-1,1])if(walls.includes(s<0?'left':'right'))b.m(st.mat).tri([x+s*(w/2-.01),h-.04,z-d/2],[x+s*(w/2-.01),h-.04,z+d/2],[x+s*(w/2-.01),h+rise,z-d/2],[s,0,0],[s,0,0],[s,0,0],[0,0],[d,0],[0,rise],.9);}
  else if(k.kind==='cone'){const l=softRect(w,d,Math.min(w,d)*.45,b.n(4,2,1),x,z),rise=Math.min(w,d)/2*k.pitch;const r=loft(b,{...rk,o:l,y:h,rise,cx:x,cz:z,eave:.3,sag:.04,seed,ridgeHalf:Math.max(0,(w-d)/2)});top=r.top;}
  else{ // reeds and earth on beams, a thin flat lid
   const e=.22,W=w+2*e,D=d+2*e;b.m('b.reed').box(x,h+.06,z+.04,W,.1,D,{bottom:true});if(k.wall!=='reed')earthRoof(b,W-.3,D-.3,h+.17,x,z+.04,{seed});top=h+.2;}
 });
 return {x,z,w,d,h,top,front:z+d/2};
}
/** Reed, hide or cloth screen on two poles: extra shade in the yard. */
export function frameRoof(b:Build,p:V3,w:number,d:number,mat:string){b.step(.85,()=>{const [x,y,z]=p;if(b.small)for(const s of [-1,1])for(const q of [-1,1])b.m('b.timber').log([x+s*w/2,0,z+q*d/2],[x+s*w/2,y,z+q*d/2],.045,.04,b.n(5,4));b.m(mat).box(x,y,z,w+.24,.05,d+.24,{bottom:true});});}
