import * as THREE from 'three';
/** The ground a new field will take, drawn as one calm sheet laid on the land: sampled every metre or so, lifted a hand's breadth, one outline round the whole of
 *  it. Ground that will not be planted is simply not part of the sheet. Red is only for a field that cannot be laid at all. Render only. */
export type DrapePiece={x:number;z:number;w:number;d:number;/** 0 poor .. 1 best */green?:number};
export const FIELD_DRAPE={lift:.14,step:1.05,rim:.34,rimLift:.2,maximumVertices:60000,poor:'#c9c27a',rich:'#93b766',no:'#d9705c',rimOk:'#f4ecc4',rimNo:'#ffd9cf'} as const;
type Height=(x:number,z:number)=>number;
const R=FIELD_DRAPE,near=(a:number,b:number)=>Math.abs(a-b)<.02;
/** Sheet and outline as plain triangles (pure; also what the tests read). `greens` runs along the sheet's vertices. */
export function drapeGeometry(pieces:readonly DrapePiece[],height:Height,step:number=R.step){
 let area=0;for(const p of pieces)area+=p.w*p.d;
 const s=Math.max(step,Math.sqrt(area/(R.maximumVertices/8))),sheet:number[]=[],index:number[]=[],greens:number[]=[],rim:number[]=[];
 const covered=(x:number,z:number)=>pieces.some(p=>Math.abs(x-p.x)<p.w/2&&Math.abs(z-p.z)<p.d/2);
 // one shade per place, blended across neighbours, so plots never read as separate tiles
 const mean=pieces.reduce((n,p)=>n+(p.green??.6)*p.w*p.d,0)/Math.max(1e-6,area),at=new Map<string,{n:number;sum:number}>(),corner=(x:number,z:number)=>`${x.toFixed(1)},${z.toFixed(1)}`;
 for(const p of pieces)for(const sx of [-1,1])for(const sz of [-1,1]){const k=corner(p.x+sx*p.w/2,p.z+sz*p.d/2),v=at.get(k)??{n:0,sum:0};v.n++;v.sum+=p.green??mean;at.set(k,v);}
 const shade=(p:DrapePiece,sx:number,sz:number)=>{const v=at.get(corner(p.x+sx*p.w/2,p.z+sz*p.d/2))!;return v.sum/v.n;};
 for(const p of pieces){
  const nx=Math.max(1,Math.ceil(p.w/s)),nz=Math.max(1,Math.ceil(p.d/s)),base=sheet.length/3,a=shade(p,-1,-1),b=shade(p,1,-1),c=shade(p,-1,1),d=shade(p,1,1);
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=j/nz,x=p.x+(u-.5)*p.w,z=p.z+(v-.5)*p.d;sheet.push(x,height(x,z)+R.lift,z);greens.push((a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v);}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const q=base+j*(nx+1)+i;index.push(q,q+nx+1,q+1,q+1,q+nx+1,q+nx+2);}
  // outline: only where the sheet ends, never between two plots of it
  const edge=(x0:number,z0:number,x1:number,z1:number,ox:number,oz:number)=>{
   const len=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.ceil(len/s));
   for(let k=0;k<n;k++){const t0=k/n,t1=(k+1)/n,ax=x0+(x1-x0)*t0,az=z0+(z1-z0)*t0,bx=x0+(x1-x0)*t1,bz=z0+(z1-z0)*t1;if(covered((ax+bx)/2+ox*.15,(az+bz)/2+oz*.15))continue;
    const w=R.rim,p0=[ax,az],p1=[bx,bz],p2=[ax-ox*w,az-oz*w],p3=[bx-ox*w,bz-oz*w];for(const [x,z] of [p0,p2,p1,p1,p2,p3])rim.push(x,height(x,z)+R.rimLift,z);}
  };
  const x0=p.x-p.w/2,x1=p.x+p.w/2,z0=p.z-p.d/2,z1=p.z+p.d/2;edge(x0,z0,x1,z0,0,-1);edge(x0,z1,x1,z1,0,1);edge(x0,z0,x0,z1,-1,0);edge(x1,z0,x1,z1,1,0);
 }
 return{sheet,index,greens,rim};
}
/** Rows of equal cells become long strips: fewer triangles, and no seam between cells. */
export function stripsOf(cells:readonly DrapePiece[]):DrapePiece[]{
 const rows=new Map<string,DrapePiece[]>();for(const c of cells){const k=c.z.toFixed(2);rows.set(k,[...(rows.get(k)??[]),c]);}
 const out:DrapePiece[]=[];
 for(const row of rows.values()){row.sort((a,b)=>a.x-b.x);let run:DrapePiece|null=null,n=0;
  for(const c of row){if(run&&near(run.x+run.w/2,c.x-c.w/2)&&n<4){const w:number=run.w+c.w;run={x:run.x-run.w/2+w/2,z:c.z,w,d:c.d,green:((run.green??.6)*n+(c.green??.6))/(n+1)};n++;out[out.length-1]=run;}else{run={...c};n=1;out.push(run);}}}
 return out;
}
export class FieldDrape{
 private readonly sheet:THREE.Mesh;private readonly rim:THREE.Mesh;private readonly scene:THREE.Scene;private key='';
 constructor(scene:THREE.Scene){
  this.scene=scene;const mk=(opacity:number,order:number,vertexColors:boolean)=>{const m=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({transparent:true,opacity,depthWrite:false,vertexColors,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));m.frustumCulled=false;m.renderOrder=order;m.visible=false;m.raycast=()=>{};scene.add(m);return m;};
  this.sheet=mk(.5,18,true);this.rim=mk(.95,19,false);
 }
 get visible(){return this.sheet.visible;}
 set(pieces:readonly DrapePiece[],ok:boolean,height:Height){
  if(!pieces.length){this.sheet.visible=this.rim.visible=false;this.key='';return;}
  this.sheet.visible=this.rim.visible=true;
  const key=`${ok}|${pieces.length}|${pieces.map(p=>`${p.x.toFixed(1)},${p.z.toFixed(1)},${p.w.toFixed(1)},${p.d.toFixed(1)}`).join(';')}`;if(key===this.key)return;this.key=key;
  const g=drapeGeometry(pieces,height),poor=new THREE.Color(R.poor),rich=new THREE.Color(R.rich),no=new THREE.Color(R.no),c=new THREE.Color(),colours=new Float32Array(g.sheet.length);
  g.greens.forEach((v,i)=>{(ok?c.copy(poor).lerp(rich,Math.max(0,Math.min(1,v))):c.copy(no)).toArray(colours,i*3);});
  const put=(m:THREE.Mesh,pos:number[],index?:number[],col?:Float32Array)=>{m.geometry.dispose();const b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));if(col)b.setAttribute('color',new THREE.BufferAttribute(col,3));if(index)b.setIndex(index);m.geometry=b;};
  put(this.sheet,g.sheet,g.index,colours);put(this.rim,g.rim);(this.rim.material as THREE.MeshBasicMaterial).color.set(ok?R.rimOk:R.rimNo);
 }
 dispose(){for(const m of [this.sheet,this.rim]){this.scene.remove(m);m.geometry.dispose();(m.material as THREE.Material).dispose();}}
}
