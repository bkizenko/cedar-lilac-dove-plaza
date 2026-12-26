import type {Game} from './sim';
import type {Unit} from './types';

/** People sent somewhere together go as a loose body abreast. Where the way winds round water, woods or walls each keeps to their own side of it,
 * closing up only where the gap is narrow. The same for every people. */
export const BODY_RULES={/** metres either side of the way */wide:9,/** those with no place in a group */alone:3.5,/** a turn in the way is looked at this often */everyMeters:5,
 /** a crowd without ranks: metres between people, how much wider than deep, how uneven */gap:1.9,broad:2.5,uneven:.35,
 /** told the same thing again this soon, this near: hurry */againSeconds:6,againMeters:6,hurrySeconds:60} as const;
const R=BODY_RULES;
type P={x:number;z:number};type Slot={ox:number;oz:number};
const luck=(n:number,salt:number)=>((Math.imul(n^salt,2654435761)>>>0)%1000)/1000;
const lanes=new WeakMap<Unit,number>();
const middle=(l:readonly Unit[])=>{let x=0,z=0;for(const u of l){x+=u.x;z+=u.z;}return{x:x/l.length,z:z/l.length};};

/** A crowd with no ranks: broader than deep, staggered, nobody crossing in front of another. */
export function crowdSlots(units:readonly Unit[],x:number,z:number):Slot[]{
 const c=middle(units),len=Math.hypot(x-c.x,z-c.z)||1,fx=(x-c.x)/len,fz=(z-c.z)/len,rx=-fz,rz=fx,n=units.length,cols=Math.max(1,Math.ceil(Math.sqrt(n*R.broad))),rows=Math.ceil(n/cols),out=new Map<Unit,Slot>();
 const front=[...units].sort((a,b)=>(b.x-a.x)*fx+(b.z-a.z)*fz||a.id-b.id);
 for(let r=0;r<rows;r++){
  const row=front.slice(r*cols,(r+1)*cols).sort((a,b)=>(a.x-b.x)*rx+(a.z-b.z)*rz||a.id-b.id);
  row.forEach((u,i)=>{const side=(i-(row.length-1)/2+(r%2?.25:-.25)*(rows>1?1:0))*R.gap+(luck(u.id,11)*2-1)*R.uneven,back=(r-(rows-1)/2)*R.gap+(luck(u.id,23)*2-1)*R.uneven;out.set(u,{ox:rx*side-fx*back,oz:rz*side-fz*back});});
 }
 return units.map(u=>out.get(u)!);
}
/** Everyone's side of the way is their side of the group. */
export function keepLanes(units:readonly Unit[],slots:readonly Slot[],x:number,z:number){
 if(units.length<2){for(const u of units)lanes.set(u,0);return;}
 const c=middle(units),len=Math.hypot(x-c.x,z-c.z)||1,rx=-(z-c.z)/len,rz=(x-c.x)/len,side=slots.map(s=>s.ox*rx+s.oz*rz),most=Math.max(1,...side.map(Math.abs)),k=Math.min(1,R.wide/most);
 units.forEach((u,i)=>lanes.set(u,side[i]*k));
}
const laneOf=(u:Unit)=>lanes.get(u)??(u.type!=='worker'||u.militia||u.emergency?(luck(u.id,3)*2-1)*R.alone:0);
/** The shared way as this one walks it. */
export function ownWay(g:Game,u:Unit,way:P[],cell:number):P[]{
 const lane=laneOf(u);if(Math.abs(lane)<.4||way.length<4||u.haulage||u.boat||u.prisoner)return way;
 const every=Math.max(1,Math.round(R.everyMeters/cell)),out:P[]=[],last=way.length-1;
 const open=(a:P,b:P)=>{const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/Math.min(.5,cell/2)));for(let i=1;i<=n;i++)if(!g.walkable(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;return true;};
 let at:P=u,done=-1;
 for(let i=Math.min(every,last-1);i<last;i+=every){
  const a=way[Math.max(0,i-every)],b=way[Math.min(last,i+every)],l=Math.hypot(b.x-a.x,b.z-a.z)||1,fx=(b.x-a.x)/l,fz=(b.z-a.z)/l,p=way[i];let put:P|undefined;
  for(const k of [1,.65,.35,0]){const q={x:p.x-fz*lane*k,z:p.z+fx*lane*k};
   if(k&&(q.x-at.x)*fx+(q.z-at.z)*fz<=0)continue; // never back round the inside of a bend
   if(open(at,q)&&open(q,p)){put=q;break;}}
  if(put)out.push(put);
  else{for(let j=done+1;j<=i;j++)out.push(way[j]);put=p;}
  at=put;done=i;
 }
 if(!open(at,way[last]))for(let j=done+1;j<last;j++)out.push(way[j]);
 out.push(way[last]);return out;
}

type Told={x:number;z:number;at:number;hurry:boolean};
const told=new WeakMap<Unit,Told>();
/** Every order to go somewhere passes here. The same order twice in a row means: run. */
export function tellTwice(g:Game,units:readonly Unit[],x:number,z:number){
 const now=g.state.time;
 for(const u of units){const t=told.get(u),again=!!t&&now>=t.at&&now-t.at<=R.againSeconds&&Math.hypot(t.x-x,t.z-z)<=R.againMeters;told.set(u,{x,z,at:now,hurry:again||!!g.fieldOnly});}
}
/** The Run button: from now on, or no longer. Those under way change pace where they are. */
export function tellPace(g:Game,units:readonly Unit[],hurry:boolean){for(const u of units){const t=told.get(u);told.set(u,{x:t?.x??u.tx,z:t?.z??u.tz,at:g.state.time,hurry});}}
export function hurried(g:Game,u:Unit):boolean{
 const t=told.get(u);return !!t?.hurry&&g.state.time>=t.at&&g.state.time-t.at<R.hurrySeconds&&(u.order==='move'||u.order==='attackmove'||u.order==='attack');
}
