import * as THREE from 'three';
import {mergeParts,rngFrom,type V3} from './painterTrees';
/** Painterly crops: denser, bent plants with a baked base-to-tip light gradient (the instance colour carries the growth-stage hue), so a
 * field reads as rows of living plants that go from pale seedlings through lush green to gold stubble. Pure geometry + pure colour. */
export type PainterCrop='grain'|'pulses'|'tubers';
export type CropState={planted:number;tended:number;ripened:boolean;remaining:number};
const col=(hex:string)=>new THREE.Color(hex);
const STAGES:Record<PainterCrop,{sprout:THREE.Color;young:THREE.Color;lush:THREE.Color;late:THREE.Color;ripe:THREE.Color;stubble:THREE.Color}>={
 grain:{sprout:col('#9bb872'),young:col('#7a9a56'),lush:col('#6a8a4a'),late:col('#a0a65a'),ripe:col('#cdb06a'),stubble:col('#b8a27a')},
 pulses:{sprout:col('#97b57c'),young:col('#6f9658'),lush:col('#5d8450'),late:col('#8a9a58'),ripe:col('#b8a96a'),stubble:col('#a09070')},
 tubers:{sprout:col('#8fb078'),young:col('#628f58'),lush:col('#527a4c'),late:col('#6f8a50'),ripe:col('#968a56'),stubble:col('#85755a')},
};
/** Hue of one plant. jitter in [0,1) is a stable per-plant value so neighbouring plants differ a little (painted, not stamped). */
export function painterCropColor(kind:PainterCrop,state:CropState|undefined,growth:number,jitter:number,out=new THREE.Color()){
 const S=STAGES[kind];
 if(state?.ripened&&state.remaining<=0)out.copy(S.stubble);
 else if(state?.ripened)out.copy(S.ripe);
 else if(growth<.3)out.copy(S.sprout).lerp(S.young,growth/.3);
 else if(growth<.75)out.copy(S.young).lerp(S.lush,(growth-.3)/.45);
 else out.copy(S.lush).lerp(S.late,Math.min(1,(growth-.75)/.25)*.8);
 const hsl={h:0,s:0,l:0};out.getHSL(hsl);out.setHSL(hsl.h+(jitter-.5)*.035,hsl.s*(.92+jitter*.14),hsl.l*(.9+((jitter*7.3)%1)*.2));
 return out;
}
/** Plant scale: seedlings are small tufts, mature plants fill their row. */
export function painterCropScale(growth:number){const g=Math.max(.04,Math.min(1,growth));return {xz:.5+.5*Math.sqrt(g),y:Math.max(.03,g)};}
/** Metres of row covered by one crop instance (the renderer stretches it to the real plant spacing so rows run on without gaps). */
export const PAINTER_CROP_SEGMENT:Record<PainterCrop,number>={grain:.82,pulses:1.15,tubers:1.3};
/** A thin bending ribbon (the building block of stalks, leaves and tufts). Lean direction is `yaw` (radians in the xz plane); `bend` is the
 * horizontal reach of the tip as a fraction of `len`; c0 and c1 are the linear base and tip colours. */
export function blade(base:V3,yaw:number,len:number,w:number,bend:number,c0:V3,c1:V3,segs=2){
 const dx=Math.cos(yaw),dz=Math.sin(yaw),px=-dz,pz=dx,pos:number[]=[],col:number[]=[],idx:number[]=[];
 for(let i=0;i<=segs;i++){
  const t=i/segs,r=t*t*bend*len,y=base[1]+len*(t-.25*Math.min(1.5,bend)*t*t),ww=w*(1-.88*t)*.5,c=[c0[0]+(c1[0]-c0[0])*t,c0[1]+(c1[1]-c0[1])*t,c0[2]+(c1[2]-c0[2])*t];
  pos.push(base[0]+dx*r-px*ww,y,base[2]+dz*r-pz*ww,base[0]+dx*r+px*ww,y,base[2]+dz*r+pz*ww);col.push(...c,...c);
 }
 for(let i=0;i<segs;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
/** Curved stems and leaves have the same six vertices. Branches attach to the actual
 * joint, and the narrow base of a leaf opens into a broad blade before tapering. */
function shoot(a:V3,b:V3,c:V3,yaw:number,width:number,base:V3,tip:V3,leaf=false){
 const pos:number[]=[],colour:number[]=[],px=-Math.sin(yaw)*width*.5,pz=Math.cos(yaw)*width*.5;
 for(const [i,[x,y,z]] of [a,b,c].entries()){
  const w=leaf?[.12,1,.05][i]:[1,.76,.54][i];
  pos.push(x-px*w,y,z-pz*w,x+px*w,y,z+pz*w);
  for(let j=0;j<2;j++)for(let k=0;k<3;k++)colour.push(base[k]+(tip[k]-base[k])*i*.5);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
 g.setIndex([0,1,2,1,3,2,2,3,4,3,5,4]);g.computeVertexNormals();return g;
}
function reach([x,y,z]:V3,yaw:number,run:number,rise:number):V3{return [x+Math.cos(yaw)*run,y+rise,z+Math.sin(yaw)*run];}
/** Six faces around a slightly bowed seed head. The first vertex is the tip of its stem. */
function ear(root:V3,yaw:number,h:number,r:number,tilt:number,colour:V3){
 const middle=reach(root,yaw,tilt*.38,h*.45),end=reach(root,yaw,tilt,h);
 const pos=[...root],col:number[]=[],idx:number[]=[];
 for(let i=0;i<3;i++){
  pos.push(...reach(middle,yaw+i*Math.PI*2/3,r,0));
  const u=i+1,v=(i+1)%3+1;idx.push(0,u,v,4,v,u);
 }
 pos.push(...end);
 for(const k of [.72,1.08,.98,1.12,1.34])col.push(colour[0]*k,colour[1]*k,colour[2]*k);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
/** One instanced stretch of row, shaded from the base to sunlit tips. Interleave
 * ear-bearing wheat with shorter tillers, bushy pulses or spreading tuber leaves. */
export function painterCropGeometry(kind:PainterCrop,detail:'full'|'low'='full'){
 const rnd=rngFrom(kind.length*131+kind.charCodeAt(0)),parts:THREE.BufferGeometry[]=[],len=PAINTER_CROP_SEGMENT[kind];
 const tone=(k:number,t=0):V3=>[k*(1+t),k,k*(1-t)];
 const leaf=(root:V3,yaw:number,run:number,rise:number,w:number,k:number)=>{
  const mid=reach(root,yaw,run*.48,rise*.7+run*.25),tip=reach(root,yaw+.12,run,rise);
  parts.push(shoot(root,mid,tip,yaw,w,tone(.65*k),tone(1.28*k,.045),true));
 };
 if(kind==='grain'){
  const stems=detail==='low'?4:14;
  for(let i=0;i<stems;i++){
   const root:V3=[((i+.1+.8*rnd())/stems-.5)*len,0,(rnd()+rnd()-1)*.16],yaw=rnd()*Math.PI*2;
   const bearing=i%4!==0,h=(bearing?.62:.39)+rnd()*.26,lean=.025+rnd()*.11,k=.87+rnd()*.28;
   const joint=reach(root,yaw,.22*lean,.48*h),tip=reach(root,yaw,lean,h);
   parts.push(shoot(root,joint,tip,yaw,.016,tone(.55*k),tone(1.13*k)));
   if(detail==='full'||bearing)leaf(joint,yaw+1.6+rnd()*2.8,.14+rnd()*.12,.035+rnd()*.16,.032+rnd()*.018,k);
   if(bearing)parts.push(ear(tip,yaw,.12+rnd()*.065,.022+rnd()*.01,lean*.44,tone(1.17*k,.125)));
  }
 }else if(kind==='pulses'){
  const stalks=detail==='low'?3:5;
  for(let i=0;i<stalks;i++){
   const root:V3=[-len/2+.1+i*(len-.2)/(stalks-1)+(rnd()-.5)*.08,0,(rnd()-.5)*.12];
   for(let j=0;j<(detail==='low'?1:2);j++){
    const yaw=rnd()*Math.PI+j*Math.PI,h=.25+rnd()*.15,k=.88+rnd()*.24;
    const joint=reach(root,yaw,.045,h*.54),tip=reach(root,yaw,.11,h);
    parts.push(shoot(root,joint,tip,yaw,.023,tone(.55*k),tone(k)));
    leaf(joint,yaw+1.8,.18,.04+rnd()*.09,.119,k);
    if(detail==='full')leaf(tip,yaw-1.2,.16,.014+rnd()*.08,.106,k);
    if(j===0)parts.push(ear(tip,yaw,-.135,.028,.07,tone(1.18,.075)));
   }
  }
 }else{
  const roots=detail==='low'?3:4,leaves=detail==='low'?3:6;
  for(let i=0;i<roots;i++){
   const root:V3=[-len/2+.15+i*(len-.3)/(roots-1)+(rnd()-.5)*.08,0,(rnd()-.5)*.08];
   for(let j=0;j<leaves;j++)leaf(root,j*Math.PI*2/leaves+rnd()*.5,.17+rnd()*.14,.08+rnd()*.16,.12+rnd()*.064,.84+rnd()*.32);
  }
 }
 return mergeParts(parts);
}
/** A clump of broadleaved weeds with a few small flowers; colours are real (linear), the instance colour only dims them by season. */
export function painterWeedGeometry(){
 const rnd=rngFrom(977),parts:THREE.BufferGeometry[]=[],G=['#5f7d3a','#6d8a3e','#4f6f35','#7a8f45'].map(h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b] as V3;}),F=['#e8e0a8','#e0c040','#c88494'].map(h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b] as V3;});
 for(let j=0;j<9;j++){const a=j/9*6.283+rnd()*.5,g=G[Math.floor(rnd()*G.length)],k=.8+rnd()*.35;parts.push(blade([Math.cos(a)*.04,0,Math.sin(a)*.04],a,.2+rnd()*.28,.1+rnd()*.05,.6+rnd()*.4,[g[0]*k*.7,g[1]*k*.7,g[2]*k*.7],[g[0]*k*1.1,g[1]*k*1.1,g[2]*k*1.1],1));}
 const fc=F[Math.floor(rnd()*F.length)];
 for(let j=0;j<3;j++){const a=rnd()*6.283,r=rnd()*.12,o=new THREE.OctahedronGeometry(.026,0);o.translate(Math.cos(a)*r,.3+rnd()*.14,Math.sin(a)*r);const p=o.attributes.position,c=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){c[i*3]=fc[0];c[i*3+1]=fc[1];c[i*3+2]=fc[2];}o.setAttribute('color',new THREE.BufferAttribute(c,3));o.computeVertexNormals();parts.push(o);}
 return mergeParts(parts);
}
