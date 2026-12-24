/** Which ground vertices belong to land somebody has seen, and the order in which the season repaints them.
 *
 * The season used to recolour every ground vertex of the whole world once a second and send all of it to the graphics card again: 66 thousand vertices on the
 * standard map, 526 thousand on the Vast one, whoever had been there. Now only explored ground is painted, a little on each frame, and only what was painted is sent.
 * Ground is painted a little before it can be drawn. Render-only. */
export const GROUND_PAINT_RULES={
 /** fog cells beyond the explored edge that are painted ahead of time: one more than river banks are made ahead (knownBanks.ts), well beyond what is drawn */marginCells:7,
 /** a season repaint is spread over about this many frames */frames:40,leastVertices:3000,
 /** smallest change of a season weight worth a repaint */seasonStep:.01,
 /** spans closer than this many vertices are sent as one */joinVertices:96} as const;
export type Spans=number[];
export class ExploredGround{
 readonly width:number;readonly size:number;
 /** 1 for each vertex of painted ground */readonly known:Uint8Array;
 /** [from,to) pairs of known vertices, ascending */spans:Spans=[];
 /** how many vertices are known */count=0;
 /** fog cells explored, and how often land was hidden again (a new observer in the Test lab) */explored=0;restarts=0;
 /** fog cells to the nearest explored one, 255 beyond the margin */private near=new Uint8Array(0);private seen=new Uint8Array(0);private fog=0;
 constructor(width:number,size:number){this.width=width;this.size=size;this.known=new Uint8Array(width*width);}
 /** Take in newly explored fog cells. Returns the spans of vertices that became known just now (empty when nothing did). */
 extend(vision:ArrayLike<number>,fog:number):Spans{
  if(fog<=0||vision.length<fog*fog)return [];
  let hidden=false;if(fog===this.fog)for(let c=0,n=fog*fog;c<n;c++)if(this.seen[c]&&!vision[c]){hidden=true;break;}
  if(hidden)this.restarts++;
  if(hidden||fog!==this.fog){this.explored=0;this.fog=fog;this.near=new Uint8Array(fog*fog).fill(255);this.seen=new Uint8Array(fog*fog);}
  const {near,seen,known,width}=this,m=GROUND_PAINT_RULES.marginCells,segs=width-1,fresh:number[]=[];
  let first=width,last=-1;
  for(let c=0,n=fog*fog;c<n;c++){
   if(!vision[c]||seen[c])continue;seen[c]=1;this.explored++;
   const cx=c%fog,cz=(c-cx)/fog;
   for(let z=Math.max(0,cz-m),z1=Math.min(fog-1,cz+m);z<=z1;z++)for(let x=Math.max(0,cx-m),x1=Math.min(fog-1,cx+m);x<=x1;x++){const i=z*fog+x,far=Math.max(Math.abs(x-cx),Math.abs(z-cz));if(near[i]===255)fresh.push(i);if(far<near[i])near[i]=far;}
  }
  if(!fresh.length)return [];
  // one vertex beyond the cell on every side: triangles are kept by their middle, and fine bank tiles read the corners around them
  const from=(i:number)=>Math.max(0,Math.floor(i/fog*segs)-1),to=(i:number)=>Math.min(segs,Math.ceil((i+1)/fog*segs)+1);
  for(const i of fresh){const cx=i%fog,cz=(i-cx)/fog,x0=from(cx),x1=to(cx),z0=from(cz),z1=to(cz);
   for(let z=z0;z<=z1;z++)for(let v=z*width+x0,e=z*width+x1;v<=e;v++)if(!known[v])known[v]=2;
   if(z0<first)first=z0;if(z1>last)last=z1;}
  const added=collect(known,2,first*width,(last+1)*width,0);
  for(let k=0;k<added.length;k+=2)known.fill(1,added[k],added[k+1]);
  this.spans=collect(known,1,0,known.length,0);this.count=0;for(let k=0;k<this.spans.length;k+=2)this.count+=this.spans[k+1]-this.spans[k];
  return added;
 }
 /** 1 for each cell of a coarser or finer square grid that lies within `cells` fog cells of explored land. */
 mask(width:number,cells:number):Uint8Array{
  const out=new Uint8Array(width*width),f=this.fog;if(!f)return out;
  for(let z=0;z<width;z++){const row=Math.min(f-1,Math.floor((z+.5)/width*f))*f;for(let x=0;x<width;x++)if(this.near[row+Math.min(f-1,Math.floor((x+.5)/width*f))]<=cells)out[z*width+x]=1;}
  return out;
 }
 /** How many fog cells this square (world metres) lies beyond explored land: 0 explored, 255 far away. */
 ring(x0:number,z0:number,x1:number,z1:number):number{
  const f=this.fog;if(!f)return 255;const cell=(v:number)=>Math.max(0,Math.min(f-1,Math.floor((v/this.size+.5)*f)));let least=255;
  for(let z=cell(z0),ze=cell(z1);z<=ze;z++)for(let x=cell(x0),xe=cell(x1);x<=xe;x++)least=Math.min(least,this.near[z*f+x]);
  return least;
 }
}
function collect(mask:Uint8Array,value:number,from:number,to:number,join:number):Spans{
 const out:Spans=[];
 for(let i=from;i<to;i++){if(mask[i]!==value)continue;const a=i;while(i<to&&mask[i]===value)i++;const n=out.length;if(n&&a-out[n-1]<=join)out[n-1]=i;else out.push(a,i);}
 return out;
}
/** Fewer, slightly longer spans for the upload. */
export function joinSpans(spans:Spans,join:number=GROUND_PAINT_RULES.joinVertices):Spans{
 const out:Spans=[];for(let k=0;k<spans.length;k+=2){const n=out.length;if(n&&spans[k]-out[n-1]<=join)out[n-1]=spans[k+1];else out.push(spans[k],spans[k+1]);}return out;
}
/** Walks a list of spans a bounded number of items at a time. */
export class SpanWalk{
 private at=0;private done=0;private readonly spans:Spans;
 constructor(spans:Spans){this.spans=spans;}
 /** Visit up to `budget` items; true once every span has been visited. */
 step(budget:number,visit:(from:number,to:number)=>void):boolean{
  const s=this.spans;
  while(this.at<s.length&&budget>0){const from=s[this.at]+this.done,to=Math.min(s[this.at+1],from+budget);visit(from,to);budget-=to-from;
   if(to===s[this.at+1]){this.at+=2;this.done=0;}else this.done+=to-from;}
  return this.at>=s.length;
 }
}
export type SeasonLook={spring:number;summer:number;autumn:number;winter:number;snow:number};
export const seasonMoved=(a:SeasonLook|null,b:SeasonLook)=>!a||(['spring','summer','autumn','winter','snow'] as const).some(k=>Math.abs(a[k]-b[k])>GROUND_PAINT_RULES.seasonStep);
