/** Read-only village activity for the renderer and map. A finished hall isn't
 * inhabited simply because it exists or has a party assigned to it. */
import type {Game} from '../game/sim';
import type {Building} from '../game/types';
import type {GraphicsQuality} from '../game/graphics';

export const HALL_LOCAL_METRES=90;
export type HallLife='building'|'empty'|'settling'|'occupied';
export type HallLifeRow={hall:Building;life:HallLife;local:number;assigned:number};
export function hallLife(g:Game):HallLifeRow[]{
 const rows:HallLifeRow[]=g.state.buildings.filter(b=>b.hp>0&&b.team===0&&b.type==='townhall').map(hall=>({hall,life:g.finished(hall)?'empty':'building',local:0,assigned:0}));
 const byId=new Map(rows.map(r=>[r.hall.id,r]));
 for(const u of g.state.units??[]){
  if(u.team!==0||u.hp<=0||u.prisoner)continue;
  let row=u.homeHall===undefined?undefined:byId.get(u.homeHall);
  // Explicit assignments stay attached to that village while a resident
  // travels. A legacy unassigned local may belong to its nearest hall.
  if(!row&&u.homeHall===undefined&&!u.foundingJourney&&!u.expedition&&!u.visit&&!u.envoy&&!u.tributeJourney){
   let best=HALL_LOCAL_METRES;
   for(const r of rows){if(r.life==='building')continue;const d=Math.hypot(u.x-r.hall.x,u.z-r.hall.z);if(d<best||d===best&&(!row||r.hall.id<row.hall.id)){row=r;best=d;}}
  }
  if(!row)continue;row.assigned++;
  if(row.life==='building'||u.foundingJourney||u.expedition||u.visit||u.envoy||u.tributeJourney||Math.hypot(u.x-row.hall.x,u.z-row.hall.z)>HALL_LOCAL_METRES)continue;
  row.local++;
 }
 for(const r of rows)if(r.life!=='building')r.life=r.local?'occupied':r.assigned?'settling':'empty';
 return rows;
}

export type VillageActivityMark={building:Building;kind:HallLife|'construction'|'production';progress:number};
type Track={progress:number;until:number};
/** Recent measured advancement, not a forecast or a queued order. Track
 * building IDs rather than object identity so worker presentation packets
 * may replace all entity objects without losing the signal. */
export class VillageActivityRead{
 private time=-Infinity;
 private seed:number|undefined;
 private builds=new Map<string,Track>();
 private crafts=new Map<number,Track>();
 read(g:Game):VillageActivityMark[]{
  const now=g.state.time;
  if(this.seed!==g.state.seed||now<this.time){this.builds.clear();this.crafts.clear();}
  this.seed=g.state.seed;this.time=now;
  const marks:VillageActivityMark[]=hallLife(g).map(r=>({building:r.hall,kind:r.life,progress:r.life==='building'?Math.max(0,Math.min(1,r.hall.build)):1}));
  const builds=new Map<string,Track>(),crafts=new Map<number,Track>(),live=new Map<number,Building>();
  const advance=(previous:Track|undefined,progress:number)=>({progress,until:previous&&progress>previous.progress?now+2:previous?.until??-Infinity});
  for(const b of g.state.buildings){
   if(b.hp<=0||b.team!==0)continue;live.set(b.id,b);
   if(b.type==='townhall'&&!g.finished(b))continue; // hall already has progress bar
   const project=!g.finished(b)&&!b.plannedCost?{key:'build',progress:b.build}:b.expansion?.paid?{key:'expand',progress:b.expansion.progress}:b.renovation?.phase==='working'&&!b.renovation.blockedReason?{key:'renovate',progress:b.renovation.progress/Math.max(1e-9,b.renovation.duration)}:undefined;
   if(!project||b.planPaused)continue;
   const key=b.id+':'+project.key,track=advance(this.builds.get(key),project.progress);builds.set(key,track);
   if(track.until>=now&&project.progress<1)marks.push({building:b,kind:'construction',progress:Math.max(0,Math.min(1,project.progress))});
  }
  const activeSites=new Set<number>(),living=new Set(g.state.units.filter(u=>u.hp>0&&!u.prisoner).map(u=>u.id));
  for(const p of g.state.production?.projects??[]){
   if(p.team!==0||p.phase!=='working'||p.blockedReason||p.actorId===null||!living.has(p.actorId))continue;
   const b=live.get(p.workplace);if(!b||!g.finished(b))continue;
   const track=advance(this.crafts.get(p.id),p.progress);crafts.set(p.id,track);
   if(track.until>=now&&!activeSites.has(b.id)){activeSites.add(b.id);marks.push({building:b,kind:'production',progress:1});}
  }
  this.builds=builds;this.crafts=crafts;
  return marks;
 }
}
export const VILLAGE_ACTIVITY_CAPS:Readonly<Record<GraphicsQuality,number>>={low:24,med:48,high:80};
export function admitVillageActivity(marks:readonly VillageActivityMark[],quality:GraphicsQuality,cx:number,cz:number,visible:(b:Building)=>boolean){
 const distance=(m:VillageActivityMark)=>(m.building.x-cx)**2+(m.building.z-cz)**2;
 return marks.filter(m=>visible(m.building)).sort((a,b)=>distance(a)-distance(b)||a.building.id-b.building.id||a.kind.localeCompare(b.kind)).slice(0,VILLAGE_ACTIVITY_CAPS[quality]);
}
