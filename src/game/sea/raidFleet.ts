/** Raiders and strangers who come over the sea sit in real ships. They set out from beyond the edge of the map, are seen when they come within sight,
 * beach together, and need the same ships to get home. Sink one on the way in and its people swim; take one from the beach and they are stranded.
 * Who comes, why and where they land is decided elsewhere (frontierRaids.ts, approach.ts); this is only the voyage. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {boardRiverboat,boatCrew,boatWaterLabel,commandRiverboat,landRiverboat,riverboatAI,riverboatDestination,type Riverboat,downTheBank} from '../boats';
import {boatClass} from '../boatClasses';
import {planTemplate} from '../ships/sections';
import {waterNavigation} from '../waterNavigation';
import {lifeEvent} from '../communities';
import {docksOf} from './harbour';
import {sailInSight} from './sight';

type P={x:number;z:number};
export type RaidPassage={/** ship this person came in */ship?:number;/** this ship's own water beside the others, metres to the right */lane?:number;/** ships that came together */fleet?:number;/** the people of the land have seen them */seen?:true;/** when the last of them could have been aboard */boardBy?:number};
export const RAID_FLEET={edgeMetres:9,waitMetres:26,waitSeconds:45,boardSeconds:75,lastSeconds:300,boardReach:45,drowning:.45,/** ships nobody comes back for can be taken by whoever stands beside them */prizeMetres:9,/** pace along a coast they do not know */feeling:.4,strangeMetres:130}as const;
const R=RAID_FLEET,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
type Traveller=Unit&{frontierArrival:NonNullable<Unit['frontierArrival']>};
const shipOf=(g:Game,id:number|undefined)=>id===undefined?undefined:g.state.boats?.find(b=>b.id===id&&b.hp>0);
const fleetPeople=(g:Game,fleet:number)=>g.state.units.filter((u):u is Traveller=>u.hp>0&&!u.prisoner&&u.frontierArrival?.fleet===fleet);
/** Where the open sea begins: water at the edge of the map that this landing can be reached from, out of everybody's sight. */
export function seaBeyond(g:Game,near:P,turn:number):P|null{
 const nav=waterNavigation(g,true),W=nav.width,size=g.world.size,cell=size/W,half=size/2,label=boatWaterLabel(nav,cell,size,near.x,near.z);if(!label)return null;
 const ring=Math.max(3,Math.ceil(R.edgeMetres/cell)),spots:P[]=[];
 for(let k=ring;k<W-ring;k+=4)for(const [ix,iz] of [[k,ring],[k,W-1-ring],[ring,k],[W-1-ring,k]]){if(nav.labels[iz*W+ix]!==label)continue;const p={x:-half+(ix+.5)*cell,z:-half+(iz+.5)*cell};if(g.height(p.x,p.z)<g.waterAt(p.x,p.z)-.6&&!sailInSight(g,{id:-1e6-ix-iz*W,team:3,...p}))spots.push(p);}
 if(!spots.length)return null;spots.sort((a,b)=>dist(a,near)-dist(b,near)||a.x-b.x||a.z-b.z);
 return spots[Math.floor(Math.min(1,.5*((turn*.618034)%1))*(spots.length-1))]; // from any of the nearer quarters, not always the same one
}
/** The hull such people would have in this age. */
export const raidHull=(age:number,trade=false)=>trade?(age>=3?'roundShip':'doubleCanoe'):age>=2?'longship':'longCanoe';
/** Put a band that has just been called into ships at the edge of the sea. False when this shore has no way to the open sea. */
export function embark(g:Game,people:Unit[],landing:P,o:{age:number;trade?:boolean;turn:number;/** the place at the edge they set out from, when that is settled already */from?:P}):boolean{
 if(!people.length||(g.state.boats?.length??0)>360)return false;
 const plan=planTemplate(raidHull(o.age,o.trade))!,spec=boatClass({planId:plan.id}),shore=waterBy(g,landing);if(!shore)return false;
 const start=o.from&&riverboatDestination(g,shore,o.from.x,o.from.z)||seaBeyond(g,shore,o.turn);if(!start)return false;
 const fleet=g.id(),ships=Math.ceil(people.length/spec.seats),out=Math.atan2(shore.x-start.x,shore.z-start.z);
 for(let i=0;i<ships;i++){
  const at=riverboatDestination(g,start,start.x+Math.cos(out)*(i-(ships-1)/2)*11,start.z-Math.sin(out)*(i-(ships-1)/2)*11)??start,id=g.id();
  const b:Riverboat={id,team:3,dock:id,x:at.x,z:at.z,y:g.waterAt(at.x,at.z)+.16,facing:out,hp:spec.maxHp,capacity:spec.seats,hullClass:plan.baseHull,planId:plan.id};(g.state.boats??=[]).push(b);
  const crew=people.filter((_,k)=>k%ships===i);b.captain=crew[0].id;
  for(const u of crew){u.x=at.x;u.z=at.z;u.y=b.y;u.boat={id,phase:'aboard'};u.haulage='canoe';u.order='hold';u.target=null;u.node=null;Object.assign(u.frontierArrival!,{ship:id,fleet,origin:{...at},phase:'approach',...(ships>1?{lane:(i-(ships-1)/2)*9}:{})});u.workReason='Crossing the open sea';g.invalidateRoute(u);}
 }
 return true;
}
/** Water a hull can float in, close enough to step ashore here. */
function waterBy(g:Game,land:P):P|null{for(let r=2;r<=12;r+=2)for(let i=0;i<24;i++){const x=land.x+Math.cos(i*Math.PI/12)*r,z=land.z+Math.sin(i*Math.PI/12)*r;if(!g.withinWorld(x,z,6)||g.height(x,z)>=g.waterAt(x,z)-.1)continue;const nav=waterNavigation(g,true);if(boatWaterLabel(nav,g.world.size/nav.width,g.world.size,x,z))return{x,z};}return null;}
/** Near a strange shore they feel their way in, sounding and looking: that is the time a village has. */
export function strangeShore(g:Game,b:{id:number;x:number;z:number;team?:number}):number{if(b.team!==3)return 1;const u=g.state.units.find(u=>u.frontierArrival?.ship===b.id&&u.hp>0),a=u?.frontierArrival;return a?.phase==='approach'&&dist(a.landing,b)<R.strangeMetres?R.feeling:1;}
/** The first sail on the horizon, once for each fleet. */
function sighted(g:Game,u:Traveller,b:Riverboat,tell:(ships:number,people:number)=>string){
 if(u.frontierArrival.seen||!sailInSight(g,b))return;const all=fleetPeople(g,u.frontierArrival.fleet!);for(const p of all)p.frontierArrival.seen=true;
 if(u.raiderBand!==undefined)return; // a band with a name is announced by its own story (bands/life.ts)
 const ships=new Set(all.map(p=>p.frontierArrival.ship)).size,text=tell(ships,all.length);lifeEvent(g,0,text,b.x,b.z);g.banner(text,9);
}
/** They beach next to each other: every ship steers for its own stretch of the same shore, where there is water for it. */
function besideOthers(g:Game,b:Riverboat,a:Traveller['frontierArrival'],goal:P):P|null{
 if(!a.lane)return null;const t=Math.atan2(goal.x-a.origin.x,goal.z-a.origin.z),x=goal.x+Math.cos(t)*a.lane,z=goal.z-Math.sin(t)*a.lane;
 const p=riverboatDestination(g,b,x,z);return p&&Math.hypot(p.x-x,p.z-z)<8&&dist(p,goal)<Math.abs(a.lane)+10&&waterBy(g,p)?p:null;
}
/** One person's part in the voyage. Returns true while the sea has them; false once they stand on land with work to do. */
export function passageAI(g:Game,u:Unit,dt:number,o:{tell:(ships:number,people:number)=>string;ashore:()=>void}):boolean{
 const t=u as Traveller,a=t.frontierArrival,b=shipOf(g,a.ship);
 if(a.phase==='gone')return true;
 if(!b){ // the ship is lost
  if(u.boat){u.boat=undefined;u.hp-=u.maxHp*R.drowning;u.haulage='canoe';if(u.hp<=0){u.hp=0;return true;}}
  delete a.ship;
  if(a.phase==='approach')return false; // swims for the shore it was making for
  const spare=(g.state.boats??[]).find(x=>x.hp>0&&x.team===3&&boatCrew(g,x.id).length<x.capacity&&fleetPeople(g,a.fleet!).some(p=>p.frontierArrival.ship===x.id)&&dist(x,u)<R.boardReach*2);
  if(spare){a.ship=spare.id;return true;}
  delete u.frontierArrival;return false; // stranded: raiders.ts looks for a camp to walk to
 }
 if(a.phase==='approach'){
  if(!u.boat){a.phase='raid';delete a.boardBy;delete u.haulage;delete u.hullRecovery;g.invalidateRoute(u);o.ashore();return true;}
  if(u.boat.phase==='aboard'&&b.captain===u.id){
   sighted(g,t,b,o.tell);const goal=waterBy(g,a.landing)??a.landing,sea=besideOthers(g,b,a,goal)??riverboatDestination(g,b,goal.x,goal.z)??goal,near=dist(b,sea);
   // They come in together: the first to arrive lies off until the others are up.
   const late=near<R.waitMetres&&near>R.waitMetres*.6&&fleetPeople(g,a.fleet!).some(p=>p.boat&&p.frontierArrival.ship!==b.id&&dist(p,b)>R.waitMetres*1.6);
   if(late&&(a.boardBy??=g.state.time+R.waitSeconds)>g.state.time){u.order='hold';u.workReason='Lying off until the others come up';return riverboatAI(g,u,dt);}
   if(near<3){if(!landRiverboat(g,b.id,a.landing))landRiverboat(g,b.id);}
   else if(u.order!=='move'){if(!commandRiverboat(g,b.id,sea.x,sea.z,true))landRiverboat(g,b.id);}
  }
  riverboatAI(g,u,dt);return true;
 }
 // Going home
 if(!u.boat){
  if(u.haulage==='canoe')delete u.haulage;
  if(dist(u,b)<=R.boardReach&&boardRiverboat(g,b.id,[u],3,true,R.boardReach))return true;
  u.order='move';u.tx=a.landing.x;u.tz=a.landing.z;u.workReason='Making for the ship';if(dist(u,a.landing)>3&&!downTheBank(g,u,a.landing,dt))g.steer(u,dt);return true;
 }
 if(u.boat.phase==='aboard'&&b.captain===u.id){
  const mates=fleetPeople(g,a.fleet!).filter(p=>p.frontierArrival.ship===b.id),out=mates.some(p=>p.boat?.id!==b.id||p.boat.phase!=='aboard'),until=a.boardBy??=g.state.time+R.boardSeconds;
  // longer for those who are on their way down, unless the people of the land are upon them
  const pressed=()=>g.state.units.some(p=>p.hp>0&&g.isFoe(3,p.team)&&(p.type!=='worker'||p.militia)&&dist(p,b)<30);
  if(out&&(until>g.state.time||until+R.lastSeconds>g.state.time&&!pressed())){u.order='hold';u.workReason='Holding the ship for the last of the band';}
  else{const sea=riverboatDestination(g,b,a.origin.x,a.origin.z);
   if(!sea||dist(b,sea)<4){for(const p of boatCrew(g,b.id))if(p.frontierArrival)p.frontierArrival.phase='gone';b.hp=0;return true;}
   if(u.order!=='move')commandRiverboat(g,b.id,sea.x,sea.z,true);}
 }
 riverboatAI(g,u,dt);return true;
}
/** Ships that went back over the horizon are gone; ships left behind belong to whoever is standing there. */
export function clearRaidFleet(g:Game){
 const boats=g.state.boats;if(!boats?.length)return;let gone=false;
 for(const b of boats){if(b.team!==3||!b.planId||b.dock!==b.id)continue;if(b.hp<=0){gone=true;continue;}
  if(b.captain!==undefined||boatCrew(g,b.id).length||g.state.units.some(u=>u.hp>0&&u.frontierArrival?.ship===b.id))continue;
  const taker=g.state.units.find(u=>u.hp>0&&u.team!==3&&!u.prisoner&&dist(u,b)<=R.prizeMetres);if(!taker)continue;
  const dock=docksOf(g,taker.team).sort((p,q)=>dist(p,b)-dist(q,b))[0];if(!dock){b.hp=0;gone=true;if(taker.team===0)g.banner('The raiders’ ship is broken up on the beach',5);continue;}
  b.team=taker.team;b.dock=dock.id;if(taker.team===0){lifeEvent(g,0,`${planTemplate(b.planId)?.name??'A ship'} taken from the raiders.`,b.x,b.z);g.banner('The raiders’ ship is ours',6);}
 }
 if(gone)g.state.boats=boats.filter(b=>!(b.team===3&&b.dock===b.id&&b.hp<=0));
}
