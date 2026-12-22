import type {Game} from './sim';
import {BUILDINGS,TILE} from './constants';
import {riverSections,sectionCentrelinePoint} from './waterSections';
import {millWorkRate} from './millPower';
import {spacingClear,placementKeepsEntrances} from './entrances';
import {mindReserved} from './mind/runtime';
import {siteReachable} from './settlements/siteReach';
type P={x:number;z:number};
/** Bounded, dry, actually powered river-bank sites for an ordinary mill need.
 * A wheel with < half the nominal rate is not worth the extra infrastructure. */
export function poweredWatermillSpot(g:Game,team:number,anchor:P,accept:(p:P)=>boolean=()=>true):P|null{
 if(g.tribe(team).age<BUILDINGS.watermill.age)return null;
 const radius=72,candidates=new Map<string,P>();
 const halls=g.state.buildings.filter(b=>b.type==='townhall'&&b.team===team&&b.hp>0&&g.finished(b));
 const dist=(p:P,q:P)=>Math.hypot(p.x-q.x,p.z-q.z);
 const near=riverSections(g).map(s=>({s,p:sectionCentrelinePoint(s,anchor)})).filter(({p})=>dist(p,anchor)<radius+30).sort((a,b)=>dist(a.p,anchor)-dist(b.p,anchor)).slice(0,8);
 for(const {s,p} of near){
  const a=s.pts[0],b=s.pts.at(-1)!,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len;
  for(const along of [0,-10,10,-20,20])for(const side of [-1,1])for(const offset of [7,12,18]){
   const d=s.riverWidthMetres/2+offset;if(d>29)continue;
   const q={x:Math.round((p.x+along*ux-side*uz*d)/TILE)*TILE,z:Math.round((p.z+along*uz+side*ux*d)/TILE)*TILE};
   const range=dist(q,anchor);if(range>radius||range<9||halls.some(h=>dist(q,h)+1<range))continue;
   candidates.set(q.x+':'+q.z,q);
  }
 }
 let checked=0;
 for(const p of [...candidates.values()].sort((a,b)=>dist(a,anchor)-dist(b,anchor))){
  if(team===0&&!g.exploredAt(p.x,p.z)||!g.walkable(p.x,p.z))continue;
  if(millWorkRate(g,{type:'watermill',...p})<.5)continue;
  if(++checked>36)break;
  if(!spacingClear(g,'watermill',p.x,p.z)||!placementKeepsEntrances(g,'watermill',p.x,p.z)||g.state.mind&&mindReserved(g,team,p.x,p.z,'watermill'))continue;
  if(g.placementIssue('watermill',p.x,p.z,team)||!accept(p)||!siteReachable(g,anchor,p))continue;
  return p;
 }
 return null;
}
