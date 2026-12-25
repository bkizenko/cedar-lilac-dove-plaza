/** Roofs with real thickness: thatch, turf, plank, tile, felt, earth; gabled, hipped, round, saddle-backed and vaulted.
 *  Heights: `y` is the wall top. The underside meets the wall there, runs down over the eave and up to the ridge at y + rise. */
import {Build,add,clamp,mix,norm,sub,wob,type P2,type V3} from './shell';
import type {Outline} from './walls';

export type RoofStyle={mat:string;/** cut edge of the cover; default the same material */edge?:string;thick:number;/** overhang past the wall */eave:number;/** hollow (+) or bellied (-) slope, metres-ish */sag?:number;/** unevenness */rough?:number;seed?:number;/** worn holes 0..1 */holes?:number;/** rows of cover tiles */ribs?:number;ribMat?:string;/** visible courses of thatch or boards */courses?:number;frame?:string};
export type Ridge='none'|'roll'|'poles'|'board'|'tile'|'turf'|'spars';
export type GableOpts=RoofStyle&{axis:'x'|'z';len:number;span:number;y:number;rise:number;verge:number;cx?:number;cz?:number;ridge?:Ridge;ridgeMat?:string;/** ridge ends rise by this much (saddle back) or sink (old roof) */lift?:number;/** gable tips lean out by this much */lean?:number;/** own cross-section: height share lost at share t of the half span */shape?:(t:number)=>number;/** one slope only: a shed roof falling toward +a */shed?:boolean;hood?:number;/** open below: draw the whole underside */lined?:boolean};

const holeAt=(i:number,j:number,seed:number,p:number)=>p>0&&((Math.sin((i+1)*12.9+(j+1)*78.2+seed*3.7)*43758.5)%1+1)%1<p;
/** Pitched roof on a rectangle. Returns its section, for the gable walls below it. */
export function gable(b:Build,o:GableOpts){
 const cx=o.cx??0,cz=o.cz??0,hs=o.span/2,he=hs+o.eave,L=o.len/2+o.verge,W=(a:number,y:number,l:number):V3=>o.axis==='z'?[cx+a,y,cz+l]:[cx+l,y,cz+a],sg=o.sag??0,seed=o.seed??1,rough=b.far?0:o.rough??0;
 const tw=hs/he,shape=o.shape??((t:number)=>t+sg*Math.sin(Math.PI*clamp(t))),full=o.rise/shape(tw),lift=(l:number)=>(o.lift??0)*(Math.abs(l)/L)**2,tv=o.thick*Math.hypot(1,o.rise/hs)*.8;
 const base=(a:number,l:number)=>{const t=o.shed?(a+he)/(2*he):Math.abs(a)/he;return o.shed?o.y+o.rise-o.rise*clamp((a+hs)/(2*hs),-.4,1.4)+0*l:o.y+o.rise-full*shape(t)+lift(l)*(1-t);};
 const along=(l:number,a:number)=>l+(o.lean??0)*Math.sign(l)*(1-Math.abs(a)/he)*(Math.abs(l)/L)**4;
 const thickOne=o.mat.includes('thatch')||o.mat.includes('reed')||o.mat.includes('turf');
 const bow=o.shape?b.n(6,4,3):sg?b.n(4,3,2):thickOne?b.n(3,2,1):1,side=Array.from({length:bow+1},(_,i)=>i/bow),as=o.shed?[-he,...(b.near?[0]:[]),he]:[...side.slice(1).reverse().map(t=>-t*he),0,...side.slice(1).map(t=>t*he)];
 const nl=(o.lift||o.lean)?b.n(6,4,2):rough?b.n(Math.max(3,Math.round(L*1.4)),2,1):1,ls=Array.from({length:nl+1},(_,i)=>-L+2*L*i/nl),tuck=thickOne?Math.min(.1,o.thick*.4):.01;
 const topPt=(a:number,l:number,j:number):V3=>{const e=Math.abs(a)>he-1e-6?Math.sign(a)*(he-tuck):a,r=rough*wob(a*1.7,l*1.3,seed),crown=!o.shed&&a===0&&thickOne?-.03:0;return W(e,base(a,l)+tv+crown+r+0*j,along(l,a));};
 const dist=as.map((a,i)=>i?Math.hypot(a-as[i-1],base(a,0)-base(as[i-1],0)):0).map((_,i,d)=>d.slice(0,i+1).reduce((x,y)=>x+y,0)),tot=dist[dist.length-1];
 const cells=(i:number,j:number)=>!b.far&&holeAt(i,j,seed,o.holes??0)&&i>0&&i<nl-1;
 b.m(o.mat).sheet(as.map((a,j)=>ls.map(l=>topPt(a,l,j))),{side:(i,j)=>{const m=(as[j]+as[j+1])/2;return o.shed?[0,1,0]:o.axis==='z'?[Math.sign(m)*.8,1,0]:[0,1,Math.sign(m)*.8];},smooth:thickOne||!!o.shape||!!o.lift,uv:(i,j)=>[ls[i],o.shed?tot-dist[j]:Math.min(dist[j],tot-dist[j])],tone:(i,j)=>.96+.07*wob(ls[i],as[j],seed+2)-(o.shed?0:.1*(1-Math.abs(as[j])/he)*.6),skip:cells});
 if((o.holes??0)>0&&b.small){const dk=b.m('recess'),fr=b.m(o.frame??'b.timber');for(let j=0;j<as.length-1;j++)for(let i=0;i<nl;i++)if(cells(i,j)){const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([x,y])=>W(as[y],base(as[y],ls[x])-.05,along(ls[x],as[y])));dk.quad(q[0],q[1],q[2],q[3],[0,1,0],.8);for(const k of [.3,.72]){const u=mix(ls[i],ls[i+1],k);fr.log(W(as[j],base(as[j],u)+.05,u),W(as[j+1],base(as[j+1],u)+.05,u),.045,.04,4,{cap:false});}}}
 const edge=o.edge??o.mat,et=thickOne?.72:.8;
 // eaves, gable cuts and the shaded underside
 for(const s of o.shed?[1]:[-1,1]){const a=s*he,out:V3=o.axis==='z'?[s,-.1,0]:[0,-.1,s];b.m(edge).sheet([ls.map(l=>W(a,base(a,l),along(l,a))),ls.map(l=>topPt(a,l,0))],{side:()=>out,smooth:thickOne,uv:(i,j)=>[ls[i],j*o.thick],tone:(_,j)=>j?1:et});
  if(b.small){const h=s*hs;b.m(edge).sheet([ls.map(l=>W(a,base(a,l),along(l,a))),ls.map(l=>W(h,base(h,l)-.01,along(l,a)))],{side:()=>[0,-1,0],uv:(i,j)=>[ls[i],j*.4],tone:(_,j)=>j?.3:.5});}}
 for(const s of [-1,1]){const l=s*L,out:V3=o.axis==='z'?[0,0,s]:[s,0,0];b.m(edge).sheet([as.map(a=>W(a,base(a,l),along(l,a))),as.map((a,j)=>topPt(a,l,j))],{side:()=>out,uv:(i,j)=>[as[i],j*o.thick],tone:(_,j)=>j?1:et});
  if(b.small&&o.verge>.08)b.m(edge).sheet([as.map(a=>W(a,base(a,l),along(l,a))),as.map(a=>W(a,base(a,s*o.len/2)-.01,s*o.len/2))],{side:()=>[0,-1,0],uv:(i,j)=>[as[i],j*.4],tone:(_,j)=>j?.3:.5});}
 if(o.lined&&b.small)b.m(edge).sheet((o.shed?[-he,he]:[-he,0,he]).map(a=>[-L,L].map(l=>W(a,base(a,l)-.004,l))),{side:()=>[0,-1,0],uv:(i,j)=>[ls[i?nl:0],j*1.2],tone:()=>.42});
 const yr=(l:number)=>base(0,l)+tv,rm=o.ridgeMat??o.mat;
 if(o.ribs&&b.near&&!o.shed){const sh=b.m(o.ribMat??o.mat),n=Math.max(3,Math.round(2*L/o.ribs)),ab=as.filter(a=>a>=0);for(let i=0;i<=n;i++){const l=-L+.04+(2*L-.08)*i/n;for(const s of [-1,1])for(let k=0;k<ab.length-1;k++){const a0=s*ab[k],a1=s*ab[k+1],p=W(a0,base(a0,l)+tv,along(l,a0)),q=W(a1,base(a1,l)+tv,along(l,a1));rib(sh,p,q,.075,o.axis==='z'?[0,0,1]:[1,0,0]);}}}
 if(o.courses&&b.near&&!o.shed){const sh=b.m(o.mat);for(const s of [-1,1])for(let k=1;k<=o.courses;k++){const a=s*he*(k/(o.courses+.6)),q=(l:number,d:number,h:number)=>W(a+s*d,base(a+s*d,l)+tv+h,along(l,a));const out:V3=o.axis==='z'?[s,.2,0]:[0,.2,s];sh.quad(q(-L,.02,-.01),q(L,.02,-.01),q(L,-.06,.05),q(-L,-.06,.05),out,.68);sh.quad(q(-L,-.06,.05),q(L,-.06,.05),q(L,-.3,.0),q(-L,-.3,.0),[0,1,0],1.02);}}
 if(o.hood&&b.small&&!o.shed)for(const s of [-1,1]){const l0=s*L,l1=s*(L-o.hood),top=yr(l1)-.02,a=he*.42;const lo=(q:number)=>W(q,base(q,l0)+tv+.02,l0+s*.02),pk=W(0,top,l1);b.m(o.mat).tri(lo(-a),lo(a),pk,...(Array(3).fill(o.axis==='z'?[0,.8,s]:[s,.8,0]) as [V3,V3,V3]),[-a,0],[a,0],[0,o.hood],.95);}
 // ridge
 if(!o.shed&&o.ridge&&o.ridge!=='none'){
  if(o.ridge==='roll'||o.ridge==='turf'||o.ridge==='spars'){const r=o.ridge==='turf'?.2:.15,k=o.lift||o.lean?b.n(6,4,2):b.n(3,1,1),sh=b.m(o.ridge==='turf'?'b.turf':rm);for(let i=0;i<k;i++){const l0=-L+2*L*i/k,l1=-L+2*L*(i+1)/k,p=W(0,yr(l0)-r*.35,along(l0,0)),q=W(0,yr(l1)-r*.35,along(l1,0));sh.log(p,q,r*(1+.1*wob(i,2,seed)),r*(1+.1*wob(i+1,2,seed)),b.n(6,5,4),{cap:i===0||i===k-1,tone:.9});}}
  if((o.ridge==='poles'||o.ridge==='spars')&&b.small){const n=Math.max(3,Math.round(2*L/(o.ridge==='poles'?.8:1.1))),sh=b.m('b.timber');for(let i=0;i<=n;i++){const l=-L+.15+(2*L-.3)*i/n,y=yr(l),e=.42+.1*wob(i,1,seed);for(const s of [-1,1])sh.log(W(-s*e*.35,y+.2,along(l,0)+s*.03),W(s*e,y-e*(o.rise/hs)*.8+.06,along(l,0)+s*.03),.035,.04,4,{cap:b.near});}}
  if(o.ridge==='board'){b.m(rm).bar(W(0,yr(-L)-.03,along(-L,0)-.04),W(0,yr(L)-.03,along(L,0)+.04),.26,.09);}
  if(o.ridge==='tile'){const k=o.lift?b.n(5,3,2):1;for(let i=0;i<k;i++){const l0=-L+2*L*i/k,l1=-L+2*L*(i+1)/k;b.m(rm).log(W(0,yr(l0)+.01,along(l0,0)),W(0,yr(l1)+.01,along(l1,0)),.13,.13,b.n(6,4,4),{cap:b.near,tone:.95});}}
 }
 return {base,top:(a:number,l:number)=>base(a,l)+tv,ridge:yr,he,L,/** gable wall height above y at share t of the half span */prof:(t:number)=>Math.max(0,base(t*hs,0)-o.y-.02),W};
}
/** A raised half-round seam from p (high) to q (low). */
function rib(sh:ReturnType<Build['m']>,p:V3,q:V3,w:number,side:V3){const up:V3=[0,w*.95,0],a=add(p,side,w),b=add(p,side,-w),c=add(q,side,w),d=add(q,side,-w),t=add(p,up),u=add(q,up);sh.quad(a,c,u,t,add(side,[0,1,0]),1.04,[0,0],true);sh.quad(b,d,u,t,add([-side[0],-side[1],-side[2]],[0,1,0]),.92,[0,0],true);sh.tri(c,d,u,...(Array(3).fill(norm([q[0]-p[0],0,q[2]-p[2]])) as [V3,V3,V3]),[0,0],[w,0],[0,w],.8);}

export type LoftOpts=RoofStyle&{o:Outline;y:number;rise:number;/** half length of the ridge along the axis (0: a point) */ridgeHalf?:number;axis?:'x'|'z';cx?:number;cz?:number;/** eave corners curl up by this much */curl?:number;ridge?:Ridge;ridgeMat?:string;rows?:number;/** cut the point off at this share (smoke hole, crown) */open?:number;sharp?:boolean;shape?:(t:number)=>number;/** eave height may differ around the house */eaveY?:(x:number,z:number)=>number};
/** Roof over any outline, drawn up to a point or a ridge line: cones, hips, tent covers, felt crowns, curled tile hips. */
export function loft(b:Build,o:LoftOpts){
 const cx=o.cx??0,cz=o.cz??0,seed=o.seed??1,rough=b.far?0:o.rough??0,rh=o.ridgeHalf??0,axis=o.axis??'x',thickOne=!o.sharp,W=o.o;
 let base:P2[]=W.pts.map((p,i):P2=>[p[0]+W.out[i][0]*o.eave,p[1]+W.out[i][1]*o.eave]);
 const corner=base.map(()=>1);
 if(o.sharp&&(o.curl||rough)&&b.small){const nb:P2[]=[],nc:number[]=[];const k=o.curl?b.n(6,4,1):2;base.forEach((p,i)=>{const q=base[(i+1)%base.length];for(let j=0;j<k;j++){const t=j/k;nb.push([mix(p[0],q[0],t),mix(p[1],q[1],t)]);nc.push(Math.abs(t-.5)*2);}});base=nb;corner.length=0;corner.push(...nc);}
 const n=base.length,inner=(p:P2):P2=>axis==='x'?[clamp(p[0],cx-rh,cx+rh),cz]:[cx,clamp(p[1],cz-rh,cz+rh)],R=base.map(inner),D=base.map((p,i)=>Math.hypot(p[0]-R[i][0],p[1]-R[i][1])),dm=D.reduce((a,c)=>a+c,0)/n,te=o.eave/dm,sg=o.sag??0,f=o.shape??((t:number)=>t-sg*Math.sin(Math.PI*t)),k0=f(te),drop=o.rise*k0/(1-k0),top=o.open?1-o.open:1;
 const ly=(i:number)=>(o.curl??0)*Math.pow(corner[i],4)+(o.eaveY?.(base[i][0],base[i][1])??0),yAt=(t:number,i:number)=>o.y-drop+(o.rise+drop)*f(t)+ly(i)*(1-t)**2,tv=o.thick*Math.hypot(1,o.rise/(dm*(1-te)))*.8,m=o.rows??(o.shape?b.n(6,4,3):sg||rough?b.n(4,2,1):b.n(thickOne?3:1,1,1)),tuck=thickOne?Math.min(.1,o.thick*.4)/dm:.004;
 const P=(i:number,t:number,h:number):V3=>{const p=base[i],r=R[i],q=(o.curl??0)*.35*Math.pow(corner[i],4)*(1-t)**3/Math.max(.5,D[i]);return [mix(p[0],r[0],t-q),yAt(t,i)+h+(h&&t<.98?rough*wob(p[0]*1.6+t*3,p[1]*1.6,seed):0),mix(p[1],r[1],t-q)];};
 const arc=base.map((_,i)=>base.slice(0,i+1).reduce((a,p,j)=>j?a+Math.hypot(p[0]-base[j-1][0],p[1]-base[j-1][1]):0,0)),per=arc[n-1]+Math.hypot(base[0][0]-base[n-1][0],base[0][1]-base[n-1][1]),sl=Math.hypot(dm,o.rise+drop);
 const ts=Array.from({length:m+1},(_,j)=>j?top*j/m:tuck),ids=base.map((_,i)=>i),cells=(i:number,j:number)=>!b.far&&j<m-1&&holeAt(i,j,seed,o.holes??0);
 const faceOut=(i:number):V3=>{const p=base[i%n],q=base[(i+1)%n],x=(p[0]+q[0])/2,z=(p[1]+q[1])/2,r=inner([x,z]);return [x-r[0],dm*.8,z-r[1]];};
 b.m(o.mat).sheet(ts.map(t=>ids.map(i=>P(i,t,tv))),{closed:true,smooth:thickOne||!!o.curl&&false,side:i=>faceOut(i),uv:(i,j)=>[i===n?per:arc[i%n]+(i>=n?per:0),ts[j]*sl],tone:(i,j)=>.96+.07*wob(base[i%n][0]*1.2,ts[j]*4+base[i%n][1],seed+2)-.06*ts[j],skip:cells});
 if((o.holes??0)>0&&b.small){const dk=b.m('recess'),fr=b.m(o.frame??'b.timber');for(let j=0;j<m-1;j++)for(let i=0;i<n;i++)if(cells(i,j)){const i1=(i+1)%n;dk.quad(P(i,ts[j],-.04),P(i1,ts[j],-.04),P(i1,ts[j+1],-.04),P(i,ts[j+1],-.04),[0,1,0],.8);fr.log(mid(P(i,ts[j],.03),P(i1,ts[j],.03)),mid(P(i,ts[j+1],.03),P(i1,ts[j+1],.03)),.045,.04,4,{cap:false});}}
 const edge=o.edge??o.mat,out=(i:number):V3=>{const v=faceOut(i);return [v[0],-.15,v[2]];};
 b.m(edge).sheet([ids.map(i=>P(i,0,0)),ids.map(i=>P(i,tuck,tv))],{closed:true,smooth:thickOne,side:out,uv:(i,j)=>[i===n?per:arc[i%n],j*o.thick],tone:(_,j)=>j?1:.72});
 if(b.small&&o.eave>.1)b.m(edge).sheet([ids.map(i=>P(i,0,0)),ids.map(i=>P(i,te,-.01))],{closed:true,side:()=>[0,-1,0],uv:(i,j)=>[i===n?per:arc[i%n],j*.4],tone:(_,j)=>j?.3:.5});
 if(o.courses&&b.near&&thickOne){const sh=b.m(o.mat);for(let k=1;k<=o.courses;k++){const t=k/(o.courses+1.2),dt=.05/sl*sl/dm;sh.sheet([ids.map(i=>P(i,t-dt*.4,tv-.01)),ids.map(i=>P(i,t+dt,tv+.05)),ids.map(i=>P(i,t+dt*5,tv-.005))],{closed:true,side:i=>faceOut(i),smooth:false,uv:(i,j)=>[i===n?per:arc[i%n],t*sl+j*.12],tone:(_,j)=>j===0?.62:1.0});}}
 if(o.ribs&&b.near){const sh=b.m(o.ribMat??o.mat);for(let i=0;i<n;i++){const p=base[i],q=base[(i+1)%n],L=Math.hypot(q[0]-p[0],q[1]-p[1]),k=Math.max(1,Math.round(L/o.ribs));for(let j=0;j<k;j++){const u=(j+.5)/k,g=(t:number):V3=>{const A=P(i,t,tv),B=P((i+1)%n,t,tv);return mix3u(A,B,u);};
   // a tile row runs straight up its slope: walk toward the ridge without converging
   const dir:P2=[(q[0]-p[0])/L,(q[1]-p[1])/L],E=g(0),a=mid2(R[i],R[(i+1)%n]),toR:P2=[a[0]-E[0],a[1]-E[2]],nx=dir[1],nz=-dir[0],sgn=toR[0]*nx+toR[1]*nz>0?1:-1,In:P2=[nx*sgn,nz*sgn];let reach=1;for(let t=.1;t<=1.001;t+=.1){const d=Math.abs(toR[0]*In[0]+toR[1]*In[1])*t;if(hipShare([E[0]+In[0]*d,E[2]+In[1]*d],base,cx,cz,rh,axis)<t-.03){reach=t-.05;break;}}
   const st0=o.sag?2:1,run=Math.abs(toR[0]*In[0]+toR[1]*In[1])*reach,st=st0;let prev=E;for(let s=1;s<=st;s++){const t=reach*s/st,h=yAt(t,i);const c:V3=[E[0]+In[0]*run*s/st,h+tv,E[2]+In[1]*run*s/st];rib(sh,c,prev,.07,[dir[0],0,dir[1]]);prev=c;}}}}
 const yt=o.y+o.rise+tv,end=(s:number):V3=>axis==='x'?[cx+s*rh,yt,cz]:[cx,yt,cz+s*rh];
 if(rh>0&&o.ridge&&o.ridge!=='none'){const r=o.ridge==='turf'?.2:o.ridge==='tile'?.14:.15,up:V3=[0,-r*.3,0],ex:V3=axis==='x'?[.14,0,0]:[0,0,.14],curl=o.ridge==='tile'&&o.curl?.16:0;b.m(o.ridge==='turf'?'b.turf':o.ridgeMat??o.mat).log(add(add(end(-1),up),ex,-1),add(add(end(1),up),ex),r,r,b.n(6,5,4),{tone:.9});if(curl&&b.small)for(const s of [-1,1])b.m(o.ridgeMat??o.mat).log(add(end(s),ex,s*.6),add(add(end(s),ex,s*2.4),[0,.3,0]),.12,.05,5);
  if((o.ridge==='poles'||o.ridge==='spars')&&b.small){const k=Math.max(2,Math.round(2*rh/.8));for(let i=0;i<=k;i++){const c=mix3u(end(-1),end(1),i/k);for(const s of [-1,1]){const d=(a:number,y:number):V3=>axis==='x'?[c[0]+s*.03,c[1]+y,c[2]+a*s]:[c[0]+a*s,c[1]+y,c[2]+s*.03];b.m('b.timber').log(d(-.18,.2),d(.42,-.4*o.rise/dm+.02),.035,.04,4,{cap:b.near});}}}
  if(o.ridge==='tile'&&o.sharp&&b.small)for(let i=0;i<n;i++)if(corner[i]>.99&&W.pts.length===4){const lo=P(i,0,tv),hi=P(i,1,tv),a=mix3u(lo,hi,.5);a[1]=yAt(.5,i)+tv;b.m(o.ridgeMat??o.mat).log(add(lo,[0,.03,0]),add(a,[0,.03,0]),.08,.1,4,{cap:b.near});b.m(o.ridgeMat??o.mat).log(add(a,[0,.03,0]),add(hi,[0,.03,0]),.1,.1,4,{cap:false});}}
 return {top:yt,point:P,n,tv,te,drop,R:base};
}
const mid=(a:V3,b:V3):V3=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],mid2=(a:P2,b:P2):P2=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const mix3u=(a:V3,b:V3,t:number):V3=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
/** Share of the way to the ridge at a point of a hipped rectangle, by the nearest slope. */
function hipShare(p:P2,base:P2[],cx:number,cz:number,rh:number,axis:'x'|'z'){let hx=0,hz=0;for(const q of base){hx=Math.max(hx,Math.abs(q[0]-cx));hz=Math.max(hz,Math.abs(q[1]-cz));}
 const x=Math.abs(p[0]-cx),z=Math.abs(p[1]-cz);return axis==='x'?Math.min((hx-x)/Math.max(.01,hx-rh),(hz-z)/hz):Math.min((hz-z)/Math.max(.01,hz-rh),(hx-x)/hx);}

/** Flat earth roof behind a parapet, with the round beam ends that carry it. */
export function earthRoof(b:Build,w:number,d:number,y:number,cx:number,cz:number,o:{mat?:string;beams?:string;beamY?:number;seed?:number;face?:number;axis?:'x'|'z'}={}){
 const n=b.n(4,1,1),seed=o.seed??1,row=(j:number)=>Array.from({length:n+1},(_,i):V3=>[cx-w/2+w*i/n,y+(b.near&&i%n&&j%n?.05+.04*wob(i*2,j*2,seed):0),cz-d/2+d*j/n]);
 b.m(o.mat??'b.earth').sheet(Array.from({length:n+1},(_,j)=>row(j)),{side:()=>[0,1,0],smooth:true,uv:(i,j)=>[w*i/n,d*j/n],tone:(i,j)=>i%n&&j%n?1.05:.8});
 if(o.beams&&b.small){const f=o.face??d/2,k=Math.max(3,Math.round((o.axis==='x'?d:w)/(w>6?.95:.68))),by=o.beamY??y-.18;for(let i=0;i<k;i++){const t=(i+.5)/k-.5;if(o.axis==='x')for(const s of [-1,1])b.m(o.beams).log([cx+s*(w/2-.02),by,cz+t*d],[cx+s*(w/2+.24),by+.01*i%.03,cz+t*d],.06,.055,4,{cap:'end',capTone:1.3});else b.m(o.beams).log([cx+t*w,by,cz+f-.05],[cx+t*w,by,cz+f+.24+.05*wob(i,3,seed)],.06,.055,4,{cap:'end',capTone:1.3});}}
}
