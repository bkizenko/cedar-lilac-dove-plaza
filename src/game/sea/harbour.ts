/** The harbour: what a dock is worth, read from the water it stands in and the parts built onto it.
 * Depth decides which ships can lie alongside, berths how many, the quay how fast goods move, shelter how safe they are.
 * Parts serve every boat that calls, so the more a harbour is used the less each load costs. That is all "economy of scale" means here:
 * nothing is granted for size, fewer steps are walked per load and bigger hulls can be used.
 * Pure reads (short cache), except nothing: works are built in navalPorts.ts. */
import type {Game} from '../sim';
import type {Building} from '../types';
import {portRecord,portTier} from '../navalPorts';
import {PORT_TIERS} from '../navalClasses';
import {currentAt} from '../riverCurrents';
import {yearSecondsOf} from '../calendarPacing';

export const HARBOUR_RULES={
 /** metres out from the dock that boats can lie: from the bank, a jetty, a deep quay */reach:{bank:10,jetty:20,deepQuay:32},
 /** water left under the keel */clearance:.1,/** what digging the harbour adds */dredged:.6,
 /** mud laid down a year at a river mouth / on an open or sheltered shore, and the most there is */siltRiver:.14,siltShore:.02,siltMost:.9,
 shelterMetres:140,breakwaterOpen:.35,berthsEach:3,jettyBerths:2,
 /** loads moved for each time somebody walks: over a beach, off a dock, along a jetty; a crane and a deep quay multiply it */handling:{beach:.7,dock:1,jetty:1.5,crane:2,deepQuay:1.25,steam:1.8},steamAge:6,
 /** a ship too deep for the quay is emptied through small boats */lighters:.4,
 beachDraft:.9,nearMetres:30,cacheSeconds:45,hullsLeast:12,hullsMost:60}as const;
const R=HARBOUR_RULES;
type P={x:number;z:number};const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
export type HarbourSite={/** depth of water within reach of bank, jetty, deep quay */depth:{bank:number;jetty:number;deepQuay:number};/** 0 open sea … 1 closed in */shelter:number;/** a river brings mud */river:boolean};
export type Harbour={dockId:number;team:number;berths:number;lying:number;/** deepest hull that can lie alongside, metres */draft:number;shelter:number;river:boolean;/** metres of mud since the last digging */silt:number;/** loads moved per walk */handling:number;storesHere:boolean;/** 0 bare landing … towards 1, a great port */scale:number;name:string};
type Row={until:number;state:object;rev:number;site:HarbourSite};
const sites=new WeakMap<Game,Map<number,Row>>();
/** What nature gives here. Ships need deep water close in; high ground around it breaks the waves. */
export function siteOf(g:Game,at:P&{id?:number}):HarbourSite{
 let m=sites.get(g);if(!m)sites.set(g,m=new Map());const key=at.id??-1,old=key>=0?m.get(key):undefined,rev=g.navigationRevision();
 if(old&&old.state===g.state&&old.until>g.state.time)return old.site;
 const depth={bank:0,jetty:0,deepQuay:0};let river=false,closed=0;
 for(let i=0;i<16;i++){const dx=Math.cos(i*Math.PI/8),dz=Math.sin(i*Math.PI/8);let wet=false;
  for(let r=2;r<=R.reach.deepQuay;r+=2){const x=at.x+dx*r,z=at.z+dz*r;if(!g.withinWorld(x,z,4))break;const d=g.waterAt(x,z)-g.height(x,z);if(d<=.05){if(wet)break;if(r>R.reach.bank)break;continue;}wet=true;
   if(r<=R.reach.bank)depth.bank=Math.max(depth.bank,d);if(r<=R.reach.jetty)depth.jetty=Math.max(depth.jetty,d);depth.deepQuay=Math.max(depth.deepQuay,d);
   if(!river&&r%8===0&&(currentAt(g,x,z)?.speed??0)>.06)river=true;}}
 for(let i=0;i<24;i++){const dx=Math.cos(i*Math.PI/12),dz=Math.sin(i*Math.PI/12);for(let r=12;r<=R.shelterMetres;r+=8){const x=at.x+dx*r,z=at.z+dz*r;if(!g.withinWorld(x,z,4))break;if(g.height(x,z)>g.waterAt(x,z)+.4){closed++;break;}}}
 const site={depth,shelter:closed/24,river};if(key>=0){if(m.size>200)m.clear();m.set(key,{until:g.state.time+R.cacheSeconds,state:g.state,rev,site});}return site;
}
const has=(g:Game,id:number,w:'jetty'|'crane'|'deepQuay'|'warehouse'|'breakwater')=>!!portRecord(g,id)?.works[w];
export const siltOf=(g:Game,d:Building,site=siteOf(g,d))=>{const p=portRecord(g,d.id);if(!p?.works.jetty)return 0;const since=p.works.dredge?.builtAt??p.works.jetty.builtAt;return Math.min(R.siltMost,Math.max(0,g.state.time-since)/yearSecondsOf(g.state)*(site.river?R.siltRiver:R.siltShore)*(p.works.breakwater?1.25:1));};
/** Room for boats: the bank holds two, every part adds its own. */
export const berthsOf=(g:Game,d:Pick<Building,'id'>)=>{const p=portRecord(g,d.id);return PORT_TIERS[portTier(g,d)].moorage+(p?.works.jetty?R.jettyBerths:0)+R.berthsEach*(p?.works.berths?.n??(p?.works.berths?1:0));};
export function draftOf(g:Game,d:Building){const p=portRecord(g,d.id)?.works,site=siteOf(g,d),w=p?.deepQuay?site.depth.deepQuay:p?.jetty?site.depth.jetty:site.depth.bank;
 return Math.max(R.beachDraft,w+(p?.dredge?R.dredged:0)-siltOf(g,d,site)-R.clearance);}
export function handlingOf(g:Game,d:Building){const H=R.handling,id=d.id;if(!has(g,id,'jetty'))return H.dock;
 return H.jetty*(has(g,id,'crane')?H.crane*((g.tribe(d.team)?.age??0)>=R.steamAge?H.steam:1):1)*(has(g,id,'deepQuay')?H.deepQuay:1);}
export function harbourOf(g:Game,d:Building):Harbour{
 const site=siteOf(g,d),berths=berthsOf(g,d),handling=handlingOf(g,d),store=has(g,d.id,'warehouse'),lying=(g.state.boats??[]).filter(b=>b.team===d.team&&b.hp>0&&dist(b,d)<=R.nearMetres).length;
 const size=(berths-2)/4+(handling-1)/2+(store?.6:0),scale=size/(size+3);
 return{dockId:d.id,team:d.team,berths,lying,draft:draftOf(g,d),shelter:has(g,d.id,'breakwater')?1-(1-site.shelter)*R.breakwaterOpen:site.shelter,river:site.river,silt:siltOf(g,d,site),handling,storesHere:store,scale,name:sizeName(berths,scale)};
}
export const sizeName=(berths:number,scale:number)=>scale>=.72?'Great port':scale>=.5?'Port':scale>=.25?'Harbour':berths>2?'Jetty':'Landing';
export const docksOf=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.type==='dock'&&b.hp>0&&g.finished(b));
/** The dock a boat or person is at. */
export function dockAt(g:Game,p:P,team?:number,metres:number=R.nearMetres){let best:Building|undefined,d=metres;for(const b of g.state.buildings){if(b.type!=='dock'||b.hp<=0||team!==undefined&&b.team!==team||!g.finished(b))continue;const n=dist(b,p);if(n<=d){d=n;best=b;}}return best;}
/** Loads moved per walk between this water and the shore, for a hull of this draught. */
export function quayHandling(g:Game,p:P,draft:number,team?:number){const d=dockAt(g,p,team);if(!d)return R.handling.beach*(draft>R.beachDraft?R.lighters:1);return handlingOf(g,d)*(draft>draftOf(g,d)+.05?R.lighters:1);}
/** How far a people's best harbour has come, 0 to 1. A big port sells the same crossing cheaper, so it draws trade. */
export function portScale(g:Game,team:number){let m=scales.get(g.state);if(!m)scales.set(g.state,m=new Map());const old=m.get(team);if(old&&old.until>g.state.time&&old.until-g.state.time<=10)return old.n;let n=0;if(g.state.naval?.ports.some(p=>p.team===team))for(const d of docksOf(g,team))n=Math.max(n,harbourOf(g,d).scale);m.set(team,{until:g.state.time+10,n});return n;}
const scales=new WeakMap<object,Map<number,{until:number;n:number}>>();
/** How much two harbours ease the trade between them. A great quay facing a bare beach helps little: goods must be landed at both ends. */
export const portsEase=(g:Game,a:number,b:number)=>Math.sqrt(portScale(g,a)*portScale(g,b));
/** Hulls a people can keep: as many as have a place to lie, and never fewer than twelve. */
export const hullLimit=(g:Game,team:number)=>Math.min(R.hullsMost,Math.max(R.hullsLeast,docksOf(g,team).reduce((n,d)=>n+berthsOf(g,d),0)));
/** Shelter against storms at this spot, 0 to 1. */
export function shelterAt(g:Game,p:P){const d=dockAt(g,p);return d?harbourOf(g,d).shelter:0;}
