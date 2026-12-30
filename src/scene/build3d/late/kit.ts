/** Building parts of the later ages: bodies with real fronts, roofs with thickness, chimneys, balconies, tanks, masts. Pure: helpers push Parts.
 *  Metres, Y up, entrance +Z, `y` is the bottom of a part. Distance levels: 2 = always, 1 = near and middle, 0 = near only.
 *  Fronts are panes (../panes.ts), so a whole storey of windows costs two triangles at every distance. */
import {beam,part,partBounds,partTriangles,type Bounds,type LodTier,type Part,type PartAnim,type Rng} from '../../buildingParts';
import type {CarvedMaterialId as M} from '../../carvedPalette';
import type {PaneFrame,PaneKind} from '../panes';
import {Shell,meshPart,type P2} from '../shell';
export type Mat=M;
export type Face='f'|'b'|'l'|'r';
type V=[number,number,number];
/** A front: window kind, wished bay width in metres (or a fixed count), rows (one a storey unless given). */
export type Front={k:PaneKind;bay?:number;n?:number;ny?:number;frame?:PaneFrame;m?:Mat;/** share of the wall's width it covers */ww?:number};
const YAW:Record<Face,number>={f:0,b:Math.PI,l:-Math.PI/2,r:Math.PI/2};
/** Panes stand this far in front of the wall: enough to win at a distance, too little to see. */
export const PROUD=.03;
/** What a building may cost at the middle and far distance, in triangles. Small parts are the first to stay behind; nothing may float. */
export const LATE_CAPS={mid:360,far:130} as const;
export function thin(parts:Part[],caps:{mid:number;far:number}=LATE_CAPS):Part[]{
 const out=parts.slice(),box=parts.map(partBounds),near=(a:Bounds,b:Bounds)=>a.minX<=b.maxX+.06&&a.maxX>=b.minX-.06&&a.minY<=b.maxY+.06&&a.maxY>=b.minY-.06&&a.minZ<=b.maxZ+.06&&a.maxZ>=b.minZ-.06,
 // same rule as floatingParts, with the boxes worked out once
 floats=(live:{i:number}[])=>{const todo:number[]=[],left=new Set<number>();live.forEach((q,j)=>box[q.i].minY<=.06?todo.push(j):left.add(j));while(todo.length&&left.size){const b=box[live[todo.pop()!].i];for(const j of left)if(near(box[live[j].i],b)){left.delete(j);todo.push(j);}}return [...left];},
 size=(p:Part)=>p.shape==='pane'?p.size[0]*p.size[1]:Math.max(p.size[0]*p.size[1],p.size[1]*p.size[2],p.size[0]*p.size[2]);
 for(const [tier,cap] of [[2,caps.far],[1,caps.mid]] as const){
  const at=()=>out.map((p,i)=>({p,i})).filter(q=>q.p.lod>=tier&&(q.p.onlyFrom??0)<=tier),drop=(i:number)=>{const p=out[i];out[i]=p.onlyFrom&&p.onlyFrom>=tier?{...p,lod:tier,onlyFrom:3 as LodTier}:{...p,lod:(tier-1) as LodTier};};
const keep=new Set<number>(out.flatMap((p,i)=>p.shape==='box'&&p.lod===2&&p.size[1]>=1.2&&Math.max(p.size[0],p.size[2])<=.24?[i]:[])); // posts that carry something
  for(let round=0;round<5;round++){
   const was=new Map<number,Part>();let n=at().reduce((s,q)=>s+partTriangles(q.p),0);
   if(n>cap)for(const {p,i} of at().filter(q=>!q.p.anim&&!keep.has(q.i)).sort((a,b)=>size(a.p)/partTriangles(a.p)-size(b.p)/partTriangles(b.p)||a.i-b.i)){if(n<=cap)break;if(p.size[1]>3.5&&p.shape!=='pane')continue;was.set(i,out[i]);drop(i);n-=partTriangles(p);}
   // Posts that carry the building are small but come first: bring back what stood under it before giving up what stands on it, then save elsewhere.
   const live=at(),f=floats(live),low=[...was].filter(([,p])=>p.pos[1]<=.35);
   if(low.length&&f.reduce((s,j)=>s+size(live[j].p),0)>.12*live.reduce((s,q)=>s+size(q.p),0)){for(const [i,p] of low){out[i]=p;keep.add(i);}continue;}
   if(!f.length&&n<=cap)break;if(!f.length&&!was.size)break;for(const j of f)drop(live[j].i);
  }
 }
 return out.filter(p=>(p.onlyFrom??0)<=2);
}
export class Kit{
 parts:Part[]=[];
 /** mouths of chimneys and stacks, for smoke: x, top, z, and how much */
 vents:{x:number;y:number;z:number;k:number;steam?:boolean}[]=[];
 /** the largest roof put on so far, for the far stand-in */
 top?:{wall:Mat;roof:Mat;eave:number;height:number;width:number;depth:number;turn?:boolean;form?:0|1|2};
 private crown(wall:Mat,roof:Mat,eave:number,height:number,width:number,depth:number,turn=false){if(!this.top||width*depth*(height+1)>this.top.width*this.top.depth*(this.top.height+1))this.top={wall,roof,eave,height,width,depth,turn,...(height-eave<.05?{form:2 as const}:{})};}
 readonly r:Rng;readonly frame:PaneFrame;
 constructor(r:Rng,frame:PaneFrame='white'){this.r=r;this.frame=frame;}
 rnd(a:number,b:number){return a+(b-a)*this.r();}
 pick<T>(a:readonly T[]):T{return a[Math.min(a.length-1,Math.floor(this.r()*a.length))];}
 chance(p:number){return this.r()<p;}
 box(m:Mat,w:number,h:number,d:number,x:number,y:number,z:number,lod:LodTier=2,rot?:V,taper?:[number,number]){const p=part('box',m,[w,h,d],[x,y,z],lod,rot);this.parts.push(taper?{...p,taper}:p);}
 cyl(m:Mat,dia:number,h:number,x:number,y:number,z:number,lod:LodTier=2,sides=8,top=dia,rot?:V){
  const p=(l:LodTier,n:number)=>part('cylinder',m,[dia,h,top],[x,y,z],l,rot,n);
  if(lod===0||sides<=6)this.parts.push(p(lod,sides));else this.parts.push(p(0,sides),{...p(lod,Math.max(5,Math.round(sides*.6))),onlyFrom:1}); // rounder near the camera only
 }
 shape(s:Part['shape'],m:Mat,w:number,h:number,d:number,x:number,y:number,z:number,lod:LodTier=2,rot?:V,sides?:number){this.parts.push(part(s,m,[w,h,d],[x,y,z],lod,rot,sides));}
 beam(m:Mat,a:V,b:V,t=.1,lod:LodTier=1){this.parts.push(beam(m,a,b,t,lod));}
 post(m:Mat,x:number,z:number,y:number,h:number,t=.14,lod:LodTier=1){this.box(m,t,h,t,x,y,z,lod);}
 /** One front on a wall plane whose outward normal is the face; (x,z) is the middle of that wall plane. */
 pane(f:Front,face:Face,w:number,h:number,x:number,y:number,z:number,wall:Mat,lod:LodTier=2,floors=1){
  const pw=w*(f.ww??1),nx=f.n??Math.max(1,Math.round(pw/(f.bay??1.4))),a=YAW[face];
  this.parts.push({...part('pane',f.m??wall,[pw,h,0],[x+Math.sin(a)*PROUD,y,z+Math.cos(a)*PROUD],lod,[0,a,0]),pane:{kind:f.k,nx,ny:f.ny??floors,frame:f.frame??this.frame}});
 }
 /** A solid block with fronts on the faces named. `floors` rows of windows. */
 body(m:Mat,w:number,h:number,d:number,x:number,y:number,z:number,fronts:Partial<Record<Face|'all'|'sides',Front|null>>={},floors=1,lod:LodTier=2){
  this.box(m,w,h,d,x,y,z,lod);
  for(const face of ['f','b','l','r'] as Face[]){const f=fronts[face]!==undefined?fronts[face]:(face==='l'||face==='r')&&fronts.sides!==undefined?fronts.sides:fronts.all;if(!f)continue;
   const side=face==='l'||face==='r',X=x+(face==='r'?w/2:face==='l'?-w/2:0),Z=z+(face==='f'?d/2:face==='b'?-d/2:0);this.pane(f,face,side?d:w,h,X,y,Z,m,lod,floors);}
 }
 /** Flat square of any front kind lying or leaning: solar roofs, glass roofs. Tilt 0 = lying flat, facing up; positive lifts the back edge. */
 sheet(f:Front,w:number,l:number,x:number,y:number,z:number,tilt:number,yaw:number,m:Mat,lod:LodTier=2,ny=1){
  const nx=f.n??Math.max(1,Math.round(w/(f.bay??1.4)));
  // local +Z normal turned up: rotate about X by tilt-90 degrees; the pane's foot is its lower (front) edge
  this.parts.push({...part('pane',m,[w,l,0],[x,y,z],lod,[tilt-Math.PI/2,yaw,0]),pane:{kind:f.k,nx,ny:f.ny??ny,frame:f.frame??this.frame}});
 }
 /** Turned smooth shape from a profile of [radius, height], bottom to top. `at` turns it into a leaf-soft clump or a glass dome alike. */
 lathe(m:Mat,prof:P2[],x:number,y:number,z:number,sides=10,lod:LodTier=2,squash=1){
  const put=(l:LodTier,n:number,from:LodTier|undefined,pr:P2[])=>{const s=new Shell();s.lathe(x,0,z,pr,n,{squash});const {onlyFrom:_,...p}=meshPart(m,s,l);void _;this.parts.push({...p,pos:[p.pos[0],p.pos[1]+y,p.pos[2]],...(from!==undefined?{onlyFrom:from}:{})});};
  if(lod===0){put(0,sides,undefined,prof);return;}
  // further away: fewer sides, and profile points that hardly bend the outline left out
  const few=prof.length<5?prof:prof.filter((_,i)=>i===0||i===prof.length-1||i%2===0);put(0,sides,undefined,prof);put(lod,Math.max(5,Math.round(sides*.6)),1,few);
 }
 // ---------------------------------------------------------------- roofs. (x,z) middle, y = eave
 /** Gable roof with real thickness: a wall triangle under two slabs. axis = direction of the ridge. */
 gable(roof:Mat,wall:Mat,w:number,d:number,x:number,y:number,z:number,axis:'x'|'z',rise:number,over=.25,lod:LodTier=2,th=.13,ends=over){
  this.crown(wall,roof,y,y+rise,w+.3,d+.3,axis==='z');
  const span=axis==='x'?d:w,len=axis==='x'?w:d,rot:V|undefined=axis==='x'?[0,Math.PI/2,0]:undefined;
  this.parts.push(part('prism',wall,[span,rise,len],[x,y,z],lod,rot));
  const half=span/2,a=Math.atan2(rise,half),L=(half+over)/Math.cos(a),cut=over*Math.tan(a);
  for(const s of [-1,1]){// slab: width L along the slope, its lower edge at the eave
   const mx=s*(half+over)/2,my=y+(rise-cut)/2-.02,roll=-s*a;
   const p:V=axis==='z'?[x+mx,my,z]:[x,my,z-mx];
   this.parts.push(part('box',roof,[L,th,len+2*ends],p,Math.min(lod,1) as LodTier,axis==='z'?[0,0,roll]:[0,Math.PI/2,roll]));
   if(lod===2){const n=this.parts.length,yaw=axis==='x'?(s<0?0:Math.PI):s*Math.PI/2,e=half+over;this.sheet({k:'plain',n:1},len+2*ends,L,axis==='z'?x+s*e:x,y-cut+.03,axis==='z'?z:z-s*e,a,yaw,roof);this.parts[n]={...this.parts[n],onlyFrom:2};}}
  const rl=len+2*ends-.04;this.box(roof,axis==='x'?rl:.2,.12,axis==='x'?.2:rl,x,y+rise+th*.55,z,1);
  return y+rise;
 }
 hip(roof:Mat,w:number,d:number,x:number,y:number,z:number,rise:number,over=.3,inset?:number,lod:LodTier=2,edge:Mat=roof){
  this.crown('plaster',roof,y,y+rise*.9,w+.3,d+.3,w<=d);
  const W=w+2*over,D=d+2*over,turn=W>D,span=turn?D:W,len=turn?W:D,i=Math.min(len/2,inset??span/2);
  this.box(edge,W,.12,D,x,y-.02,z,1);
  this.parts.push({...part('hip',roof,[span,rise,len],[x,y+.05,z],lod,turn?[0,Math.PI/2,0]:undefined),inset:i});return y+rise;
 }
 /** Two pitches, shallow at the eave and steep above: the flared roofs of the east. Horns lift the corners. */
 flare(roof:Mat,edge:Mat,w:number,d:number,x:number,y:number,z:number,rise:number,over=.55,horns=true,lod:LodTier=2){
  this.crown('plaster',roof,y,y+rise*.9,w+.3,d+.3,w<=d);
  const W=w+2*over,D=d+2*over,k=.70,low=rise*.32;
  this.box(edge,W-.1,.1,D-.1,x,y-.06,z,1);this.box(roof,W,low,D,x,y+.02,z,lod,undefined,[k,k]);
  const w2=W*k,d2=D*k,turn=w2>d2;this.parts.push({...part('hip',roof,[turn?d2:w2,rise-low,turn?w2:d2],[x,y+low,z],lod,turn?[0,Math.PI/2,0]:undefined),inset:Math.min(w2,d2)*.32});
  const rl=Math.max(.3,Math.abs(w2-d2)+Math.min(w2,d2)*.36);this.box(edge,turn?rl:.16,.2,turn?.16:rl,x,y+rise-.06,z,1);
  if(horns)for(const sx of [-1,1])for(const sz of [-1,1])this.beam(edge,[x+sx*w2*.5,y+low+.02,z+sz*d2*.5],[x+sx*W*.5,y+.24,z+sz*D*.5],.12,0);
  return y+rise;
 }
 /** Flat roof: coping band, darker floor, and near the camera a real parapet. */
 flat(cope:Mat,floor:Mat,w:number,d:number,x:number,y:number,z:number,h=.4,out=.06,lod:LodTier=2){
  this.crown('plaster',floor,y+h*.5,y+h*.5,w,d);
  this.box(cope,w+2*out,h*.5,d+2*out,x,y,z,lod);this.box(floor,w-.35,.03,d-.35,x,y+h*.5,z,lod);
  for(const s of [-1,1]){this.box(cope,w+2*out,h*.55,.16,x,y+h*.48,z+s*(d/2+out-.08),1);this.box(cope,.16,h*.55,d+2*out-.32,x+s*(w/2+out-.08),y+h*.48,z,1);}
  return y+h*.5;
 }
 mansard(roof:Mat,top:Mat,w:number,d:number,x:number,y:number,z:number,h:number,k=.78,over=.12,lod:LodTier=2){
  this.crown('plaster',roof,y,y+h,w,d);
  this.box(top,w+2*over+.1,.12,d+2*over+.1,x,y-.02,z,1);this.box(roof,w+2*over,h,d+2*over,x,y+.06,z,lod,undefined,[k,k]);
  this.box(top,(w+2*over)*k-.05,.1,(d+2*over)*k-.05,x,y+h+.05,z,lod);return y+h+.1;
 }
 /** Round vault, axis along x or z; a drum lying half inside the walls. */
 vault(roof:Mat,w:number,d:number,x:number,y:number,z:number,axis:'x'|'z',flatness=0,lod:LodTier=2,sides=10,over=.12){
  this.crown('plaster',roof,y,y+(axis==='x'?d:w)*.4,w,d);
  const span=(axis==='x'?d:w)+2*over,len=(axis==='x'?w:d)+2*over,R=span/2,k=Math.max(.2,Math.min(1-flatness,y/R*.97)),n0=this.parts.length;
  this.cyl(roof,span,len,axis==='z'?x:x-len/2,y,axis==='z'?z-len/2:z,lod,sides,span,axis==='z'?[Math.PI/2,0,0]:[Math.PI/2,Math.PI/2,0]);
  for(let i=n0;i<this.parts.length;i++)this.parts[i]={...this.parts[i],oval:k}; // a low vault is an oval drum; its lower half stays inside the walls
  return y+R*k;
 }
 /** Half a ball on y; k stretches its height. `point` > 0 draws it to a tip. */
 dome(m:Mat,dia:number,x:number,y:number,z:number,k=1,lod:LodTier=2,point=0,sides=12){const R=dia/2,h=R*k,n=4,p:P2[]=[];for(let i=0;i<=n;i++){const a=i/n*Math.PI/2;p.push([Math.max(i===n?0:.02,R*Math.cos(a)*(1+point*.5*Math.sin(2*a))),h*Math.sin(a)*(1+point*(i/n)*(i/n))]);}this.lathe(m,p,x,y,z,sides,lod);return y+h*(1+point);}
 /** Saw-tooth roof: glass to the shaded side. */
 saw(roof:Mat,wall:Mat,w:number,d:number,x:number,y:number,z:number,n:number,h:number,lod:LodTier=2){
  this.crown(wall,roof,y,y+h,w,d);
  const t=w/n;for(let i=0;i<n;i++){const cx=x-w/2+t*(i+.5);this.shape('wedge',roof,d,h,t,cx,y,z,lod,[0,Math.PI/2,0]);
   this.pane({k:'glassWall',bay:.7,frame:'black'},'l',d*.94,h*.8,cx-t/2,y+h*.08,z,wall,lod);}
  return y+h;
 }
 // ---------------------------------------------------------------- things on buildings
 chimney(m:Mat,x:number,z:number,y0:number,y1:number,w=.5,pots=1,cap:Mat='stoneDark',d=w){
  this.box(m,w,y1-y0,d,x,y0,z,2);this.box(cap,w+.14,.12,d+.14,x,y1-.04,z,1);
  for(let i=0;i<pots;i++)this.cyl('tile',.17,.3,x+(pots>1?(i-(pots-1)/2)*.26:0),y1+.06,z,0,6,.13);
  this.vents.push({x,y:y1+.3,z,k:.4});
 }
 /** Works chimney: tapering, banded, with a darker mouth. */
 stack(m:Mat,x:number,z:number,y0:number,h:number,dia=.9,sides=9,band:Mat='stoneDark',steam=false,k=1){
  this.cyl(m,dia,h,x,y0,z,2,sides,dia*.66);this.cyl(band,dia*.8,.2,x,y0+h-.34,z,1,sides);this.cyl('recess',dia*.5,.03,x,y0+h,z,1,sides);
  this.box(band,dia*1.35,Math.min(1.1,h*.1),dia*1.35,x,y0,z,1);this.vents.push({x,y:y0+h,z,k,...(steam?{steam}:{})});
 }
 balcony(m:Mat,rail:Mat,w:number,x:number,y:number,z:number,out=.55,lod:LodTier=1,solid=false){
  this.box(m,w,.1,out,x,y,z+out/2,lod);
  if(solid)this.box(rail,w,.7,.07,x,y+.08,z+out-.04,lod);
  else{this.box(rail,w,.06,.05,x,y+.8,z+out-.03,lod);const n=Math.max(3,Math.round(w/.28));for(let i=0;i<=n;i++)this.box(rail,.03,.75,.03,x-w/2+.02+(w-.04)*i/n,y+.08,z+out-.03,0);}
  for(const s of [-1,1]){this.box(rail,.05,solid?.7:.06,out,x+s*(w/2-.03),y+(solid?.08:.8),z+out/2,solid?1:0);}
 }
 door(m:Mat,surround:Mat,x:number,z:number,w=.95,h=2,step=true,y=0){
  this.box(surround,w+.3,h+.18,.08,x,y,z+.03,1);this.box(m,w,h,.1,x,y,z+.05,1);this.box('recess',.05,h-.1,.105,x,y+.05,z+.055,0);
  if(step)this.box('stoneDark',w+.5,.12,.4,x,y,z+.2,0);
 }
 awning(m:Mat,w:number,x:number,y:number,z:number,out=.8,lod:LodTier=1){this.shape('wedge',m,w,.35,out,x,y,z+out/2,lod);}
 plant(x:number,z:number,y:number,s=.6,m:Mat='foliage',lod:LodTier=1){const R=s/2;this.lathe(m,[[R*.62,0],[R,s*.38],[R*.74,s*.7],[0,s*.86]],x,y,z,6,lod);}
 tree(x:number,z:number,y:number,h=2.2,lod:LodTier=1){this.cyl('trunk',.14,h*.5,x,y,z,lod,5,.09);const R=h*.28;this.lathe('foliage',[[R*.45,0],[R,h*.2],[R*.86,h*.4],[R*.4,h*.55],[0,h*.6]],x,y+h*.36,z,7,lod);}
 /** Row of things along x. */
 row(n:number,x0:number,x1:number,f:(x:number,i:number)=>void){for(let i=0;i<n;i++)f(n===1?(x0+x1)/2:x0+(x1-x0)*i/(n-1),i);}
 tank(m:Mat,dia:number,h:number,x:number,y:number,z:number,lod:LodTier=2,sides=10,cap:'cone'|'dome'|'flat'='cone'){
  this.cyl(m,dia,h,x,y,z,lod,sides);if(cap==='cone')this.shape('cone',m,dia+.06,dia*.22,dia+.06,x,y+h,z,lod,undefined,sides);else if(cap==='dome')this.dome(m,dia,x,y+h-.02,z,.5,lod,0,sides);
 }
 lamp(x:number,z:number,h=2.6,m:Mat='iron'){this.cyl(m,.1,h+.26,x,0,z,1,5,.07);this.box('fire',.2,.26,.2,x,h,z,1);this.box(m,.28,.07,.28,x,h+.26,z,0);}
 /** Lattice mast: four legs that close in, with braces. */
 mast(m:Mat,x:number,z:number,y0:number,h:number,w0:number,w1:number,levels=4,lod:LodTier=2){
  for(const sx of [-1,1])for(const sz of [-1,1])this.beam(m,[x+sx*w0/2,y0,z+sz*w0/2],[x+sx*w1/2,y0+h,z+sz*w1/2],Math.max(.06,w0*.07),lod);
  for(let i=1;i<=levels;i++){const t=i/levels,w=w0+(w1-w0)*t,y=y0+h*t,u=(i-1)/levels,v=w0+(w1-w0)*u,yy=y0+h*u;
   for(const s of [-1,1]){this.box(m,w,.06,.06,x,y-.06,z+s*w/2,1);this.box(m,.06,.06,w,x+s*w/2,y-.06,z,1);this.beam(m,[x-s*v/2,yy,z+s*v/2],[x+s*w/2,y,z+s*w/2],.045,1);this.beam(m,[x+s*v/2,yy,z-s*v/2],[x+s*w/2,y,z+s*w/2],.045,0);}}
 }
 rotor(from:number,anim:PartAnim){for(let i=from;i<this.parts.length;i++)this.parts[i]={...this.parts[i],anim};}
}
