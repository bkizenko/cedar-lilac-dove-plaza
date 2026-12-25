/** CROPS IN PLAIN CUT SHAPES, of one make with the block people and cut trees: for each crop its shoots, its full leaf, its ripeness and what the harvest leaves.
 *  One model is a stretch of row along x. Colours are shares of the field's own colour (painterCrops.ts), so every field keeps its tint. Pure geometry. */
import * as THREE from 'three';
import {rngFrom} from './painterTrees';
import {PAINTER_CROP_SEGMENT,type PainterCrop} from './painterCrops';

export type CropStage='shoot'|'leaf'|'ripe'|'stubble';
export const CROP_STAGES:readonly CropStage[]=['shoot','leaf','ripe','stubble'];
type V=[number,number,number];
class Cut{
 pos:number[]=[];col:number[]=[];idx:number[]=[];
 v(p:V,c:V){this.pos.push(p[0],Math.max(0,p[1]),p[2]);this.col.push(...c);return this.pos.length/3-1;}
 geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.col,3));g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;}
 /** Three-sided stalk or thick blade through points, pointed unless `blunt`. */
 blade(pts:V[],w:number,c0:V,c1:V,blunt=false,turn=0){
  const n=pts.length;let prev:number[]=[];for(let i=0;i<n;i++){const t=i/(n-1),k=mix(c0,c1,t);if(i===n-1&&!blunt){const e=this.v(pts[i],k);for(let s=0;s<3;s++)this.idx.push(prev[s],e,prev[(s+1)%3]);return;}
   const r=w*(blunt?1:i?1-.45*t:.7),ring=[0,1,2].map(s=>{const a=turn+s*2.0944;return this.v([pts[i][0]+Math.cos(a)*r,pts[i][1],pts[i][2]+Math.sin(a)*r],k);});
   if(i)for(let s=0;s<3;s++){const q=(s+1)%3;this.idx.push(prev[s],ring[s],prev[q],prev[q],ring[s],ring[q]);}prev=ring;}
  if(blunt)this.idx.push(prev[0],prev[2],prev[1]);
 }
 /** Four-sided double point: an ear, a pod, a root. */
 gem(a:V,b:V,r:number,c:V,fat=.45,turn=0){
  const m:V=[a[0]+(b[0]-a[0])*fat,a[1]+(b[1]-a[1])*fat,a[2]+(b[2]-a[2])*fat],d:V=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)||1,u:V=[d[0]/l,d[1]/l,d[2]/l];let s:V=Math.abs(u[1])>.9?[1,0,0]:[-u[2],0,u[0]];const k=s[0]*u[0]+s[1]*u[1]+s[2]*u[2];s=[s[0]-k*u[0],s[1]-k*u[1],s[2]-k*u[2]];const sl=Math.hypot(...s)||1;s=[s[0]/sl,s[1]/sl,s[2]/sl];const t:V=[u[1]*s[2]-u[2]*s[1],u[2]*s[0]-u[0]*s[2],u[0]*s[1]-u[1]*s[0]];
  const A=this.v(a,mul(c,.8)),B=this.v(b,mul(c,1.1)),R=[0,1,2,3].map(i=>{const x=Math.cos(turn+i*Math.PI/2)*r,y=Math.sin(turn+i*Math.PI/2)*r;return this.v([m[0]+s[0]*x+t[0]*y,m[1]+s[1]*x+t[1]*y,m[2]+s[2]*x+t[2]*y],c);});for(let i=0;i<4;i++){const j=(i+1)%4;this.idx.push(A,R[j],R[i],B,R[i],R[j]);}
 }
 /** A bush or clod: twenty faces, pushed in and out, flat below. */
 lump(c:V,r:V,k:V,rnd:()=>number){const g=new THREE.IcosahedronGeometry(1,0),p=g.attributes.position,at=new Map<string,number>();for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),key=`${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;let j=at.get(key);if(j===undefined){const d=.84+.32*rnd();j=this.v([c[0]+x*r[0]*d,Math.max(0,c[1]+y*r[1]*d*(y<0?.7:1)),c[2]+z*r[2]*d],mul(k,.74+.3*(y*.5+.5)));at.set(key,j);}this.idx.push(j);}g.dispose();}
 /** Broad leaf with a fold: from the root out and over. */
 leaf(root:V,yaw:number,run:number,rise:number,w:number,c:V,droop=.35){const cx=Math.cos(yaw),cz=Math.sin(yaw),at=(t:number,s:number,y:number):V=>[root[0]+cx*run*t-cz*s,root[1]+y,root[2]+cz*run*t+cx*s],a=this.v(root,mul(c,.62)),m=this.v(at(.52,0,rise*.86),mul(c,.9)),l=this.v(at(.5,w*.5,rise),c),r=this.v(at(.5,-w*.5,rise),mul(c,1.05)),e=this.v(at(1,0,rise*(1-droop)),mul(c,1.12));this.idx.push(a,l,m,a,m,r,l,e,m,m,e,r);}
}
const mul=(c:V,k:number):V=>[c[0]*k,c[1]*k,c[2]*k],mix=(a:V,b:V,t:number):V=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
export function cropCutGeometry(kind:PainterCrop,stage:CropStage,detail:'full'|'low'='full'):THREE.BufferGeometry{
 const g=new Cut(),r=rngFrom(kind.length*131+stage.length*977+7),len=PAINTER_CROP_SEGMENT[kind],low=detail==='low',X=(i:number,n:number)=>((i+.5+(r()-.5)*.5)/n-.5)*len,lean=(b:V,h:number,yaw:number,out:number):V[]=>[b,[b[0]+Math.cos(yaw)*out*.35,h*.55,b[2]+Math.sin(yaw)*out*.35],[b[0]+Math.cos(yaw)*out,h,b[2]+Math.sin(yaw)*out]];
 if(kind==='grain'){
  if(stage==='shoot'){const n=low?4:9;for(let i=0;i<n;i++){const b:V=[X(i,n),0,(r()-.5)*.14],a=r()*6.28;g.blade([b,[b[0]+Math.cos(a)*.05,.24+r()*.14,b[2]+Math.sin(a)*.05]],low?.055:.038,[.62,.62,.6],[1.2,1.2,1.05]);}}
  else if(stage==='leaf'){const n=low?4:10;for(let i=0;i<n;i++){const b:V=[X(i,n),0,(r()-.5)*.24],h=.55+r()*.3;g.blade(lean(b,h,r()*6.28,.1+r()*.16),low?.075:.042,[.5,.55,.5],[1.22,1.2,1.0],false,r()*3);}}
  else if(stage==='ripe'){const n=low?4:10;for(let i=0;i<n;i++){const b:V=[X(i,n),0,(r()-.5)*.26],h=.62+r()*.24,a=r()*6.28,p=lean(b,h,a,.06+r()*.08);if(!low)g.blade(p,.02,[.62,.6,.5],[1,.98,.86],true,r()*3);else g.blade([b,p[2]],.05,[.62,.6,.5],[1,.98,.86]);const t=p[2],L=.19+r()*.07;g.gem([t[0],t[1]-.02,t[2]],[t[0]+Math.cos(a)*L*.5,t[1]+L*.86,t[2]+Math.sin(a)*L*.5],low?.06:.042,[1.22,1.12,.82],.4,r()*3);}
   if(!low)for(let i=0;i<4;i++){const b:V=[X(i,4),0,(r()-.5)*.2];g.blade(lean(b,.42+r()*.12,r()*6.28,.2),.032,[.55,.55,.45],[1,1,.8]);}}
  else{const n=low?4:11;for(let i=0;i<n;i++){const b:V=[X(i,n),0,(r()-.5)*.22];g.blade([b,[b[0]+(r()-.5)*.03,.09+r()*.07,b[2]+(r()-.5)*.03]],low?.034:.02,[.66,.62,.52],[1.2,1.16,.98],true,r()*3);}if(!low)g.gem([-len*.3,.03,.1],[len*.02,.04,-.06],.035,[1.1,1.04,.86]);}
 }else if(kind==='pulses'){
  if(stage==='shoot'){const n=low?2:4;for(let i=0;i<n;i++){const b:V=[X(i,n),.02,(r()-.5)*.1],a=r()*3;for(const s of [0,Math.PI])g.leaf(b,a+s,.19,.16+r()*.05,.14,[1.1,1.15,1]);}}
  else if(stage==='stubble'){const n=low?3:6;for(let i=0;i<n;i++){const b:V=[X(i,n),0,(r()-.5)*.14];g.blade(lean(b,.1+r()*.1,r()*6.28,.08),.018,[.55,.5,.45],[.95,.9,.8]);}g.lump([len*.18,.03,.02],[.16,.05,.12],[.85,.8,.7],r);}
  else{const n=low?2:3;for(let i=0;i<n;i++){const c:V=[X(i,n),.2,(r()-.5)*.08],s=low?.27:.21+r()*.05;g.lump(c,[s,.24+r()*.05,s*.92],[1,1.05,.95],r);
    if(!low){for(let k=0;k<3;k++)g.leaf([c[0],.26,c[2]],r()*6.28,.26+r()*.06,.12+r()*.1,.13,[1.15,1.2,1.02]);if(stage==='ripe')for(let k=0;k<4;k++){const a=k*1.57+r(),x=c[0]+Math.cos(a)*s*.98,z=c[2]+Math.sin(a)*s*.95,y=.24+r()*.1;g.gem([x,y,z],[x+Math.cos(a)*.03,y-.17,z+Math.sin(a)*.03],.026,[1.45,1.35,.95],.5);}
     else if(i!==1)g.gem([c[0]+.05,.42,c[2]],[c[0]+.07,.5,c[2]+.02],.03,[1.9,1.6,2.1],.5);}
    else if(stage==='ripe')g.gem([c[0]+s,.3,c[2]],[c[0]+s,.1,c[2]],.05,[1.45,1.35,.95]);}}
 }else{
  if(stage==='stubble'){const n=low?2:4;for(let i=0;i<n;i++)g.lump([X(i,n),.03,(r()-.5)*.12],[.15+r()*.06,.07,.14],[.72,.64,.55],r);if(!low)g.gem([-.1,.06,.1],[.08,.07,.16],.05,[1.5,1.05,.72]);}
  else{const n=low?2:3,m=stage==='shoot'?(low?3:4):low?5:7,run=stage==='shoot'?.18:.3,rise=stage==='shoot'?.14:stage==='ripe'?.2:.3;for(let i=0;i<n;i++){const b:V=[X(i,n),.03,(r()-.5)*.08],o=r()*6;if(stage!=='shoot'&&!low)g.lump([b[0],.0,b[2]],[.2,.06,.18],[.62,.54,.46],r);
    for(let k=0;k<m;k++)g.leaf(b,o+k/m*6.28+(r()-.5)*.35,run*(.8+.4*r()),rise*(.65+.6*r()),run*.62,[.98+.2*r(),1.05+.15*r(),.95],stage==='ripe'?.95:.35);
    if(stage==='leaf'&&!low)g.leaf(b,o+.4,.1,.38,.16,[1.15,1.2,1],.1);if(stage==='ripe'&&!low)g.gem([b[0]+.08,.02,b[2]+.12],[b[0]+.2,.05,b[2]+.16],.055,[1.55,1.1,.78]);}}
 }
 return g.geo();
}
/** Height and width of a stage's model for a field's growth 0..1. */
export function cropCutScale(stage:CropStage,growth:number,planted:number){const p=Math.max(0,Math.min(1,planted));if(stage==='shoot')return {y:.5+.5*p,xz:.7+.3*p};if(stage==='leaf'){const t=Math.max(0,Math.min(1,(growth-.36)/.6));return {y:.5+.5*t,xz:.72+.28*t};}return {y:1,xz:1};}

/** Which crops are drawn: 'rows' (the owner's present look, default) or 'cut' (this file). `?crops=cut`, or localStorage `hearthwild:crop-set`. Render-only. */
export type CropSet='rows'|'cut';
export const DEFAULT_CROP_SET:CropSet='rows';
export function loadCropSet():CropSet{
 const ok=(v:unknown):v is CropSet=>v==='rows'||v==='cut';
 try{const q=typeof location==='undefined'?null:new URLSearchParams(location.search).get('crops');if(ok(q))return q;}catch{/* fall through */}
 try{const v=typeof localStorage==='undefined'?null:localStorage.getItem('hearthwild:crop-set');if(ok(v))return v;}catch{/* fall through */}
 return DEFAULT_CROP_SET;
}
