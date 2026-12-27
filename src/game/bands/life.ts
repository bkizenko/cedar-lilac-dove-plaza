/** The life of raider bands: they eat, go hungry, set out when they must or when somebody pays, come home with what they took, remember it,
 * grow on success and fall apart on failure. Those from beyond the map live there on their own poor herds and nets; the raid makes up what is missing. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {difficulty} from '../difficulty';
import {yearSecondsOf} from '../calendarPacing';
import {registerSocietyEventHook} from '../extensions';
import {lifeEvent} from '../communities';
import {FOOD_PER_PERSON_SECOND,isDependent} from '../settlement';
import {bandHooks} from './hooks';
import {landParty,beginRaidCampaign} from '../frontierRaids';
import {personName} from '../people';
import {BAND_CAPS,bandAbroad,bandById,bandOfCamp,bandState,bandsOf,campOfBand,campPeople,dealingWith,endBand,jobOf,luck,meet,newBand,remember,type BandAim,type RaiderBand} from './state';
import {bandTargets,townAt,type Choice} from './targets';
import {byLand,byWater,passageTo,type Passage} from './passage';
import {UNITS} from '../constants';
import {ROAD} from './road';
import {unrest} from '../pax';
import {demandPay,errandAI,mayBeTold,reviewDealings} from './deals';
import {receiveFood} from '../pantry';

export const BAND_RULES={reviewSeconds:2,thinkSeconds:40,firstAt:300,raidsFrom:900,/** bands beyond the map for an ordinary land, and one more for every so many towns */bands:3,townsPerBand:5,/** the most of them on the map at once */abroad:44,raids:3,
 /** what they can raise themselves of what they eat, from a bad year to a good one */poor:.74,good:1.12,/** larder in years below which they must go */hungryYears:.12,/** share of the year they rest after a raid */rest:.3,
 size:[9,16],growYears:.14,plentyYears:.5,home:34,atDoor:150} as const;
const R=BAND_RULES;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
/** Raids can be switched off for a test bench or a sandbox by a far date. */
export const raidsOff=(g:Game)=>g.state.conflict==='quiet'||g.state.raidT>=5000;
const yearFood=(g:Game,people:number)=>people*FOOD_PER_PERSON_SECOND*yearSecondsOf(g.state);
export const homeBeyond=(g:Game,b:RaiderBand)=>{const r=g.world.size*.62;return{x:Math.sin(b.bearing)*r,z:Math.cos(b.bearing)*r};};
const startOf=(g:Game,b:RaiderBand)=>campOfBand(g,b)??homeBeyond(g,b);
/** How many bands this land breeds beyond its edge. */
export const bandsWanted=(g:Game)=>Math.min(8,Math.max(1,Math.round((R.bands+g.state.buildings.filter(b=>b.type==='townhall'&&b.team!==3&&b.hp>0).length/R.townsPerBand)*Math.min(1.7,difficulty(g).raid)*unrest(g))));

function found(g:Game){
 const beyond=bandsOf(g).filter(b=>b.camp===undefined).length,want=bandsWanted(g),size=(k:number)=>(R.size[0]+luck(g,k,21)*(R.size[1]-R.size[0]))*Math.max(.6,Math.min(1.6,difficulty(g).band));
 const n=bandState(g)?.nextId??1;
 if(!bandState(g)){const turn=luck(g,77)*Math.PI*2;for(let i=0;i<want;i++){const p=size(i+1);newBand(g,{cause:(['hunger','outlaws','broken'] as const)[i%3],people:p,food:yearFood(g,p)*(.08+.3*luck(g,i,22)),bearing:turn+i*Math.PI*2/want+luck(g,i,23)*.5});}return;}
 // A hard year beyond the hills puts new people on the road.
 const year=Math.floor(g.state.time/yearSecondsOf(g.state));if(beyond<want&&luck(g,year,beyond,24)<.4){const p=size(n);newBand(g,{cause:luck(g,n,25)<.6?'hunger':'outlaws',people:p,food:yearFood(g,p)*.1});}
}
function camps(g:Game){
 for(const c of g.state.buildings)if(c.team===3&&c.raiderCamp&&c.hp>0&&g.finished(c)&&!bandOfCamp(g,c.id)&&campPeople(g,c.id).length)newBand(g,{cause:'outlaws',people:0,food:0,camp:c.id,bearing:Math.atan2(c.x,c.z)});
 for(const b of [...bandsOf(g)]){
  if(b.camp===undefined||campOfBand(g,b))continue;
  const old=g.state.buildings.find(x=>x.id===b.camp);
  if(old&&old.hp>0&&!old.raiderCamp){endBand(g,b,`settled down as ${g.tribe(old.team)?.name??'a people'}`);continue;}
  // The camp is broken: those who live leave this land and do not forget.
  const left=g.state.units.filter(u=>u.team===3&&u.hp>0&&!u.prisoner&&u.homeCamp===undefined&&!u.raiderBand&&!u.frontierArrival&&!u.campTrip&&!u.boat&&dist(u,old??startOf(g,b))<160);
  delete b.camp;b.people=0;b.food=0;
  if(!left.length){endBand(g,b,'broken in their camp');continue;}
  const from=old??left[0],way=byLand(g,from,b.bearing)??byWater(g,from,3,b.bearing,left.length);if(!way){endBand(g,b,'scattered');continue;}
  leave(g,b,left,way);
 }
}
/** People who have had enough walk off over the edge of the map to live by the spear: fighters nobody paid, or the hungry of a village that cannot feed them. */
export function takeToTheRoad(g:Game,folk:Unit[],cause:'unpaid'|'hunger',from:number):RaiderBand|null{
 const first=folk[0];if(raidsOff(g)||!first||folk.length<3)return null;const way=byLand(g,first,Math.atan2(first.x,first.z))??byWater(g,first,from,Math.atan2(first.x,first.z),folk.length);if(!way)return null;
 const b=newBand(g,{cause,from,people:0,food:yearFood(g,folk.length)*.08,bearing:Math.atan2(way.origin.x,way.origin.z)});if(!b)return null;const d=UNITS.spearman;
 for(const u of folk){g.interruptMission(u);Object.assign(u,{team:3,type:'spearman',militia:false,homeHall:undefined,homeCamp:undefined,job:null,jobLock:false,node:null,target:null,selected:false,recalled:false,buildOrder:undefined,emergency:undefined,range:d.range,dmg:d.dmg,rof:d.rof,speed:d.speed,r:d.r,order:'move',workReason:'Leaving to live by the spear'});}
 leave(g,b,folk,way);g.workBoard.reset();meet(g,b,from);return b;
}
function leave(g:Game,b:RaiderBand,folk:Unit[],way:Passage){
 for(const u of folk){u.raiderBand=b.id;u.homeCamp=undefined;u.order='move';u.target=null;u.frontierArrival={origin:way.origin,landing:way.landing,sea:way.sea,phase:'raid',clan:1,name:b.name,...(way.route.length?{route:way.route.map(p=>({...p})),leg:0}:{})};u.seaRaid={x:way.landing.x,z:way.landing.z,goalX:way.landing.x,goalZ:way.landing.z,team:0,phase:'retreat',thinkAt:g.state.time,departAt:g.state.time+600};}
 b.raid={id:0,hall:0,team:0,sent:folk.length,at:g.state.time,aim:'talk',home:0,got:0,took:0};
}
/** Where the pots stay empty the young leave, a few at a time. */
function hungryLeave(g:Game){
 const year=yearSecondsOf(g.state),season=Math.floor(g.state.time/(year/4));
 for(const t of g.state.tribes){if(!t?.alive||t.id===3||luck(g,t.id,season,51)>.3||t.food>4||left.get(g)?.get(t.id)===Math.floor(season/4))continue;
  const folk=g.state.units.filter(u=>u.team===t.id&&u.hp>u.maxHp*.5&&u.type==='worker'&&!u.prisoner&&!u.boat&&!u.expedition&&!isDependent(g,u)&&(u.hunger??0)>45);if(folk.length<9)continue;
  const m=left.get(g)??new Map<number,number>();left.set(g,m);m.set(t.id,Math.floor(season/4));const b=takeToTheRoad(g,folk.sort((a,c)=>(c.hunger??0)-(a.hunger??0)||a.id-c.id).slice(0,3),'hunger',t.id);
  if(b){lifeEvent(g,t.id,'Three hungry people left to live by robbery');if(t.id===0)g.banner('Three hungry people left to live by robbery',9);}}
}
const left=new WeakMap<Game,Map<number,number>>();
const CLAN:Record<BandAim,number>={food:0,people:0,burn:1,look:2,rule:3,road:0,talk:4,land:4};
const noWay=new WeakMap<Game,Map<string,number>>();
/** The party sets out: real people cross the edge of the map. */
export function setOut(g:Game,b:RaiderBand,c:Choice):boolean{
 const key=`${b.id}:${c.town.hall.id}`,shut=noWay.get(g)??new Map<string,number>();noWay.set(g,shut);if((shut.get(key)??0)>g.state.time)return false;
 const goal=c.at?{...c.at,team:c.town.team}:c.town.hall,way=passageTo(g,goal,b.bearing,c.count);if(!way){shut.set(key,g.state.time+yearSecondsOf(g.state)/2);return false;}
 const count=Math.min(c.count,b.people,BAND_CAPS.party),ridden=!way.sea&&g.tribe(c.town.team).age>=1&&c.aim!=='look'&&c.aim!=='road'&&luck(g,b.id,b.wins+b.losses,31)<.5;
 g.state.raidWave++;const food=yearFood(g,count)*.25;b.food=Math.max(0,b.food-food);b.people-=count;
 const people=landParty(g,{clan:CLAN[c.aim],count,team:c.town.team,objective:{x:goal.x,z:goal.z},landing:way.landing,origin:way.origin,route:way.route,sea:way.sea,mounted:ridden,full:count>=6,...(c.aim==='road'?{ambush:ROAD.waitSeconds}:{}),adults:c.town.adults,band:b.id,name:b.name,...(c.aim==='people'?{intent:'capture' as const}:{}),xp:Math.min(60,(b.wins+b.losses)*6)});
 const d=dealingWith(b,c.town.team);if(d&&d.until>g.state.time){d.broke=g.state.time;d.until=0;}if(d)delete d.slight;
 b.raid={id:people[0]?.seaRaid?.plan?.bandId??g.state.nextId-1,hall:c.town.hall.id,team:c.town.team,sent:people.length,at:g.state.time,aim:c.aim,...(c.by!==undefined?{by:c.by}:{}),home:0,got:0,took:0};
 return true;
}
/** Back over the edge of the map with whatever they carry and whoever they drag along. */
function comeHome(g:Game,gone:Unit[]){
 const taken=new Set<number>();
 for(const u of gone){
  const b=bandById(g,u.raiderBand);if(!b)continue;const camp=campOfBand(g,b);
  if(camp){// back at the camp fire: the same people, with what they were given
   if(u.carry>0&&u.carryType==='food')receiveFood(g,3,u.carry,'provisions');u.carry=0;u.carryType=null;delete u.carryFood;delete u.carryFoodLots;delete u.frontierArrival;delete u.seaRaid;delete u.raiderBand;u.homeCamp=camp.id;u.order='hold';u.wanderT=5;u.workReason='Back at the camp';if(b.raid)b.raid.home++;continue;
  }
  b.people=Math.min(BAND_CAPS.people,b.people+1);
  const load=u.carry>0?u.carry*(u.carryType==='food'?1:.8):0;b.food+=load;if(b.raid){b.raid.home++;b.raid.got+=load;}
  const c=u.escortId===undefined?undefined:g.state.units.find(p=>p.id===u.escortId&&p.hp>0&&p.prisoner&&p.prisoner.guardId===u.id&&dist(p,u)<14);
  if(c&&(b.captives?.length??0)<BAND_CAPS.captives){const team=c.prisoner!.originTeam,name=personName(c);(b.captives??=[]).push({id:c.id,name,team,at:g.state.time,unit:JSON.parse(JSON.stringify({...c,node:null,target:null,selected:false,prisoner:undefined}))});taken.add(c.id);if(b.raid)b.raid.took++;lifeEvent(g,team,`${name} was carried off by the ${b.name}`);if(team===0)g.banner(`${name} was carried off by the ${b.name}`,7);}
 }
 if(taken.size){g.state.units=g.state.units.filter(u=>!taken.has(u.id));g.workBoard.reset();}
}
function closeRaid(g:Game,b:RaiderBand){
 const r=b.raid!,lost=Math.max(0,r.sent-r.home),year=yearSecondsOf(g.state);delete b.raid;
 if(r.aim==='road')(b.roads??={})[r.team]=g.state.time;
 if(r.aim!=='talk'&&r.aim!=='land'&&r.aim!=='road'){
  const seen=guards.get(b);remember(b,{hall:r.hall,team:r.team,at:g.state.time,guard:seen?.id===r.id?seen.n:0,got:r.got+r.took*14,lost});
  if(r.aim!=='look'){if(lost>=Math.max(2,r.sent*.5)||!r.home){b.losses++;b.people=Math.max(0,b.people-Math.floor(b.people*.15));}else if(r.got+r.took>0)b.wins++;}
  const job=b.jobs.find(j=>!j.done&&j.against===r.team);if(job&&r.by!==undefined&&r.aim!=='look')job.done=true;if(r.by!==undefined&&r.aim!=='look')mayBeTold(g,b,r.team,r.by,lost);
 }
 b.thinkAt=g.state.time+(r.aim==='look'||r.aim==='talk'||r.aim==='land'?30:year*R.rest*(.6+.8*luck(g,b.id,Math.floor(r.at)))/Math.max(.5,difficulty(g).raid));
}
const guards=new WeakMap<RaiderBand,{id:number;n:number}>();
/** Watch those on the road: what they see, when they are seen, and when nobody is left. */
function follow(g:Game,b:RaiderBand){
 const r=b.raid!,here=bandAbroad(g,b);if(!here.length){closeRaid(g,b);return;}
 if(r.aim==='talk'||r.aim==='land')return;
 const eyes=new Set<number>(),folk=new Set<number>();for(const u of here){for(const id of u.seaRaid?.plan?.seenDefenders??[])eyes.add(id);for(const id of u.seaRaid?.plan?.seenResidents??[])folk.add(id);}
 const n=eyes.size+folk.size*.35,old=guards.get(b);if(!old||old.id!==r.id||old.n<n)guards.set(b,{id:r.id,n});
 const hall=g.state.buildings.find(x=>x.id===r.hall);
 if(!r.seen){
  const first=here.find(u=>g.visibleAt(u.x,u.z)||u.frontierArrival?.seen);
  if(first){r.seen=true;meet(g,b,0);const mine=r.team===0,town=hall?g.tribe(hall.team).name:'';const what=r.aim==='look'?'scouts':r.aim==='rule'?'conquerors':'raiders';
   if(mine){lifeEvent(g,0,`${b.name}: ${here.length} ${what} in sight`,first.x,first.z);g.banner(first.haulage==='canoe'?`${b.name}: boats in sight, ${here.length} ${what}`:`${b.name}: ${here.length} ${what} in sight`,10);}
   else g.banner(`${b.name} pass by, bound for ${town}`,6);}
 }
 if(r.team===0&&r.aim!=='look'&&r.aim!=='road'&&hall&&!g.state.raidCampaign?.active&&here.some(u=>u.seaRaid?.phase==='raid'&&u.frontierArrival?.phase==='raid'&&dist(u,hall)<R.atDoor))beginRaidCampaign(g);
 if(!r.tired&&r.team!==0&&here.some(u=>u.seaRaid?.phase==='raid'&&hall&&dist(u,hall)<60)){r.tired=true;meet(g,b,r.team);}
 // Someone who cannot find the way out any more slips off when nobody looks.
 for(const u of here)if(g.state.time-r.at>1500&&u.seaRaid?.phase==='retreat'&&!g.visibleAt(u.x,u.z)&&(u.stuckT>20||g.state.time-r.at>3600)&&u.frontierArrival)u.frontierArrival.phase='gone';
}
function live(g:Game,b:RaiderBand,dt:number){
 const year=yearSecondsOf(g.state),age=Math.floor(g.state.time/year),yields=R.poor+(R.good-R.poor)*luck(g,b.id,age,41);
 b.food=Math.max(0,b.food+yearFood(g,b.people)*(dt/year)*(yields-1));
 const turn=Math.floor(g.state.time/(year*R.growYears)),was=Math.floor((g.state.time-dt)/(year*R.growYears));if(turn===was)return;
 if(b.food<=0&&b.people>0&&luck(g,b.id,turn,42)<.6)b.people--;
 else if(b.people>2&&!b.raid&&b.food>yearFood(g,b.people)*R.plentyYears&&b.people<Math.min(BAND_CAPS.people,R.size[1]+b.wins*3)*Math.max(.7,difficulty(g).band))b.people++;
 b.jobs=b.jobs.filter(j=>g.state.time-j.until<year);
}
export const hungry=(g:Game,b:RaiderBand)=>b.camp===undefined&&b.food<yearFood(g,b.people)*R.hungryYears;
function think(g:Game,b:RaiderBand){
 b.thinkAt=g.state.time+R.thinkSeconds*(.7+.6*luck(g,b.id,Math.floor(g.state.time)));
 if(b.raid||b.camp!==undefined||g.state.time<R.raidsFrom)return;
 if(b.people<3){if(b.people<=0)endBand(g,b,'starved and scattered');else if(luck(g,b.id,Math.floor(g.state.time))<.05)endBand(g,b,'broke up');return;}
 const abroad=g.state.units.filter(u=>u.team===3&&u.hp>0&&u.raiderBand!==undefined).length,raids=bandsOf(g).filter(o=>o.raid&&o.raid.aim!=='talk').length;if(abroad>=R.abroad||raids>=R.raids)return;
 const choice=bandTargets(g,b,homeBeyond(g,b),b.people),want=hungry(g,b),job=jobOf(g,b);
 for(const c of choice.slice(0,3)){
  // The fed go only for somebody who pays, or for what is truly worth it to a greedy chief.
  if(!want&&!job&&c.score<R.home*(1.4-b.chief.greed*.6))break;
  const d=dealingWith(b,c.town.team),turn=Math.floor(g.state.time/yearSecondsOf(g.state));
  // Those who paid once are asked again first; a careful chief asks before anybody bleeds.
  if(c.by===undefined&&!d?.slight&&(d?.paid&&!d.broke||c.aim!=='look'&&c.aim!=='road'&&luck(g,b.id,turn,c.town.team,33)<b.chief.greed*(1-b.chief.bold)*.8)&&demandPay(g,b,c.town.team))return;
  if(abroad+c.count<=R.abroad&&setOut(g,b,c))return;
 }
}
const clocks=new WeakMap<Game,number>();
export function tickBands(g:Game){
 const now=g.state.time,last=clocks.get(g);if(last!==undefined&&now>=last&&now-last<R.reviewSeconds)return;clocks.set(g,now);if(last===undefined||now<last)return;
 const dt=now-last;if(!raidsOff(g)&&now>=R.firstAt){found(g);camps(g);hungryLeave(g);}
 for(const b of [...bandsOf(g)]){if(b.raid)follow(g,b);live(g,b,dt);if(!raidsOff(g)&&now>=b.thinkAt)think(g,b);}
 if(!raidsOff(g))reviewDealings(g);
}
bandHooks.errand=errandAI;bandHooks.home=comeHome;
/** A people that falls leaves some who will not bow to anyone. */
registerSocietyEventHook('raiders:broken',(g,ev)=>{if(ev.kind!=='societyFell'||g.state.conflict==='quiet'||!bandState(g))return;const home=g.campOf(ev.team);newBand(g,{cause:'broken',from:ev.team,people:5+Math.floor(luck(g,ev.team,Math.floor(g.state.time))*5),food:yearFood(g,5)*.1,...(home?{bearing:Math.atan2(home.x,home.z)}:{})});});
export const bandTown=(g:Game,b:RaiderBand)=>b.raid&&townAt(g,b.raid.hall);
