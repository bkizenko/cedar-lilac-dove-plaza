/**
 * Scope geometry: which halls and buildings a village / region / realm scope covers, and where its camera jump points.
 * Regions are clusters of up to seven halls round a seat (DESIGN 4.3). A region's governor is read from
 * state.governance by seat hall id (see policy.stewardFor).
 */
import type {Game} from '../sim';
import type {Building} from '../types';
import {SCOPE_RADIUS,closestHall} from './hallGeometry';
import {REALM_RULES,type Region,type Scope} from './schema';

export {SCOPE_RADIUS,closestHall};
const playerHalls=(g:Game)=>g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0);
export function hallsOf(g:Game,scope:Scope):Building[]{
 const halls=playerHalls(g);
 if(scope.kind==='realm')return halls;
 if(scope.kind==='village')return halls.filter(b=>b.id===scope.hallId);
 const r=g.state.realm?.regions.find(x=>x.id===scope.regionId);if(!r)return [];
 return halls.filter(b=>r.hallIds.includes(b.id));
}
/** Player buildings inside the scope: the realm covers all of them; a village or region covers those near its halls. */
export function buildingsIn(g:Game,scope:Scope):Building[]{
 const own=g.state.buildings.filter(b=>b.team===0&&b.hp>0);
 if(scope.kind==='realm')return own;
 const halls=hallsOf(g,scope);
 const all=playerHalls(g);
 return own.filter(b=>{
  const owner=closestHall(all,b);
  return owner&&halls.includes(owner)&&Math.hypot(owner.x-b.x,owner.z-b.z)<=SCOPE_RADIUS;
 });
}
export function scopeCentre(g:Game,scope:Scope):{x:number;z:number}{
 const h=hallsOf(g,scope)[0];if(h)return {x:h.x,z:h.z};
 const leader=g.state.units.find(u=>u.team===0&&u.type==='leader'&&u.hp>0);return leader?{x:leader.x,z:leader.z}:{x:0,z:0};
}
export function scopeLabel(g:Game,scope:Scope):string{
 if(scope.kind==='realm')return 'The realm';
 if(scope.kind==='region')return g.state.realm?.regions.find(r=>r.id===scope.regionId)?.name??'A region';
 const halls=playerHalls(g),i=halls.findIndex(b=>b.id===scope.hallId);
 return i<=0?'Home village':`Village ${i+1}`;
}
/** Groups halls into a region round a seat. Returns the region or a reason. */
export function defineRegion(g:Game,seatHallId:number,hallIds:number[],name:string):Region|string{
 const realm=g.state.realm;if(!realm)return 'Realm records are off in this game';
 const halls=new Set(playerHalls(g).map(b=>b.id));if(!halls.has(seatHallId))return 'The seat must be one of your halls';
 if(realm.regions.length>=REALM_RULES.maxRegions)return 'Too many regions';
 const taken=new Set(realm.regions.flatMap(r=>r.hallIds));
 const ids=[...new Set([seatHallId,...hallIds])].filter(h=>halls.has(h)&&!taken.has(h)).slice(0,REALM_RULES.hallsPerRegion);
 if(!ids.includes(seatHallId))return 'That hall already belongs to a region';
 const r:Region={id:realm.nextId++,seatHallId,hallIds:ids,name:name.slice(0,80)||'Region'};realm.regions.push(r);return r;
}
