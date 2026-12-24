/**
 * Motive measures (design section 2.2, M1..M9). Each is a PURE function of the live game: 0..1 with a cause line.
 * Nothing here mutates the Game, draws a random number or reads the clock. Not re-exported from motives/index.ts
 * (it reads the whole game); import this file directly.
 *
 * Two uses, one function: with a `site` the score answers "how strong is this reason to found a hall HERE" (the
 * founding card, a rival's or a newcomer's site choice); without one it answers "how strong is this reason for this
 * society right now" (the best candidate it can find, or a society-wide reading).
 *
 * Border and proximity conflict is a real incentive to expand (Boris, 21:57): M6 scores a contested or thinly held
 * frontier next to a rival (claims and border messages in frontiers.ts / defenseNeighbors.ts) and scores open land
 * that touches a rival's claim as worth taking before they do.
 */
import type {Game} from '../sim';
import type {Building,ResourceNode,Unit} from '../types';
import {clamp01,round} from '../rulerCore';
import {MOTIVE_IDS,type MotiveId} from './index';
import {LIVE_THRESHOLD} from './defs';
import {reserveSeconds,isDependent} from '../settlement';
import {rulersEnabled,expansionInputs,expansionOf,unrestOf,livingPeople} from '../rulersRuntime';
import {societyRelation} from '../societyRelations';
import {rivalKnows} from '../rivalDevelopment';
import {frontierValue} from '../frontiers';
import {routeCorridors,corridorOwner,ROUTE_RULES,routesEnabled} from '../routeWear';
import {stationsOf} from '../waystations';
import {liveWonders} from '../wonderRules';
import {ruinsOf} from '../ruinsWorld';
import {provinceAt} from '../ecologicalProvinces';
import {measureVillageWorkload} from '../villageWorkload';

export type MotiveSite={x:number;z:number};
export type MotiveReading={id:MotiveId;score:number;cause:string;live:boolean};
export const MOTIVE_RULES={version:1,
 /** a hall at a site stands within this of the nodes it would serve */siteReachMetres:70,
 /** a carry shorter than this costs nothing worth a hall; the score is full 450 m beyond it */carryFreeMetres:150,carrySpanMetres:450,
 /** a hall is placed no closer than this to another (constants.ts) */hallSpacingMetres:75,
 /** a rival claim is "next to us" within this of its hall; inside coreMetres it is the rival's own ground */borderReachMetres:260,rivalCoreMetres:70,
 /** a hostile neighbour can "reach" us within this */threatReachMetres:420,fortLineMetres:60,
 /** open ground: no building of anyone within this of a site */openMetres:45,
 /** a rival's claim at or inside this of our frontier post is a live contest (frontiers.ts needs guards from 110/180) */contestMetres:180,
 ringMetres:140,ringBearings:8,
 ruinReachMetres:140,claimMetres:80} as const;
const FORTS=['watchtower','barracks','keep'];
const STORES=['townhall','warehouse','barracks'];
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const live=(score:number)=>score>=LIVE_THRESHOLD;
const make=(id:MotiveId,score:number,cause:string):MotiveReading=>{const s=round(clamp01(score),3);return {id,score:s,cause:cause||'nothing presses on this society',live:live(s)};};
const nameOf=(g:Game,t:number)=>g.tribe(t)?.name||`society ${t}`;
const who=(g:Game,team:number)=>team===0?'your':nameOf(g,team)+"'s";

const hallsOf=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
const storesOf=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&STORES.includes(b.type)&&b.hp>0&&g.finished(b));
const nearestOf=<T extends {x:number;z:number}>(list:readonly T[],p:{x:number;z:number}):{item:T;d:number}|null=>{let best:T|null=null,d=Infinity;for(const o of list){const k=dist(o,p);if(k<d){d=k;best=o;}}return best?{item:best,d}:null;};
const knows=(g:Game,team:number,x:number,z:number)=>team===0?g.exploredAt(x,z):rivalKnows(g,team,x,z);
const rulersOn=(g:Game,team:number)=>rulersEnabled(g)&&!!g.state.rulers?.societies[String(team)];

/** Halls of other living societies this society has seen (frontiers.ts observedSettlements: dated sightings, never a live list). */
export function knownRivalHalls(g:Game,team:number){
 const out:{owner:number;x:number;z:number}[]=[];
 for(const o of g.state.observedSettlements??[])if(o.observer===team&&o.owner!==team&&o.owner!==3&&o.active&&g.tribe(o.owner)?.alive!==false)out.push({owner:o.owner,x:o.x,z:o.z});
 return out;
}
const hostileTo=(g:Game,team:number,other:number)=>{const r=societyRelation(g,team,other);return r.hostile||r.grievance>.35;};

// ---------------- M1 metal and located goods
const NODE_WEIGHT:Record<string,number>={stone:.6,copper:.9,iron:.9,tin:1,brine:1,silverLead:1,gold:1.2};
function metal(g:Game,team:number,site?:MotiveSite):MotiveReading{
 const R=MOTIVE_RULES,stores=storesOf(g,team);
 if(!stores.length)return make('metal',0,'no store yet to measure a carry from');
 const nodes:ResourceNode[]=[...g.state.copper,...g.state.iron,...g.state.stones,...(g.state.lodes??[])];
 let best=0,cause='';
 for(const n of nodes){
  if(n.amount<=0||(site&&dist(n,site)>R.siteReachMetres)||!knows(g,team,n.x,n.z))continue;
  const near=nearestOf(stores,n);if(!near)continue;
  const s=(NODE_WEIGHT[n.kind]??.5)*clamp01((near.d-R.carryFreeMetres)/R.carrySpanMetres);
  if(s>best){best=s;cause=`${n.kind==='silverLead'?'silver-lead':n.kind} lies ${Math.round(near.d)} m from ${team===0?'your':'its'} nearest store${site?`; a hall here would serve it`:''}`;}
 }
 return make('metal',best,cause||(site?'no known metal or lode within reach of this site':'every known metal lies near a store'));
}

// ---------------- M2 port of call and chokepoint
function port(g:Game,team:number,site?:MotiveSite):MotiveReading{
 const R=MOTIVE_RULES,day=ROUTE_RULES.dayWalkMetres,stores=storesOf(g,team);
 const built=stationsOf(g).filter(s=>s.team===team&&s.stage>=1);
 let best=0,cause='';
 const consider=(ax:number,az:number,bx:number,bz:number,len:number,sheltered:number,label:string)=>{
  if(len<=day)return;
  const gap=len/(sheltered+1),s=clamp01((gap/day-.85)/.85);if(s<=0)return;
  let k=s;
  if(site){ // the site must lie on the route, in a stretch that has no shelter
   const dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((site.x-ax)*dx+(site.z-az)*dz)/l2)),px=ax+dx*t,pz=az+dz*t;
   const off=Math.hypot(site.x-px,site.z-pz);if(off>R.siteReachMetres)return;
   const nearShelter=Math.min(...built.map(b=>dist(b,site)),...stores.map(b=>dist(b,site)),Infinity);
   if(nearShelter<day*.3)return;
   k=s*(1-off/(R.siteReachMetres*1.5))*Math.min(1,Math.sin(Math.PI*Math.max(.05,Math.min(.95,t)))*1.2);
  }
  if(k>best){best=k;cause=`${label}: no shelter for ${Math.round(gap)} m, over a day's walk of ${Math.round(day)} m`;}
 };
 if(routesEnabled(g))for(const c of routeCorridors(g)){
  if(corridorOwner(c)!==team&&!(c.byTeam[String(team)]>0))continue;
  consider(c.ax,c.az,c.bx,c.bz,c.len,built.filter(s=>s.corridor===c.id).length,'a worn route');
 }
 for(const r of g.state.routes){
  if(!r.caravan||team!==0)continue;
  const rival=hallsOf(g,r.team);if(!rival.length)continue;
  for(const s of stores){const n=nearestOf(rival,s);if(n)consider(s.x,s.z,n.item.x,n.item.z,n.d,built.filter(b=>dist(b,s)+dist(b,n.item)<n.d*1.15).length,`the caravan road to ${r.rival}`);}
 }
 return make('port',best,cause||'no route in use runs a day or more without shelter');
}

// ---------------- M3 land hunger
const crowdingOf=(g:Game,team:number)=>{
 const cap=Math.max(1,g.popCap(team)),pop=g.popNow(team);
 const c=rulersOn(g,team)?expansionInputs(g,team)?.crowding:undefined;
 return {pop,cap,crowding:c??clamp01((pop/cap-.6)/.4)};
};
const openAt=(g:Game,p:MotiveSite)=>clamp01(1-g.state.buildings.filter(b=>dist(b,p)<MOTIVE_RULES.openMetres*1.1).length/4);
function land(g:Game,team:number,site?:MotiveSite):MotiveReading{
 const {pop,cap,crowding}=crowdingOf(g,team);
 if(crowding<=0)return make('land',0,`${pop} of ${cap} housed: no crowding`);
 if(!site){const o=rulersOn(g,team)?expansionInputs(g,team)?.openLand??.5:.5;return make('land',crowding*(.5+.5*o),`${pop} of ${cap} housed${o>.5?' and open land lies within reach':''}`);}
 const own=nearestOf(hallsOf(g,team),site),taken=own&&own.d<MOTIVE_RULES.hallSpacingMetres,open=openAt(g,site);
 if(taken)return make('land',0,'this ground is already inside a hall of the society');
 return make('land',crowding*(.5+.5*open),`${pop} of ${cap} housed; ${open>.7?'open ground here':'ground here is partly taken'}`);
}

// ---------------- M4 exile and faction defeat
function exile(g:Game,team:number):MotiveReading{
 if(!rulersOn(g,team))return make('exile',0,'no unrest is measured here');
 const u=unrestOf(g,team);if(!u)return make('exile',0,'no unrest is measured here');
 const v=u.value,s=v<30?clamp01(v/30)*.35:.4+.6*clamp01((v-30)/58);
 return make('exile',s,`unrest is at ${u.stage} (${Math.round(v)})${u.why.length?': '+u.why.join(', '):''}`);
}

// ---------------- M5 famine and bad seasons
function famine(g:Game,team:number,site?:MotiveSite):MotiveReading{
 if(!g.tribe(team))return make('famine',0,'');
 const reserve=reserveSeconds(g,team),hunger=clamp01(1-reserve/600),climate=rulersOn(g,team)?expansionInputs(g,team)?.climate??0:0;
 let s=.7*hunger+.3*climate,cause=`food lasts ${Math.max(0,Math.round(reserve))} s${climate>.3?', and bad seasons have worn the land':''}`;
 if(site&&s>.2&&g.world.ecology){
  const home=nearestOf(hallsOf(g,team),site);
  if(home&&provinceAt(g.world.ecology,site.x,site.z).kind!==provinceAt(g.world.ecology,home.item.x,home.item.z).kind){s+=.15;cause+='; a different ecological province hedges the harvest';}
 }
 return make('famine',s,cause);
}

// ---------------- M6 defence, buffers and the contested border
export type BorderPart={kind:'threat'|'contest'|'thinPost'|'openBeside'|'veterans';score:number;cause:string};
const unguardedBetween=(g:Game,team:number,a:{x:number;z:number},b:{x:number;z:number})=>{
 const dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
 return !g.state.buildings.some(f=>f.team===team&&f.hp>0&&g.finished(f)&&(FORTS.includes(f.type)||f.type==='cornerstone')&&(()=>{
  const t=((f.x-a.x)*dx+(f.z-a.z)*dz)/l2;if(t<-.1||t>1.1)return false;
  return Math.hypot(f.x-(a.x+dx*t),f.z-(a.z+dz*t))<MOTIVE_RULES.fortLineMetres;
 })());
};
/** The guard count of one frontier post. The same formula as frontiers.ts frontierStatus, but read-only: frontierStatus first
 * refreshes the society's observed-settlement memory (a write), and these measures must not write anything. */
function postStatus(g:Game,team:number,b:Building,rivals:{x:number;z:number}[]){
 const posts=g.state.buildings.filter(p=>p.team===team&&p.type==='cornerstone'&&g.finished(p)),halls=hallsOf(g,team);
 const homeDistance=Math.min(...halls.map(h=>dist(h,b)),500),nearRival=Math.min(...rivals.map(h=>dist(h,b)),500);
 const needed=Math.min(8,1+Math.floor(Math.max(0,posts.length-1)/2)+Math.floor(homeDistance/180)+(nearRival<110?2:nearRival<180?1:0));
 const armed=(u:Unit)=>u.hp>0&&(u.militia||!['worker','leader'].includes(u.type));
 const guards=g.state.units.filter(u=>u.team===team&&armed(u)&&!isDependent(g,u)&&!u.shelterId&&dist(u,b)<32&&
  !posts.some(p=>p!==b&&(dist(u,p)<dist(u,b)||(dist(u,p)===dist(u,b)&&p.id<b.id)))).length;
 return {guards,needed,nearRival,strength:.25+.75*Math.min(1,guards/needed)};
}
/** How eager is `rival` to take ground before us: its expansion drive, 0.25..~2, scaled to 0.4..1 (1 when rulers are off). */
const raceFactor=(g:Game,rival:number)=>{const d=rulersOn(g,rival)?expansionOf(g,rival)?.drive:undefined;return d===undefined?.7:clamp01(.4+.3*d);};
/** Candidate ground beside a rival's claim: a ring around each known rival hall, kept to land the society has seen. */
export function borderSites(g:Game,team:number):MotiveSite[]{
 const R=MOTIVE_RULES,out:MotiveSite[]=[];
 for(const h of knownRivalHalls(g,team))for(let i=0;i<R.ringBearings;i++){
  const a=i/R.ringBearings*Math.PI*2,x=h.x+Math.cos(a)*R.ringMetres,z=h.z+Math.sin(a)*R.ringMetres;
  if(!knows(g,team,x,z)||g.height(x,z)<=g.waterAt(x,z)+.12)continue;
  out.push({x,z});
 }
 return out;
}
/** Score of ONE site's border reasons (contest and open ground beside a rival claim). */
function borderAt(g:Game,team:number,site:MotiveSite,rivals:{owner:number;x:number;z:number}[],own:readonly Building[]):BorderPart[]{
 const R=MOTIVE_RULES,parts:BorderPart[]=[];
 const near=nearestOf(rivals,site);if(!near)return parts;
 const d=near.d;if(d<R.rivalCoreMetres||d>R.borderReachMetres)return parts;
 const mine=nearestOf(own,site);if(mine&&mine.d<R.hallSpacingMetres)return parts; // already ours
 const adjacency=clamp01(1-(d-R.rivalCoreMetres)/(R.borderReachMetres-R.rivalCoreMetres)),name=nameOf(g,near.item.owner);
 const claimed=g.state.buildings.some(b=>dist(b,site)<R.openMetres);
 const value=frontierValue(g,{x:site.x,z:site.z,team} as unknown as Building,team).value;
 const race=raceFactor(g,near.item.owner);
 if(!claimed){
  // open land touching a rival's claim: worth taking before they do; richer ground and a hungrier rival make it more urgent
  parts.push({kind:'openBeside',score:clamp01(adjacency*(.45+.55*value)*(.6+.4*race)+.1*adjacency),
   cause:`open ground ${Math.round(d)} m from ${name}'s hall: take it before they do`});
 }
 const between=mine?unguardedBetween(g,team,mine.item,site):true;
 if(d<=R.contestMetres)parts.push({kind:'contest',score:clamp01(adjacency*(.55+.45*race)*(between?1:.7)),cause:`a contested frontier: ${name}'s claim lies ${Math.round(d)} m away${between?' and nothing of ours holds the line':''}`});
 return parts;
}
function defence(g:Game,team:number,site?:MotiveSite):MotiveReading{
 const R=MOTIVE_RULES,parts:BorderPart[]=[],rivals=knownRivalHalls(g,team),mineHalls=hallsOf(g,team),own=[...mineHalls,...g.state.buildings.filter(b=>b.team===team&&b.type==='cornerstone'&&b.hp>0&&g.finished(b))];
 // 1. a hostile or tense neighbour can reach our hall unopposed
 for(const h of rivals){
  if(!hostileTo(g,team,h.owner))continue;
  const mine=nearestOf(mineHalls,h);if(!mine||mine.d>R.threatReachMetres)continue;
  if(site&&dist(site,{x:(mine.item.x+h.x)/2,z:(mine.item.z+h.z)/2})>R.threatReachMetres*.5)continue;
  if(!unguardedBetween(g,team,mine.item,h))continue;
  const s=clamp01(1-mine.d/R.threatReachMetres)*(.55+.45*clamp01(societyRelation(g,team,h.owner).grievance+(societyRelation(g,team,h.owner).hostile?.5:0)));
  parts.push({kind:'threat',score:s*.95,cause:`${nameOf(g,h.owner)} can reach ${who(g,team)} fields ${Math.round(mine.d)} m away and no fort or post stands between`});
 }
 // 2. our own frontier posts that a rival presses on and that are thinly held (frontiers.ts guard counts)
 for(const b of g.state.buildings){
  if(b.team!==team||b.type!=='cornerstone'||b.hp<=0||!g.finished(b)||(site&&dist(site,b)>R.siteReachMetres*1.5))continue;
  const st=postStatus(g,team,b,rivals);if(st.nearRival>=R.contestMetres||st.strength>=.95)continue;
  parts.push({kind:'thinPost',score:clamp01((1-st.strength)*clamp01(1-(st.nearRival-60)/(R.contestMetres-60))*1.1),
   cause:`a frontier post holds ${st.guards} of ${st.needed} guards with a rival claim ${Math.round(st.nearRival)} m off`});
 }
 // 3. the border itself: contested ground and open land beside a rival's claim
 for(const s of site?[site]:borderSites(g,team))parts.push(...borderAt(g,team,s,rivals,own));
 // 4. veterans with no land (demobilization.ts: militia stood down)
 const pop=Math.max(1,livingPeople(g,team)),vets=g.state.units.filter((u:Unit)=>u.team===team&&u.hp>0&&u.militia&&!u.expedition&&['idle','hold'].includes(u.order)).length;
 const vs=clamp01(vets/Math.max(4,pop*.4))*.3;
 if(vs>.1)parts.push({kind:'veterans',score:vs,cause:`${vets} stood-down fighters have no land of their own`});
 if(!parts.length)return make('defence',0,site?'no rival claim or open threat near this site':'no rival claim presses on this society');
 parts.sort((a,b)=>b.score-a.score||a.kind.localeCompare(b.kind));
 const top=parts[0],extra=parts.slice(1).reduce((n,p)=>n+p.score,0);
 return make('defence',Math.min(1,top.score+.1*Math.min(1,extra)),top.cause);
}
/** The parts behind the M6 reading (for the founding card and for tests). */
export function borderParts(g:Game,team:number,site?:MotiveSite):BorderPart[]{
 const rivals=knownRivalHalls(g,team),own=[...hallsOf(g,team),...g.state.buildings.filter(b=>b.team===team&&b.type==='cornerstone'&&b.hp>0&&g.finished(b))];
 return (site?[site]:borderSites(g,team)).flatMap(s=>borderAt(g,team,s,rivals,own)).sort((a,b)=>b.score-a.score);
}
/** The best ground beside a rival's claim for this society, with its reading. Null when it has seen no rival hall. */
export function bestBorderSite(g:Game,team:number):{site:MotiveSite;reading:MotiveReading}|null{
 let best:{site:MotiveSite;reading:MotiveReading}|null=null;
 for(const s of borderSites(g,team)){const r=defence(g,team,s);if(!best||r.score>best.reading.score)best={site:s,reading:r};}
 return best;
}

// ---------------- M7 prestige, kin and dynastic ambition
function prestige(g:Game,team:number):MotiveReading{
 if(!rulersOn(g,team))return make('prestige',0,'no ruling house is measured here');
 const i=expansionInputs(g,team);if(!i)return make('prestige',0,'no ruling house is measured here');
 const kin=clamp01(i.cadets*1.6),s=kin*(.7+.3*clamp01(i.rulerDrive/100));
 return make('prestige',s,kin>0?`adult kin of the ruling house have no seat${i.rulerDrive>65?'; the ruler hungers for renown':''}`:'every adult of the house is seated');
}

// ---------------- M8 sacred site or mission
function sacred(g:Game,team:number,site?:MotiveSite):MotiveReading{
 const R=MOTIVE_RULES,halls=hallsOf(g,team);
 const marks:{x:number;z:number;what:string}[]=[...liveWonders(g).map(w=>({x:w.x,z:w.z,what:'a wonder'})),...ruinsOf(g).filter(r=>r.kind!=='village').map(r=>({x:r.x,z:r.z,what:r.kind==='wonder'?'a fallen wonder':'ancient stones'}))];
 let best=0,cause='';
 for(const m of marks){
  if(!knows(g,team,m.x,m.z))continue;
  const own=nearestOf(halls,m);if(own&&own.d<R.claimMetres)continue; // already inside a claim
  const d=site?dist(site,m):own?own.d:R.ruinReachMetres*3,reach=site?R.ruinReachMetres:R.ruinReachMetres*3;
  const s=.8*clamp01(1-d/reach);
  if(s>best){best=s;cause=`${m.what} stands ${Math.round(d)} m ${site?'from this site':'beyond any claim'}`;}
 }
 return make('sacred',best,cause||'no wonder or old stones lie outside the claims');
}

// ---------------- M9 labour
function labour(g:Game,team:number):MotiveReading{
 if(!g.tribe(team))return make('labour',0,'');
 let pct=0;try{pct=measureVillageWorkload(g,team).workloadPercent||0;}catch{pct=0;}
 const held=g.state.units.filter(u=>u.hp>0&&u.prisoner?.captorTeam===team&&u.prisoner.phase==='custody').length;
 const s=clamp01((pct-90)/110)*.85+(held>0?.1:0);
 return make('labour',s,`work demand is ${Math.round(pct)}% of the hands${held?`; ${held} captives held`:''}`);
}

/** One motive, 0..1 with a cause line. `site` makes it a reading for a hall at that spot. */
export function measureMotive(g:Game,team:number,id:MotiveId,site?:MotiveSite):MotiveReading{
 switch(id){
  case 'metal':return metal(g,team,site);
  case 'port':return port(g,team,site);
  case 'land':return land(g,team,site);
  case 'exile':return exile(g,team);
  case 'famine':return famine(g,team,site);
  case 'defence':return defence(g,team,site);
  case 'prestige':return prestige(g,team);
  case 'sacred':return sacred(g,team,site);
  case 'labour':return labour(g,team);
 }
}
/** All nine, in table order. */
export const measureMotives=(g:Game,team:number,site?:MotiveSite):MotiveReading[]=>MOTIVE_IDS.map(id=>measureMotive(g,team,id,site));
/** The motives at or above LIVE_THRESHOLD, strongest first (what the founding card lists under "Why here"). */
export const liveMotives=(g:Game,team:number,site?:MotiveSite)=>measureMotives(g,team,site).filter(m=>m.live).sort((a,b)=>b.score-a.score||MOTIVE_IDS.indexOf(a.id)-MOTIVE_IDS.indexOf(b.id));
