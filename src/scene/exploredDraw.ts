import * as THREE from 'three';
/** Unexplored ground is not drawn. Render-only: the mesh keeps its full index for picking (orders into the unknown still hit the real ground); only the
 * index the GPU draws is restricted to triangles whose fog cell, or a neighbour within `margin` cells, has been explored. The mist sheet (WorldView.fowMesh)
 * is fully opaque wherever nothing is drawn, so the edge of the known world is a soft bank of haze and never a cut.
 *
 * Amortised: triangles are bucketed by fog cell once per source index; when cells are first explored only their buckets are appended to the draw index and
 * only that range is uploaded. Exploration is monotonic in play; if a cell is ever un-explored (new observer view in the Test lab) the draw list restarts.
 * Other layers replace the mesh's index when excavations change (bankTerrainLayer, excavationLayer): a foreign index is adopted as the new source.
 *
 * View culling (`updateView`): the same triangles are kept per chunk in child meshes sharing the parent's vertex buffers and material; the parent draws nothing while
 * chunk mode is on. `opts.plane` reads cell positions as (x,-y) for a plane that is rotated flat (the mist sheet); `opts.all` counts every cell as explored (the mist
 * sheet is drawn everywhere, only frustum-culled). This static, shadowless sheet can share one fixed chunk-ordered index across all rows. */
export const EXPLORED_DRAW_RULES={/** fog cells of ground kept beyond the explored edge, under the fading mist */marginCells:2,
 /** view culling: the drawn triangles are also bucketed into a grid of chunks (`chunks` per side), each its own child mesh with its own bounds, so the camera's and the
  * sun-shadow's frustum can skip whole chunks. Chunk mode is used while at most `enterChunks` chunks are in the camera frustum, whole mode (one draw call) while more than
  * `exitChunks` are (far zoom, low look angle: chunk draws would cost more than the triangles they save). Both modes draw the same triangles. */
 chunks:16,enterChunks:24,exitChunks:40} as const;
type Opts={plane?:boolean;all?:boolean;chunks?:number;/** chunk-mode thresholds (default EXPLORED_DRAW_RULES): sparse meshes with big chunks (river banks) use higher ones */enterChunks?:number;exitChunks?:number};
export class ExploredDraw{
 private source:THREE.BufferAttribute|null=null;
 private drawAttr:THREE.BufferAttribute|null=null;
 private cellStart=new Uint32Array(0);private cellTris=new Uint32Array(0);
 private seen=new Uint8Array(0);private drawn=new Uint8Array(0);
 private count=0;private width=0;
 private readonly mesh:THREE.Mesh;private readonly size:number;private readonly opts:Opts;
 private cg=0;private chunkOfTri=new Uint16Array(0);private chunkCount=new Uint32Array(0);private chunkFill=new Uint32Array(0);private chunkBox=new Float32Array(0);
 private chunkIndex:(THREE.BufferAttribute|null)[]=[];private chunkMesh:(THREE.Mesh|null)[]=[];private chunkSphere:(THREE.Sphere|null)[]=[];
 private mistRows:{offsets:Uint32Array;boxes:(THREE.Box3|null)[];transform:THREE.Matrix4|null}|null=null;
 private attrs:THREE.BufferAttribute[]=[];private chunkMode=false;private readonly sph=new THREE.Sphere();private touched=new Set<number>();
 /** chunk mode on / chunks in the last frustum test, for the frame meter and tests */
 view={chunkMode:false,visible:0,chunks:0};
 /** triangles drawn / triangles in the source index, for the frame meter */
 stats={drawn:0,total:0};
 constructor(mesh:THREE.Mesh,worldSize:number,keepPicking:boolean,opts:Opts={}){
  this.mesh=mesh;this.size=worldSize;this.opts=opts;this.cg=opts.chunks??EXPLORED_DRAW_RULES.chunks;
  if(keepPicking)mesh.raycast=(caster,hits)=>{
   const g=mesh.geometry;
   if(!this.source||g.index!==this.drawAttr){THREE.Mesh.prototype.raycast.call(mesh,caster,hits);return;}
   const start=g.drawRange.start,count=g.drawRange.count;
   g.index=this.source;g.setDrawRange(0,Infinity);
   try{THREE.Mesh.prototype.raycast.call(mesh,caster,hits);}finally{g.index=this.drawAttr;g.setDrawRange(start,count);}
  };
 }
 /** Put the full index back (before another layer reads it as its source). The next sync adopts whatever index is then in place. */
 release(){const g=this.mesh.geometry;if(this.source&&g.index===this.drawAttr){g.index=this.source;g.setDrawRange(0,Infinity);}this.source=null;this.dropChunks();}
 private attrList(){return Object.values(this.mesh.geometry.attributes) as THREE.BufferAttribute[];}
 private attrsChanged(){const now=this.attrList();return now.length!==this.attrs.length||now.some((a,i)=>a!==this.attrs[i]);}
 private dropChunks(){
  for(const m of this.chunkMesh)if(m){m.parent?.remove(m);m.geometry.dispose();}
  this.chunkMesh=[];this.chunkIndex=[];this.chunkSphere=[];this.mistRows=null;this.chunkMode=false;this.touched.clear();this.view={chunkMode:false,visible:0,chunks:0};
 }
 /** Draw range of the parent mesh for the current mode: all explored triangles in whole mode, nothing in chunk mode (the child meshes draw them). */
 private applyMode(){this.mesh.geometry.setDrawRange(0,this.chunkMode?0:this.count);for(const m of this.chunkMesh)if(m)m.visible=this.chunkMode;}
 /** Decide chunk or whole mode for this camera frustum (call once a frame, before render). At most chunks*chunks bounds tests. */
 updateView(frustum:THREE.Frustum){
  if(!this.source||!this.chunkFill.length)return;
  if(this.mistRows){this.updateMistRows(frustum);return;}
  const world=this.mesh.matrixWorld;let visible=0,total=0;
  for(let c=0;c<this.chunkFill.length;c++){
   const sp=this.chunkSphere[c];if(!sp||!this.chunkFill[c])continue;total++;
   if(frustum.intersectsSphere(this.sph.copy(sp).applyMatrix4(world)))visible++;
  }
  const next=this.chunkMode?visible<=(this.opts.exitChunks??EXPLORED_DRAW_RULES.exitChunks):visible<=(this.opts.enterChunks??EXPLORED_DRAW_RULES.enterChunks);
  this.view={chunkMode:next,visible,chunks:total};
  if(next!==this.chunkMode){this.chunkMode=next;this.applyMode();}
 }
 private adopt(index:THREE.BufferAttribute,width:number){
  const g=this.mesh.geometry,p=g.getAttribute('position'),tris=Math.floor(index.count/3),cells=width*width,half=this.size/2,scale=width/this.size;
  this.source=index;this.width=width;
  this.dropChunks();this.attrs=this.attrList();const cg=this.cg,plane=!!this.opts.plane;
  const mist=plane&&this.opts.all&&!this.mesh.castShadow;
  const cellOf=new Uint32Array(mist?0:tris),counts=new Uint32Array(mist?0:cells+1);
  this.chunkOfTri=new Uint16Array(tris);this.chunkCount=new Uint32Array(cg*cg);this.chunkFill=new Uint32Array(cg*cg);
  const box=this.chunkBox=new Float32Array(cg*cg*6);for(let c=0;c<cg*cg;c++){box[c*6]=box[c*6+1]=box[c*6+2]=Infinity;box[c*6+3]=box[c*6+4]=box[c*6+5]=-Infinity;}
  const cs=cg/this.size;
  for(let t=0;t<tris;t++){
   const a=index.getX(t*3),b=index.getX(t*3+1),c=index.getX(t*3+2);
   const x=(p.getX(a)+p.getX(b)+p.getX(c))/3,z=plane?-(p.getY(a)+p.getY(b)+p.getY(c))/3:(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
   if(!mist){
    const gx=Math.max(0,Math.min(width-1,Math.floor((x+half)*scale))),gz=Math.max(0,Math.min(width-1,Math.floor((z+half)*scale))),cell=gz*width+gx;
    cellOf[t]=cell;counts[cell+1]++;
   }
   const ch=Math.max(0,Math.min(cg-1,Math.floor((z+half)*cs)))*cg+Math.max(0,Math.min(cg-1,Math.floor((x+half)*cs)));
   this.chunkOfTri[t]=ch;this.chunkCount[ch]++;
   const o=ch*6;
   for(let k=0;k<3;k++){const v=k===0?a:k===1?b:c,px=p.getX(v),py=p.getY(v),pz=p.getZ(v);
    if(px<box[o])box[o]=px;if(py<box[o+1])box[o+1]=py;if(pz<box[o+2])box[o+2]=pz;if(px>box[o+3])box[o+3]=px;if(py>box[o+4])box[o+4]=py;if(pz>box[o+5])box[o+5]=pz;}
  }
  // One reusable index. Dynamic ground appends ranges as exploration grows; the mist uploads just once.
  if(!this.drawAttr||this.drawAttr.count<tris*3){
   this.drawAttr=new THREE.BufferAttribute(new Uint32Array(Math.max(3,tris*3)),1);
   if(!mist)this.drawAttr.setUsage(THREE.DynamicDrawUsage);
  }
  g.index=this.drawAttr;g.setDrawRange(0,0);
  this.stats={drawn:0,total:tris};
  if(mist){this.buildMistRows(index);return;}
  this.chunkIndex=new Array(cg*cg).fill(null);this.chunkMesh=new Array(cg*cg).fill(null);this.chunkSphere=new Array(cg*cg).fill(null);
  for(let c=0;c<cg*cg;c++)if(this.chunkCount[c]){const o=c*6,sp=new THREE.Sphere();new THREE.Box3(new THREE.Vector3(box[o],box[o+1],box[o+2]),new THREE.Vector3(box[o+3],box[o+4],box[o+5])).getBoundingSphere(sp);this.chunkSphere[c]=sp;}
  for(let i=0;i<cells;i++)counts[i+1]+=counts[i];
  const fill=counts.slice(0,cells),list=new Uint32Array(tris);
  for(let t=0;t<tris;t++)list[fill[cellOf[t]]++]=t;
  this.cellStart=counts;this.cellTris=list;
  this.seen=new Uint8Array(cells);this.drawn=new Uint8Array(cells);this.count=0;
 }
 /** The dense mist used to fall back to the full world at shallow camera angles. Store chunks contiguously
  * so even wide views cost at most one draw per row, without changing vertices or rewriting indices on pan. */
 private buildMistRows(index:THREE.BufferAttribute){
  const cg=this.cg,offsets=new Uint32Array(cg*cg+1),draw=this.drawAttr!,out=draw.array;
  for(let c=0;c<cg*cg;c++)offsets[c+1]=offsets[c]+this.chunkCount[c]*3;
  for(let t=0;t<this.chunkOfTri.length;t++){
   const c=this.chunkOfTri[t],i=offsets[c]+this.chunkFill[c],j=t*3;
   out[i]=index.getX(j);out[i+1]=index.getX(j+1);out[i+2]=index.getX(j+2);this.chunkFill[c]+=3;
  }
  this.chunkOfTri=new Uint16Array(0);
  draw.clearUpdateRanges();draw.needsUpdate=true;
  this.count=offsets[cg*cg];this.stats.drawn=this.count/3;
  const g=this.mesh.geometry;g.setDrawRange(0,this.count);
  if(!g.boundingSphere)g.computeBoundingSphere();
  for(let row=0;row<cg;row++){
   const geo=new THREE.BufferGeometry();
   for(const k of Object.keys(g.attributes))geo.setAttribute(k,g.attributes[k]);
   geo.setIndex(draw);geo.setDrawRange(offsets[row*cg],offsets[(row+1)*cg]-offsets[row*cg]);
   geo.boundingSphere=g.boundingSphere!.clone(); // same transparent sort depth as the whole sheet
   const m=new THREE.Mesh(geo,this.mesh.material);
   m.name=this.mesh.name+'-mist-row';m.raycast=()=>{};m.receiveShadow=this.mesh.receiveShadow;
   m.renderOrder=this.mesh.renderOrder;m.layers.mask=this.mesh.layers.mask;m.visible=false;m.frustumCulled=false;
   this.mesh.add(m);this.chunkMesh.push(m);
  }
  this.mistRows={offsets,boxes:new Array(cg*cg).fill(null),transform:null};
 }
 private updateMistRows(frustum:THREE.Frustum){
  const rows=this.mistRows!,{boxes,offsets}=rows,cg=this.cg;
  this.mesh.updateWorldMatrix(true,false);
  const world=this.mesh.matrixWorld;
  if(!rows.transform?.equals(world)){
   rows.transform=world.clone();
   for(let c=0;c<cg*cg;c++)if(this.chunkCount[c]){
    const box=boxes[c]??=new THREE.Box3();
    box.min.fromArray(this.chunkBox,c*6);box.max.fromArray(this.chunkBox,c*6+3);
    box.applyMatrix4(world).expandByScalar(.01);
   }
  }
  let visible=0,total=0;
  for(let row=0;row<cg;row++){
   let first=-1,last=-1;
   for(let c=row*cg;c<(row+1)*cg;c++){
    const box=boxes[c];if(!box)continue;total++;
    if(!frustum.intersectsBox(box))continue;
    visible++;if(first<0)first=c;last=c;
   }
   // Include any gaps conservatively. Every chunk bound contains all three vertices of its triangles.
   const m=this.chunkMesh[row]!;m.visible=first>=0;
   if(m.visible)m.geometry.setDrawRange(offsets[first],offsets[last+1]-offsets[first]);
  }
  this.chunkMode=visible<total;
  this.mesh.geometry.setDrawRange(0,this.chunkMode?0:this.count);
  if(!this.chunkMode)for(const m of this.chunkMesh)if(m)m.visible=false;
  this.view={chunkMode:this.chunkMode,visible,chunks:total};
 }
 private addToChunk(c:number,i0:number,i1:number,i2:number){
  let ia=this.chunkIndex[c];
  if(!ia){ia=new THREE.BufferAttribute(new Uint32Array(this.chunkCount[c]*3),1);ia.setUsage(THREE.DynamicDrawUsage);this.chunkIndex[c]=ia;}
  const a=ia.array as Uint32Array,f=this.chunkFill[c];a[f]=i0;a[f+1]=i1;a[f+2]=i2;this.chunkFill[c]=f+3;this.touched.add(c);
 }
 /** Make the chunks that gained triangles drawable: create the child mesh on first use, upload only the appended range, grow the draw range. */
 private flushChunks(){
  const g=this.mesh.geometry;
  for(const c of this.touched){
   const ia=this.chunkIndex[c]!,fill=this.chunkFill[c];let m=this.chunkMesh[c];
   if(!m){
    const cgeo=new THREE.BufferGeometry();for(const k of Object.keys(g.attributes))cgeo.setAttribute(k,g.attributes[k]);cgeo.setIndex(ia);
    cgeo.boundingSphere=this.chunkSphere[c]!.clone();
    m=new THREE.Mesh(cgeo,this.mesh.material);m.name=this.mesh.name+'-chunk';m.raycast=()=>{};m.receiveShadow=this.mesh.receiveShadow;m.castShadow=this.mesh.castShadow;m.renderOrder=this.mesh.renderOrder;m.layers.mask=this.mesh.layers.mask;m.visible=this.chunkMode;
    this.mesh.add(m);this.chunkMesh[c]=m;
   }
   const was=Number.isFinite(m.geometry.drawRange.count)?m.geometry.drawRange.count:0;m.geometry.setDrawRange(0,fill);ia.addUpdateRange(was,fill-was);ia.needsUpdate=true;
  }
  this.touched.clear();
 }
 /** `vision` is the fog grid (0 never seen, 1 explored, 2 in sight), `width` its side. Cheap when nothing new was explored. */
 sync(vision:ArrayLike<number>,width:number){
  const g=this.mesh.geometry,index=g.index;if(!index||width<=0||vision.length<width*width)return;
  if(index!==this.drawAttr||width!==this.width||!this.source||this.attrsChanged())this.adopt(index===this.drawAttr&&this.source?this.source:index,width);
  else if(this.opts.all&&this.count===this.source.count)return; // immutable full mist draw list
  if(this.mistRows)return;
  const source=this.source!,draw=this.drawAttr!,out=draw.array as Uint32Array,seen=this.seen,drawn=this.drawn,m=EXPLORED_DRAW_RULES.marginCells,cells=width*width;
  const from=this.count;
  for(let c=0;c<cells;c++){
   if(!this.opts.all&&vision[c]===0){if(seen[c]){this.adopt(source,width);this.sync(vision,width);return;}continue;}
   if(seen[c])continue;seen[c]=1;
   const cx=c%width,cz=(c-cx)/width,x0=Math.max(0,cx-m),x1=Math.min(width-1,cx+m),z0=Math.max(0,cz-m),z1=Math.min(width-1,cz+m);
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    const n=z*width+x;if(drawn[n])continue;drawn[n]=1;
    for(let k=this.cellStart[n],end=this.cellStart[n+1];k<end;k++){
     const tri=this.cellTris[k],t=tri*3,i0=source.getX(t),i1=source.getX(t+1),i2=source.getX(t+2);out[this.count++]=i0;out[this.count++]=i1;out[this.count++]=i2;
     this.addToChunk(this.chunkOfTri[tri],i0,i1,i2);
    }
   }
  }
  if(this.count!==from){draw.addUpdateRange(from,this.count-from);draw.needsUpdate=true;this.flushChunks();}
  this.applyMode();
  this.stats.drawn=this.count/3;
 }
}
