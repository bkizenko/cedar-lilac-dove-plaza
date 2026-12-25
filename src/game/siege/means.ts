/** Which means a commander takes against the wall before him, and which means a town has to fear. One reckoning for every people: seconds until the way is open, counting the making,
 *  the hauling, the work itself and those who stand on the wall. Nothing here knows more than the people do: only crafts that work for them are weighed. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {waysTo} from '../approach';
import {campaignsAgainst,type InvasionCampaign} from '../rivalInvasion';
import {societyRelation} from '../societyRelations';
import {ensureMethodRecord,methodWorking,methodsOn,teamTracked} from '../methods/state';
import {beginMethodTrial} from '../methods/trial';
import {DEVICE_DEFS,DEVICE_KINDS,breachTime,deriveDevice,type DeviceKind} from './rules';
import {siegeGate} from './gates';
import {buildOnSpot,commissionDevice,commissionIssue,crewIssue,deployDevice,isLive,spotIssue,targetOk} from './devices';
import {craftShop} from './riding';

export const MEANS={/** a way by hand this short needs no engines */byHand:60,/** worse than this, and hands are no way at all */hopeless:900,/** engines must beat bare hands by this much */better:.75,look:15,perSpotDevice:5,maxDevices:4,/** most seconds a host at home waits for its engines */homeWait:260,
 guardMetres:20,/** how much each man on the wall slows those who must come close */guardCost:{escalade:.45,breach:.12,ramp:.1,mine:.02,missile:.02,cover:0},screenFrom:2} as const;
const M=MEANS,dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const armed=(u:Unit)=>u.hp>0&&!u.prisoner&&(!!u.militia||!['worker','leader'].includes(u.type));
const guardsAt=(g:Game,b:Building)=>g.state.units.filter(u=>u.team===b.team&&armed(u)&&dist(u,b)<=M.guardMetres).length+2*g.state.buildings.filter(t=>t.team===b.team&&t.type==='watchtower'&&t.hp>0&&g.finished(t)&&dist(t,b)<=M.guardMetres).length;
const wet=(g:Game,b:Building)=>g.state.buildings.some(o=>o.type==='moat'&&o.hp>0&&dist(o,b)<=6.5);
/** Seconds until this kind has opened this wall, everything counted. */
export function meansSeconds(g:Game,kind:DeviceKind,wall:Building,from:{x:number;z:number},hands:number,guards:number,ready=false):number{
 const d=DEVICE_DEFS[kind],crew=Math.min(d.maxCrew,Math.max(1,Math.floor(hands/3)));if(crew<d.minCrew||d.role==='cover')return Infinity;if(kind==='mine'&&wet(g,wall))return Infinity;
 const make=ready?0:deriveDevice(kind,d.sections).workSeconds/(1+.6*Math.min(4,hands-1)),work=breachTime(kind,wall,crew),haul=Math.max(0,dist(from,wall)-d.range*.7)/(1.1*(d.haul??1));
 if(d.role==='escalade'&&guards>=hands*.6)return Infinity; // nobody climbs into a hedge of spears
 return (make+haul+work)*(1+guards*M.guardCost[d.role]);
}
export type SiegeStudy={/** nothing bars the way */open:boolean;wall?:Building;/** seconds with what they carry in their hands */byHand:number;guards:number};
export function studyTown(g:Game,team:number,hall:Building,men:readonly Unit[],from:{x:number;z:number}):SiegeStudy{
 const way=waysTo(g,hall,team,men)(from);if(!way)return{open:false,byHand:1e6,guards:0};if(!way.wall)return{open:true,byHand:0,guards:0};
 return{open:false,wall:way.wall,byHand:Math.max(0,way.seconds-dist(from,hall)/4),guards:guardsAt(g,way.wall)};
}
/** The kinds worth making, best first. */
export function rankMeans(g:Game,team:number,wall:Building,from:{x:number;z:number},hands:number,guards:number,may:(k:DeviceKind)=>boolean){
 return DEVICE_KINDS.filter(may).map(kind=>({kind,seconds:meansSeconds(g,kind,wall,from,hands,guards)})).filter(x=>x.seconds<1e5).sort((a,b)=>a.seconds-b.seconds);
}
/** What a wall that has stopped them teaches people who have never climbed one. */
const LESSONS:readonly string[]=['fort.ladders','fort.mantlet','fort.batteringRam','fort.ramp','fort.mining'];
export function wallTeaches(g:Game,team:number,much=.5):void{
 if(!methodsOn(g)||!teamTracked(g,team))return;const id=LESSONS.find(m=>!methodWorking(g,team,m));if(!id)return;
 const r=ensureMethodRecord(g,team,id);if(!r)return;r.ceiling=1;r.insight=Math.min(1,r.insight+much);if(r.insight>=1&&!r.pending)beginMethodTrial(g,team,id,{afield:true});
}
type Watch={at:number;study?:SiegeStudy;asked?:boolean};
const watches=new WeakMap<Game,Map<number,Watch>>();
const watchOf=(g:Game,id:number)=>{let m=watches.get(g);if(!m)watches.set(g,m=new Map());let w=m.get(id);if(!w)m.set(id,w={at:-1e9});if(m.size>40)for(const k of m.keys())if(k!==id&&!g.state.rivalInvasion?.campaigns.some(c=>c.id===k&&(c.phase==='marching'||c.phase==='siege')))m.delete(k);return w;};
export const crewIds=(g:Game,team:number)=>new Set((g.state.siege?.devices??[]).filter(d=>d.team===team).flatMap(d=>d.crew));
/** What this engine should strike: the wall in the way, a man-killer the best kept stretch, a mortar the stores. */
function markFor(g:Game,kind:DeviceKind,team:number,hall:Building,wall:Building|undefined,from:{x:number;z:number}):Building|undefined{
 if(kind==='mortar')return g.state.buildings.filter(b=>b.team===hall.team&&['warehouse','barracks','house','townhall'].includes(b.type)&&targetOk(kind,b,team,g)&&dist(b,hall)<60).sort((a,b)=>Number(b.type==='warehouse')-Number(a.type==='warehouse')||dist(a,from)-dist(b,from))[0];
 if(wall&&targetOk(kind,wall,team,g))return wall;const d=DEVICE_DEFS[kind];
 return g.state.buildings.filter(b=>b.team===hall.team&&(['palisade','stonewall','gate','watchtower'].includes(b.type))&&dist(b,hall)<=95&&targetOk(kind,b,team,g)).sort((a,b)=>dist(a,wall??from)-dist(b,wall??from)||a.id-b.id)[0]??(d.targets.includes('any')&&targetOk(kind,hall,team,g)?hall:undefined);
}
/** Finished engines get a crew from the host and go to work. */
export function crewEngines(g:Game,c:InvasionCampaign,hall:Building,men:readonly Unit[],camp:{x:number;z:number}){useEngines(g,c.team,hall,men,camp,watchOf(g,c.id).study?.wall);}
/** The same for any force with a leader of its own, a prepared field too: every ready engine gets the people nearest to it and goes against the wall that bars the way. Call it every few seconds. */
export function useEngines(g:Game,team:number,hall:Building,men:readonly Unit[]=g.state.units.filter(u=>u.team===team&&armed(u)),from?:{x:number;z:number},barrier?:Building){
 const s=g.state.siege;if(!s||!men.length||!s.devices.some(d=>d.team===team&&d.phase==='ready'&&isLive(d)))return;const camp=from??men[men.length>>1],wall=barrier&&barrier.hp>0?barrier:studyTown(g,team,hall,men,camp).wall,busy=crewIds(g,team);let spare=men.filter(u=>!busy.has(u.id)&&u.order!=='attack'&&crewIssue(g,u,team,true)===null);
 for(const d of s.devices){
  if(d.team!==team||d.phase!=='ready'||!isLive(d)||spare.length<2)continue;const def=DEVICE_DEFS[d.kind],mark=markFor(g,d.kind,team,hall,wall,camp);if(!mark||def.role==='cover'&&!s.devices.some(o=>o.team===team&&isLive(o)&&DEVICE_DEFS[o.kind].role!=='cover'))continue;
  const n=Math.min(def.maxCrew,Math.max(def.minCrew,Math.floor(men.length/3))),crew=[...spare].sort((a,b)=>Number(a.range>=8)-Number(b.range>=8)||dist(a,d)-dist(b,d)||a.id-b.id).slice(0,n);
  if(crew.length>=def.minCrew&&deployDevice(g,d.id,mark.id,crew.map(u=>u.id),true).accepted){const ids=new Set(crew.map(u=>u.id));spare=spare.filter(u=>!ids.has(u.id));}
 }
}
/** A host before a town: does it wait for its means, or go in now? Called once a second while it stands at the halt; the looking is done now and then. */
export function waitsForMeans(g:Game,c:InvasionCampaign,hall:Building,men:readonly Unit[],camp:{x:number;z:number},patience:number):boolean{
 const now=g.state.time,w=watchOf(g,c.id);if(!g.state.siege)return false;
 if(!w.study||now-w.at>=M.look||now<w.at){w.at=now;w.study=studyTown(g,c.team,hall,men,camp);
  const s=w.study,mine=g.state.siege.devices.filter(d=>d.team===c.team&&isLive(d)&&(!d.site||dist(d.site,camp)<90)),wall=s.wall;
  if(!s.open&&wall&&s.byHand>M.byHand&&men.length>=4){
   if(!w.asked){w.asked=true;wallTeaches(g,c.team);}
   const strikers=mine.filter(d=>DEVICE_DEFS[d.kind].role!=='cover'),hands=men.length-crewIds(g,c.team).size,best=rankMeans(g,c.team,wall,camp,hands,s.guards,k=>spotIssue(g,c.team,k,camp)===null)[0];
   const at=(i:number)=>{const a=i*2.1,p={x:camp.x+Math.cos(a)*6,z:camp.z+Math.sin(a)*6};return g.walkable(p.x,p.z)?p:camp;};
   if(best&&strikers.length<Math.min(3,Math.floor(men.length/6)+1)&&mine.length<M.maxDevices&&best.seconds<s.byHand*M.better)buildOnSpot(g,c.team,best.kind,at(mine.length));
   else if(strikers.length&&s.guards>=M.screenFrom&&mine.length<M.maxDevices&&!mine.some(d=>DEVICE_DEFS[d.kind].role==='cover')){const k=(['pavise','mantlet'] as const).find(k=>spotIssue(g,c.team,k,camp)===null);if(k)buildOnSpot(g,c.team,k,at(mine.length));}
  }
  crewEngines(g,c,hall,men,camp);
 }
 const s=w.study,out=now-(c.arrivedAt??now)>patience;if(s.open||s.byHand<=M.byHand)return false;
 const working=g.state.siege.devices.some(d=>d.team===c.team&&isLive(d)&&DEVICE_DEFS[d.kind].role!=='cover'&&(d.phase!=='ready'||!d.lost)&&(!d.site||dist(d.site,camp)<90)&&dist(d,hall)<1200);
 if(working)return !out;
 return s.byHand>M.hopeless; // before stone with bare hands: they shut the town in and wait for hunger or for their engines
}
/** Before a host leaves home: the engine worth making first for the walls the scout saw, or undefined. */
export function trainFor(g:Game,team:number,hall:Building):DeviceKind|undefined{
 if(!g.state.siege)return undefined;const walls=g.state.buildings.filter(b=>b.team===hall.team&&['palisade','stonewall','gate'].includes(b.type)&&b.hp>0&&dist(b,hall)<=90);if(walls.length<6)return undefined;
 const wall=[...walls].sort((a,b)=>Number(b.type==='stonewall')-Number(a.type==='stonewall')||a.id-b.id)[0],shop=craftShop(g,team);if(!shop||g.state.siege.devices.some(d=>d.team===team&&isLive(d)&&DEVICE_DEFS[d.kind].role!=='cover'))return undefined;
 const near={x:wall.x+40,z:wall.z},best=rankMeans(g,team,wall,near,14,guardsAt(g,wall),k=>commissionIssue(g,team,k,shop.id)===null)[0];if(!best)return undefined;
 // what can be made on the spot as well as at home is made on the spot
 const spot=rankMeans(g,team,wall,near,14,guardsAt(g,wall),k=>!!DEVICE_DEFS[k].onSpot&&siegeGate(g,team,DEVICE_DEFS[k].gate)===null)[0];
 return spot&&spot.seconds<=best.seconds*1.2?undefined:best.kind;
}
export function makeTrain(g:Game,team:number,hall:Building):boolean{const k=trainFor(g,team,hall),shop=k&&craftShop(g,team);return !!k&&!!shop&&commissionDevice(g,team,k,shop.id).accepted;}
export const trainReady=(g:Game,team:number)=>!(g.state.siege?.devices??[]).some(d=>d.team===team&&d.phase==='building'&&!d.site);

/* ---------- the other side of the wall ---------- */
/** The means others could bring against this people: crafts that work for neighbours who are at odds with it, or already on their way. */
export function fearedMeans(g:Game,team:number):DeviceKind[]{
 if(!g.state.siege)return [];const out=new Set<DeviceKind>(),coming=new Set(campaignsAgainst(g,team).map(c=>c.team));
 for(const t of g.state.tribes){if(!t?.alive||t.id===team||t.id===3)continue;const r=societyRelation(g,team,t.id);if(!r.known&&!coming.has(t.id))continue;if(!coming.has(t.id)&&!r.hostile&&r.grievance<.25&&r.trust>.25)continue;
  for(const k of DEVICE_KINDS)if(siegeGate(g,t.id,DEVICE_DEFS[k].gate)===null)out.add(k);}
 return [...out];
}
export type WallAdvice={/** stone rather than timber */stone:boolean;/** earth piled behind and before the wall */earth:boolean;/** a ditch or moat before it */ditch:boolean;/** men and towers on it */towers:boolean;why:string};
/** What a town should build against what it fears. The building lane asks this when it plans a wall. */
export function wallAdvice(g:Game,team:number):WallAdvice{
 const f=fearedMeans(g,team),has=(...k:DeviceKind[])=>k.some(x=>f.includes(x)),guns=has('bombard','siegeGun','heavyGun','railGun'),walls=has('ram','tower','mine'),climb=has('ladder','tower','ramp');
 return{stone:has('ram','catapult')||f.length>0&&!guns,earth:guns||has('trebuchet'),ditch:walls,towers:climb,why:guns?'Guns bring down tall stone. Low walls banked with earth stand.':has('trebuchet')?'Great stones crack a wall. Earth behind it holds.':has('ram')?'Rams break timber. Stone and a ditch stop them.':climb?'They have ladders. Keep men and towers on the wall.':''};
}

