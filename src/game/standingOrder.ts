/** An order to attack stands until it is done or the player gives another. Whoever was sent does not go home, take up a farm, look for shelter or run: they fight on until the town is taken, burnt down or has given itself up, or nobody is left to fight. Then they stay where they are. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import type {TownGoal} from './townGoal';
import {registerStateSanitizer} from './extensions';
import {eachNear} from './strike';
import {isDependent} from './settlement';
import {onGuardDuty} from './guardDuty';
export type Bidden={/** -1: whoever is met on the way to a place */team:number;x:number;z:number;/** the town they were sent at */hall?:number;goal?:TownGoal;/** it has come to blows: from now on peace ends it */war?:1;/** nothing left to do */done?:1};
export const STANDING={/** metres round the place, or round a town's hall, that belong to the order */place:45,town:75,/** a foe this near is met first */near:26,/** those who take a town stand this near its hall */hold:9} as const;
type Told=Unit&{bidden?:Bidden};const R=STANDING;
type Fronts={capitulation?:{fronts:{hallId:number;attackerTeam:number;defenderTeam:number;phase:string;yieldedIds:number[]}[]}};
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export const underOrder=(u:Unit)=>!!(u as Told).bidden;
export const orderOf=(u:Unit)=>(u as Told).bidden;
export function release(u:Unit){delete (u as Told).bidden;}
/** Written down for everyone sent. */
export function standOrder(g:Game,units:readonly Unit[],at:{x:number;z:number},team:number,goal?:TownGoal){
 if(g.fieldOnly||team===0||goal==='raid')return;const hall=g.state.buildings.filter(b=>b.type==='townhall'&&b.hp>0&&b.team===team&&dist(b,at)<R.town).sort((a,b)=>dist(a,at)-dist(b,at))[0];
 for(const u of units)if(u.team===0&&u.hp>0&&!u.boat&&u.type!=='leader'&&!isDependent(g,u))(u as Told).bidden={team,x:hall?.x??at.x,z:hall?.z??at.z,...(hall?{hall:hall.id}:{}),...(goal?{goal}:{})};
}
/** Sent to a place to fight whoever is there. They go on until they stand on it and nobody is left near; then it is their post. */
export function standAdvance(g:Game,units:readonly Unit[]){
 if(g.fieldOnly)return;for(const u of units)if(u.team===0&&u.hp>0&&!u.boat&&u.order==='attackmove'&&u.attackDestination&&armed(u)&&u.type!=='leader'&&!isDependent(g,u))(u as Told).bidden={team:-1,x:u.attackDestination.x,z:u.attackDestination.z};
}
function advance(g:Game,u:Unit,o:Bidden):'fight'|null{
 if(u.carry>0&&u.type==='worker')return null;
 const near=foeNear(g,u);
 if(u.rout||u.withdraw||u.emergency||u.demobilizing||u.recalled||u.shelterId!==undefined||u.returnAfterCombat){delete u.rout;delete u.withdraw;u.emergency=undefined;u.demobilizing=undefined;u.recalled=undefined;u.returnAfterCombat=undefined;u.shelterId=undefined;u.nerve=1;u.job=null;u.jobLock=false;if(u.order==='move'||u.order==='return')u.order='idle';}
 if(u.order==='attack'&&u.target&&u.target.hp>0||u.order==='attackmove')return'fight';
 if(near){u.target=near;u.tx=near.x;u.tz=near.z;u.order='attack';u.attackDestination={x:o.x,z:o.z};u.workReason='Fighting';return'fight';}
 // stopped in the press a little short of it, or there: the ground is theirs
 if(dist(u,o)<9){release(u);delete u.playerTactical;u.target=null;u.attackDestination=null;u.order='hold';u.stationOnArrival=true;u.workReason='Holding the ground. Waiting for your order';return null;}
 delete u.playerTactical;u.target=null;u.order='attackmove';u.tx=o.x;u.tz=o.z;u.attackDestination={x:o.x,z:o.z};u.workReason='Going to the attack';return'fight';
}
const foeSeen=new WeakMap<Unit,{at:number;foe?:Unit}>();
function foeNear(g:Game,u:Unit){
 const was=foeSeen.get(u);if(was&&g.state.time>=was.at&&g.state.time-was.at<.4&&(!was.foe||was.foe.hp>0&&!was.foe.prisoner))return was.foe;
 let foe:Unit|undefined,best:number=R.near;eachNear(g,u.x,u.z,R.near,(v,d)=>{if(d<best&&v.team!==0&&v.hp>0&&!v.prisoner&&!v.rout&&!v.shelterId&&armed(v)&&g.isFoe(0,v.team)&&g.visibleAt(v.x,v.z)){best=d;foe=v;}});
 foeSeen.set(u,{at:g.state.time,foe});return foe;
}
const yielded=(g:Game,o:Bidden)=>(g.state as Game['state']&Fronts).capitulation?.fronts.find(f=>f.hallId===o.hall&&f.attackerTeam===0&&(f.phase==='capitulated'||f.phase==='accepted'));
const armed=(u:Unit)=>!!u.militia||!['worker','leader'].includes(u.type)||u.order==='attack';
type Sight={at:number;foes:Unit[];homes:Building[];over:boolean;gave:boolean};
const seen=new WeakMap<Game,Map<string,Sight>>();
function look(g:Game,o:Bidden):Sight{
 let m=seen.get(g);if(!m)seen.set(g,m=new Map());const k=`${o.team}:${o.hall??Math.round(o.x)+','+Math.round(o.z)}`,old=m.get(k);if(old&&g.state.time-old.at<.4&&g.state.time>=old.at)return old;
 const r=o.hall?R.town:R.place,hall=o.hall===undefined?undefined:g.state.buildings.find(b=>b.id===o.hall),front=o.hall===undefined?undefined:yielded(g,o),gave=!!front;
 const foes=g.state.units.filter(v=>v.team===o.team&&v.hp>0&&!v.prisoner&&!v.shelterId&&!front?.yieldedIds.includes(v.id)&&dist(v,o)<r&&g.visibleAt(v.x,v.z)),homes=g.state.buildings.filter(b=>b.team===o.team&&b.hp>0&&!b.plannedCost&&dist(b,o)<r);
 const over=gave||(hall?hall.hp>0&&hall.team!==o.team||hall.hp<=0&&!foes.length:o.hall!==undefined&&!foes.length);
 const s={at:g.state.time,foes,homes,over,gave};m.set(k,s);if(m.size>40)m.delete(m.keys().next().value!);return s;
}
/** Keeps one person to the order. 'fight': only fighting is on their mind this moment. 'free': the ordinary rules go on (carrying plunder home, holding a hall). 'stay': it is done. */
export function keepToOrder(g:Game,u:Unit):'fight'|'free'|'stay'|null{
 const o=(u as Told).bidden;if(!o)return null;if(u.prisoner||u.hp<=0||u.boat||u.team!==0){release(u);return null;}
 if(o.team===-1)return advance(g,u,o);
 // Continue also repairs town Raid orders saved by the first standing-order
 // build. A finite raid leaves its return and cargo with the raid executor.
 if(o.goal==='raid'){
  release(u);
  if(!onGuardDuty(g,u)&&!u.demobilizing)u.returnAfterCombat=true;
  return null;
 }
 if(g.isFoe(0,o.team))o.war=1;
 const s=look(g,o),peace=!!o.war&&!g.isFoe(0,o.team),there=dist(u,o)<(o.hall?R.town:R.place);
 if(peace||s.over||!o.hall&&there&&!s.foes.length&&!(u.target&&u.target.hp>0)){
  // Done: they stay where they stand, weapon in hand, until the player says what next. Should the town take up arms again, so do they.
  if(!o.done){o.done=1;delete u.playerTactical;u.pillage=-1;delete u.townGoal;u.attackDestination=null;u.target=null;}
  delete u.rout;delete u.withdraw;u.emergency=undefined;u.demobilizing=undefined;u.returnAfterCombat=undefined;u.recalled=undefined;u.shelterId=undefined;
  if(u.carry>0||(u as Unit&{rustling?:number}).rustling!==undefined||(u as Unit&{conflictIntent?:string}).conflictIntent)return'free';
  if(u.order!=='hold'&&!(u.order==='attack'&&u.target&&u.target.hp>0)){u.order='hold';u.target=null;u.stationOnArrival=undefined;}
  u.workReason=s.gave?'They have given up. Waiting for your order':'Done. Waiting for your order';return'stay';}
 if(o.done){delete o.done;if(u.order==='hold')u.order='idle';}
 // nothing sends them home
 if(u.rout||u.withdraw||u.emergency||u.demobilizing||u.recalled||u.shelterId!==undefined){delete u.rout;delete u.withdraw;u.emergency=undefined;u.demobilizing=undefined;u.recalled=undefined;u.shelterId=undefined;u.nerve=1;if(u.order==='move')u.order='idle';}
 if(u.carry>0||(u as Unit&{rustling?:number}).rustling!==undefined){if(u.carry>0&&u.order!=='return'&&u.type!=='worker'){/* fights with full hands */}else return'free';}
 u.job=null;u.jobLock=false;u.returnAfterCombat=undefined;if(o.goal&&u.townGoal!==o.goal)u.townGoal=o.goal;u.pillage=o.team;
 if((u.order==='attack'||u.order==='attackmove')&&(u.target?u.target.hp>0:u.order==='attackmove'))return'fight';
 if(u.playerTactical&&u.order==='move'&&g.state.time-(since.get(u)??g.state.time)<6)return'fight';
 since.set(u,g.state.time);delete u.playerTactical;
 const next=there?g.nextPillage(u):null;
 const foe=s.foes.filter(v=>armed(v)||o.goal!=='conquer'&&(!next||o.goal==='prisoners')).sort((a,b)=>dist(a,u)+(armed(a)?0:30)-dist(b,u)-(armed(b)?0:30))[0];
 if(foe&&(dist(foe,u)<R.near||there)){u.target=foe;u.tx=foe.x;u.tz=foe.z;u.order='attack';u.attackDestination=null;u.workReason=there?'Fighting in the town':'Fighting';return'fight';}
 if(o.goal==='conquer'&&there)return'free'; // the hall is held by the ordinary rules of taking a town
 const b=next;if(b&&o.goal!=='prisoners'){u.tx=b.x;u.tz=b.z;if(g.visibleAt(b.x,b.z)&&b.hp>0){u.target=b;u.order='attack';}else{u.target=null;u.order='attackmove';u.attackDestination={x:b.x,z:b.z};}u.workReason='Breaking the town';return'fight';}
 u.target=null;u.order='attackmove';u.tx=o.x;u.tz=o.z;u.attackDestination={x:o.x,z:o.z};u.workReason='Going to the attack';return'fight';
}
const since=new WeakMap<Unit,number>();
registerStateSanitizer('standingOrder',(s:object)=>{for(const u of (s as {units?:Told[]}).units??[]){const o=u?.bidden;if(o===undefined)continue;if(!o||!Number.isSafeInteger(o.team)||!Number.isFinite(o.x)||!Number.isFinite(o.z)||o.hall!==undefined&&!Number.isSafeInteger(o.hall)||o.goal!==undefined&&!['raid','conquer','burn','prisoners'].includes(o.goal))delete u.bidden;}});
