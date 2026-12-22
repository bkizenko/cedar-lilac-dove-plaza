import type {Game} from './sim';
import type {Unit} from './types';
import {difficulty} from './difficulty';
import {raidReadiness,seaRaidStrength} from './raiders';
import {lifeEvent} from './communities';
import {isDependent,FOOD_PER_PERSON_SECOND} from './settlement';

type Point={x:number;z:number};
export type FrontierArrival={origin:Point;landing:Point;sea:boolean;phase:'approach'|'raid'|'depart'|'gone';clan?:number};
export const RAIDER_CLANS=[
 {name:'Grey Oars',style:'plunder',duration:480,courage:1.2},
 {name:'Red Flint',style:'war',duration:720,courage:2.5},
 {name:'Salt Ravens',style:'scouting',duration:240,courage:.7},
 {name:'Iron Tide',style:'conquest',duration:600,courage:1.8},
] as const;
export function frontierClan(u:Unit){return RAIDER_CLANS[u.frontierArrival?.clan??1]??RAIDER_CLANS[1];}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
/** External raiders come from outside the settled world. Local camp populations
 * remain finite; this separate pressure represents migration/raiding networks. */
export function launchFrontierRaid(g:Game){
 const s=g.state,home=g.campOf(0),ready=raidReadiness(g);
 if(s.conflict==='quiet'||s.time<900||ready.adults<12||s.raidCampaign?.active||s.units.filter(u=>u.team===3&&u.hp>0&&!u.prisoner&&!g.state.occupations?.some(c=>c.controllerTeam===3&&c.phase==='integrated'&&c.guardIds.includes(u.id))).length>=4)return false;
 const dangerous=s.conflict==='dangerous',strength=seaRaidStrength(ready.adults,g.tribe(0).age,g.raidThreat(),s.raidWave,Math.random(),dangerous,Math.max(4,Math.min(24,ready.cap)),s.raidCampaign?.loss??0,difficulty(g).band);
 if(strength.count<3)return false;
 // Select an occupied hall with a usable ground approach, including colonies.
 // Old maps can have disconnected terrain around the original capital.
 if(s.walkDirty)g.rebuildWalk();
 const halls=s.buildings.filter(b=>b.team===0&&b.type==='townhall'&&g.finished(b));
 const homes=(halls.length?halls:[home]).map(h=>g.state.units.find(u=>u.team===0&&u.hp>0&&g.walkable(u.x,u.z)&&dist(u,h)<45)??h);
 let landing:Point|null=null,origin:Point|null=null,sea=false,objective:Point=home;
 // Sample actual coastal terrain around each settlement. A raid must have a
 // connected approach and a stretch of water for its incoming boats.
 for(const site of homes){
  for(const d of [90,130,180,240,320,420,540,700]){
   if(origin)break;
   for(let k=0;k<24&&!origin;k++){
    const a=k*Math.PI/12,x=site.x+Math.cos(a)*d,z=site.z+Math.sin(a)*d;
    if(!g.withinWorld(x,z,12)||!g.walkable(x,z)||!g.workBoard.connected(g,site.x,site.z,x,z))continue;
    if(s.buildings.some(b=>b.hp>0&&b.team===0&&dist(b,{x,z})<35))continue;
    for(let j=0;j<16&&!origin;j++){
     const v=j*Math.PI/8;
     const ray=Array.from({length:7},(_,n)=>({x:x+Math.cos(v)*(10+n*7),z:z+Math.sin(v)*(10+n*7)}));
     if(ray.every(p=>g.withinWorld(p.x,p.z,6)&&g.height(p.x,p.z)<g.waterAt(p.x,p.z)-.05)){landing={x,z};origin=ray[ray.length-1];objective=site;sea=true;}
    }
   }
  }
  if(origin)break;
 }
 if(!origin){
  for(const site of homes){
   for(const d of [180,240,320,420,540,700,110,75])for(let k=0;k<32&&!origin;k++){
    const a=(k/32+s.raidWave*.381966)*Math.PI*2,x=site.x+Math.cos(a)*d,z=site.z+Math.sin(a)*d;
    if(g.withinWorld(x,z,12)&&g.walkable(x,z)&&g.workBoard.connected(g,site.x,site.z,x,z)&&!s.buildings.some(b=>b.hp>0&&b.team===0&&dist(b,{x,z})<30)){origin={x,z};objective=site;}
   }
   if(origin)break;
  }
  if(!origin){
   for(const site of homes){
    const width=Math.sqrt(g.walk.length),cell=g.world.size/width,half=g.world.size/2;
    let best=0;
    for(let i=0;i<g.walk.length;i+=3){if(!g.walk[i])continue;const x=-half+(i%width+.5)*cell,z=-half+(Math.floor(i/width)+.5)*cell,d=dist(site,{x,z});if(d<60||d>600||d<=best||!g.workBoard.connected(g,site.x,site.z,x,z)||s.buildings.some(b=>b.hp>0&&b.team===0&&dist(b,{x,z})<22))continue;best=d;origin={x,z};objective=site;}
    if(origin)break;
   }
  }
  if(!origin)return false;landing=origin;
 }
 if(!landing)return false;
 s.raidWave++;
 const clan=((s.seed+s.raidWave)>>>0)%RAIDER_CLANS.length,profile=RAIDER_CLANS[clan];
 s.raidCampaign={active:true,adults:ready.adults,buildings:ready.buildings,loss:0,people:s.units.filter(u=>u.team===0&&u.hp>0&&!isDependent(g,u)).map(u=>u.id),sites:s.buildings.filter(b=>b.team===0&&g.finished(b)).map(b=>b.id)};
 // Imported provisions cover the visiting band for one outward/return trip.
 g.tribe(3).food+=Math.ceil(strength.count*FOOD_PER_PERSON_SECOND*420);
 for(let i=0;i<strength.count;i++){
  const a=i*2.399963,offset={x:landing.x+Math.cos(a)*Math.sqrt(i),z:landing.z+Math.sin(a)*Math.sqrt(i)};
  const u=g.spawnUnit(i%5===4?'archer':'spearman',offset.x,offset.z,3);
  const shore=g.walkable(u.x,u.z)&&g.workBoard.connected(g,objective.x,objective.z,u.x,u.z)?{x:u.x,z:u.z}:{...landing};
  if(profile.style==='conquest'&&strength.count>=6)u.conflictIntent='occupy';
  u.frontierArrival={origin:{...origin},landing:shore,sea,phase:sea?'approach':'raid',clan};
  u.seaRaid={x:shore.x,z:shore.z,goalX:objective.x,goalZ:objective.z,phase:'raid',thinkAt:s.time,departAt:s.time+Math.max(profile.duration,dist(shore,objective)/.9+180)};
  if(sea){u.x=origin.x+Math.cos(a)*1.5;u.z=origin.z+Math.sin(a)*1.5;u.y=g.waterAt(u.x,u.z)+.16;u.haulage='canoe';}
  if(!sea){u.x=shore.x;u.z=shore.z;u.y=g.height(u.x,u.z);}
  u.tx=sea?shore.x:objective.x;u.tz=sea?shore.z:objective.z;u.order=sea?'move':'attackmove';u.workReason=sea?'Sailing toward the shore':'Approaching from beyond the frontier';
 }
 lifeEvent(g,0,sea?`${profile.name} · ${strength.count} raiders approaching the shore. Prepare the village.`:`${profile.name} · ${strength.count} raiders approaching from the frontier.`,landing.x,landing.z);
 g.banner(profile.name+' · '+(profile.style==='conquest'&&strength.count>=6?'Conquest force approaching':sea?'Raid fleet approaching':'Warband approaching'),12);
 return true;
}
export function frontierArrivalAI(g:Game,u:Unit,dt:number){
 const a=u.frontierArrival,r=u.seaRaid;if(!a||!r||u.prisoner)return false;
 if(a.phase==='raid'&&r.phase==='retreat'&&dist(u,a.landing)<5){a.phase='depart';if(a.sea)u.haulage='canoe';}
 if(a.phase==='raid')return false;
 if(a.phase==='gone')return true;
 const target=a.phase==='approach'?a.landing:a.origin;
 u.order='move';u.target=null;u.tx=target.x;u.tz=target.z;
 if(dist(u,target)<=3){
  if(a.phase==='approach'){u.x=target.x;u.z=target.z;u.y=g.height(u.x,u.z);delete u.haulage;delete u.hullRecovery;g.invalidateRoute(u);a.phase='raid';u.order='attackmove';r.thinkAt=g.state.time;r.departAt=g.state.time+Math.max(frontierClan(u).duration,dist(u,{x:r.goalX,z:r.goalZ})/.9+180);u.tx=r.goalX;u.tz=r.goalZ;u.workReason=frontierClan(u).name+' · advancing inland';}
  else a.phase='gone';
  return true;
 }
 // Coastal transit is a small boat flotilla, moving on the water surface.
 // Last meters may be walked ashore. Never spawn the force inside the village.
 if(a.sea){const d=dist(u,target),step=Math.min(d,2.2*dt);u.x+=(target.x-u.x)*step/d;u.z+=(target.z-u.z)*step/d;u.y=Math.max(g.travelHeight(u.x,u.z),g.waterAt(u.x,u.z)+.16);}
 else g.steer(u,dt);
 return true;
}
export function removeDepartedFrontierRaiders(g:Game){
 if(g.state.units.some(u=>u.frontierArrival?.phase==='gone'))g.state.units=g.state.units.filter(u=>u.frontierArrival?.phase!=='gone');
}
