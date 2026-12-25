/** House plans of the first ages. Every plan is one way of building found in the ground: posts and daub, turf, stone, mud brick, logs, reeds, felt.
 *  Peoples (peoples.ts) choose plans and stuffs; the plan does the building, in the order it was really done (see `step`). Sizes in metres; the door looks to +Z. */
import {clamp,mix,wob,type Build,type P2,type V3} from '../shell';
import {gableEnd,logWall,outline,posts,rect,round,softRect,stadium,wall,type Band,type Opening,type Outline,type WallAt,type WallOpts} from '../walls';
import {earthRoof,gable,loft,type Ridge} from '../roofs';
import {awning,bench,finial,ladder,ledge,notchedLog,put,roofLife,steps} from '../props';

export type WallKind='daub'|'lime'|'mudbrick'|'brick'|'stone'|'block'|'turf'|'logs'|'plank'|'reed'|'weave'|'hide'|'felt'|'bark'|'pole'|'frame';
export type RoofKind='thatch'|'reed'|'turf'|'plank'|'bark'|'tile'|'hide'|'felt'|'slate';
export type Site={w:number;d:number;era:number;wealth:number;floors:number;/** kind of building being drawn; plans use it for nothing but size habits */hall?:boolean};
export const STOREY=2.45,DOOR=2;
/** How each stuff behaves as a wall. */
export function stuff(k:WallKind,socle?:string|false,paint=0,h=2.2):Partial<WallOpts>&{mat:string}{
 const base:Band[]=socle?[{to:.42,mat:socle,out:.05}]:[];
 const band=(m:string):Band[]=>paint?[...base,{to:h*.36,mat:paint>1?'b.paint':m},{to:h*.36+.09,mat:'b.paint'}]:base;
 switch(k){
  case 'daub':return {mat:'b.daub',rough:.045,batter:.02,bands:band('b.daub'),thick:.24};
  case 'lime':return {mat:'b.lime',rough:.03,batter:.03,bands:band('b.lime'),thick:.34};
  case 'mudbrick':return {mat:'b.mudbrick',rough:.03,batter:.045,bands:band('b.mudbrick'),thick:.36};
  case 'brick':return {mat:'b.brick',rough:0,batter:.012,bands:band('b.brick'),thick:.36};
  case 'stone':return {mat:'b.stone',rough:.05,batter:.05,bands:[],thick:.5};
  case 'block':return {mat:'b.block',rough:0,batter:.015,bands:band('b.block'),thick:.4};
  case 'turf':return {mat:'b.turf',rough:.07,batter:.16,bands:[{to:.36,mat:'b.stone',out:.08}],thick:.7};
  case 'logs':return {mat:'b.logs',bands:[],thick:.2};
  case 'plank':return {mat:'b.plank',bands:base,thick:.14};
  case 'reed':return {mat:'b.reed',rough:.03,bands:[],thick:.12};
  case 'weave':return {mat:'b.weave',bands:[],thick:.08};
  case 'hide':return {mat:'b.hide',rough:.04,bands:[],thick:.04};
  case 'felt':return {mat:'b.felt',rough:.025,bands:[],thick:.06};
  case 'bark':return {mat:'b.bark',rough:.02,bands:[],thick:.06};
  case 'pole':return {mat:'b.logs',bands:[],thick:.12};
  case 'frame':return {mat:'b.lime',bands:band('b.lime'),thick:.2};
 }
}
export type RoofBits={mat:string;thick:number;rough:number;edge?:string;sharp?:boolean;ribs?:number;courses?:number;ridge:Ridge;ridgeMat?:string};
export function cover(k:RoofKind,b:Build,large=false):RoofBits{
 switch(k){
  case 'thatch':return {mat:'b.thatch',thick:.3,rough:.045,ridge:'roll'};
  case 'reed':return {mat:'b.reed',thick:.16,rough:.03,ridge:'spars'};
  case 'turf':return {mat:'b.turf',thick:.3,rough:.05,edge:'b.bark',ridge:'none'};
  case 'plank':return {mat:'b.plank',thick:.07,rough:0,sharp:true,ridge:'board',courses:2};
  case 'bark':return {mat:'b.bark',thick:.06,rough:.02,ridge:'poles'};
  case 'tile':return {mat:'b.tile',thick:.1,rough:0,sharp:true,ribs:b.one('ribs',.4,.48)*(large?1.5:1),ridge:'tile'};
  case 'slate':return {mat:'b.stone',thick:.1,rough:.015,sharp:true,ridge:'tile',courses:3,ridgeMat:'b.stone'};
  case 'hide':return {mat:'b.hide',thick:.03,rough:.05,ridge:'none'};
  case 'felt':return {mat:'b.felt',thick:.05,rough:.03,ridge:'none'};
 }
}
const holes=(b:Build)=>b.wear>.5?.2:b.wear>.3?.07:0;
const xz=(o:Outline)=>o.pts.map(p=>({x:p[0],z:p[1]}));
const floorPlan=(b:Build,o:Outline)=>{b.ground.polys.push(xz(o));b.ground.round||=o.smooth;};

export type DoorLook={leaf?:'plank'|'hide'|'mat'|'open'|'double';frame?:'timber'|'stone'|'paint'|'mud'|'none';step?:string|false};
/** Frame, sill and leaf of a door that the wall already left open. */
export function doorPiece(b:Build,face:WallAt,o:Outline,p:Opening,look:DoorLook={}){
 const q=o.at(p.s),f=face(p.s,p.y0),w=p.w,h=p.y1-p.y0,fr=look.frame??'timber';
 b.step(.86,()=>put(b,f[0],f[1],f[2],Math.atan2(q.nx,q.nz),m=>{
  if(b.small){
   if(fr==='timber'){for(const s of [-1,1])m('b.timber').log([s*(w/2+.05),0,.0],[s*(w/2+.04),h+.05,-.0],.075,.065,b.n(6,4));m('b.timber').log([-w/2-.22,h+.07,.01],[w/2+.22,h+.09,.01],.085,.08,b.n(6,4),{capTone:1.3});}
   else if(fr==='stone'||fr==='mud'||fr==='paint'){const M=fr==='stone'?'b.block':fr==='mud'?'b.daub':'b.paint',t=fr==='paint'?.03:.09;for(const s of [-1,1])m(M).box(s*(w/2+.1),0,t/2-.03,.2,h,t+.04);m(M).box(0,h,t/2-.03,w+.56,.22,t+.08);}
  }
  if(look.step!==false&&b.small&&p.y0<.05)m(look.step??'b.stone').box(0,0,.3,w+.3,.07,.5,{taper:.94});
  const leaf=look.leaf??'plank',back=-(p.deep??.3)*.55;
  if(leaf==='plank'||leaf==='double'){const n=leaf==='double'?2:1;for(let i=0;i<n;i++){const lw=w/n-.03,sd=n===1?1:i?1:-1,open=b.far?.2:b.one('ajar'+i,.35,1.25);const x=sd*(-w/2+.02)*(n===1?1:-1),dx=Math.cos(open)*lw*(n===1?1:-sd),dz=-Math.sin(open)*lw*.72;const A:V3=[x,.05,back],B:V3=[x+dx,.05,back+dz],C:V3=[x+dx,h-.05,back+dz],D:V3=[x,h-.05,back];m('b.door').quad(A,B,C,D,[0,0,1],.95);if(b.near)for(const y of [.3,h-.42])m('b.timber').bar([x+dx*.04,y,back+dz*.04+.02],[x+dx*.94,y,back+dz*.94+.02],.05,.1,.8);}}
  else if(leaf==='hide'||leaf==='mat'){const M=leaf==='hide'?'b.hide':'b.weave',k=b.one('curtain',.35,.7)*w,n=b.n(3,1,1);for(let i=0;i<n;i++){const x0=-w/2+k*i/n,x1=-w/2+k*(i+1)/n,z=(j:number)=>-.06+(j%2)*.05;m(M).quad([x0,.12,z(i)],[x1,.16+.05*i,z(i+1)],[x1,h,-.05],[x0,h,-.05],[0,0,1],.95);}if(b.near)m('b.timber').log([-w/2-.05,h-.02,-.04],[w/2+.05,h-.02,-.04],.025,.025,4,{cap:false});}
 }));
}
/** Shutters and frames for windows. */
export function windowPiece(b:Build,face:WallAt,o:Outline,p:Opening,look:'frame'|'shutter'|'lattice'|'none'|'stone'='frame'){
 if(!b.small||look==='none')return;const q=o.at(p.s),f=face(p.s,p.y0),w=p.w,h=p.y1-p.y0;
 b.step(.86,()=>put(b,f[0],f[1],f[2],Math.atan2(q.nx,q.nz),m=>{
  if(look==='stone'){m('b.block').box(0,-.12,.02,w+.3,.12,.14);m('b.block').box(0,h,.02,w+.3,.16,.12);return;}
  if(b.near){for(const s of [-1,1])m('b.timber').box(s*(w/2+.03),-.03,.02,.07,h+.06,.08);m('b.timber').box(0,h,.02,w+.24,.08,.1);m('b.timber').box(0,-.09,.03,w+.24,.07,.14);}
  if(look==='shutter')for(const s of [-1,1])m('b.trim').quad([s*(w/2+.04),0,.05],[s*(w/2+.04+w*.46),0,.16],[s*(w/2+.04+w*.46),h,.16],[s*(w/2+.04),h,.05],[0,0,1],1);
  if(look==='lattice'&&b.near)for(let i=1;i<4;i++)m('b.timber').box(-w/2+w*i/4,0,-.05,.03,h,.03);
 }));
}
/** Pick openings that keep clear of the door and of one another. */
export function places(o:Outline,door:number|null,list:{s:number;w:number;y0:number;y1:number}[]):Opening[]{
 const out:Opening[]=[],d=(a:number,c:number)=>{const e=Math.abs(a-c)%o.len;return Math.min(e,o.len-e);};
 for(const p of list){if(door!==null&&p.y0<DOOR+.2&&d(p.s,door)<p.w/2+.95)continue;if(out.some(q=>Math.abs(q.y0-p.y0)<.8&&d(q.s,p.s)<(q.w+p.w)/2+.3))continue;out.push({...p,deep:.2});}return out;
}

// ------------------------------------------------------------------------------------------------ round and oval houses
export type RoundOpts={size?:number;oval?:number;h?:number;wall?:WallKind;socle?:string|false;paint?:number;roof?:RoofKind;pitch?:number;eave?:number;sag?:number;apex?:'tuft'|'cross'|'pot'|'hole'|'plait'|'none';porch?:number;door?:DoorLook;ring?:boolean;courses?:number;cz?:number;windows?:number;belt?:boolean};
export function roundHouse(b:Build,S:Site,o:RoundOpts={}){
 const eave=o.eave??.5,R0=Math.min(S.w,S.d)/2,k=(o.size??1)*b.one('size',.9,1),Rz=Math.min(S.d/2-eave-.1-(o.porch??0)*.35,(R0-eave)*k),Rx=Math.min(S.w/2-eave-.1,Rz*(o.oval??1)),cz=o.cz??-(o.porch??0)*.32,floors=S.floors;
 const h=(o.h??2.15)+(floors-1)*STOREY,n=b.n(18,11,7),line=round(Rx,Rz,n,0,cz),wk=o.wall??'daub',st=stuff(wk,o.socle??false,o.paint??0,h),dx=b.one('door',-.3,.3)*Rx*.5;
 const ds=line.front(dx),door:Opening={s:ds,w:.92,y0:0,y1:Math.min(DOOR,h-.08),deep:.34};
 floorPlan(b,line);
 const win=places(line,ds,Array.from({length:(o.windows??0)+(floors-1)*3},(_,i)=>{const up=i<(o.windows??0)?0:1+Math.floor((i-(o.windows??0))/3);return {s:ds+line.len*(.24+.26*(i%3)+b.one('w'+i,-.03,.03)),w:.38,y0:up*STOREY+1.25,y1:up*STOREY+1.75};}));
 b.step(.06,()=>{const c=b.n(12,8,6);posts(b,'b.timber',Array.from({length:c},(_,i):P2=>{const a=(i+.5)/c*6.283;return [Math.cos(a)*(Rx-.06),cz+Math.sin(a)*(Rz-.06)];}).filter(p=>Math.abs(p[0]-dx)>.5||p[1]<cz),h,.07);},.36);
 let face!:WallAt;b.step(.3,()=>{face=wall(b,line,{...st,h,openings:[door,...win],seed:b.one('seed')*9});});
 face??=((s,y,out=0)=>{const q=line.at(s);return [q.x+q.nx*out,y,q.z+q.nz*out];});
 if(b.small&&(wk==='daub'||wk==='weave'||wk==='pole')&&o.ring!==false)b.step(.06,()=>{const c=b.n(13,8);for(let i=0;i<c;i++){const s=line.len*(i+.5)/c;let e=Math.abs(s-((ds%line.len)+line.len)%line.len);e=Math.min(e,line.len-e);if(e<.7)continue;const p=face(s,.0,.02),q=face(s,h-.02,.02);b.m('b.timber').log(p,q,.055,.045,b.n(5,4),{cap:false});}});
 if(o.belt&&b.small)b.step(.86,()=>{for(const y of [h*.42,h*.86]){const c=b.n(18,10);for(let i=0;i<c;i++){const s0=line.len*i/c,s1=line.len*(i+1)/c;if(y<door.y1){let e=Math.abs((s0+s1)/2-((ds%line.len)+line.len)%line.len);e=Math.min(e,line.len-e);if(e<.7)continue;}b.m('b.pale').bar(face(s0,y,.02),face(s1,y,.02),.03,.05);}}});
 const rk=cover(o.roof??'thatch',b),rise=Math.min(Rx,Rz)*(o.pitch??1)*b.one('pitch',.93,1.1),lift=o.porch?0:.26;
 // rafters first, then the cover
 b.step(.6,()=>{const c=b.n(10,7,5);for(let i=0;i<c;i++){const a=(i+.5)/c*6.283;b.m('b.timber').log([Math.cos(a)*(Rx+.25),h-.1,cz+Math.sin(a)*(Rz+.25)],[Math.cos(a)*.08,h+rise+.05,cz+Math.sin(a)*.08],.05,.035,b.n(5,4));}},.76);
 let top=h+rise;b.step(.74,()=>{const r=loft(b,{...rk,o:line,y:h,rise,cx:0,cz,eave,sag:o.sag??.05,seed:b.one('roof')*9,holes:holes(b),courses:o.courses??0,eaveY:(x,z)=>z>cz?lift*Math.exp(-(((x-dx)/.62)**2)):0,open:o.apex==='hole'?.12:0});top=r.top;
  const ax=o.apex??'tuft';if(b.small){const tm=rk.mat;
   if(ax==='tuft'){b.m(tm).lathe(0,top-.24,cz,[[.3,0],[.2,.2],[.15,.38],[.02,.62]],b.n(8,5));if(b.near)b.m('b.timber').lathe(0,top+.02,cz,[[.19,0],[.17,.07]],7);}
   if(ax==='plait')for(let i=0;i<b.n(3,1);i++)b.m(tm).lathe(0,top-.3+i*.16,cz,[[.36-.08*i,0],[.3-.08*i,.14],[.1,.24]],b.n(8,5));
   if(ax==='pot'){b.m(tm).lathe(0,top-.24,cz,[[.32,0],[.2,.25]],7);b.m('b.clay').lathe(0,top-.06,cz,[[.2,0],[.22,.14],[.1,.3],[.12,.38]],b.n(8,5));}
   if(ax==='cross')for(let i=0;i<b.n(5,3);i++){const a=i*1.26+.3;b.m('b.timber').log([Math.cos(a)*.2,top-.35,cz+Math.sin(a)*.2],[-Math.cos(a)*.3,top+.42+.12*wob(i,1,2),cz-Math.sin(a)*.3],.035,.025,4);}
   if(ax!=='hole'&&ax!=='cross')finial(b,0,top+(ax==='tuft'?.34:ax==='pot'?.3:.18),cz,.8);
   if(ax==='hole')b.m('recess').lathe(0,top-.2,cz,[[.3,0],[0,.02]],7);}});
 if(o.porch)porch(b,dx,face(ds,0)[2],1.35,o.porch,2.12,rk.mat,b.pick('porchWall',['b.daub',null]));
 doorPiece(b,face,line,door,o.door);for(const p of win)windowPiece(b,face,line,p,'none');
 b.entry={x:dx,z:face(ds,0)[2]+(o.porch??0)+.35,width:.95};
 return {line,face,h,Rx,Rz,cz,dx,top};
}
/** Small gabled entrance shelter in front of a wall. */
export function porch(b:Build,x:number,z:number,w:number,d:number,h:number,mat:string,side:string|null=null){
 b.step(.8,()=>{if(b.small)for(const s of [-1,1]){b.m('b.timber').log([x+s*w/2,0,z+d-.08],[x+s*w/2,h,z+d-.08],.075,.065,b.n(6,4));if(side)b.m(side).quad([x+s*w/2,0,z],[x+s*w/2,0,z+d-.1],[x+s*w/2,h-.02,z+d-.1],[x+s*w/2,h-.02,z],[s,0,0],.9);}
  gable(b,{mat,thick:.18,eave:.18,axis:'z',len:d,span:w,y:h,rise:w*.42,verge:.1,cx:x,cz:z+d/2-.05,rough:.03,seed:3});gableEnd(b,'recess','z',z+d-.12,h,w/2,w*.4,1,{c:x,tone:.7});});
}

// ------------------------------------------------------------------------------------------------ long houses, halls, cottages: pitched roofs
export type PitchOpts={w?:number;d?:number;axis?:'x'|'z';h?:number;ends?:'gable'|'hip'|'round'|'apse';wall?:WallKind;gableWall?:string;socle?:string|false;paint?:number;roof?:RoofKind;pitch?:number;eave?:number;verge?:number;ridge?:Ridge;sag?:number;swayRidge?:number;porch?:'none'|'front'|'columns'|'side'|'veranda';colMat?:string;door?:DoorLook;windows?:number;winLook?:'frame'|'shutter'|'lattice'|'none'|'stone';lean?:number;cz?:number;cx?:number;posts?:boolean;curl?:number;plinth?:number;plinthMat?:string;hood?:number;chimneyless?:boolean;jetty?:number;noDoor?:boolean};
export function pitched(b:Build,S:Site,o:PitchOpts={}){
 const axis=o.axis??'x',eave=o.eave??.42,verge=o.verge??.3,front=o.porch==='front'||o.porch==='columns'||o.porch==='veranda'?(axis==='z'?1.05:.95):0,pl=o.plinth??0;
 const ex=axis==='x'?verge:eave,ez=axis==='x'?eave:verge,ends=o.ends??'gable',sweep=ends!=='gable'&&axis==='x'&&front>0,e2=ends==='gable'?[ex,ez]:[eave,eave];
 const W=Math.min(S.w-2*e2[0]-.15,(o.w??1)*(S.w-2*e2[0]-.15)*b.one('w',.94,1)),D=Math.min(S.d-2*e2[1]-.15-front,(o.d??.82)*(S.d-2*e2[1]-.15)*b.one('d',.86,1)),cz=o.cz??-(front/2)-(S.d-2*e2[1]-.15-front-D)*.25,cx=o.cx??0,h=(o.h??2.25)+(S.floors-1)*STOREY,wk=o.wall??'daub';
 const st=stuff(wk,o.socle??false,o.paint??0,h),line=ends==='round'||ends==='apse'?stadium(W,D,b.n(6,4,2),ends==='apse',cx,cz):wk==='turf'||wk==='daub'?softRect(W,D,wk==='turf'?.45:.14,b.n(wk==='turf'?3:2,1,1),cx,cz):rect(W,D,cx,cz);
 const dx=cx+(o.porch==='columns'||axis==='z'?b.one('door',-.12,.12)*W:b.pick('side',[-1,1])*b.one('door',.05,.26)*W),ds=line.front(dx),dw=S.hall?1.4:.95,door:Opening={s:ds,w:dw,y0:0,y1:S.hall?2.2:DOOR,deep:.3};
 if(pl){b.step(0,()=>{const m=b.m(o.plinthMat??'b.stone');m.box(cx,0,cz+front/2,W+.5,pl,D+.5+front,{taper:.97});});steps(b,[dx,cz+front/2+(D+.5+front)/2+.05+Math.min(.5,pl*1.4)],dw+.5,pl,Math.min(.5,pl*1.4),o.plinthMat??'b.stone');}
 floorPlan(b,line);
 const wins:{s:number;w:number;y0:number;y1:number}[]=[];const nW=o.windows??1;for(let f=0;f<S.floors;f++){const y=f*STOREY+(f?.85:1.15);for(const [u,v] of f||nW>1?[[-.3,1],[.3,1],[1,.0],[-1,.0]] as P2[]:nW?[[dx>cx?-.3:.3,1],[dx>cx?-1:1,0]] as P2[]:[])wins.push({s:v?line.front(cx+u*W):line.toward(u,0),w:f?.55:.46,y0:y,y1:y+(f?.8:.58)});}
 const win=places(line,ds,wins);
 const ph=(i:number)=>h-(i%2?0:0);void ph;
 b.step(.05,()=>{const c:P2[]=[];const nx=Math.max(2,Math.round(W/1.25)),nz=Math.max(2,Math.round(D/1.3));for(let i=0;i<=nx;i++)for(const z of [-1,1])c.push([cx-W/2+.06+(W-.12)*i/nx,cz+z*(D/2-.06)]);for(let i=1;i<nz;i++)for(const x of [-1,1])c.push([cx+x*(W/2-.06),cz-D/2+D*i/nz]);b.m('b.timber').at(0,pl,0,0,()=>{});posts(b,'b.timber',c.filter(p=>!(Math.abs(p[0]-dx)<dw/2&&p[1]>cz)),h,.085,pl);},.4);
 let face:WallAt=(s,y,out=0)=>{const q=line.at(s);return [q.x+q.nx*out,pl+y,q.z+q.nz*out];};
 const wallOut=wk==='logs'&&b.near?-.07:0;
 b.step(wk==='logs'||wk==='plank'?.15:.28,()=>{const f=wall(b,wallOut?rect(W-.14,D-.14,cx,cz):line,{...st,y0:pl,h,...(sweep?{topAt:(s:number)=>{const q=line.at(s);return q.z<cz+D/2-.05?0:Math.max(0,Math.min(front*(o.pitch??1)*.85,(W/2-Math.abs(q.x-cx))*(o.pitch??1)*.8));}}:{}),openings:wallOut?[{...door,s:rect(W-.14,D-.14,cx,cz).front(dx)}]:[door,...win],seed:b.one('seed')*9});if(!wallOut)face=f;
  if(wk==='logs'&&b.near)logWall(b,'b.timber',W-.1,D-.1,h,pl,cx,cz,[{side:'front',x:dx-cx,w:dw+.12,y0:0,y1:door.y1+.05}],b.one('logs')*9);});
 // the frame shows on daub, weave and plaster walls
 if(b.small&&(wk==='daub'||wk==='weave'||wk==='frame'||wk==='plank'||wk==='reed')&&o.posts!==false)b.step(.05,()=>{const heavy=wk==='frame',M=heavy?'b.trim':'b.timber',r=heavy?.085:.06,put1=(s:number)=>{const e=Math.abs(((s-ds)%line.len+line.len*1.5)%line.len-line.len/2);if(e<dw/2+.02)return;b.m(M).log(face(s,0,.015),face(s,h,.015),r,r*.9,b.n(heavy?4:5,4),{cap:false});};
  if(line.pts.length===4){for(let i=0;i<4;i++){const L=line.s[i+1]-line.s[i],k=Math.max(2,Math.round(L/(heavy?1.35:b.near?1.05:2.2)));for(let j=0;j<k;j++)put1(line.s[i]+L*j/k+.001+(j?0:.0));}}else{const k=Math.round(line.len/(b.near?1.05:2.2));for(let i=0;i<k;i++)put1(line.len*(i+.5)/k);}
  if(heavy)for(let f=0;f<S.floors;f++)for(const y of [f*STOREY+(f?0:.12),(f+1)*STOREY-.32].filter(v=>v<h))for(let i=0;i<4;i++){const a=line.s[i]+.02,c=line.s[i+1]-.02,seg=(p:number,q:number)=>b.m(M).bar(face(p,y,.03),face(q,y,.03),.1,.12);if(i===(line.at(ds),seqOf(line,ds))&&y<door.y1){seg(a,ds-dw/2);seg(ds+dw/2,c);}else seg(a,c);}});
 for(let f=1;f<S.floors;f++)if(b.small&&line.pts.length===4&&wk!=='frame')b.step(.5,()=>{for(let i=0;i<4;i++)b.m('b.timber').bar(face(line.s[i]+.01,f*STOREY-.12,.0),face(line.s[i+1]-.01,f*STOREY-.12,.0),.14,.16);});
 const rk=cover(o.roof??'thatch',b,S.w>7),half=axis==='x'?D/2:W/2,L=axis==='x'?W:D,rise=half*(o.pitch??1)*b.one('pitch',.94,1.07),Y=pl+h,rd=o.ridge??rk.ridge,seed=b.one('roof')*9;
 let ridgeY=Y+rise;
 b.step(.55,()=>{const n=b.n(6,4,3),t=b.m('b.timber'),P=(a:number,y:number,l:number):V3=>axis==='x'?[cx+l,y,cz+a]:[cx+a,y,cz+l],Lr=ends==='gable'?L/2:Math.max(.2,L/2-half*.8);t.log(P(0,Y+rise,-Lr),P(0,Y+rise,Lr),.07,.07,b.n(6,4));for(let i=0;i<=n;i++){const l=-Lr+2*Lr*i/n;for(const s of [-1,1])t.log(P(s*(half+.2),Y-.1,l*(ends==='gable'?1:1.15)),P(0,Y+rise,l),.045,.04,b.n(5,4),{cap:false});}},.74);
 b.step(.72,()=>{
  if(ends==='gable'){
   const lean=(st.batter??0)*h,g=gable(b,{...rk,axis,len:L-2*lean,span:2*(half-lean*.8),y:Y,rise,eave:eave+lean*.5,verge,cx,cz,ridge:rd,seed,sag:o.sag??(rk.sharp?0:-.03),lift:o.swayRidge??(rk.sharp?0:-b.one('sway',0,.12)),lean:o.lean??0,holes:holes(b),...(o.hood?{hood:o.hood}:{})});ridgeY=g.ridge(0);
   const gm=o.gableWall??(wk==='turf'?'b.plank':wk==='stone'?'b.stone':wk==='logs'?'b.logs':st.mat),dir=axis==='x'?W/2:D/2;for(const s of [-1,1])gableEnd(b,gm,axis,(axis==='x'?cx:cz)+s*(dir-lean-.012),Y-.02,half-lean*.8,rise,s,{c:axis==='x'?cz:cx,prof:g.prof,hole:!rk.sharp||b.yes('gableHole',.4)});
  }else{const over=sweep?rect(W,D+front-.12,cx,cz+front/2-.06):line,rr=sweep?rise*(D+front)/D*.94:rise,r=loft(b,{...rk,o:over,y:Y,rise:rr,cx,cz:sweep?cz+front/2-.06:cz,axis,ridgeHalf:Math.max(.05,L/2-(sweep?(D+front)/2:half)*(ends==='hip'?.95:.9)),eave,sag:o.sag??(rk.sharp?0:.04),seed,ridge:rd,curl:o.curl??0,holes:holes(b),eaveY:axis==='x'&&!rk.sharp&&!pl&&!sweep?(x,z)=>z>cz?.22*Math.exp(-(((x-dx)/.7)**2)):0:undefined});ridgeY=r.top;}
 });
 if(front){const zf=cz+D/2,pz=zf+front-.12,col=o.colMat??'b.timber',n=o.porch==='columns'?(S.hall?4:2):Math.max(3,Math.round(W/1.7)+1),span=axis==='z'?W-.3:W-.1,hh=Y-(axis==='x'&&!sweep?.28:.02);
  b.step(.5,()=>{for(let i=0;i<n;i++){const x=cx+span*(i/(n-1)-.5);if(!b.small&&i%2)continue;if(col==='b.timber'||col==='b.trim')b.m(col).log([x,pl,pz],[x,hh,pz],.1,.085,b.n(7,4));else column(b,x,pl,pz,hh-pl,.15,col);}
   if(b.small)b.m(col==='b.timber'?'b.timber':'b.trim').bar([cx-span/2-.15,hh-.02,pz],[cx+span/2+.15,hh-.02,pz],.18,.18);});
  if(!sweep)b.step(.72,()=>{if(axis==='z'){const g=gable(b,{...rk,axis:'z',len:front,span:2*half,y:Y,rise,eave,verge:verge*.6,cx,cz:zf+front/2+.05,ridge:rd,seed:seed+1,sag:o.sag??(rk.sharp?0:-.03)});gableEnd(b,o.gableWall??st.mat,'z',zf+front-.05,Y,half,rise,1,{c:cx,prof:g.prof,hole:!rk.sharp});}
   else{const g=gable(b,{...rk,axis:'x',len:W,span:front,y:hh+.12,rise:front*.38,eave:.16,verge:Math.min(verge,.2),cx,cz:zf+front/2-.02,shed:true,seed:seed+1});void g;}});
 }
 if(ends==='gable'&&!o.chimneyless)b.step(.9,()=>{const e=(axis==='x'?W:D)/2+verge-.1;for(const s of [-1,1])axis==='x'?finial(b,cx+s*e,ridgeY,cz):s>0?finial(b,cx,ridgeY,cz+e+front):0;});else if(ends!=='gable')b.step(.9,()=>finial(b,cx,ridgeY+.08,sweep?cz+front/2-.06:cz,.8));
 doorPiece(b,face,line,door,o.door);for(const p of win)if(!wallOut)windowPiece(b,face,line,p,o.winLook??(wk==='stone'?'stone':'frame'));
 b.entry={x:dx,z:cz+D/2+front+(pl?.55:.35),width:dw};
 return {line,face,W,D,cx,cz,h,Y,rise,ridgeY,dx,zf:cz+D/2,axis,half};
}
const seqOf=(o:Outline,s:number)=>{let i=0;s=((s%o.len)+o.len)%o.len;while(i<o.pts.length-1&&o.s[i+1]<=s)i++;return i;};
/** Turned or built column with a plain capital. */
export function column(b:Build,x:number,y:number,z:number,h:number,r:number,mat='b.lime',cap:'plain'|'cushion'|'reed'|'flare'='plain',flutes=false){
 const n=b.n(flutes?10:9,6,4),m=b.m(mat);
 if(!b.near){m.log([x,y,z],[x,y+h,z],r,r*.85,b.far?4:6,{cap:false});if(!b.far)m.box(x,y+h*.94,z,r*2.7,h*.06,r*2.7);return;}
 m.lathe(x,y,z,cap==='reed'?[[r*.8,0],[r*1.12,h*.12],[r,h*.6],[r*.8,h*.82],[r*1.05,h*.86],[r*.8,h*.95]]:cap==='flare'?[[r,0],[r*.85,h*.84],[r*1.3,h*.93],[r*1.55,h*.95]]:[[r,0],[r*.98,h*.3],[r*.82,h*.9]],n,{smooth:!flutes});
 m.box(x,y+h*.94,z,r*2.7,h*.06,r*2.7);if(cap==='cushion')m.lathe(x,y+h*.87,z,[[r*.85,0],[r*1.45,h*.05],[r*1.3,h*.07]],n);if(cap!=='reed')m.box(x,y,z,r*2.5,.07,r*2.5);
}

// ------------------------------------------------------------------------------------------------ flat roofs of earth on beams
export type FlatOpts={wall?:WallKind;lower?:string|false;paint?:number;soft?:number;size?:number;h?:number;parapet?:number;cren?:'none'|'horns'|'steps'|'teeth';beams?:boolean;upper?:'none'|'room'|'loggia'|'half';stair?:'none'|'ladder'|'outside';awning?:string|null;door?:DoorLook;winLook?:'frame'|'shutter'|'lattice'|'none'|'stone';annex?:number;hatch?:boolean;niche?:boolean;pilasters?:number;batter?:number;cornice?:string|null;taper?:number};
export function flat(b:Build,S:Site,o:FlatOpts={}){
 const wk=o.wall??'mudbrick',floors=S.floors,h=(o.h??2.5)+(floors-1)*STOREY,front=o.awning?.75:.3,side=o.stair==='outside'?.72:0,sd=b.pick('stairSide',[-1,1]),size=o.size??1;
 const W=Math.min(S.w-.35-side,(S.w-.35-side)*size*b.one('w',.92,1)),D=Math.min(S.d-.3-front,(S.d-.3-front)*size*b.one('d',.9,1)),cx=-sd*side/2,cz=-front/2+.0,st=stuff(wk,o.lower??false,o.paint??0,2.4),bat=o.batter??st.batter??.03,par=o.parapet??.42,H=h+par;
 const mk=(w:number,d:number,x:number,z:number)=>o.soft===0?rect(w,d,x,z):softRect(w,d,o.soft??.16,b.n(2,1,1),x,z),line=mk(W,D,cx,cz),dx=cx+b.pick('side',[-1,1,.2])*W*.2,ds=line.front(dx),dw=S.hall?1.4:.95,door:Opening={s:ds,w:dw,y0:0,y1:DOOR,deep:.36};
 floorPlan(b,line);
 const wins=places(line,ds,Array.from({length:floors},(_,f)=>[line.front(cx-W*.3),line.front(cx+W*.3),line.toward(1,.15),line.toward(-1,.15),...(f?[line.front(cx)]:[])].map((s,i)=>({s,w:f?.5:.34,y0:f*STOREY+(f?.8:1.5)+(i===2?.1:0),y1:f*STOREY+(f?1.65:1.95)}))).flat().filter((_,i)=>b.yes('win'+i,i<4?.6:.85)));
 const horn=(l:Outline)=>(s:number)=>{if(o.cren!=='horns'&&o.cren!=='steps')return 0;let k=1e9;for(let i=0;i<4;i++){const c=[[1,1],[1,-1],[-1,1],[-1,-1]][i],q=l.at(s),ex=Math.max(...l.pts.map(p=>p[0]*c[0])),ez=Math.max(...l.pts.map(p=>p[1]*c[1]));k=Math.min(k,Math.hypot(ex-q.x*c[0],ez-q.z*c[1]));}return o.cren==='steps'?(k<.35?.38:k<.7?.19:0):.42*Math.exp(-((k/.32)**2));};
 let face:WallAt=(s,y,out=0)=>{const q=line.at(s);return [q.x+q.nx*(out-bat*y),y,q.z+q.nz*(out-bat*y)];};
 b.step(.08,()=>{face=wall(b,line,{...st,batter:bat,h:H,openings:[door,...wins],seed:b.one('seed')*9,topAt:horn(line),parapet:par+.0,under:.1});});
 // half-built walls: the courses stand lower until the roof beams go on
 const rw=W-2*(bat*h+(st.thick??.3)),rd=D-2*(bat*h+(st.thick??.3)),fz=face(line.front(cx),h-.2)[2];
 b.step(.62,()=>{earthRoof(b,rw+.1,rd+.1,h+.02,cx,cz,{beams:o.beams===false?undefined:'b.timber',beamY:h-.17,seed:b.one('roof')*9,face:fz-cz});});
 if(o.cren==='teeth'&&b.small)b.step(.7,()=>{const n=b.n(7,4);for(const [ax,s] of [['x',1],['x',-1],['z',1],['z',-1]] as ['x'|'z',number][]){const L=ax==='x'?W:D,k=Math.max(3,Math.round(n*L/W));for(let i=0;i<k;i++){const t=((i+.5)/k-.5)*(L-.3);const x=ax==='x'?cx+t:cx+s*(W/2-bat*H-.13),z=ax==='x'?cz+s*(D/2-bat*H-.13):cz+t;b.m(st.mat).box(x,H-.02,z,ax==='x'?L/k*.55:.26,.26,ax==='x'?.26:L/k*.55,{taper:.75});}}});
 if(o.pilasters&&b.small)b.step(.08,()=>{const n=o.pilasters!;for(let i=0;i<=n;i++){const x=cx-W/2+.2+(W-.4)*i/n;if(Math.abs(x-dx)<dw/2+.22)continue;const p=face(line.front(x),0);b.m(st.mat).box(x,0,p[2]+.05,.3,H-.25,.24,{taper:.7});}});
 if(o.cornice&&b.small)b.step(.7,()=>{for(const y of [h-.42])for(const i of [0,1,2,3]){const c:[number,number][]=[[-1,1],[1,1],[1,-1],[-1,-1]],p=c[i],q=c[(i+1)%4],k=bat*y-.03;b.m(o.cornice!).bar([cx+p[0]*(W/2-k),y,cz+p[1]*(D/2-k)],[cx+q[0]*(W/2-k),y,cz+q[1]*(D/2-k)],.1,.12);}});
 // life on the roof
 let top=H;const ux=b.pick('upperSide',[-1,1]),U=o.upper??'none';
 if(U==='room'||U==='half'){const uw=rw*(U==='half'?.98:b.one('uw',.5,.66)),ud=rd*(U==='half'?.52:b.one('ud',.55,.75)),x=cx+ux*(rw-uw)/2*.96,z=cz-(rd-ud)/2*.96,uh=2.15,l2=mk(uw,ud,x,z),d2=l2.front(x+b.one('ud2',-.2,.2)*uw),op:Opening={s:d2,w:.72,y0:0,y1:1.75,deep:.25};
  b.step(.78,()=>{const f2=wall(b,l2,{...stuff(wk),batter:bat*.8,y0:h,h:uh+.24,openings:[op,...places(l2,d2,[{s:l2.toward(ux,0),w:.36,y0:.9,y1:1.4}])],seed:b.one('s2')*9,parapet:.24,topAt:horn(l2),under:.1});earthRoof(b,uw-.5,ud-.5,h+uh,x,z,{beams:o.beams===false?undefined:'b.timber',beamY:h+uh-.15,face:f2(d2,uh-.15)[2]-z,seed:4});if(b.near)doorPiece(b,f2,l2,op,{leaf:'mat',frame:'none',step:false});});top=h+uh+.24;}
 if(U==='loggia'){const uw=rw*.94,ud=rd*.46,z=cz-(rd-ud)/2;b.step(.8,()=>{const l2=mk(uw,ud*.3,cx,z-ud*.35);wall(b,l2,{...stuff(wk),y0:h,h:2.05,under:.1});for(let i=0;i<4;i++)if(b.small)b.m('b.timber').log([cx-uw/2+.1+(uw-.2)*i/3,h,z+ud/2],[cx-uw/2+.1+(uw-.2)*i/3,h+1.95,z+ud/2],.07,.06,b.n(6,4));gable(b,{...cover('reed',b),axis:'x',len:uw,span:ud,y:h+1.95,rise:.22,eave:.2,verge:.12,cx,cz:z,shed:true});});top=h+2.4;}
 if(o.stair==='outside')steps(b,[cx+sd*(W/2+.3-bat*.6),cz-D/2+.35+Math.min(D*.8,h*1.05)],.62,h,Math.min(D*.8,h*1.05),st.mat);
 if(o.stair==='ladder')b.step(.88,()=>{const x=cx+sd*W*.36,z=fz;ladder(b,[x,0,z+.62],[x,H+.35,z+.08]);});
 if(o.awning)b.step(.9,()=>awning(b,[dx,face(ds,0)[2]-.02],Math.min(2.1,W*.55),front+.12,2.36,2.1,o.awning!));
 if(o.hatch&&b.small)b.step(.86,()=>{const x=cx-ux*rw*.22,z=cz+rd*.2;b.m('recess').quad([x-.3,h+.09,z-.3],[x+.3,h+.09,z-.3],[x+.3,h+.09,z+.3],[x-.3,h+.09,z+.3],[0,1,0]);ladder(b,[x,h-.1,z+.2],[x,h+1.15,z-.22]);});
 b.step(.95,()=>{if(U==='none')roofLife(b,cx,h+.02,cz,rw-.3,rd-.3,b.near?4:2);else roofLife(b,cx-ux*rw*.2,h+.02,cz+rd*.27,rw*.55,rd*.42,2);});
 b.step(.9,()=>{finial(b,cx+ux*(W/2-bat*H-.16),H+(o.cren==='horns'?.36:0),cz-D/2+bat*H+.16,.7);if(b.near&&b.marks){const f=face(ds,DOOR+.34,.03),n=2+b.marks.trim;for(let i=0;i<n;i++)b.m('b.paint').box(f[0]-(n-1)*.13+i*.26,f[1],f[2],b.marks.trim%2?.12:.2,.1,.05);}});
 doorPiece(b,face,line,door,{frame:wk==='lime'?'paint':'timber',leaf:'mat',step:'b.stone',...o.door});for(const p of wins)windowPiece(b,face,line,p,o.winLook??'none');
 b.entry={x:dx,z:cz+D/2+.45,width:dw};
 return {line,face,W,D,cx,cz,h,H,top,dx,fz,rw,rd,ux,st};
}

// ------------------------------------------------------------------------------------------------ rooms round a court
export type CourtOpts={wall?:WallKind;roof?:'flat'|'tile'|'thatch'|'reed'|'vault';paint?:number;socle?:string|false;h?:number;soft?:number;colMat?:string;colCap?:'plain'|'cushion'|'reed'|'flare';beams?:boolean;upper?:boolean;door?:DoorLook;gate?:'plain'|'porch'|'pylon';pool?:boolean;tree?:boolean;parapet?:number;curl?:number;winLook?:'frame'|'shutter'|'lattice'|'none'|'stone'};
/** Back range, two wings and a street wall with the door; the court lies open to the sky. */
export function court(b:Build,S:Site,o:CourtOpts={}){
 const wk=o.wall??'lime',W=S.w-.35,D=S.d-.35,h=o.h??2.55,st=stuff(wk,o.socle??false,o.paint??0,h),t=o.roof??'flat',rng=clamp(D*.4,1.7,3.6),wing=clamp(W*.3,1.3,3),fl=S.floors,hb=h+(fl-1)*STOREY,dx=b.one('door',-.1,.1)*W,dw=S.hall?1.5:1,par=t==='flat'?(o.parapet??.35):0,z0=-D/2,one=b.pick('wings',S.w>7?[2,2,2]:[2,1,2]),wx=b.pick('wx',[-1,1]);
 const roofOver=(x:number,z:number,w:number,d:number,y:number,axis:'x'|'z',inward:number,i:number)=>{
  if(t==='flat'){earthRoof(b,w-.5,d-.5,y+.02,x,z,{seed:i+1});if(axis==='x')roofLife(b,x,y+.04,z,w-1,d-.7,2);return;}
  if(t==='vault'){gable(b,{mat:'b.daub',thick:.1,rough:.02,axis,len:axis==='x'?w-.1:d-.1,span:axis==='x'?d-.1:w-.1,y:y-.02,rise:(axis==='x'?d:w)*.36,eave:.03,verge:0,cx:x,cz:z,shape:q=>1-Math.sqrt(Math.max(0,1-q*q*.98)),seed:i});return;}
  const c=cover(t,b);gable(b,{...c,axis,len:axis==='x'?w:d,span:axis==='x'?d:w,y,rise:(axis==='x'?d:w)*(t==='tile'?.3:.5),eave:.2,verge:t==='tile'?.12:.2,cx:x,cz:z,seed:i,...(inward?{}:{}) ,ridge:c.ridge,lift:o.curl??0});
 };
 const block=(x:number,z:number,w:number,d:number,hh:number,name:string,ops:(l:Outline)=>Opening[],axis:'x'|'z',from:number,i:number)=>{
  const l=o.soft?softRect(w,d,o.soft,b.n(2,1,1),x,z):rect(w,d,x,z),list=ops(l);let f!:WallAt;b.ground.polys.push(l.pts.map(p=>({x:p[0],z:p[1]})));
  b.step(from,()=>{f=wall(b,l,{...st,h:hh+par,openings:list,seed:b.one(name)*9,parapet:par,...(t==='flat'?{under:.1}:{thick:0})});});
  b.step(from+.45,()=>{roofOver(x,z,w,d,hh,axis,0,i);if(t!=='flat'){const hs=(axis==='x'?d:w)/2,r=t==='vault'?hs*.72:hs*2*(t==='tile'?.3:.5);for(const s of [-1,1])gableEnd(b,st.mat,axis,(axis==='x'?x:z)+s*((axis==='x'?w:d)/2-(st.batter??0)*hh-.01),hh-.02,hs-(st.batter??0)*hh,r,s,{c:axis==='x'?z:x,...(t==='vault'?{prof:(q:number)=>r*Math.sqrt(Math.max(0,1-q*q))}:{})});}});
  if(f&&(o.winLook||fl>1))for(const p of list)if(p.y0>.3)windowPiece(b,f,l,p,o.winLook??'none');return {l,f,list};
 };
 const zb=z0+rng/2;
 const back=block(0,zb,W,rng,hb,'back',l=>{const s=l.front(b.one('bd',-.12,.12)*W);const up=Array.from({length:fl-1},(_,f)=>[-.33,0,.33].map(u=>({s:l.front(u*W),w:.55,y0:(f+1)*STOREY+.75,y1:(f+1)*STOREY+1.6}))).flat();return [{s,w:1.0,y0:0,y1:DOOR,deep:.3},...places(l,s,[...up,{s:l.toward(1,-.2),w:.4,y0:1.4,y1:1.9},{s:l.toward(-1,-.2),w:.4,y0:1.4,y1:1.9},...(fl>1?[{s:l.toward(1,0),w:.5,y0:STOREY+.8,y1:STOREY+1.6},{s:l.toward(-1,0),w:.5,y0:STOREY+.8,y1:STOREY+1.6}]:[])])];},'x',.06,1);
 const wd=D-rng;for(const s of one===2?[-1,1]:[wx])block(s*(W/2-wing/2),z0+rng+wd/2-.02,wing,wd+.04,h*.94,'wing'+s,l=>places(l,null,[{s:l.toward(s,.1),w:.36,y0:1.45,y1:1.9},...(wing>1.5?[{s:l.toward(-s,.05),w:.8,y0:.02,y1:1.95}]:[]),{s:l.front(s*(W/2-wing/2)),w:.4,y0:1.35,y1:1.9}]),'z',.12,s+4);
 // street wall between the wings
 const a=one===2||wx<0?-W/2+wing:-W/2,c=one===2||wx>0?W/2-wing:W/2,zf=D/2-.18,hw=h*.8,x0=clamp(dx,a+dw/2+.2,c-dw/2-.2),line=rect(c-a+.5,.34,(a+c)/2,zf),door:Opening={s:line.front(x0),w:dw,y0:0,y1:DOOR,deep:.34};let face!:WallAt;
 b.step(.2,()=>{face=wall(b,line,{...st,h:hw+(o.gate==='pylon'?.3:0),openings:[door],seed:3,thick:.34,capMat:t==='tile'?'b.tile':st.mat});});
 if(one===1)b.step(.2,()=>{const s=-wx,l=rect(.34,wd+.3,s*(W/2-.17),z0+rng+wd/2-.1);wall(b,l,{...st,h:hw,seed:5,thick:.34,capMat:t==='tile'?'b.tile':st.mat});});
 if(o.gate==='porch')b.step(.7,()=>gable(b,{...cover(t==='tile'?'tile':t==='reed'?'reed':'thatch',b),thick:.14,axis:'x',len:dw+1,span:.7,y:hw+.05,rise:.3,eave:.12,verge:.1,cx:x0,cz:zf-.02,ridge:t==='tile'?'tile':'roll',lift:o.curl??0}));
 if(o.gate==='pylon')b.step(.4,()=>{for(const s of [-1,1])b.m(st.mat).box(x0+s*(dw/2+.42),0,zf,.7,hw+.75,.5,{taper:.82});b.m(st.mat).box(x0,hw+.05,zf,dw+.3,.35,.4);});
 // the court: floor, posts of a gallery, pool or tree
 const cw=c-a,cd=wd-.35,cm=(a+c)/2,zm=z0+rng+cd/2;
 b.step(.8,()=>{b.m('b.earth').quad([a,.02,zm-cd/2-.1],[c,.02,zm-cd/2-.1],[c,.02,zf],[a,.02,zf],[0,1,0],.95);
  if(b.small&&o.colMat){const n=Math.max(2,Math.round(cw/1.3));for(let i=0;i<n;i++){const x=a+.25+(cw-.5)*(n===1?.5:i/(n-1));if(o.colMat==='b.timber')b.m('b.timber').log([x,0,z0+rng+.78],[x,h-.3,z0+rng+.78],.08,.07,b.n(6,4));else column(b,x,0,z0+rng+.78,h-.3,.13,o.colMat,o.colCap);}
   gable(b,{...(t==='tile'?cover('tile',b):cover(t==='thatch'?'thatch':'reed',b)),thick:.1,axis:'x',len:cw,span:.95,y:h-.2,rise:.28,eave:.08,verge:0,cx:cm,cz:z0+rng+.42,shed:true});}
  if(b.small&&o.pool){b.m('b.block').box(cm,0,zm+cd*.15,Math.min(1.2,cw*.6),.16,.8);b.m('water').quad([cm-.4,.17,zm+cd*.15-.28],[cm+.4,.17,zm+cd*.15-.28],[cm+.4,.17,zm+cd*.15+.28],[cm-.4,.17,zm+cd*.15+.28],[0,1,0]);}});
 doorPiece(b,face??((s,y)=>[line.at(s).x,y,line.at(s).z]),line,door,{leaf:S.hall?'double':'plank',frame:wk==='lime'?'paint':'timber',...o.door});
 b.entry={x:x0,z:D/2+.4,width:dw};
 return {a,c,cm,zm,cd,cw,W,D,h,hb,zb,rng,wing,zf,x0,one,wx,back,par,st};
}

// ------------------------------------------------------------------------------------------------ houses on stilts
export type StiltOpts={lift?:number;wall?:WallKind;roof?:RoofKind;pitch?:number;saddle?:number;lean?:number;axis?:'x'|'z';w?:number;d?:number;h?:number;deck?:number;ends?:'gable'|'hip';round?:boolean;horns?:boolean;paint?:boolean};
export function stilt(b:Build,S:Site,o:StiltOpts={}){
 const lift=(o.lift??.95)*b.one('lift',.9,1.1),axis=o.axis??'x',verge=.45,eave=.38,deck=o.deck??.85,ex=axis==='x'?verge+(o.lean??0):eave,ez=axis==='x'?eave:verge+(o.lean??0),run=lift*.55,front=Math.max(ez,deck*.6+run),W=(S.w-2*ex-.15)*(o.w??1),D=Math.min((S.d-ez-front-.15)*(o.d??1),S.d-ez-front-.15),cz=(ez-front)/2,h=(o.h??2.15)+(S.floors-1)*STOREY,y=lift+.12,wk=o.wall??'weave',line=rect(W,D,0,cz),dx=b.pick('side',[-1,1])*W*b.one('dx',.05,.22),door:Opening={s:line.front(dx),w:.85,y0:0,y1:1.95,deep:.2};
 const nx=Math.max(3,Math.round(W/1.35)+1),nz=Math.max(2,Math.round(D/1.5)+1);
 b.ground.raised=true;for(const x of [-1,1])for(const z of [-1,1])b.ground.piers.push({x:x*W/2*.96,z:cz+z*D/2*.96,r:.12});
 b.step(0,()=>{for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){if(b.far&&i%(nx-1)&&j%(nz-1))continue;const x=-W/2+.1+(W-.2)*i/(nx-1),z=cz-D/2+.1+(D-.2)*j/(nz-1);b.m('b.timber').log([x,0,z],[x+.03*wob(i,j,2),y,z],.1,.085,b.n(6,4),{cap:false});}});
 b.step(.15,()=>{b.m('b.plank').box(0,lift,cz+deck*.3,W+.2,.12,D+deck*.6+.1,{bottom:true});if(b.small)for(let i=0;i<b.n(5,2);i++){const x=-W/2+(W)*(i/(b.n(5,2)-1));b.m('b.timber').log([x,lift-.05,cz-D/2-.14],[x,lift-.05,cz+D/2+deck*.6+.12],.055,.055,b.n(5,4));}for(const s of [-1,1])if(b.small)b.m('b.timber').log([s*W/2,0,cz+D/2+deck*.55],[s*W/2,y+.9,cz+D/2+deck*.55],.07,.055,b.n(5,4));});
 let face:WallAt=(s,v,out=0)=>{const q=line.at(s);return [q.x+q.nx*out,y+v,q.z+q.nz*out];};const wins=places(line,door.s,[{s:line.toward(1,0),w:.6,y0:.95,y1:1.5},{s:line.toward(-1,0),w:.6,y0:.95,y1:1.5},{s:line.front(-dx*1.3),w:.6,y0:.95,y1:1.5},...Array.from({length:S.floors-1},(_,f)=>[-.28,.28].map(u=>({s:line.front(u*W),w:.6,y0:(f+1)*STOREY+.6,y1:(f+1)*STOREY+1.3}))).flat()]);
 b.step(.3,()=>{face=wall(b,line,{...stuff(wk),y0:y,h,openings:[door,...wins],...(o.paint?{bands:[{to:h*.5,mat:stuff(wk).mat},{to:h*.5+.16,mat:'b.paint'}]}:{})});if(b.small){for(let i=0;i<4;i++){const L=line.s[i+1]-line.s[i],k=b.n(Math.round(L/1.1),2);for(let j=0;j<k;j++){const s=line.s[i]+L*j/k+.002;if(Math.abs(s-door.s)<.45)continue;b.m('b.timber').log(face(s,-.05,.02),face(s,h,.02),.055,.05,b.n(5,4),{cap:false});}if(b.near)for(const v of [.04,h*.52])if(i!==seqOf(line,door.s)||v>2)b.m('b.timber').log(face(line.s[i],v,.03),face(line.s[i+1]-.01,v,.03),.035,.035,4,{cap:false});}}});
 const rk=cover(o.roof??'thatch',b),half=axis==='x'?D/2:W/2,L=axis==='x'?W:D,rise=half*(o.pitch??1.25)*b.one('pitch',.94,1.08);
 let ridge=y+h+rise;
 b.step(.55,()=>{const t=b.m('b.timber'),n=b.n(5,3,2),P=(a:number,v:number,l:number):V3=>axis==='x'?[l,v,cz+a]:[a,v,cz+l];for(let i=0;i<=n;i++){const l=-L/2+L*i/n;for(const s of [-1,1])t.log(P(s*(half+.2),y+h-.1,l),P(0,y+h+rise,l),.04,.04,b.n(5,4),{cap:false});}},.74);
 b.step(.72,()=>{if(o.ends==='hip'){const r=loft(b,{...rk,o:line,y:y+h,rise,cx:0,cz,axis,ridgeHalf:Math.max(.1,L/2-half*.55),eave,sag:.05,seed:b.one('roof')*9,holes:holes(b)});ridge=r.top;}
  else{const g=gable(b,{...rk,axis,len:L,span:2*half,y:y+h,rise,eave,verge,cx:0,cz,lift:o.saddle??0,lean:o.lean??0,sag:o.saddle?.1:.03,ridge:rk.ridge,seed:b.one('roof')*9,holes:holes(b)});ridge=g.ridge(0);for(const s of [-1,1])gableEnd(b,stuff(wk).mat,axis,(axis==='x'?0:cz)+s*((axis==='x'?W:D)/2-.01),y+h-.02,half,rise,s,{c:axis==='x'?cz:0,prof:g.prof,hole:true});
   if(o.horns&&b.small)for(const s of [-1,1]){const l=s*(g.L-.05)+s*(o.lean??0),yr=g.ridge(s*g.L);for(const k of [-1,1])b.m('b.trim').log(axis==='x'?[l-s*.1,yr-.45,cz+k*.35]:[k*.35,yr-.45,cz+l-s*.1],axis==='x'?[l+s*.12,yr+.75,cz-k*.32]:[-k*.32,yr+.75,cz+l+s*.12],.06,.03,b.n(5,4));}}});
 const zd=cz+D/2+deck*.6+.1,lx=dx+(dx>0?-.1:.1);b.step(.88,()=>{if(b.yes('notch',.4))notchedLog(b,[lx,0,zd+run],[lx,y+.05,zd]);else ladder(b,[lx,0,zd+run],[lx,y+.12,zd],.6);});
 if(b.near&&deck>.5)b.step(.9,()=>{const z=cz+D/2+deck*.55;for(const [p,q] of [[-W/2,lx-.4],[lx+.4,W/2]] as P2[])if(q-p>.4)for(const v of [.5,.86])b.m('b.timber').log([p,y+v,z],[q,y+v,z],.028,.028,4,{cap:false});});
 doorPiece(b,face,line,door,{leaf:'mat',frame:'timber',step:false});for(const p of wins)windowPiece(b,face,line,p,'frame');
 b.entry={x:lx,z:zd+run+.1,width:.85};
 return {line,face,W,D,cz,y,h,ridge,dx,lx,zd};
}

// ------------------------------------------------------------------------------------------------ camps, tents, pit houses
export type TentOpts={form:'cone'|'dome'|'ridge'|'bone'|'lean'|'crown';cover?:RoofKind;size?:number;poles?:number;hem?:'stones'|'bones'|'logs'|'none';paint?:boolean};
export function tent(b:Build,S:Site,o:TentOpts){
 const R0=Math.min(S.w,S.d)/2-.35,R=R0*(o.size??1)*b.one('size',.86,1),rk=cover(o.cover??'hide',b),dx=b.one('door',-.12,.12)*R,seed=b.one('seed')*9;
 const hem=(rx:number,rz:number,cz=0)=>{if(!b.small||o.hem==='none')return;b.step(.9,()=>{const n=b.n(16,8);for(let i=0;i<n;i++){const a=i/n*6.283;if(Math.abs(Math.cos(a)*rx-dx)<.6&&Math.sin(a)>0)continue;const x=Math.cos(a)*(rx+.05),z=cz+Math.sin(a)*(rz+.05);if(o.hem==='logs'){if(i%2)continue;b.m('b.timber').log([x-Math.sin(a)*.4,.08,z+Math.cos(a)*.4],[x+Math.sin(a)*.4,.08,z-Math.cos(a)*.4],.08,.07,b.n(5,4));}else if(o.hem==='bones')b.m('b.bone').lathe(x,0,z,[[.14,0],[.2,.16],[.13,.32],[0,.36]],b.n(6,4),{squash:.75,tone:.9+.15*wob(i,1,2)});else b.m('b.stone').lathe(x,0,z,[[.15,0],[.16,.1],[.08,.2],[0,.21]],b.n(5,4),{smooth:false,tone:.9+.2*wob(i,2,2)});}});};
 const mouth=(z:number,w=.85,h=1.75,lean=.35,bulge=0)=>{b.step(.8,()=>{const Z=(t:number)=>z+.03-lean*t+bulge*Math.sin(Math.PI*t),k=bulge?b.n(3,2,1):1;if(bulge)for(let i=0;i<k;i++){const a=i/k,c=(i+1)/k,hw=(t:number)=>w*(.5-.2*t);b.m('recess').quad([dx-hw(a),h*a,Z(a)],[dx+hw(a),h*a,Z(a)],[dx+hw(c),h*c,Z(c)],[dx-hw(c),h*c,Z(c)],[0,.2,1],.8);}else b.m('recess').quad([dx-w/2,0,z+.03],[dx+w/2,0,z+.03],[dx+w*.2,h,z-lean+.03],[dx-w*.2,h,z-lean+.03],[0,.2,1],.8);if(b.small){const f=b.m(rk.mat);f.tri([dx+w*.2,h,z-lean+.05],[dx+w/2,0,z+.05],[dx+w*.95,.04,z+.3],[0,.3,1],[0,.3,1],[0,.3,1],[0,h],[0,0],[w*.5,0],1.05);f.tri([dx+w*.2,h,z-lean+.04],[dx+w/2,0,z+.04],[dx+w*.95,.04,z+.29],[0,-.3,-1],[0,-.3,-1],[0,-.3,-1],[0,h],[0,0],[w*.5,0],.6);}});b.entry={x:dx,z:z+.35,width:.9};};
 if(o.form==='cone'||o.form==='crown'){
  const H=R*b.one('tall',1.45,1.7)+.6,n=b.n(14,9,7),line=round(R,R,n);floorPlan(b,line);
  b.step(.05,()=>{const c=o.poles??11;for(let i=0;i<b.n(c,6,4);i++){const a=(i+.4)/b.n(c,6,4)*6.283,x=Math.cos(a),z=Math.sin(a);b.m('b.timber').log([x*(R-.05),0,z*(R-.05)],[-x*.42,H*1.17+.15*wob(i,3,2),-z*.42],.05,.025,b.n(5,4),{tone:.95});}});
  b.step(.45,()=>{loft(b,{...rk,o:line,y:0,rise:H,eave:.0,cz:0,sag:.06,seed,rows:b.n(5,3,1),open:.1});if(o.paint&&b.small)loft(b,{...rk,mat:'b.paint',o:round(R*1.01,R*1.01,n),y:.0,rise:H*.012,eave:0,rows:1,open:.93});});
  if(b.near)b.step(.8,()=>{for(let i=0;i<5;i++){const k=.35+.42*i/5,z=R*(1-k);b.m('b.timber').log([dx-.07,H*k,z+.06],[dx+.07,H*k,z+.06],.012,.012,3);}});mouth(R*.97,.95,1.75,R*1.75/H);hem(R,R);
 }else if(o.form==='dome'){
  const Rx=R*1.04,Rz=R*.94,H=Math.max(2.15,R*1.02),line=round(Rx,Rz,b.n(16,10,7));floorPlan(b,line);
  b.step(.05,()=>{for(let i=0;i<b.n(7,4,3);i++){const a=i/b.n(7,4,3)*3.1416,k=b.n(8,5,4);for(let j=0;j<k;j++){const f=(t:number):V3=>{const u=Math.cos(t*3.1416)*.98,v=Math.sin(t*3.1416);return [Math.cos(a)*Rx*u,H*v*.97,Math.sin(a)*Rz*u];};b.m('b.timber').log(f(j/k),f((j+1)/k),.04,.04,4,{cap:false});}}},.55);
  b.step(.5,()=>{loft(b,{...rk,o:line,y:0,rise:H,eave:0,shape:t=>Math.sqrt(1-(1-t)**2),rows:b.n(6,4,3),seed,rough:rk.rough*1.6});
   if(b.near)for(let i=0;i<4;i++){const a=.4+i*.8,k=9;for(let j=0;j<k;j++){const f=(t:number):V3=>{const u=Math.cos(t*3.1416),v=Math.sin(t*3.1416);return [Math.cos(a)*Rx*u*1.02,H*v*1.01+rk.thick*.9,Math.sin(a)*Rz*u*1.02];};b.m('b.timber').log(f(j/k),f((j+1)/k),.022,.022,3,{cap:false,tone:.8});}}
   if(b.small)b.m('recess').lathe(0,H+rk.thick*.6,0,[[.2,.02],[0,.06]],6);});
  mouth(Rz+rk.thick*.55,.95,1.62,Rz*(1-Math.sqrt(1-(1.62/H)**2))*.92,Rz*.13);if(b.small)b.step(.8,()=>{for(const s of [-1,1])b.m('b.timber').log([dx+s*.52,0,Rz+.16],[dx+s*.34,1.72,Rz-.3+rk.thick*.5],.05,.045,b.n(5,4));b.m('b.timber').log([dx-.48,1.7,Rz-.28+rk.thick*.5],[dx+.48,1.72,Rz-.28+rk.thick*.5],.05,.05,b.n(5,4));});hem(Rx,Rz);
 }else if(o.form==='bone'){
  // jaws and long bones stacked in a ring, tusks over the door, hides on top
  const H=2.25,line=round(R,R,b.n(16,10,7));floorPlan(b,line);
  b.step(.05,()=>{wall(b,line,{mat:'b.bone',h:.95,batter:.14,rough:.08,bands:[],openings:[{s:line.front(dx),w:.95,y0:0,y1:.95,deep:.3}],seed});if(b.small)for(let j=0;j<b.n(3,2);j++){const n=b.n(13,8);for(let i=0;i<n;i++){const a=(i+j*.5)/n*6.283;const x=Math.cos(a)*(R+.02-j*.05),z=Math.sin(a)*(R+.02-j*.05);if(z>0&&Math.abs(x-dx)<.65)continue;b.m('b.bone').log([x-Math.sin(a)*.22,.14+j*.3,z+Math.cos(a)*.22],[x+Math.sin(a)*.2,.3+j*.3,z-Math.cos(a)*.2],.1,.06,b.n(5,4),{tone:.88+.2*wob(i,j,4),capTone:.7});}}});
  b.step(.5,()=>{loft(b,{...cover('hide',b),mat:'b.fur',o:round(R-.1,R-.1,b.n(14,9,7)),y:.8,rise:H-.6,eave:.12,shape:t=>Math.sqrt(1-(1-t)**2),rows:b.n(5,3,2),seed,rough:.09});});
  if(b.small)b.step(.8,()=>{for(const s of [-1,1]){let p:V3=[dx+s*.62,0,R+.12];for(let i=1;i<=6;i++){const t=i/6,q:V3=[dx+s*(.62+.18*Math.sin(t*3.1)-.62*t*t),2.05*Math.sin(t*1.45),R+.12-.35*t];b.m('b.bone').log(p,q,.085*(1-t*.7),.085*(1-(t+.12)*.7),b.n(6,4),{cap:false,tone:1.05});p=q;}}for(let i=0;i<b.n(5,2);i++){const a=2.6+i*1.1;b.m('b.bone').log([Math.cos(a)*R*.75,1.75,Math.sin(a)*R*.7],[Math.cos(a+.7)*R*.8,1.72,Math.sin(a+.7)*R*.75],.06,.05,5);}});mouth(R*1.05,.9,1.5,.42,.12);
 }else if(o.form==='crown'){void 0;}
 else if(o.form==='ridge'){
  const L=S.w-.9,D=(S.d-1)*b.one('d',.8,.95),H=b.one('h',2.3,2.6),line=rect(L,D);floorPlan(b,line);b.step(.05,()=>{for(const s of [-1,1]){for(const k of [-1,1])b.m('b.timber').log([s*(L/2-.1),0,k*D*.46],[s*(L/2-.16),H+.35,-k*.18],.055,.04,b.n(5,4));}b.m('b.timber').log([-L/2-.1,H+.02,0],[L/2+.1,H+.06,0],.06,.05,b.n(5,4));});
  b.step(.45,()=>{const g=gable(b,{...rk,axis:'x',len:L-.2,span:D,y:.05,rise:H-.08,eave:.02,verge:.08,lift:.06,sag:.05,seed});for(const s of [-1,1])gableEnd(b,rk.mat,'x',s*(L/2-.2),.03,D/2,H-.1,s,{prof:g.prof});});
  const z=D/2;b.step(.8,()=>{b.m('recess').quad([dx-.5,0,z+.05],[dx+.5,0,z+.05],[dx+.38,1.55,z-D/2*1.55/H+.1],[dx-.38,1.55,z-D/2*1.55/H+.1],[0,.3,1],.8);if(b.small){b.m(rk.mat).quad([dx-.5,1.52,z-D/2*1.5/H+.12],[dx+.5,1.52,z-D/2*1.5/H+.12],[dx+.55,1.72,z+.35],[dx-.55,1.72,z+.35],[0,1,0],1.05);b.m(rk.mat).quad([dx-.5,1.5,z-D/2*1.5/H+.12],[dx+.5,1.5,z-D/2*1.5/H+.12],[dx+.55,1.7,z+.35],[dx-.55,1.7,z+.35],[0,-1,0],.5);for(const s of [-1,1])b.m('b.timber').log([dx+s*.52,0,z+.38],[dx+s*.52,1.78,z+.33],.035,.03,b.n(5,4));}});b.entry={x:dx,z:z+.5,width:.95};hem(L/2,D/2);
 }else{ // lean-to: a wind screen open to the fire
  const L=S.w-1,H=2.1,z=.2;b.ground.piers.push({x:-L/2,z,r:.08},{x:L/2,z,r:.08});b.step(.05,()=>{for(const s of [-1,1])b.m('b.timber').log([s*L*.46,0,z],[s*L*.46,H+.15,z],.07,.055,b.n(6,4));b.m('b.timber').log([-L/2-.1,H,z],[L/2+.1,H+.05,z],.06,.05,b.n(5,4));for(let i=0;i<b.n(8,5,3);i++){const x=-L/2+.1+(L-.2)*i/(b.n(8,5,3)-1);b.m('b.timber').log([x,0,z-1.75],[x+.05*wob(i,1,2),H+.22,z+.12],.04,.03,b.n(5,4));}});
  b.step(.45,()=>{const n=b.n(5,3,1),P=(i:number,t:number,d:number):V3=>[-L/2-.05+(L+.1)*i/n,.02+(H+.0)*t+d,z-1.8+1.8*t+.05*wob(i*1.7,t*3,seed)];for(const [f,t] of [[1,1],[-1,.5]] as P2[])b.m(rk.mat).sheet(Array.from({length:4},(_,j)=>Array.from({length:n+1},(_,i)=>P(i,j/3,f>0?.08:.03))),{side:()=>[0,f,-f],smooth:true,uv:(i,j)=>[(L)*i/n,j*.9],tone:()=>t});for(const s of [-1,1])b.m(rk.mat).tri([s*(L/2+.05),0,z-1.8],[s*(L/2+.02),0,z-.3],[s*(L/2+.02),H*.85,z-.25],[s,0,0],[s,0,0],[s,0,0],[0,0],[1.5,0],[1.5,1.8],.9),b.m(rk.mat).tri([s*(L/2+.04),0,z-1.8],[s*(L/2+.01),0,z-.3],[s*(L/2+.01),H*.85,z-.25],[-s,0,0],[-s,0,0],[-s,0,0],[0,0],[1.5,0],[1.5,1.8],.5);});
  b.entry={x:0,z:z+1.3,width:1.4};
 }
 return {R,dx,rk};
}
/** Sunken house: the roof comes down to a low bank of earth, a few steps lead in. */
export type PitOpts={form?:'round'|'square'|'long';roof?:RoofKind;pitch?:number;bank?:string;apex?:'hole'|'ridge'};
export function pitHouse(b:Build,S:Site,o:PitOpts={}){
 const form=o.form??'square',rk=cover(o.roof??'thatch',b),porchD=1.15,W=(S.w-1.0)*b.one('w',.84,1),D=(form==='long'?S.d-1.9-porchD*.3:Math.min(W,S.d-1.1-porchD*.55)),cz=-(porchD*.34),dx=b.one('door',-.08,.08)*W,H=.42,line=form==='round'?round(W/2,D/2,b.n(16,10,7),0,cz):softRect(W,D,.5,b.n(3,2,1),0,cz),rise=Math.min(W,D)/2*(o.pitch??1.25),seed=b.one('roof')*9;
 floorPlan(b,line);
 b.step(.02,()=>wall(b,line,{mat:o.bank??'b.daub',h:H,batter:.35,rough:.06,seed,thick:.3}));
 b.step(.2,()=>{for(const s of [-1,1])b.m('b.timber').log([s*W*.2,0,cz],[s*W*.12,H+rise*.98,cz],.08,.07,b.n(6,4));const c=b.n(12,8,5);for(let i=0;i<c;i++){const a=(i+.5)/c*6.283;b.m('b.timber').log([Math.cos(a)*(W/2+.05),.2,cz+Math.sin(a)*(D/2+.05)],[form==='long'?Math.cos(a)*W*.25:0,H+rise,cz],.045,.035,b.n(5,4),{cap:false});}},.62);
 let top=0;b.step(.6,()=>{const r=loft(b,{...rk,o:line,y:H,rise,cx:0,cz,axis:'x',ridgeHalf:form==='round'?0:form==='long'?W/2-D/2*.7:.35,eave:.32,sag:.04,seed,ridge:rk.ridge,holes:holes(b)});top=r.top;if(b.small&&form==='round')b.m(rk.mat).lathe(0,top-.24,cz,[[.32,0],[.2,.2],[.05,.42]],b.n(8,5));if(b.small&&o.apex==='hole')b.m('recess').lathe(0,top-.05,cz,[[.25,.02],[0,.05]],6);});
 // the entrance passage stands out through the roof
 const zf=cz+D/2,pd=porchD+.25,py=1.98,pz=zf-.35+pd/2;b.step(.7,()=>{for(const s of [-1,1])b.m(rk.mat==='b.turf'?'b.turf':'b.daub').quad([dx+s*.62,0,zf-.9],[dx+s*.62,0,zf+porchD-.12],[dx+s*.6,py,zf+porchD-.12],[dx+s*.6,py,zf-.9],[s,0,0],.9);gable(b,{...rk,axis:'z',len:pd+.8,span:1.2,y:py,rise:.62,eave:.22,verge:.12,cx:dx,cz:pz-.4,ridge:'none',seed:seed+2});
  b.m('recess').quad([dx-.48,0,zf+porchD-.3],[dx+.48,0,zf+porchD-.3],[dx+.48,py-.02,zf+porchD-.3],[dx-.48,py-.02,zf+porchD-.3],[0,0,1],.75);gableEnd(b,'b.daub','z',zf+porchD-.16,py,.6,.6,1,{c:dx,tone:.8});if(b.small)for(const s of [-1,1])b.m('b.timber').log([dx+s*.55,0,zf+porchD-.12],[dx+s*.55,py+.02,zf+porchD-.12],.07,.06,b.n(6,4));});
 b.entry={x:dx,z:zf+porchD+.2,width:.95};
 return {line,cz,top,W,D,dx,zf:zf+porchD};
}
/** Felt over a lattice: straight wall, low domed roof, ring at the crown. */
export type FeltOpts={/** a small tent beside a great one: no ropes, fewer folds */plain?:boolean;ropes?:boolean;band?:boolean;size?:number;painted?:boolean};
export function yurt(b:Build,S:Site,o:FeltOpts={}){
 const R=(Math.min(S.w,S.d)/2-.3)*(o.size??1)*b.one('size',.93,1),h=2.0+(S.floors-1)*.5,rise=R*.5,line=round(R,R,o.plain?b.n(12,8,5):b.n(20,12,7)),dx=b.one('door',-.08,.08)*R,door:Opening={s:line.front(dx),w:.92,y0:0,y1:1.94,deep:.2};floorPlan(b,line);
 let face:WallAt=(s,y,out=0)=>{const q=line.at(s);return [q.x+q.nx*out,y,q.z+q.nz*out];};
 b.step(.05,()=>{const n=b.n(22,12,6);for(let i=0;i<n;i++){const s=line.len*i/n;for(const k of [-1,1])b.m('b.timber').log(face(s,0),face(s+k*.55,h),.02,.02,3,{cap:false});}},.45);
 b.step(.25,()=>{const n=b.n(16,8,5);for(let i=0;i<n;i++){const a=i/n*6.283;b.m('b.timber').log([Math.cos(a)*R,h,Math.sin(a)*R],[Math.cos(a)*.5,h+rise,Math.sin(a)*.5],.03,.03,4,{cap:false});}},.55);
 b.step(.4,()=>{face=wall(b,line,{...stuff('felt'),h,openings:[door],seed:2,under:.12,...(o.band?{bands:[{to:h-.34,mat:'b.felt'},{to:h-.1,mat:'b.cloth',out:.015}]}:{})});});
 b.step(.52,()=>{const r=loft(b,{...cover('felt',b),o:line,y:h,rise,eave:.14,sag:-.1,rows:b.n(o.plain?3:4,2,1),open:.2,seed:2});void r;if(b.small){b.m('b.timber').lathe(0,h+rise*.86,0,[[.56,0],[.56,.12],[.46,.14]],b.n(12,7));b.m('b.felt').lathe(0,h+rise*.93,0,[[.48,0],[.2,.13],[0,.15]],b.n(9,6),{from:.1,to:.75});b.m('recess').lathe(0,h+rise*.9,0,[[.47,0],[0,.03]],8);}});
 if(b.small&&!o.plain)b.step(.6,()=>{for(const y of b.near?[.55,1.35]:[1.2]){const c=b.n(16,8);for(let i=0;i<c;i++){const s0=line.len*i/c,s1=line.len*(i+1)/c;let e=Math.abs((s0+s1)/2-((door.s%line.len)+line.len)%line.len);e=Math.min(e,line.len-e);if(e<.72)continue;b.m('b.timber').bar(face(s0,y,.0),face(s1,y,.0),.035,.05,.8);}}
  if(b.near&&o.ropes!==false)for(let i=0;i<10;i++){const a=(i+.5)/10*6.283;b.m('b.pale').log([Math.cos(a)*(R+.13),h+.02,Math.sin(a)*(R+.13)],[Math.cos(a+.25)*.62,h+rise*.92,Math.sin(a+.25)*.62],.018,.018,3,{cap:false});}});
 doorPiece(b,face,line,door,{leaf:o.painted?'double':'mat',frame:o.painted?'paint':'timber',step:'b.plank'});b.entry={x:dx,z:R+.35,width:.95};return {R,h,rise,dx,face,line};
}
/** Tall drystone tower house: wall leaning in, small door, thatched cap within the wall head. */
export function tower(b:Build,S:Site,o:{wall?:WallKind;size?:number;h?:number;roof?:RoofKind|'flat';bat?:number;soft?:number;square?:boolean;socle?:string|false}={}){
 const R=(Math.min(S.w,S.d)/2-.15)*(o.size??.95),h=(o.h??4.6)+(S.floors-1)*1.6,wk=o.wall??'stone',line=o.square?softRect(R*1.85,R*1.8,.2,b.n(2,1,1)):round(R,R,b.n(18,11,8)),dx=b.one('door',-.15,.15)*R,door:Opening={s:line.front(dx),w:.85,y0:0,y1:1.95,deep:.55},bat=o.bat??.13;floorPlan(b,line);
 const wins=places(line,door.s,Array.from({length:4},(_,i)=>({s:door.s+line.len*(.02+.27*i),w:.3,y0:h*.55+(i%2)*.7,y1:h*.55+(i%2)*.7+.55})));let face!:WallAt;b.step(.05,()=>{face=wall(b,line,{...stuff(wk,o.socle),batter:bat,h,openings:[door,...wins],seed:b.one('seed')*9,parapet:.4,under:.05});});
 const r=R-bat*h-.35;b.step(.7,()=>{if(o.roof==='flat')earthRoof(b,r*1.8,r*1.8,h-.38,0,0,{beams:'b.timber',beamY:h-.6,face:R-bat*h});else loft(b,{...cover(o.roof??'thatch',b),o:round(r+.12,r+.12,b.n(14,9,6)),y:h-.3,rise:r*1.05,eave:.1,sag:.03,seed:3});});
 if(face)doorPiece(b,face,line,door,{frame:'stone',leaf:'plank'});b.entry={x:dx,z:R+.4,width:.9};return {R,h,line,face,dx};
}
export {awning,bench,ledge,mix,outline};
