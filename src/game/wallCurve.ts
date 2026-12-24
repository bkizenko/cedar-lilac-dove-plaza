/** Walls stand on a 4 m grid, edge to edge, so that nobody slips between two sections. Drawn cell by cell a slanted or round wall becomes a staircase.
 *  This reads the run of a wall from its cells and lays straight pieces along it at the wall's own angle: long runs stay where they are, true corners stay
 *  corners, everything between is one smooth line. A gate stands across that line, whatever its angle. Pure geometry for the picture and the preview;
 *  who can walk where is still decided by the cells. */
export type CurveCell={id:number;type:string;x:number;z:number};
export type WallPiece={x:number;z:number;/** turn about Y: 0 = the wall runs along X, the way through a gate along Z */yaw:number;length:number};
export const WALL_CURVE=Object.freeze({cell:4,/** how far a piece may leave the middle of the staircase */slack:2.35,/** the same beside a gate, whose cells were straightened so people can pass */gateSlack:3.4,/** both arms of a true corner are at least this many sections */corner:3,overlap:.18});
type P={x:number;z:number};
const W=WALL_CURVE,grid=(v:number)=>Math.round(v/2),key=(x:number,z:number)=>grid(x)*100003+grid(z);
const off=(p:P,a:P,b:P)=>{const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);return l<1e-9?Math.hypot(p.x-a.x,p.z-a.z):Math.abs((p.x-a.x)*dz-(p.z-a.z)*dx)/l;};
/** Pieces for every wall and gate section that has a neighbour. A lone section, and one where three walls meet, is left out and drawn as it was. */
export function wallPieces(cells:readonly CurveCell[]):Map<number,WallPiece[]>{
 const at=new Map<number,CurveCell>();for(const c of cells)at.set(key(c.x,c.z),c);
 const near=(c:CurveCell)=>[[W.cell,0],[0,W.cell],[-W.cell,0],[0,-W.cell]].map(([x,z])=>at.get(key(c.x+x,c.z+z))).filter(n=>!!n&&n!==c) as CurveCell[];
 const next=new Map<CurveCell,CurveCell[]>();for(const c of at.values())next.set(c,near(c));
 const out=new Map<number,WallPiece[]>(),used=new Set<string>(),edge=(a:CurveCell,b:CurveCell)=>a.id<b.id?`${a.id},${b.id}`:`${b.id},${a.id}`;
 const follow=(from:CurveCell,to:CurveCell)=>{const chain=[from,to];used.add(edge(from,to));let a=from,b=to;while(next.get(b)!.length===2&&b!==from){const n=next.get(b)!.find(c=>c!==a)!;if(!n||used.has(edge(b,n)))break;used.add(edge(b,n));chain.push(n);a=b;b=n;}return chain;};
 for(const [c,n] of next)if(n.length&&n.length!==2)for(const o of n)if(!used.has(edge(c,o)))lay(follow(c,o),false,out,next);
 for(const [c,n] of next)if(n.length===2&&!used.has(edge(c,n[0]))){const chain=follow(c,n[0]),round=chain.length>3&&chain[chain.length-1]===c;if(round)chain.pop();lay(chain,round,out,next);}
 return out;
}
function lay(chain:CurveCell[],round:boolean,out:Map<number,WallPiece[]>,next:Map<CurveCell,CurveCell[]>){
 let n=chain.length;
 const dir=(i:number)=>{const a=chain[i%n],b=chain[(i+1)%n];return a.x!==b.x?(b.x>a.x?1:-1):(b.z>a.z?2:-2);};
 const arms=(i:number)=>{ // a true corner: a long straight arm on each side
  const last=round?n:n-1;let back=0,on=0;const a=dir((i-1+n)%n),b=dir(i);if(a===b||!round&&(i===0||i>=n-1))return false;
  while(back<last&&(round||i-1-back>=0)&&dir((i-1-back+n*2)%n)===a)back++;while(on<last&&(round||i+on<n-1)&&dir((i+on)%n)===b)on++;return back>=W.corner&&on>=W.corner;};
 let corners=chain.map((_,i)=>i).filter(arms);
 if(round){ // start a closed ring at a corner, or in the middle of its longest straight run, so the seam never shows
  let start=corners[0]??0;if(!corners.length){let best=0;for(let i=0;i<n;i++){let r=0;while(r<n&&dir((i+r)%n)===dir(i))r++;if(r>best){best=r;start=(i+(r>>1))%n;}}}
  chain=[...chain.slice(start),...chain.slice(0,start)];corners=chain.map((_,i)=>i).filter(arms);
 }
 const cornerAt=new Set(corners);
 // the line runs through the middles of the edges the sections share: on a 45 degree staircase these already lie on one line
 const pts:(P&{fixed?:true;slack:number})[]=[],into:number[]=[],from:number[]=[];
 const gate=(i:number)=>chain[(i+n)%n]?.type==='gate';
 for(let i=0;i<n;i++){const c=chain[i],prev=round?chain[(i-1+n)%n]:chain[i-1];
  if(i===0)pts.push(prev?{x:(prev.x+c.x)/2,z:(prev.z+c.z)/2,fixed:true,slack:W.slack}:{x:c.x,z:c.z,fixed:true,slack:W.slack});
  into[i]=pts.length-1;if(cornerAt.has(i))pts.push({x:c.x,z:c.z,fixed:true,slack:W.slack});
  const nx=round?chain[(i+1)%n]:chain[i+1];pts.push(nx?{x:(c.x+nx.x)/2,z:(c.z+nx.z)/2,slack:gate(i)||gate(i+1)||gate(i-1)||gate(i+2)?W.gateSlack:W.slack}:{x:c.x,z:c.z,slack:W.slack});from[i]=pts.length-1;}
 pts[pts.length-1].fixed=true;
 // keep only the points where the line really bends
 const keep=new Set<number>(pts.map((p,i)=>p.fixed?i:-1).filter(i=>i>=0));
 const split=(a:number,b:number)=>{let worst=1,k=-1;for(let i=a+1;i<b;i++){const d=off(pts[i],pts[a],pts[b])/pts[i].slack;if(d>worst){worst=d;k=i;}}if(k>=0){keep.add(k);split(a,k);split(k,b);}};
 const fixed=[...keep].sort((a,b)=>a-b);for(let i=0;i+1<fixed.length;i++)split(fixed[i],fixed[i+1]);
 // round off the bends that are not true corners, then measure every shared edge along the finished line
 let path=[...keep].sort((a,b)=>a-b).map(i=>pts[i] as P&{fixed?:true});
 for(let pass=0;pass<2;pass++){const cut:(P&{fixed?:true})[]=[path[0]];for(let k=1;k<path.length-1;k++){const p=path[k],a=path[k-1],b=path[k+1];if(p.fixed){cut.push(p);continue;}cut.push({x:p.x+(a.x-p.x)*.25,z:p.z+(a.z-p.z)*.25},{x:p.x+(b.x-p.x)*.25,z:p.z+(b.z-p.z)*.25});}cut.push(path[path.length-1]);path=cut;}
 const run=[0];for(let k=1;k<path.length;k++)run[k]=run[k-1]+Math.hypot(path[k].x-path[k-1].x,path[k].z-path[k-1].z);const total=run[run.length-1];
 let low=0;const s=pts.map((p,i)=>{if(i===0)return 0;if(i===pts.length-1)return low=total;let best=low,d=Infinity;
  for(let k=0;k+1<path.length;k++){if(run[k+1]<low-1e-9||run[k]>low+W.cell*3)continue;const a=path[k],b=path[k+1],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1,f=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l2)),at=run[k]+f*(run[k+1]-run[k]);if(at<low)continue;const e=Math.hypot(p.x-a.x-dx*f,p.z-a.z-dz*f);if(e<d-1e-9){d=e;best=at;}}
  return low=best;});
 const spot=(v:number)=>{let k=0;while(k<path.length-2&&run[k+1]<v)k++;const f=(v-run[k])/(run[k+1]-run[k]||1);return{x:path[k].x+(path[k+1].x-path[k].x)*f,z:path[k].z+(path[k+1].z-path[k].z)*f};};
 for(let i=0;i<n;i++){
  const c=chain[i];if(next.get(c)!.length>2)continue; // where three walls meet the old piece stays; the arms run up to its middle
  const list=out.get(c.id)??[],a=s[into[i]],b=s[from[i]];out.set(c.id,list);
  if(c.type==='gate'){const m=(a+b)/2,u=spot(Math.max(0,m-1.2)),v=spot(Math.min(total,m+1.2)),at=spot(m);list.push({x:at.x,z:at.z,yaw:-Math.atan2(v.z-u.z,v.x-u.x),length:W.cell});continue;}
  const stops=[a,...run.filter(r=>r>a+.05&&r<b-.05),b].map(spot);
  for(let k=0;k+1<stops.length;k++){const u=stops[k],v=stops[k+1],l=Math.hypot(v.x-u.x,v.z-u.z);if(l<.05)continue;list.push({x:(u.x+v.x)/2,z:(u.z+v.z)/2,yaw:-Math.atan2(v.z-u.z,v.x-u.x),length:l+W.overlap*2});}
 }
}
