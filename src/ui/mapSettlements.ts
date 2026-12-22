import {placeNames} from '../game/settlements/placeNames';
import type {Game} from '../game/sim';
import type {MapPoint} from './minimapModel';

export type MapHall=MapPoint&{id:number;capital:boolean;built:boolean;name:string;kind:string};
const kinds={colony:'Colony',outpost:'Outpost',daughter:'Daughter',town:'Town'};
/** An owned construction order is known even under fog. Never read foreign sites or alter vision. */
export function mapHalls(g:Game):MapHall[]{
 const s=g.state,capital=s.settlements?.capital;
 const halls=s.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0);
 if(!halls.length)return [];
 const names=placeNames(g,halls);
 const charters=new Map(s.settlements?.halls.map(h=>[h.hall,h.charter]));
 return halls.sort((a,b)=>Number(b.id===capital)-Number(a.id===capital)||a.id-b.id).map(b=>{
  const built=g.finished(b),charter=charters.get(b.id);
  const kind=!built?'Building':b.id===capital?'Capital':charter?kinds[charter]:'Hall';
  return {id:b.id,x:b.x,z:b.z,capital:b.id===capital,built,kind,name:names.get(b.id)??(built?'Town hall':'New town hall')};
 });
}
export function nearestHall(halls:readonly MapHall[],look:MapPoint){
 let at=-1,best=Infinity;
 for(let i=0;i<halls.length;i++){
  const d=(halls[i].x-look.x)**2+(halls[i].z-look.z)**2;
  if(d<best){best=d;at=i;}
 }
 return at;
}
export function cycleHall(halls:readonly MapHall[],look:MapPoint,step:-1|0|1){
 if(!halls.length)return undefined;
 return halls[(nearestHall(halls,look)+step+halls.length)%halls.length];
}
export function hallAtPointer(halls:readonly MapHall[],p:MapPoint,size:number,width:number){
 const at=nearestHall(halls,p),h=halls[at];
 return h&&Math.hypot(p.x-h.x,p.z-h.z)*width<=size*7?at:-1;
}
