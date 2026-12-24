import type {Game} from './sim';
import type {Unit} from './types';
import {ROUTE_RULES} from './routeCheck';

/** Routine timber range in metres. Beyond it, outposts and explicit orders
 * have their own rules. A detour breaks ties between comparable trees only. */
export const LOCAL_TIMBER_RANGE=100;
const scratch=new WeakMap<Game,{steps:Uint16Array;queue:Int32Array;count:number}>();

/** One incremental flood per assignment, only when a tree could win. Count
 * cardinal steps. Replacing a legal diagonal by two cardinal steps costs
 * at most sqrt(2) times as much. Allow that plus two cells for rounding so
 * only large loops attract a penalty. Steering still finds the real route. */
export function timberDetour(g:Game,u:Unit){
  const grid=g.walk,w=g.walkW,half=g.world.size/2,cell=g.world.size/w;
  const index=(x:number,z:number)=>{
    const a=Math.floor((x+half)/cell),b=Math.floor((z+half)/cell);
    return a<0||a>=w||b<0||b>=w?-1:b*w+a;
  };
  const start=index(u.x,u.z);
  const maxWalk=Math.max(LOCAL_TIMBER_RANGE*ROUTE_RULES.ratio,LOCAL_TIMBER_RANGE+ROUTE_RULES.slackMetres);
  const radius=Math.ceil(maxWalk*Math.SQRT2/cell)+2;
  const span=radius*2+3;
  // Each scan runs synchronously within WorkBoard.assign. Reuse the buffers
  // between residents, clearing only cells touched by the previous scan.
  let buffers=scratch.get(g);
  if(!buffers||buffers.steps.length!==span*span){
    buffers={steps:new Uint16Array(span*span),queue:new Int32Array(span*span),count:0};
    scratch.set(g,buffers);
  }
  const {steps,queue}=buffers;
  for(let i=0;i<buffers.count;i++)steps[queue[i]]=0;
  const centre=(radius+1)*(span+1),originX=start%w,originZ=Math.floor(start/w);
  steps[centre]=1;queue[0]=centre;
  let head=0,tail=1;
  buffers.count=1;
  function visit(local:number,world:number,depth:number){
    if(!steps[local]&&grid[world]){
      steps[local]=depth;
      queue[tail++]=local;
    }
  }
  return (x:number,z:number,direct:number)=>{
    const end=index(x,z);
    if(!grid[start]||!grid[end]||direct>LOCAL_TIMBER_RANGE)return false;
    const dx=end%w-originX,dz=Math.floor(end/w)-originZ;
    const target=centre+dx+dz*span;
    // A clear staircase between these cells already proves a short walk.
    // Take only cardinal steps so a diagonal cannot slip past a blocked corner.
    if(!steps[target]){
      const nx=Math.abs(dx),nz=Math.abs(dz),sx=Math.sign(dx),sz=Math.sign(dz)*w;
      let at=start,ix=0,iz=0;
      while(at!==end){
        if((2*ix+1)*nz<(2*iz+1)*nx){at+=sx;ix++;}
        else {at+=sz;iz++;}
        if(!grid[at])break;
      }
      if(at===end)return false;
    }
    const limit=Math.max(direct*ROUTE_RULES.ratio,direct+ROUTE_RULES.slackMetres);
    const depth=Math.ceil(limit*Math.SQRT2/cell)+2;
    while(!steps[target]&&head<tail&&steps[queue[head]]<=depth){
      const at=queue[head++],next=steps[at]+1;
      const col=originX+at%span-radius-1,row=originZ+Math.floor(at/span)-radius-1;
      const i=row*w+col;
      if(col>0)visit(at-1,i-1,next);
      if(col+1<w)visit(at+1,i+1,next);
      if(row>0)visit(at-span,i-w,next);
      if(row+1<w)visit(at+span,i+w,next);
    }
    buffers.count=tail;
    return !steps[target]||steps[target]>depth+1;
  };
}
