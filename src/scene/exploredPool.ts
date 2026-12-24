import * as THREE from 'three';
import {EXPLORED_DRAW_RULES} from './exploredDraw';
/** The ground of the known world, and nothing else, on the graphics card.
 *
 * The whole ground mesh stays in memory as the source: picking, excavations and the painters read it, but it is never drawn, so none of its vertices are sent. When a fog
 * cell (plus a margin) is first explored, the triangles over it and just the vertices they need are appended to this pool. Drawing has two forms, as in ExploredDraw: a
 * few culled parts when the camera sees few of them, one draw of everything known when it sees many. */
type Attr={name:string;source:THREE.BufferAttribute;itemSize:number};
const START=2048;
export class ExploredPool{
 /** in the scene beside the source mesh, which the renderer skips */readonly mesh:THREE.Mesh;
 stats={drawn:0,total:0,vertices:0,sourceVertices:0};
 view={chunkMode:false,visible:0,chunks:0};
 private readonly source:THREE.Mesh;private readonly size:number;
 private index:THREE.BufferAttribute|null=null;private width=0;private attrs:Attr[]=[];
 private cellStart=new Uint32Array(0);private cellTris=new Uint32Array(0);private seen=new Uint8Array(0);private drawn=new Uint8Array(0);
 private slotOf=new Int32Array(0);private sourceOf=new Uint32Array(0);private vertices=0;private capacity=0;
 private whole=new Uint32Array(0);private wholeAttr:THREE.BufferAttribute|null=null;private count=0;
 private parts:{mesh:THREE.Mesh;ids:Uint32Array;fill:number;sent:number;box:THREE.Box3;sphere:THREE.Sphere}[]=[];private partAt=new Map<number,number>();
 private readonly probe=new THREE.Sphere();private readonly point=new THREE.Vector3();
 constructor(source:THREE.Mesh,size:number){
  this.source=source;this.size=size;
  this.mesh=new THREE.Mesh(new THREE.BufferGeometry(),source.material);this.mesh.name=source.name+'-known';this.mesh.receiveShadow=source.receiveShadow;this.mesh.castShadow=source.castShadow;
  this.mesh.renderOrder=source.renderOrder;this.mesh.layers.mask=source.layers.mask;this.mesh.raycast=()=>{};this.mesh.frustumCulled=false;this.mesh.geometry.setDrawRange(0,0);
  source.visible=false; // three.js still finds it with a ray; the renderer passes it by and sends nothing
  source.parent?.add(this.mesh);
 }
 private restart(index:THREE.BufferAttribute,width:number){
  this.dropParts();this.index=index;this.width=width;const g=this.source.geometry,p=g.getAttribute('position'),tris=Math.floor(index.count/3),cells=width*width,half=this.size/2,scale=width/this.size;
  const had=Object.keys(this.mesh.geometry.attributes).join();
  this.attrs=Object.entries(g.attributes).filter(([n])=>n!=='uv').map(([name,a])=>({name,source:a as THREE.BufferAttribute,itemSize:a.itemSize}));
  if(had!==this.attrs.map(a=>a.name).join()){this.mesh.geometry.dispose();for(const n of Object.keys(this.mesh.geometry.attributes))this.mesh.geometry.deleteAttribute(n);this.capacity=0;}
  const cellOf=new Uint32Array(tris),starts=new Uint32Array(cells+1),clamp=(v:number)=>Math.max(0,Math.min(width-1,Math.floor((v+half)*scale)));
  for(let t=0;t<tris;t++){const a=index.getX(t*3),b=index.getX(t*3+1),c=index.getX(t*3+2),cell=clamp((p.getZ(a)+p.getZ(b)+p.getZ(c))/3)*width+clamp((p.getX(a)+p.getX(b)+p.getX(c))/3);cellOf[t]=cell;starts[cell+1]++;}
  for(let i=0;i<cells;i++)starts[i+1]+=starts[i];
  const fill=starts.slice(0,cells),list=new Uint32Array(tris);for(let t=0;t<tris;t++)list[fill[cellOf[t]]++]=t;
  this.partSize=new Uint32Array(EXPLORED_DRAW_RULES.chunks**2);for(let c=0;c<cells;c++)this.partSize[this.partOf(c)]+=(starts[c+1]-starts[c])*3;
  this.cellStart=starts;this.cellTris=list;this.seen=new Uint8Array(cells);this.drawn=new Uint8Array(cells);
  this.slotOf=new Int32Array(p.count).fill(-1);this.vertices=0;this.count=0;this.stats={drawn:0,total:tris,vertices:0,sourceVertices:p.count};
 }
 private partSize=new Uint32Array(0);
 private partOf(cell:number){const C=EXPLORED_DRAW_RULES.chunks,w=this.width,x=cell%w,z=(cell-x)/w;return Math.min(C-1,Math.floor((z+.5)*C/w))*C+Math.min(C-1,Math.floor((x+.5)*C/w));}
 private sameSource(index:THREE.BufferAttribute){const g=this.source.geometry;return this.index===index&&this.attrs.every(a=>g.attributes[a.name]===a.source);}
 private dropParts(){for(const p of this.parts){this.mesh.remove(p.mesh);p.mesh.geometry.dispose();}this.parts=[];this.partAt.clear();this.view={chunkMode:false,visible:0,chunks:0};}
 private geometries(){return [this.mesh.geometry,...this.parts.map(p=>p.mesh.geometry)];}
 /** Make room for `need` vertices: bigger arrays, the old buffers on the card are let go. */
 private room(need:number){
  if(need<=this.capacity&&this.mesh.geometry.getAttribute('position'))return;
  const cap=Math.max(START,need,Math.ceil(this.capacity*1.6)),old=this.mesh.geometry.attributes,all=this.geometries();for(const g of all)g.dispose();
  for(const a of this.attrs){const Type=a.source.array.constructor as Float32ArrayConstructor,arr=new Type(cap*a.itemSize),was=old[a.name];if(was&&this.vertices)arr.set((was.array as Float32Array).subarray(0,this.vertices*a.itemSize));
   const attr=new THREE.BufferAttribute(arr,a.itemSize,a.source.normalized);attr.setUsage(THREE.DynamicDrawUsage);for(const g of all)g.setAttribute(a.name,attr);}
  const ids=new Uint32Array(cap);ids.set(this.sourceOf.subarray(0,this.vertices));this.sourceOf=ids;this.capacity=cap;
 }
 /** `vision` is the fog grid (0 never seen), `width` its side. Cheap when nothing new was explored. */
 sync(vision:ArrayLike<number>,width:number){
  const index=this.source.geometry.index as THREE.BufferAttribute|null;if(!index||width<=0||vision.length<width*width)return;
  if(width!==this.width||!this.sameSource(index))this.restart(index,width);
  const m=EXPLORED_DRAW_RULES.marginCells,cells=width*width,fresh:number[]=[];
  for(let c=0;c<cells;c++){
   if(vision[c]===0){if(this.seen[c]){this.restart(index,width);this.sync(vision,width);return;}continue;}
   if(this.seen[c])continue;this.seen[c]=1;
   const cx=c%width,cz=(c-cx)/width;
   for(let z=Math.max(0,cz-m),z1=Math.min(width-1,cz+m);z<=z1;z++)for(let x=Math.max(0,cx-m),x1=Math.min(width-1,cx+m);x<=x1;x++){const n=z*width+x;if(!this.drawn[n]){this.drawn[n]=1;if(this.cellStart[n+1]>this.cellStart[n])fresh.push(n);}}
  }
  if(!fresh.length)return;
  const {cellStart,cellTris,slotOf}=this,added:number[]=[];let tris=0;
  for(const n of fresh)for(let k=cellStart[n];k<cellStart[n+1];k++){const t=cellTris[k]*3;tris++;for(let j=0;j<3;j++){const v=index.getX(t+j);if(slotOf[v]<0){slotOf[v]=this.vertices+added.length;added.push(v);}}}
  const from=this.vertices,g=this.mesh.geometry;this.room(from+added.length);
  for(let i=0;i<added.length;i++)this.sourceOf[from+i]=added[i];
  for(const a of this.attrs){const src=a.source.array,out=g.getAttribute(a.name) as THREE.BufferAttribute,to=out.array,s=a.itemSize;
   for(let i=0,o=from*s;i<added.length;i++){const v=added[i]*s;for(let j=0;j<s;j++)to[o++]=src[v+j];}
   if(added.length){out.addUpdateRange(from*s,added.length*s);out.needsUpdate=true;}}
  this.vertices+=added.length;
  if(this.whole.length<this.count+tris*3){const w=new Uint32Array(Math.max(START*3,this.count+tris*3,Math.ceil(this.whole.length*1.6)));w.set(this.whole.subarray(0,this.count));this.whole=w;this.wholeAttr=new THREE.BufferAttribute(w,1);this.wholeAttr.setUsage(THREE.DynamicDrawUsage);g.setIndex(this.wholeAttr);}
  const began=this.count,touched=new Set<number>(),pos=g.getAttribute('position') as THREE.BufferAttribute;
  for(const n of fresh){
   const key=this.partOf(n);let at=this.partAt.get(key);
   if(at===undefined){at=this.parts.length;this.partAt.set(key,at);const geo=new THREE.BufferGeometry();for(const a of this.attrs)geo.setAttribute(a.name,g.getAttribute(a.name));const ids=new Uint32Array(this.partSize[key]),ia=new THREE.BufferAttribute(ids,1);ia.setUsage(THREE.DynamicDrawUsage);geo.setIndex(ia);const mesh=new THREE.Mesh(geo,this.mesh.material);
    mesh.name=this.mesh.name+'-part';mesh.raycast=()=>{};mesh.receiveShadow=this.mesh.receiveShadow;mesh.castShadow=this.mesh.castShadow;mesh.renderOrder=this.mesh.renderOrder;mesh.layers.mask=this.mesh.layers.mask;mesh.visible=false;
    this.mesh.add(mesh);this.parts.push({mesh,ids,fill:0,sent:0,box:new THREE.Box3(),sphere:new THREE.Sphere()});}
   const part=this.parts[at];touched.add(at);
   for(let k=cellStart[n];k<cellStart[n+1];k++){const t=cellTris[k]*3;for(let j=0;j<3;j++){const s=slotOf[index.getX(t+j)];this.whole[this.count++]=s;part.ids[part.fill++]=s;part.box.expandByPoint(this.point.fromBufferAttribute(pos,s));}}
  }
  this.wholeAttr!.addUpdateRange(began,this.count-began);this.wholeAttr!.needsUpdate=true;
  for(const at of touched){const part=this.parts[at],geo=part.mesh.geometry;
   geo.index!.addUpdateRange(part.sent,part.fill-part.sent);geo.index!.needsUpdate=true;
   part.sent=part.fill;geo.setDrawRange(0,part.fill);part.box.getBoundingSphere(part.sphere);geo.boundingSphere=part.sphere;}
  this.stats.drawn=this.count/3;this.stats.vertices=this.vertices;this.apply();
 }
 private apply(){this.mesh.geometry.setDrawRange(0,this.view.chunkMode?0:this.count);for(const p of this.parts)p.mesh.visible=this.view.chunkMode;}
 /** Once a frame, before render: parts or one whole draw for this camera. */
 updateView(frustum:THREE.Frustum){
  this.mesh.updateWorldMatrix(true,false);let visible=0;for(const p of this.parts)if(frustum.intersectsSphere(this.probe.copy(p.sphere).applyMatrix4(this.mesh.matrixWorld)))visible++;
  const on=visible<=(this.view.chunkMode?EXPLORED_DRAW_RULES.exitChunks:EXPLORED_DRAW_RULES.enterChunks);this.view={chunkMode:on,visible,chunks:this.parts.length};this.apply();
 }
 /** The source colours were repainted: copy those of known ground. */
 recolor(name='color'){
  const a=this.attrs.find(x=>x.name===name),out=this.mesh.geometry.getAttribute(name) as THREE.BufferAttribute|undefined;if(!a||!out||!this.vertices)return;
  const src=a.source.array,to=out.array,s=a.itemSize;for(let i=0,o=0;i<this.vertices;i++){const v=this.sourceOf[i]*s;for(let j=0;j<s;j++)to[o++]=src[v+j];}
  out.clearUpdateRanges();out.addUpdateRange(0,this.vertices*s);out.needsUpdate=true;
 }
 dispose(){this.dropParts();this.mesh.parent?.remove(this.mesh);this.mesh.geometry.dispose();this.source.visible=true;}
}
