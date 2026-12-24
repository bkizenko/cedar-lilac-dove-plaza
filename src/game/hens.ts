/** Hens. The flock belongs to its hen house (a count, not single animals): it lives on scraps and chaff, lays by season, breeds slowly, and has enemies.
 * A keeper comes by for the eggs and carries them to the pantry; when people starve the flock is thinned for meat. Every people alike. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {BUILDINGS} from './constants';
import {hash32} from './rulerCore';
import {carryingCapacity} from './haulage';
import {foodInventory,takeFoodLot,receiveFood} from './pantry';
import {setCarriedFood} from './tradeFood';
import {markStolenLoad,stolenMarkRoom} from './stolenCargo';
import {calendar,isDependent,reserveSeconds} from './settlement';
import {yearSecondsOf,simulationDaySeconds} from './calendarPacing';
import {isBurning} from './forces/fire';
import {buildingEraIssue} from './methodGates';
import {hasTaskCommitment} from './workCommitments';
import {registerSocietyEventHook} from './extensions';

export type HenState={hens:number;/** laid and waiting */eggs:number;/** part of the next chick, or of the next loss to hunger */grow:number;/** 0 starving .. 1 well fed */fed:number;/** birds set aside for the pot */cull:number;/** last night the fox was reckoned */night:number};
/** Game seconds and game food, tuned for play. A full house feeds rather more than half a person. */
export const HEN_RULES={every:5,capacity:14,/** hens each five people keep on their scraps */scrapsPeople:5,/** eggs a well-fed hen lays in 1800 s, and what she eats beyond what she finds */eggs:3.2,feed:1.5,
 season:[1.5,1.2,.8,.25],breed:[1.5,1.2,.3,0],/** chicks per hen in a year */young:.9,starve:1.2,maxEggs:24,fetchFrom:4,meat:2,keep:2,
 /** grain goes to hens only above this reserve */plentySeconds:900,plentyGrain:40,hungrySeconds:90,
 foxNight:.05,foxTakes:2,guardMeters:25,woodMeters:90,catchSeconds:14,catchChance:.6,founders:3,tradeFood:6,
 people:25,peoplePerHouse:60,minReserve:300,planSeconds:60} as const;
const R=HEN_RULES;
export const henhouseReady=(g:Game,b:Building)=>b.type==='henhouse'&&b.hp>0&&g.finished(b);
export const henState=(b:Building):HenState=>b.hen??={hens:0,eggs:0,grow:0,fed:1,cull:0,night:-1};
/** What a keeper would find to carry home. */
export function henLoad(g:Game,b:Building):{kind:'eggs'|'meat';n:number}|null{
 const h=b.hen;if(!h||!henhouseReady(g,b)||isBurning(g,b.id))return null;
 if(h.cull>0&&h.hens>0)return {kind:'meat',n:Math.min(h.cull,h.hens)*R.meat};
 return h.eggs>=R.fetchFrom?{kind:'eggs',n:Math.floor(h.eggs)}:null;
}
export function collectHens(g:Game,u:Unit,b:Building){
 const load=henLoad(g,b),room=Math.floor(carryingCapacity(u,'food')-u.carry),h=b.hen;u.node=null;
 if(!load||!h||room<1){u.order=u.carry>0?'return':'idle';u.workReason='Nothing to fetch from the hens';return 0;}
 let n=Math.min(room,load.n);
 if(load.kind==='meat'){const birds=Math.floor(n/R.meat);if(!birds){u.order=u.carry>0?'return':'idle';return 0;}n=birds*R.meat;h.hens-=birds;h.cull=Math.max(0,h.cull-birds);}else h.eggs-=n;
 u.carry+=n;u.carryType='food';u.carryFood=load.kind;u.order='return';u.workReason=load.kind==='eggs'?'Carrying eggs home':'Carrying a fowl for the pot';return n;
}
const say=(g:Game,b:Building,text:string)=>{if(b.team===0)g.banner(text,5);};
/** A fence of its own or a village wall round it keeps the fox out. */
export const henGuarded=(g:Game,b:Building)=>{let n=0;for(const w of g.state.buildings)if(w.team===b.team&&w.hp>0&&['palisade','stonewall','gate','pen'].includes(w.type)&&g.finished(w)&&Math.hypot(w.x-b.x,w.z-b.z)<R.guardMeters&&(n+=w.type==='pen'?3:1)>=3)return true;return false;};
/** Scraps for a few birds, then chaff from the threshing, then grain if there is grain to spare. Returns the share of the flock that ate. */
function feed(g:Game,b:Building,h:HenState,dt:number,scraps:Map<number,number>){
 const t=g.tribe(b.team);if(!scraps.has(b.team))scraps.set(b.team,g.popNow(b.team)/R.scrapsPeople);
 const free=Math.min(h.hens,scraps.get(b.team)!);scraps.set(b.team,scraps.get(b.team)!-free);
 const perHen=R.feed*dt/1800;let want=(h.hens-free)*perHen,fed=free;if(want<=0)return 1;
 const chaff=Math.min(want,t.items?.chaff??0);if(chaff>0){t.items!.chaff!-=chaff;want-=chaff;fed+=chaff/perHen;}
 if(want>1e-9&&foodInventory(t).grain>=R.plentyGrain&&reserveSeconds(g,b.team)>=R.plentySeconds&&takeFoodLot(g,b.team,'grain',want))fed=h.hens;
 return Math.min(1,fed/h.hens);
}
const clocks=new WeakMap<Game['state'],{at:number;plan:number}>();
export function tickHens(g:Game){
 const now=g.state.time;let c=clocks.get(g.state);if(!c)clocks.set(g.state,c={at:now,plan:now+R.planSeconds/2});
 const dt=now-c.at;if(dt<R.every)return;c.at=now;
 if(now>=c.plan){c.plan=now+R.planSeconds;for(const t of g.state.tribes)if(t?.alive&&t.id!==0&&t.id!==3)planHenhouse(g,t.id);}
 const phase=calendar(g).phase,year=yearSecondsOf(g.state),night=Math.floor(now/simulationDaySeconds),scraps=new Map<number,number>();
 for(const b of g.state.buildings){
  if(!henhouseReady(g,b))continue;const h=henState(b);
  if(h.hens<R.founders)sendForFowl(g,b);
  if(h.hens<=0){h.hens=0;h.cull=0;continue;}
  if(isBurning(g,b.id)){h.grow-=dt*.05*h.hens/4;h.eggs=0;while(h.grow<=-1&&h.hens>0){h.grow++;h.hens--;}if(!h.hens)say(g,b,'The hens were lost in the fire');continue;}
  h.fed+=(feed(g,b,h,dt,scraps)-h.fed)*Math.min(1,dt/60);
  h.eggs=Math.min(R.maxEggs,h.eggs+h.hens*R.eggs*R.season[phase]*h.fed*h.fed*dt/1800);
  if(h.fed<.4)h.grow-=(.4-h.fed)/.4*R.starve*h.hens*dt/year;
  else if(h.hens>=2&&h.hens<R.capacity)h.grow+=R.young*R.breed[phase]*h.fed*h.hens*dt/year;
  while(h.grow>=1&&h.hens<R.capacity){h.grow--;h.hens++;}while(h.grow<=-1&&h.hens>0){h.grow++;h.hens--;}
  if(h.hens>=R.capacity)h.grow=Math.min(h.grow,0);
  // Kept back for breeding even in hunger: a flock eaten whole feeds nobody next year.
  h.cull=reserveSeconds(g,b.team)<R.hungrySeconds&&h.hens>R.keep?h.hens-R.keep:0;
  if(h.cull>0||h.eggs>=R.fetchFrom*2)sendKeeper(g,b);
  if(g.isNight()&&h.night!==night){h.night=night;
   if((hash32('fox',g.state.seed,b.id,night)%1000)/1000<R.foxNight&&!henGuarded(g,b)){const took=Math.min(h.hens,1+hash32('foxes',b.id,night)%R.foxTakes);h.hens-=took;say(g,b,`A fox took ${took===1?'a hen':took+' hens'} in the night. A fence near the hen house keeps it out.`);}
  }
 }
}
// -- the first birds ----------------------------------------------------------------------------------------------------
type Trip={b:Building;/** only to the house, for eggs or a bird for the pot */fetch?:true;x:number;z:number;bird:boolean;work:number;until:number};
/** Not saved: after a load the house simply sends someone again. */
const trips=new WeakMap<Unit,Trip>(),sent=new WeakMap<Building,number>();
export const onHenTrip=(u:Unit)=>trips.has(u);
function hand(g:Game,b:Building){
 return g.state.units.filter(u=>u.team===b.team&&u.type==='worker'&&u.hp>u.maxHp*.5&&(u.order==='idle'||u.order==='gather'&&!u.jobLock)&&!u.militia&&!u.carry&&!Object.values(u.itemCargo??{}).some(Boolean)&&!u.prisoner&&!u.emergency&&!u.boat&&!u.shelterId&&!u.expedition&&!u.resting&&!u.visit&&!isDependent(g,u)&&!hasTaskCommitment(u)&&!trips.has(u)).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z)||p.id-q.id)[0];
}
const waiting=(g:Game,b:Building)=>(sent.get(b)??-1e9)>g.state.time||g.isNight();
function sendKeeper(g:Game,b:Building){
 if(waiting(g,b))return;sent.set(b,g.state.time+15);const u=hand(g,b),s=u&&g.interactionSpot(u,b);if(!u||!s||!g.workBoard.connected(g,u.x,u.z,s.x,s.z))return;
 trips.set(u,{b,fetch:true,x:s.x,z:s.z,bird:false,work:0,until:g.state.time+120});u.node=null;u.target=null;u.order='move';sent.set(b,g.state.time+130);
}
function sendForFowl(g:Game,b:Building){
 if(waiting(g,b))return;
 sent.set(b,g.state.time+20);
 let wood:{x:number;z:number}|null=null,best:number=R.woodMeters;for(const n of g.state.trees){const d=Math.hypot(n.x-b.x,n.z-b.z);if(n.amount>0&&d<best&&d>8&&(b.team!==0||g.exploredAt(n.x,n.z))){best=d;wood=n;}}
 if(!wood)return;
 const u=hand(g,b);
 const spot=u&&g.nearestWalk(u,wood.x,wood.z);if(!u||!spot||!g.workBoard.connected(g,u.x,u.z,spot.x,spot.z))return;
 trips.set(u,{b,x:spot.x,z:spot.z,bird:false,work:0,until:g.state.time+240});u.node=null;u.target=null;u.order='move';sent.set(b,g.state.time+250);
}
/** Walk to the wood, catch a fowl if luck allows, bring it to the house. Any other order ends it. */
export function henTripAI(g:Game,u:Unit,dt:number){
 const t=trips.get(u);if(!t)return false;
 const end=()=>{trips.delete(u);sent.set(t.b,g.state.time+10);if(u.order==='move'||u.order==='hold'){u.order='idle';u.workReason='';}return false;};
 // A planner that hands out work does not call them back half way; a person's own order, danger or a journey does.
 if((u.order==='idle'||u.order==='gather'||u.order==='build')&&!u.jobLock&&!u.buildOrder&&!u.carry){u.node=null;u.order='move';}
 if(u.order!=='move'&&u.order!=='hold'||u.hp<=0||u.prisoner||u.expedition||u.visit||u.shelterId!==undefined||hasTaskCommitment(u)||u.emergency||u.stationOnArrival||!henhouseReady(g,t.b)||t.b.team!==u.team||g.state.time>t.until||u.stuckT>12)return end();
 if(t.fetch){
  if(g.buildingWorkReached(u,t.b)){trips.delete(u);sent.set(t.b,g.state.time+20);collectHens(g,u,t.b);return true;}
  u.order='move';u.tx=t.x;u.tz=t.z;u.workReason='Seeing to the hens';g.steer(u,dt);return true;
 }
 if(t.bird){
  if(g.buildingWorkReached(u,t.b)){const h=henState(t.b);if(h.hens<R.capacity){h.hens++;h.fed=1;if(h.hens===1)say(g,t.b,'The first fowl is in the hen house');}if(h.hens<R.founders){Object.assign(t,{bird:false,work:0,until:g.state.time+240});return true;}return end();}
  const s=g.interactionSpot(u,t.b);if(!s)return end();u.order='move';u.tx=s.x;u.tz=s.z;u.workReason='Bringing a fowl home';g.steer(u,dt);return true;
 }
 if(Math.hypot(u.x-t.x,u.z-t.z)>2.5){u.order='move';u.tx=t.x;u.tz=t.z;u.workReason='Going to catch wild fowl';g.steer(u,dt);return true;}
 u.order='hold';u.workReason='Catching wild fowl';t.work+=dt;
 if(t.work>=R.catchSeconds){t.work=0;if((hash32('fowl',u.id,Math.floor(g.state.time))%1000)/1000<R.catchChance)t.bird=true;}
 return true;
}
/** A people that trades with keepers of hens can bring a pair home for a little food. */
registerSocietyEventHook('hens:trade',(g,ev)=>{
 if(ev.kind!=='trade')return;const empty=(t:number)=>g.state.buildings.find(b=>b.team===t&&henhouseReady(g,b)&&!(b.hen&&b.hen.hens>0));
 for(const [to,from] of [[ev.team,ev.other],[ev.other,ev.team]]){
  const b=empty(to),src=g.state.buildings.find(b=>b.team===from&&henhouseReady(g,b)&&(b.hen?.hens??0)>=6);if(!b||!src)continue;
  const kind=(['provisions','berries','grain','meat','fish'] as const).find(k=>foodInventory(g.tribe(to))[k]>=R.tradeFood);if(!kind||!takeFoodLot(g,to,kind,R.tradeFood))continue;
  receiveFood(g,from,R.tradeFood,kind);src.hen!.hens-=2;henState(b).hens=2;b.hen!.fed=1;say(g,b,`Our traders brought home a pair of hens from ${g.tribe(from)?.name??'our neighbours'}`);return;
 }
});
/** A raider at the hen house carries off what they can hold; the rest scatter. */
export function robHens(g:Game,by:Unit,b:Building){
 const h=b.hen;if(!h||h.hens<=0||(hash32('rob',by.id,b.id,Math.floor(g.state.time*2))%10)>=4)return;
 const n=Math.min(h.hens,2);h.hens-=n;h.eggs=0;
 if(by.team===3&&by.seaRaid&&!by.carry&&stolenMarkRoom(g,by)){setCarriedFood(by,{meat:n*R.meat});markStolenLoad(g,by,b.team,by.seaRaid.plan?.objectiveBandId??by.seaRaid.plan?.bandId);say(g,b,'Raiders are carrying off the hens');}
}
// -- when to build one ----------------------------------------------------------------------------------------------------
export function henhouseWanted(g:Game,team:number){
 const pop=g.popNow(team);if(pop<R.people||buildingEraIssue(g,'henhouse',team)||reserveSeconds(g,team)<R.minReserve)return false;
 const own=g.state.buildings.filter(b=>b.team===team&&b.type==='henhouse'&&b.hp>0);
 return own.length<1+Math.floor((pop-R.people)/R.peoplePerHouse)&&own.every(b=>g.finished(b)&&(b.hen?.hens??0)>0);
}
function planHenhouse(g:Game,team:number){
 const d=BUILDINGS.henhouse,hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
 if(!hall||(g.tribe(team).wood||0)<d.wood+20||!henhouseWanted(g,team))return;
 const at=g.findOpenSpot(hall.x,hall.z,'henhouse',team);if(at)g.placeBuilding('henhouse',at.x,at.z,team);
}
/** Two short lines for the card. */
export function henReport(g:Game,b:Building){
 const h=b.hen,free=(n:number)=>`${n} ${n===1?'hen':'hens'}`;
 if(!h||h.hens<=0)return `No hens yet. ${g.state.trees.some(n=>n.amount>0&&Math.hypot(n.x-b.x,n.z-b.z)<R.woodMeters)?'Someone will catch wild fowl in the woods.':'No woods near: trade for a pair.'}`;
 const phase=calendar(g).phase;
 return `${free(h.hens)}, ${Math.floor(h.eggs)} eggs to fetch.\n${h.cull>0?'Going to the pot: people are hungry.':h.fed<.4?'Short of feed.':phase===3?'Few eggs in winter.':!henGuarded(g,b)?'No fence: a fox may come.':'Safe and laying.'}`;
}
export function validHenState(v:unknown,type:string):boolean{
 if(v===undefined)return true;if(type!=='henhouse'||!v||typeof v!=='object'||Array.isArray(v))return false;
 const h=v as HenState,fin=(n:unknown,a:number,b:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
 return Number.isInteger(h.hens)&&fin(h.hens,0,R.capacity)&&fin(h.eggs,0,R.maxEggs)&&fin(h.grow,-50,50)&&fin(h.fed,0,1)&&Number.isInteger(h.cull)&&fin(h.cull,0,R.capacity)&&fin(h.night,-1,1e9);
}
