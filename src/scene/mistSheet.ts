import * as THREE from 'three';
/** The mist that lies over the world: thin over ground seen before, opaque over ground nobody has seen.
 *
 * It followed the ground at full terrain density everywhere, so a Vast map paid for a million triangles of mist over land nobody had been to. Now only the parts near
 * explored land are drawn that finely; the rest, where nothing lies under the opaque mist, uses every fourth vertex. Fine and coarse parts share all vertices along
 * their common edges, so there is never a gap between them, and a part turns fine well before its mist can lift. Render-only; never picked. */
export const MIST_RULES={/** parts per side */parts:16,/** coarse parts keep one vertex in this many */stride:4,/** fog cells between explored land and the first coarse part */marginCells:4} as const;
export class MistSheet{
 readonly mesh:THREE.Mesh;
 /** triangles held / triangles a fully fine sheet would have / parts drawn finely */stats={triangles:0,fullTriangles:0,fineParts:0};
 /** parts inside the last frustum */view={visible:0,parts:0};
 private segs=0;private size=0;private position:THREE.BufferAttribute|null=null;
 private rows:{mesh:THREE.Mesh;index:THREE.BufferAttribute;offsets:Uint32Array}[]=[];
 private fine=new Uint8Array(0);private boxes:THREE.Box3[]=[];private moved:THREE.Matrix4|null=null;private seenCells=-1;private fog=0;
 constructor(material:THREE.Material){
  this.mesh=new THREE.Mesh(new THREE.BufferGeometry(),material);this.mesh.name='mist';this.mesh.raycast=()=>{};
  this.mesh.geometry.setDrawRange(0,0);this.mesh.frustumCulled=false;
 }
 /** Lay the sheet over a world. `height(x,z)` is the mist's own height there. Yields a 0..1 fraction. */
 *lay(size:number,segs:number,height:(x:number,z:number)=>number):Generator<number,void,void>{
  this.clear();this.size=size;this.segs=segs;
  const w=segs+1,at=new Float32Array(w*w*3);
  for(let i=0;i<w*w;i++){const ix=i%w,iz=(i-ix)/w,x=ix/segs*size-size/2,z=iz/segs*size-size/2;at[i*3]=x;at[i*3+1]=-z;at[i*3+2]=height(x,z);if((i&127)===127)yield i/(w*w);}
  const position=this.position=new THREE.BufferAttribute(at,3),P=MIST_RULES.parts;
  this.mesh.geometry.setAttribute('position',position);this.fine=new Uint8Array(P*P);this.stats.fullTriangles=segs*segs*2;
  const whole=new THREE.Box3();
  for(let c=0;c<P*P;c++){const b=new THREE.Box3(),[x0,x1]=this.edge(c%P),[z0,z1]=this.edge(Math.floor(c/P));let lo=Infinity,hi=-Infinity;
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const h=at[(z*w+x)*3+2];if(h<lo)lo=h;if(h>hi)hi=h;}
   const a=(z0*w+x0)*3,e=(z1*w+x1)*3;b.min.set(at[a],at[e+1],lo);b.max.set(at[e],at[a+1],hi);this.boxes.push(b);whole.union(b);}
  const sphere=whole.getBoundingSphere(new THREE.Sphere());this.mesh.geometry.boundingSphere=sphere;
  for(let r=0;r<P;r++){
   const g=new THREE.BufferGeometry();g.setAttribute('position',position);g.boundingSphere=sphere.clone();
   const m=new THREE.Mesh(g,this.mesh.material);m.name='mist-row';m.raycast=()=>{};m.frustumCulled=false;m.renderOrder=this.mesh.renderOrder;m.layers.mask=this.mesh.layers.mask;
   this.mesh.add(m);this.rows.push({mesh:m,index:new THREE.BufferAttribute(new Uint32Array(3),1),offsets:new Uint32Array(P+1)});this.buildRow(r);
  }
 }
 private edge(i:number):[number,number]{const P=MIST_RULES.parts;return [Math.round(i*this.segs/P),Math.round((i+1)*this.segs/P)];}
 private buildRow(r:number){
  const P=MIST_RULES.parts,row=this.rows[r],[z0,z1]=this.edge(r),out:number[]=[];
  for(let c=0;c<P;c++){row.offsets[c]=out.length;const [x0,x1]=this.edge(c);if(this.fine[r*P+c]||x1-x0<4||z1-z0<4)finePart(out,x0,x1,z0,z1,this.segs+1);else coarsePart(out,x0,x1,z0,z1,this.segs+1,MIST_RULES.stride);}
  row.offsets[P]=out.length;
  const old=row.index.array as Uint32Array;
  if(old.length>=out.length&&old.length<out.length*2){old.set(out);row.index.clearUpdateRanges();row.index.addUpdateRange(0,out.length);row.index.needsUpdate=true;}
  else{ // a new size needs a new buffer; let go of the old one on the graphics card
   const g=row.mesh.geometry;g.dispose();row.index=new THREE.BufferAttribute(Uint32Array.from(out),1);g.setIndex(row.index);}
  row.mesh.geometry.setDrawRange(0,out.length);
  this.stats.triangles=this.rows.reduce((s,x)=>s+x.offsets[P]/3,0);
 }
 /** Take in the fog grid: parts near explored land become fine. Cheap when nothing new was seen. */
 sync(vision:ArrayLike<number>,fog:number,seenCells:number){
  if(!this.rows.length||seenCells===this.seenCells&&fog===this.fog)return;this.seenCells=seenCells;this.fog=fog;
  const P=MIST_RULES.parts,m=MIST_RULES.marginCells,want=new Uint8Array(P*P),cell=(v:number)=>Math.floor(v/this.segs*fog);
  for(let r=0;r<P;r++)for(let c=0;c<P;c++){
   const [x0,x1]=this.edge(c),[z0,z1]=this.edge(r),a=Math.max(0,cell(x0)-m),b=Math.min(fog-1,cell(x1)+m),d=Math.max(0,cell(z0)-m),e=Math.min(fog-1,cell(z1)+m);
   scan:for(let z=d;z<=e;z++)for(let x=a;x<=b;x++)if(vision[z*fog+x]){want[r*P+c]=1;break scan;}
  }
  let fine=0;const old=this.fine;this.fine=want;
  for(let r=0;r<P;r++){let changed=false;for(let c=0;c<P;c++){fine+=want[r*P+c];if(want[r*P+c]!==old[r*P+c])changed=true;}if(changed)this.buildRow(r);}
  this.stats.fineParts=fine;
 }
 /** Once a frame: draw only the stretch of each row that the camera can see. */
 updateView(frustum:THREE.Frustum){
  const P=MIST_RULES.parts;if(!this.rows.length)return;
  this.mesh.updateWorldMatrix(true,false);const world=this.mesh.matrixWorld;
  if(!this.moved?.equals(world)){this.moved=world.clone();this.seen=this.boxes.map(b=>b.clone().applyMatrix4(world).expandByScalar(.01));}
  let visible=0;
  for(let r=0;r<P;r++){let first=-1,last=-1;for(let c=0;c<P;c++)if(frustum.intersectsBox(this.seen[r*P+c])){visible++;if(first<0)first=c;last=c;}
   const row=this.rows[r];row.mesh.visible=first>=0;if(first>=0)row.mesh.geometry.setDrawRange(row.offsets[first],row.offsets[last+1]-row.offsets[first]);}
  this.view={visible,parts:P*P};
 }
 private seen:THREE.Box3[]=[];
 private clear(){for(const r of this.rows){this.mesh.remove(r.mesh);r.mesh.geometry.dispose();}this.rows=[];this.boxes=[];this.moved=null;this.seenCells=-1;this.mesh.geometry.dispose();this.position=null;}
 dispose(){this.clear();}
}
/** Every cell of the part, split the way the ground is. */
function finePart(out:number[],x0:number,x1:number,z0:number,z1:number,w:number){
 for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){const a=z*w+x,b=a+w,d=a+1;out.push(a,b,d,b,b+1,d);}
}
/** Big cells inside, and along the part's edge every vertex the fine sheet has there. */
function coarsePart(out:number[],x0:number,x1:number,z0:number,z1:number,w:number,stride:number){
 const lines=(a:number,b:number)=>{const l=[a];for(let v=a+stride;v<=b-stride;v+=stride)l.push(v);if(l.length<2)l.push(a+Math.max(1,(b-a)>>1));l.push(b);return [...new Set(l)];};
 const xs=lines(x0,x1),zs=lines(z0,z1);
 for(let j=0;j+1<zs.length;j++)for(let i=0;i+1<xs.length;i++){
  const a=xs[i],b=xs[i+1],c=zs[j],d=zs[j+1],left=a===x0,right=b===x1,top=c===z0,bottom=d===z1;
  if(!left&&!right&&!top&&!bottom){const p=c*w+a,q=d*w+a,s=d*w+b,t=c*w+b;out.push(p,q,t,q,s,t);continue;}
  const ring:number[]=[],go=(x:number,z:number,ex:number,ez:number,dense:boolean)=>{const n=dense?Math.max(Math.abs(ex-x),Math.abs(ez-z)):1;for(let k=0;k<n;k++)ring.push(Math.round(z+(ez-z)*k/n)*w+Math.round(x+(ex-x)*k/n));};
  go(a,c,a,d,left);go(a,d,b,d,bottom);go(b,d,b,c,right);go(b,c,a,c,top);
  // fan from a corner that lies on no dense edge
  const from=ring.indexOf((top?d:c)*w+(left?b:a));
  for(let k=1;k+1<ring.length;k++)out.push(ring[from],ring[(from+k)%ring.length],ring[(from+k+1)%ring.length]);
 }
}
