import {downTheBank} from './boats';
import type {Game} from './sim';
import type {Unit} from './types';
import {bandHooks} from './bands/hooks';
import {difficulty} from './difficulty';
import {raidReadiness,seaRaidStrength} from './raiders';
import {lifeEvent} from './communities';
import {isDependent,FOOD_PER_PERSON_SECOND,foodDemand} from './settlement';
import {createRaidPlan,finishRaidPlan} from './raidIntent';
import {waysTo,APPROACH_RULES} from './approach';
import {UNITS} from './constants';
import {clearRaidFleet,embark,passageAI} from './sea/raidFleet';
import {planFoodWithdrawal,commitFoodWithdrawal,setCarriedFood} from './tradeFood';

type Point={x:number;z:number};
export type FrontierArrival={origin:Point;landing:Point;sea:boolean;phase:'approach'|'raid'|'depart'|'gone';clan?:number;/** the band's own name */name?:string;/** they come to talk or to settle, not to rob */errand?:'talk'|'land';/** by water: the turns between the edge of the map and the shore, and how far along they are */route?:Point[];leg?:number;/** lying in wait by a road until then */ambush?:{until:number}}&import('./sea/raidFleet').RaidPassage;
export const RAIDER_CLANS=[
 {name:'Grey Oars',style:'plunder',duration:480,courage:1.2},
 {name:'Red Flint',style:'war',duration:720,courage:2.5},
 {name:'Salt Ravens',style:'scouting',duration:240,courage:.7},
 {name:'Iron Tide',style:'conquest',duration:600,courage:1.8},
 {name:'Reed Sails',style:'trade',duration:720,courage:.3},
] as const;
const RAIDER_XP:Record<string,number>={plunder:54,war:54,conquest:96,scouting:24};
export const arrivalName=(u:Unit)=>u.frontierArrival?.name??frontierClan(u).name;
export function frontierClan(u:Unit){return RAIDER_CLANS[u.frontierArrival?.clan??1]??RAIDER_CLANS[1];}
export function peacefulFrontierVisitor(u:Unit){const a=u.frontierArrival;return !!a&&!u.prisoner&&(!!a.errand||frontierClan(u).style==='trade');}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
/** External raiders come from outside the settled world. Local camp populations
 * remain finite; this separate pressure represents migration/raiding networks. */
/** A small village has little worth dying for: mostly thieves come, who grab food and go. Those who come to burn or to rule look there one time in three. */
export const SMALL_VILLAGE=30;
export function raidingClan(seed:number,wave:number,adults:number){
 const clan=((seed+wave)>>>0)%RAIDER_CLANS.length,style=RAIDER_CLANS[clan].style;
 return adults<SMALL_VILLAGE&&(style==='war'||style==='conquest')&&wave%3!==0?0:clan;
}
/** Seamen look at a town before they beach. Where walls bar the way from the open shore, they row on to any water that leads past them. */
const seamen=(count:number)=>Array.from({length:Math.min(APPROACH_RULES.hands,count)},()=>({type:'spearman',range:UNITS.spearman.range,dmg:UNITS.spearman.dmg,rof:UNITS.spearman.rof}) as Unit);
function landInside(g:Game,goal:Point,shore:Point|null,count:number):{landing:Point;origin:Point}|null{
 const ways=waysTo(g,goal,3,seamen(count),Math.max(120,shore?dist(goal,shore)+30:0)),usual=shore&&ways(shore);
 if(usual&&!usual.wall&&!usual.gate)return null;
 let best:{landing:Point;origin:Point}|null=null,low=(usual?.seconds??1e6)-40; // not worth the closer spears for less
 for(let r=8;r<=90;r+=3)for(let k=0;k<64;k++){
  const a=k*Math.PI/32,x=goal.x+Math.cos(a)*r,z=goal.z+Math.sin(a)*r;if(!g.withinWorld(x,z,12)||!g.walkable(x,z))continue;
  if(g.state.buildings.some(b=>b.hp>0&&Math.abs(b.x-x)<b.w/2+1.5&&Math.abs(b.z-z)<b.d/2+1.5))continue;
  const way=ways({x,z});if(!way||way.seconds>=low)continue;
  // Clear water all the way out, close enough to step ashore from.
  for(let j=0;j<16;j++){const v=j*Math.PI/8,ray=Array.from({length:8},(_,n)=>({x:x+Math.cos(v)*(8+n*7),z:z+Math.sin(v)*(8+n*7)}));
   if(!ray.every(p=>g.withinWorld(p.x,p.z,6)&&g.height(p.x,p.z)<g.waterAt(p.x,p.z)-.05))continue;
   const guards=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.militia&&Math.hypot(u.x-x,u.z-z)<18).length,total=way.seconds+guards*APPROACH_RULES.guardSeconds;
   if(total<low){low=total;best={landing:{x,z},origin:ray[ray.length-1]};}break;}
 }
 return best;
}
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
 s.raidWave++;
 const clan=raidingClan(s.seed,s.raidWave,ready.adults),profile=RAIDER_CLANS[clan];
 // Once people ride, every other warband comes overland, some of it on horseback.
 const mounted=g.tribe(0).age>=1&&(profile.style==='war'||profile.style==='plunder')&&s.raidWave%2===0;
 // Sample actual coastal terrain around each settlement. A raid must have a
 // connected approach and a stretch of water for its incoming boats.
 if(!mounted)for(const site of homes){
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
    if(g.withinWorld(x,z,12)&&g.walkable(x,z)&&g.workBoard.connected(g,site.x,site.z,x,z)&&!s.buildings.some(b=>b.hp>0&&b.team===0&&dist(b,{x,z})<30)&&!g.visibleAt(x,z)){origin={x,z};objective=site;}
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
  // A town shut in on every side is still looked at from without: by water past the wall, or up to its weakest place.
  if(!origin&&!mounted)for(const site of homes){const found=landInside(g,site,null,strength.count);if(found){landing=found.landing;origin=found.origin;objective=site;sea=true;break;}}
  if(!origin&&profile.style!=='trade')for(const site of homes){
   const ways=waysTo(g,site,3,seamen(strength.count),200);
   for(const d of [180,150,120,95,75])for(let k=0;k<32&&!origin;k++){const a=(k/32+s.raidWave*.381966)*Math.PI*2,x=site.x+Math.cos(a)*d,z=site.z+Math.sin(a)*d;
    if(g.withinWorld(x,z,12)&&g.walkable(x,z)&&!g.visibleAt(x,z)&&!s.buildings.some(b=>b.hp>0&&b.team===0&&dist(b,{x,z})<30)&&ways({x,z})){origin={x,z};objective=site;}}
   if(origin)break;
  }
  if(!origin){s.raidWave--;return false;}if(!sea)landing=origin;
 }
 if(!landing){s.raidWave--;return false;}
 if(sea&&profile.style!=='trade'&&dist(landing,objective)>45){const better=landInside(g,objective,landing,strength.count);if(better){landing=better.landing;origin=better.origin;}}
 const count=profile.style==='trade'?3:profile.style==='scouting'?Math.min(3,strength.count):profile.style==='war'?Math.min(30,Math.round(strength.count*1.3)):strength.count; // who comes to burn comes in force
 const party=landParty(g,{clan,count,team:0,objective,landing,origin,route:[],sea,mounted,full:strength.count>=6,adults:ready.adults});
 // Ships from beyond the horizon: nobody is told before somebody sees them.
 if(party[0]?.frontierArrival?.ship!==undefined)return true;
 if(profile.style==='trade'){lifeEvent(g,0,profile.name+' · timber traders are approaching.',landing.x,landing.z);g.banner(profile.name+' · Traders approaching',6);return true;}
 lifeEvent(g,0,sea?`${profile.name} · ${count} raiders approaching the shore. Prepare the village.`:`${profile.name} · ${count} raiders approaching from the frontier.`,landing.x,landing.z);
 g.banner(profile.name+' · '+(profile.style==='conquest'&&strength.count>=6?'Conquest force approaching':profile.style==='scouting'?'Scouts sighted':profile.style==='plunder'?'Plundering band approaching':sea?'Raid fleet approaching':'Warband approaching'),12);
 return true;
}
export type Party={clan:number;count:number;team:number;objective:Point;landing:Point;origin:Point;/** turns on the way over water */route:Point[];sea:boolean;mounted:boolean;/** enough of them to hold a town */full:boolean;adults:number;
 band?:number;name?:string;/** came to talk, or to settle: nobody is struck */errand?:'talk'|'land';intent?:'capture';xp?:number;/** seconds they lie in wait at the objective */ambush?:number};
/** The player's people under attack: what they have now is what the raid will be measured by. */
export function beginRaidCampaign(g:Game){const s=g.state,ready=raidReadiness(g);s.raidCampaign={active:true,adults:ready.adults,buildings:ready.buildings,loss:0,people:s.units.filter(u=>u.team===0&&u.hp>0&&!isDependent(g,u)).map(u=>u.id),sites:s.buildings.filter(b=>b.team===0&&g.finished(b)).map(b=>b.id)};}
/** Real people step onto the map at `origin`: from beyond its edge, or close by for a test bench. */
export function landParty(g:Game,p:Party):Unit[]{
 const s=g.state,{clan,count,landing,origin,sea,mounted,objective}=p,profile=RAIDER_CLANS[clan],talk=!!p.errand||profile.style==='trade',out:Unit[]=[];
 if(p.team===0&&!talk&&p.band===undefined)beginRaidCampaign(g);
 // Imported provisions cover the visiting band for one outward/return trip.
 g.tribe(3).food+=Math.ceil(count*FOOD_PER_PERSON_SECOND*420);
 const id=g.id(),span=p.route.length?p.route.concat(landing).reduce((n,q,i,a)=>n+dist(q,i?a[i-1]:origin),0):dist(origin,landing);
 for(let i=0;i<count;i++){
  const a=i*2.399963,offset={x:landing.x+Math.cos(a)*Math.sqrt(i),z:landing.z+Math.sin(a)*Math.sqrt(i)};
  const u=g.spawnUnit(profile.style==='trade'&&!p.errand?'worker':mounted&&!sea&&i%3===1?'cavalry':i%5===4?'archer':'spearman',offset.x,offset.z,3);
  const shore=g.walkable(u.x,u.z)&&g.workBoard.connected(g,landing.x,landing.z,u.x,u.z)?{x:u.x,z:u.z}:{...landing};
  if(profile.style==='conquest'&&p.full)u.conflictIntent='occupy';
  if(!talk)u.combatXP=(RAIDER_XP[profile.style]??24)+(p.xp??0); // this is what they do for a living
  u.frontierArrival={origin:{...origin},landing:shore,sea,phase:sea?'approach':'raid',clan,...(p.name?{name:p.name}:{}),...(p.errand?{errand:p.errand}:{}),...(p.route.length?{route:p.route.map(q=>({...q})),leg:0}:{})};
  u.seaRaid={x:shore.x,z:shore.z,goalX:objective.x,goalZ:objective.z,team:p.team,phase:'raid',thinkAt:s.time,departAt:s.time+span/2+Math.max(profile.duration,dist(shore,objective)/.9+180)};
  if(p.ambush){const until=s.time+span/2+dist(landing,objective)/1.5+p.ambush;u.frontierArrival.ambush={until};u.seaRaid.departAt=until+60;}
  if(p.band!==undefined)u.raiderBand=p.band;
  if(!p.errand&&!p.ambush&&(profile.style==='scouting'||profile.style==='plunder'||profile.style==='war')){const plan=createRaidPlan(g,id,count,s.raidWave,u.id);plan.selectedIntent=plan.intent=profile.style==='scouting'?'scout':profile.style==='plunder'&&u.type!=='cavalry'&&(i%3!==2||p.adults<SMALL_VILLAGE)?(p.intent&&i%3===0?p.intent:'loot'):'destructive';u.seaRaid.plan=plan;}
  if(profile.style==='trade'&&!p.errand){u.carry=4;u.carryType='wood';}
  if(sea){const own=besideTurn(g,u,origin);u.x=own.x+Math.cos(a)*1.5;u.z=own.z+Math.sin(a)*1.5;u.y=g.waterAt(u.x,u.z)+.16;u.haulage='canoe';}
  if(!sea){u.x=shore.x;u.z=shore.z;u.y=g.height(u.x,u.z);}
  u.tx=sea?shore.x:objective.x;u.tz=sea?shore.z:objective.z;u.order=sea||talk||profile.style==='scouting'||profile.style==='plunder'?'move':'attackmove';u.workReason=p.errand?'Coming to talk':profile.style==='trade'?'Visiting to exchange timber for food':sea?'Sailing toward the shore':'Approaching from beyond the frontier';
  out.push(u);
 }
 // Over open water they come in real ships; only where no sea leads here do they paddle down it.
 if(sea&&(p.band===undefined||p.route.length))embark(g,out,landing,{age:g.tribe(p.team)?.age??0,trade:talk,turn:s.raidWave+(p.band??0),...(p.route.length?{from:origin}:{})});
 return out;
}
/** Nobody disappears before the player's eyes: a band on its way out keeps going until it is out of sight or at the edge of the world. */
function leaveSight(g:Game,u:Unit,a:FrontierArrival){
 if(!g.withinWorld(u.x,u.z,14)||a.errand&&dist(a.origin,a.landing)<1)return false; // over the edge of the map
 if(!g.visibleAt(u.x,u.z))return false;
 const from=a.sea?a.landing:g.campOf(0),out=Math.atan2(u.x-from.x,u.z-from.z);
 for(const turn of [0,.4,-.4,.8,-.8,1.3,-1.3]){
  const x=a.origin.x+Math.sin(out+turn)*18,z=a.origin.z+Math.cos(out+turn)*18;
  if(!g.withinWorld(x,z,6)||dist({x,z},from)<=dist(a.origin,from)+4)continue;
  if(a.sea?g.height(x,z)>=g.waterAt(x,z)-.05:!g.walkable(x,z)||!g.workBoard.connected(g,u.x,u.z,x,z))continue;
  a.origin={x,z};return true;
 }
 return false;
}
/** Feet on the beach: each goes about what the band came for. */
function stepAshore(g:Game,u:Unit,a:FrontierArrival,r:NonNullable<Unit['seaRaid']>){
 u.order=peacefulFrontierVisitor(u)||r.plan?.intent==='scout'||r.plan?.intent==='loot'?'move':'attackmove';r.thinkAt=g.state.time;if(!a.ambush)r.departAt=g.state.time+Math.max(frontierClan(u).duration,dist(u,{x:r.goalX,z:r.goalZ})/.9+180);u.tx=r.goalX;u.tz=r.goalZ;u.workReason=arrivalName(u)+(peacefulFrontierVisitor(u)?' · visiting the hall':' · advancing inland');
}
function arrivalWords(u:Unit,ships:number,n:number){const sail=ships===1?'a ship':`${ships} ships`;return peacefulFrontierVisitor(u)?`${arrivalName(u)}: ${sail} in sight, coming in peace`:`${arrivalName(u)}: ${sail} with ${n} raiders in sight`;}
const SAIL=3;
/** A flotilla, not a file: each keeps their own water beside the common way, where there is water. */
function besideTurn(g:Game,u:Unit,p:Point):Point{const t=(u.id*2.399963)%(Math.PI*2),r=3+(u.id*7%11)*.8;for(const k of [1,.5]){const x=p.x+Math.sin(t)*r*k,z=p.z+Math.cos(t)*r*k;if(g.withinWorld(x,z,6)&&g.height(x,z)<g.waterAt(x,z)-.05)return{x,z};}return p;}
/** Those they lead away sit in the same boat. */
function carryCaptive(g:Game,u:Unit){const c=u.escortId===undefined?undefined:g.state.units.find(p=>p.id===u.escortId&&p.hp>0&&p.prisoner?.guardId===u.id);if(!c)return;c.x=u.x+.7;c.z=u.z+.7;c.y=u.y;c.vx=c.vz=0;c.order='hold';c.target=null;c.workReason='Carried off by raiders';}
export const captiveBehind=(g:Game,u:Unit)=>u.escortId!==undefined&&g.state.units.some(p=>p.id===u.escortId&&p.hp>0&&p.prisoner?.guardId===u.id&&p.prisoner.phase==='escorting'&&dist(p,u)>7&&dist(p,u)<40);
export function frontierArrivalAI(g:Game,u:Unit,dt:number){
 const a=u.frontierArrival,r=u.seaRaid;if(!a||!r||u.prisoner)return false;
 if(a.phase==='raid'&&r.phase==='retreat'&&dist(u,a.landing)<5&&!captiveBehind(g,u)){a.phase='depart';if(a.route)a.leg=a.route.length;if(a.sea&&a.ship===undefined)u.haulage='canoe';}
 if(a.ship!==undefined&&a.phase!=='raid'){const at=passageAI(g,u,dt,{tell:(ships,n)=>arrivalWords(u,ships,n),ashore:()=>stepAshore(g,u,a,r)});if(a.phase==='depart')carryCaptive(g,u);if(at){if((a.phase as string)==='gone')finishRaidPlan(g,u,'returned');return true;}if(!u.frontierArrival)return false;}
 if(a.phase==='raid'){
  if(!peacefulFrontierVisitor(u))return false;
  if(a.errand&&r.phase==='raid'&&bandHooks.errand?.(g,u,dt))return true;
  if(a.errand){r.phase='retreat';u.target=null;u.order='move';u.tx=a.landing.x;u.tz=a.landing.z;u.workReason='Going home';if(!downTheBank(g,u,a.landing,dt))g.steer(u,dt);return true;}
  // Traders are not attackers. They physically reach the hall with imported
  // timber, exchange only against a comfortable food reserve, then depart.
  const hall=g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&g.finished(b)&&dist(b,{x:r.goalX,z:r.goalZ})<70).sort((x,y)=>dist(x,{x:r.goalX,z:r.goalZ})-dist(y,{x:r.goalX,z:r.goalZ}))[0];
  if(!hall||u.hp<u.maxHp*.9||g.state.time>r.departAt||u.stuckT>10||r.phase==='retreat'){
   r.phase='retreat';u.target=null;u.order='move';u.tx=a.landing.x;u.tz=a.landing.z;u.workReason='Returning to the frontier';if(!downTheBank(g,u,a.landing,dt))g.steer(u,dt);return true;
  }
  const spot=g.interactionSpot(u,hall);
  if(!spot){r.phase='retreat';return true;}
  u.target=null;u.order='move';u.tx=spot.x;u.tz=spot.z;u.workReason='Bringing timber to trade for food';
  if(!g.buildingWorkReached(u,hall)){g.steer(u,dt);return true;}
  const amount=4,food=planFoodWithdrawal(g,0,amount);
  if(u.carryType==='wood'&&u.carry>=4&&g.tribe(0).food>amount+foodDemand(g)*240&&food&&commitFoodWithdrawal(g,0,food)){
   g.tribe(0).wood+=u.carry;setCarriedFood(u,food);g.banner('Reed Sails · traded 4 logs for 4 food',3);
  }
  r.phase='retreat';u.workReason='Trading visit finished';return true;
 }
 if(a.phase==='gone')return true;
 const leg=a.leg??0,turns=a.route?.length??0,onWay=a.phase==='approach'?leg<turns:leg>0,target=onWay?besideTurn(g,u,a.route![a.phase==='approach'?leg:leg-1]):a.phase==='approach'?a.landing:a.origin;
 u.order='move';u.target=null;u.tx=target.x;u.tz=target.z;
 if(onWay&&dist(u,target)<=4){a.leg=a.phase==='approach'?leg+1:leg-1;return true;}
 if(dist(u,target)<=3){
  if(a.phase==='approach'){u.x=target.x;u.z=target.z;u.y=g.height(u.x,u.z);delete u.haulage;delete u.hullRecovery;g.invalidateRoute(u);a.phase='raid';stepAshore(g,u,a,r);}
  else if(!leaveSight(g,u,a)){finishRaidPlan(g,u,'returned');a.phase='gone';}
  return true;
 }
 // Coastal transit is a small boat flotilla, moving on the water surface.
 // Last meters may be walked ashore. Never spawn the force inside the village.
 if(a.sea){const d=dist(u,target),step=Math.min(d,(a.route?SAIL*(.88+(u.id%7)*.04):2.2)*dt);u.x+=(target.x-u.x)*step/d;u.z+=(target.z-u.z)*step/d;u.y=Math.max(g.travelHeight(u.x,u.z),g.waterAt(u.x,u.z)+.16);u.facing=Math.atan2(target.x-u.x,target.z-u.z);if(a.phase==='depart')carryCaptive(g,u);}
 else g.steer(u,dt);
 return true;
}
export function removeDepartedFrontierRaiders(g:Game){
 clearRaidFleet(g);
 const before=g.state.units;
 const gone=before.filter(u=>u.frontierArrival?.phase==='gone');if(!gone.length)return;
 bandHooks.home?.(g,gone);
 g.state.units=g.state.units.filter(u=>u.frontierArrival?.phase!=='gone');
 // The home hook can keep camp residents on the map or take captives off it.
 if(g.state.units.length<before.length){
  const remaining=new Set(g.state.units);
  g.clearDepartedTargets(new Set(before.filter(u=>!remaining.has(u))));
 }
}
