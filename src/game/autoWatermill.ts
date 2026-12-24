import type {Game} from './sim';
import {BUILDINGS} from './constants';
import {riverSections,sectionCentrelinePoint} from './waterSections';
import {millWorkRate} from './millPower';
import {spacingClear,placementKeepsEntrances} from './entrances';
import {rivalKnowsFn} from './rivalDevelopment';
import {mindReserved} from './mind/runtime';
import {siteReachable} from './settlements/siteReach';
type P={x:number;z:number};
/** Bounded, dry, actually powered river-bank sites for an ordinary mill need.
 * A wheel with < half the nominal rate is not worth the extra infrastructure. */
export function poweredWatermillSpot(g:Game,team:number,anchor:P,accept:(p:P)=>boolean=()=>true):P|null{
 if(g.tribe(team).age<BUILDINGS.watermill.age)return null;
 const known=team===0?(p:P)=>g.exploredAt(p.x,p.z):(k=>(p:P)=>k(p.x,p.z))(rivalKnowsFn(g,team)),radius=72,candidates=new Map<string,P>();
 const halls=g.state.buildings.filter(b=>b.type==='townhall'&&b.team===team&&b.hp>0&&g.finished(b));
 const dist=(p:P,q:P)=>Math.hypot(p.x-q.x,p.z-q.z);
 const near=riverSections(g).map(s=>({s,p:sectionCentrelinePoint(s,anchor)})).filter(({p})=>dist(p,anchor)<radius+30).sort((a,b)=>dist(a.p,anchor)-dist(b.p,anchor)).slice(0,8);
 for(const {s,p} of near){
  const a=s.pts[0],b=s.pts.at(-1)!,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len;
  for(const along of [0,-10,10,-20,20])for(const side of [-1,1])for(const offset of [3.5,4.5,5.5]){
   const d=s.riverWidthMetres/2+offset;if(d>29)continue;
   const q={x:+(p.x+along*ux-side*uz*d).toFixed(1),z:+(p.z+along*uz+side*ux*d).toFixed(1)};
   const range=dist(q,anchor);if(range>radius||range<9||halls.some(h=>dist(q,h)+1<range))continue;
   candidates.set(q.x+':'+q.z,q);
  }
 }
 // The best stream wins, not the nearest: a wheel by a fall is worth a longer walk with the sacks.
 const ranked=[...candidates.values()].filter(p=>known(p)&&g.walkable(p.x,p.z)).map(p=>({p,rate:millWorkRate(g,{type:'watermill',...p})})).filter(r=>r.rate>=.5)
  .map(r=>({...r,worth:r.rate*(1-dist(r.p,anchor)/(2*radius))})).sort((a,b)=>b.worth-a.worth||dist(a.p,anchor)-dist(b.p,anchor));
 for(const {p} of ranked.slice(0,48)){
  if(!spacingClear(g,'watermill',p.x,p.z)||!placementKeepsEntrances(g,'watermill',p.x,p.z)||g.state.mind&&mindReserved(g,team,p.x,p.z,'watermill'))continue;
  if(g.placementIssue('watermill',p.x,p.z,team)||!accept(p)||!siteReachable(g,anchor,p))continue;
  return p;
 }
 return null;
}
/** The nearest bank where a mill can stand, for a pointer held over or beside the river. */
export function millSnap(g:Game,x:number,z:number,team=0):P|null{
 if(!g.placementIssue('watermill',x,z,team))return{x,z};let best:P|null=null,bd=Infinity;
 for(const s of riverSections(g)){const c=sectionCentrelinePoint(s,{x,z});if(Math.hypot(c.x-x,c.z-z)>s.riverWidthMetres/2+14)continue;
  const a=s.pts[0],b=s.pts.at(-1)!,len=Math.hypot(b.x-a.x,b.z-a.z)||1,ux=(b.x-a.x)/len,uz=(b.z-a.z)/len;
  for(const along of [0,-4,4,-8,8])for(const side of [-1,1])for(const off of [3.5,4.5,5.5]){const d=s.riverWidthMetres/2+off,p={x:c.x+along*ux-side*uz*d,z:c.z+along*uz+side*ux*d},m=Math.hypot(p.x-x,p.z-z);if(m<bd&&m<18&&!g.placementIssue('watermill',p.x,p.z,team)){best=p;bd=m;}}}
 return best;
}
