import type {Game} from './sim';
import type {Unit} from './types';

type Point={x:number;z:number};
export const DETOUR_RULES={lookAhead:6,searchRadius:10,maxNeighbours:24,sampleStep:.25,maxSamples:420} as const;

/**
 * The terrain grid ignores people. After real non-progress, try a short pass
 * around the obstruction. The result is a prefix only, never a substitute goal.
 * Spending one existing navigation slot bounds this work even in a crowd.
 */
export function stalledDetour(g:Game,u:Unit,tx:number,tz:number,attempt:number):Point[]|undefined{
 const r=DETOUR_RULES,d=Math.hypot(tx-u.x,tz-u.z);
 if(u.boat||u.haulage==='canoe'||u.hullRecovery||!(d>2))return;
 const dx=(tx-u.x)/d,dz=(tz-u.z)/d;
 const neighbours:Unit[]=[];
 for(const v of g.state.units){
  if(v.id===u.id||v.hp<=0||v.boat?.phase==='aboard'||Math.abs(v.x-u.x)>r.searchRadius||Math.abs(v.z-u.z)>r.searchRadius)continue;
  // Other travellers keep moving. The separation pass cannot move a held worker.
  if(v.order!=='hold'&&Math.hypot(v.vx,v.vz)>.3)continue;
  if(neighbours.length>=r.maxNeighbours)return;
  neighbours.push(v);
 }
 const wheel=u.haulage==='cart'||u.draftCart;
 const margin=wheel?.4:.15;
 const offset=(along:number,across:number)=>({x:u.x+dx*along-dz*across,z:u.z+dz*along+dx*across});
 const probe={...u};let samples=0;
 const clear=(a:Point,b:Point)=>{
  const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/r.sampleStep));
  if(samples+count>r.maxSamples)return false;
  samples+=count;
  probe.x=a.x;probe.z=a.z;probe.y=g.travelHeight(a.x,a.z);
  for(let i=1;i<=count;i++){
   const x=a.x+(b.x-a.x)*i/count,z=a.z+(b.z-a.z)*i/count;
   if(!g.canStep(probe,x,z))return false;
   for(const v of neighbours){
    const min=u.r+v.r+margin,sq=(v.x-x)**2+(v.z-z)**2;
    // Separation may have left the traveller inside a neighbour's buffer.
    // It may back out but never move deeper into the overlap.
    if(sq<min*min&&sq<=(v.x-probe.x)**2+(v.z-probe.z)**2)return false;
   }
   probe.x=x;probe.z=z;probe.y=g.travelHeight(x,z);
  }
  return true;
 };
 const exit=offset(Math.min(d,r.lookAhead),0);
 if(clear(u,exit))return;
 const first=(u.id+attempt)%2?1:-1;
 const back=offset(-Math.max(1.25,u.r+margin),0);
 const start=clear(u,back)?back:u;
 for(const width of [2,3.5,5,6.5]){
  for(const side of [first,-first]){
   const shoulder=offset(start===u?0:-Math.max(1.25,u.r+margin),width*side);
   const beyond=offset(Math.min(r.lookAhead,d),width*side);
   if(clear(start,shoulder)&&clear(shoulder,beyond)&&clear(beyond,exit)){
    return start===u?[shoulder,beyond,exit]:[back,shoulder,beyond,exit];
   }
  }
 }
}
