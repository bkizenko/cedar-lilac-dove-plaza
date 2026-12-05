import * as THREE from 'three';
/** Unexplored ground is not drawn. Render-only: the mesh keeps its full index for picking (orders into the unknown still hit the real ground); only the
 * index the GPU draws is restricted to triangles whose fog cell, or a neighbour within `margin` cells, has been explored. The mist sheet (WorldView.fowMesh)
 * is fully opaque wherever nothing is drawn, so the edge of the known world is a soft bank of haze and never a cut.
 *
 * Amortised: triangles are bucketed by fog cell once per source index; when cells are first explored only their buckets are appended to the draw index and
 * only that range is uploaded. Exploration is monotonic in play; if a cell is ever un-explored (new observer view in the Test lab) the draw list restarts.
 * Other layers replace the mesh's index when excavations change (bankTerrainLayer, excavationLayer): a foreign index is adopted as the new source. */
export const EXPLORED_DRAW_RULES={/** fog cells of ground kept beyond the explored edge, under the fading mist */marginCells:2} as const;
export class ExploredDraw{
 private source:THREE.BufferAttribute|null=null;
 private drawAttr:THREE.BufferAttribute|null=null;
 private cellStart=new Uint32Array(0);private cellTris=new Uint32Array(0);
 private seen=new Uint8Array(0);private drawn=new Uint8Array(0);
 private count=0;private width=0;
 private readonly mesh:THREE.Mesh;private readonly size:number;
 /** triangles drawn / triangles in the source index, for the frame meter */
 stats={drawn:0,total:0};
 constructor(mesh:THREE.Mesh,worldSize:number,keepPicking:boolean){
  this.mesh=mesh;this.size=worldSize;
  if(keepPicking)mesh.raycast=(caster,hits)=>{
   const g=mesh.geometry;
   if(!this.source||g.index!==this.drawAttr){THREE.Mesh.prototype.raycast.call(mesh,caster,hits);return;}
   const start=g.drawRange.start,count=g.drawRange.count;
   g.index=this.source;g.setDrawRange(0,Infinity);
   try{THREE.Mesh.prototype.raycast.call(mesh,caster,hits);}finally{g.index=this.drawAttr;g.setDrawRange(start,count);}
  };
 }
 /** Put the full index back (before another layer reads it as its source). The next sync adopts whatever index is then in place. */
 release(){const g=this.mesh.geometry;if(this.source&&g.index===this.drawAttr){g.index=this.source;g.setDrawRange(0,Infinity);}this.source=null;}
 private adopt(index:THREE.BufferAttribute,width:number){
  const g=this.mesh.geometry,p=g.getAttribute('position'),tris=Math.floor(index.count/3),cells=width*width,half=this.size/2,scale=width/this.size;
  this.source=index;this.width=width;
  const cellOf=new Uint32Array(tris),counts=new Uint32Array(cells+1);
  for(let t=0;t<tris;t++){
   const a=index.getX(t*3),b=index.getX(t*3+1),c=index.getX(t*3+2);
   const x=(p.getX(a)+p.getX(b)+p.getX(c))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
   const gx=Math.max(0,Math.min(width-1,Math.floor((x+half)*scale))),gz=Math.max(0,Math.min(width-1,Math.floor((z+half)*scale))),cell=gz*width+gx;
   cellOf[t]=cell;counts[cell+1]++;
  }
  for(let i=0;i<cells;i++)counts[i+1]+=counts[i];
  const fill=counts.slice(0,cells),list=new Uint32Array(tris);
  for(let t=0;t<tris;t++)list[fill[cellOf[t]]++]=t;
  this.cellStart=counts;this.cellTris=list;
  this.seen=new Uint8Array(cells);this.drawn=new Uint8Array(cells);this.count=0;
  // one reusable draw index sized for the whole source; only the appended range is uploaded as exploration grows
  if(!this.drawAttr||this.drawAttr.count<tris*3){this.drawAttr=new THREE.BufferAttribute(new Uint32Array(Math.max(3,tris*3)),1);this.drawAttr.setUsage(THREE.DynamicDrawUsage);}
  g.index=this.drawAttr;g.setDrawRange(0,0);
  this.stats={drawn:0,total:tris};
 }
 /** `vision` is the fog grid (0 never seen, 1 explored, 2 in sight), `width` its side. Cheap when nothing new was explored. */
 sync(vision:ArrayLike<number>,width:number){
  const g=this.mesh.geometry,index=g.index;if(!index||width<=0||vision.length<width*width)return;
  if(index!==this.drawAttr||width!==this.width||!this.source)this.adopt(index===this.drawAttr&&this.source?this.source:index,width);
  const source=this.source!,draw=this.drawAttr!,out=draw.array as Uint32Array,seen=this.seen,drawn=this.drawn,m=EXPLORED_DRAW_RULES.marginCells,cells=width*width;
  const from=this.count;
  for(let c=0;c<cells;c++){
   if(vision[c]===0){if(seen[c]){this.adopt(source,width);this.sync(vision,width);return;}continue;}
   if(seen[c])continue;seen[c]=1;
   const cx=c%width,cz=(c-cx)/width,x0=Math.max(0,cx-m),x1=Math.min(width-1,cx+m),z0=Math.max(0,cz-m),z1=Math.min(width-1,cz+m);
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    const n=z*width+x;if(drawn[n])continue;drawn[n]=1;
    for(let k=this.cellStart[n],end=this.cellStart[n+1];k<end;k++){const t=this.cellTris[k]*3;out[this.count++]=source.getX(t);out[this.count++]=source.getX(t+1);out[this.count++]=source.getX(t+2);}
   }
  }
  if(this.count!==from){draw.addUpdateRange(from,this.count-from);draw.needsUpdate=true;}
  g.setDrawRange(0,this.count);
  this.stats.drawn=this.count/3;
 }
}
