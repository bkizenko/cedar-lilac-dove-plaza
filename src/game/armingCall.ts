import {arrowsOf,bowman,emptyQuiver,fillQuiver} from './arms/quiver';
import {returnShield,takeShield} from './arms/shields';
import {weaponDamage,gradeName,materialBladeDamage} from './weaponGrades';
import type {Game} from './sim';
import type {Unit,UnitType} from './types';
import {UNITS,AGE_STAT} from './constants';
import {isDependent} from './settlement';
import {MILITIA_STORE_RADIUS,militiaStoresReached} from './demobilization';
import {supplyApproach,supplyDrops,type SupplyDrop} from './campAnchor';
import {connectedForUnit} from './waterTravel';
import {interruptCampRelocation} from './nomadicCamp';
import {gunsReady,issueGun} from './arms/issueGun';
import {LATE_AGE_RULES} from './lateAgeRules';
import {protectedDefenseDuty} from './defense';
import {onGuardDuty} from './guardDuty';
import {livePrisonerGuardIds} from './prisonerGuardQueries';
import {squadOfUnit} from './squads';
import {underOrder} from './standingOrder';
import {carriesWorkshopSalvage} from './ruinsWorld';
/** Call to arms that finishes itself: adults who had to walk to the stores are remembered and take their weapon on arrival,
 * so the player presses Arm once instead of once per trip. Stock is only ever moved from the tribe store to a person. */
export type ArmingCall={team:number;ids:number[];since:number;until:number};
export const ARMING_CALL_RULES={version:1,reviewSeconds:.5,maximumSeconds:240,maximumIds:200,stalledWalkSeconds:15} as const;
const lastReview=new WeakMap<Game,number>();
function armingCalls(s:Game['state']):ArmingCall[]{
 return [...(s.armingCall?[s.armingCall]:[]),...s.otherArmingCalls??[]];
}
/** Keep the original slot for single-call saves and the existing planner readers. */
function setArmingCalls(s:Game['state'],calls:ArmingCall[]){
 const [first,...others]=calls;
 if(first)s.armingCall=first;else delete s.armingCall;
 if(others.length)s.otherArmingCalls=others;else delete s.otherArmingCalls;
}
export function armEligible(g:Game,u:Unit,team:number,needStores=true){
 return u.team===team&&u.hp>0&&!u.prisoner&&u.type==='worker'&&!u.militia&&!u.societyMissionId&&!u.coastalVoyageId&&!u.coastalCommissionId&&!isDependent(g,u)&&
  u.carry===0&&!u.expedition&&!u.envoy&&!u.visit&&!u.scout&&!u.weaponWork&&!u.haulageWork&&!u.farmToolWork&&!u.waterWork&&!u.boat&&(!needStores||militiaStoresReached(g,u));
}
/** Wider than the strict cache frontage, so a crowd that was sent to the stores does not jam on one spot. */
const campArmingRadius=(camp:Extract<SupplyDrop,{kind:'camp'}>)=>camp.radius+6;
const armingRadius=(store:SupplyDrop)=>store.kind==='camp'?campArmingRadius(store):MILITIA_STORE_RADIUS;
function reachableArmingPoint(g:Game,u:Unit,x:number,z:number){
 return g.walkable(x,z)&&connectedForUnit(g,u,x,z)&&g.canStep({...u,x,z,y:g.travelHeight(x,z)},x,z);
}
export const nearStores=(g:Game,u:Unit)=>militiaStoresReached(g,u)||supplyDrops(g,u.team).some(d=>d.kind==='camp'&&Math.hypot(u.x-d.x,u.z-d.z)<=campArmingRadius(d));

export function armingStores(g:Game,team:number):SupplyDrop[]{
 const buildings=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b)&&['townhall','warehouse','barracks'].includes(b.type));
 return [...buildings,...supplyDrops(g,team).filter(drop=>drop.kind==='camp')];
}
/** Keep even the outer walkers within pickup range when crowded arrival stops them 2 m short. */
export function armingDestination(g:Game,u:Unit,stores:readonly SupplyDrop[],index:number,avoid?:{x:number;z:number}){
 const fromStalledPoint=(x:number,z:number)=>avoid?Math.hypot(x-avoid.x,z-avoid.z):Infinity;
 const nearest=[...stores].sort((a,b)=>Number(fromStalledPoint(a.x,a.z)<armingRadius(a))-Number(fromStalledPoint(b.x,b.z)<armingRadius(b))||
  Number(a.kind==='camp')-Number(b.kind==='camp')||
  Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)).slice(0,4);
 for(const store of nearest){
  const door=supplyApproach(g,u,store);
  if(!door)continue;
  const radius=armingRadius(store)-2.1;
  const angle=index*2.4,spread=Math.min(4+1.4*Math.floor(index/6),radius);
  const x=store.x+Math.cos(angle)*spread,z=store.z+Math.sin(angle)*spread;
  if(fromStalledPoint(x,z)>2&&reachableArmingPoint(g,u,x,z))return {x,z};
  if(fromStalledPoint(door.x,door.z)>2&&Math.hypot(door.x-store.x,door.z-store.z)<=radius&&reachableArmingPoint(g,u,door.x,door.z))return door;
 }
 return null;
}
export const weaponStockTotal=(g:Game,team:number)=>{const t=g.tribe(team);return t?(t.blades||0)+(t.items?.bronzeBlade||0)+(t.items?.ironBlade||0)+(t.items?.steelBlade||0)+(t.bows||0)+(t.spears||0)+gunsReady(g,team):0;};
/** Take the best available weapon from the tribe store and equip this person. False when the stock is empty. */
export function armFromStock(g:Game,u:Unit,team=u.team){
 const t=g.tribe(team);if(!t||u.reserve)return false;let kind:UnitType|null=null;
 if(gunsReady(g,u.team)){interruptCampRelocation(g,u);issueGun(g,u);u.order='hold';u.stationOnArrival=undefined;u.job=null;u.node=null;u.target=null;u.emergency=undefined;u.workReason='Has a rifle and stands ready';return true;}
 let material:Unit['bladeMaterial']=undefined;
 if((t.items?.steelBlade||0)>0&&t.age>=LATE_AGE_RULES.steelMinAge){material='steelBlade';}else if((t.items?.ironBlade||0)>0){material='ironBlade';}else if((t.items?.bronzeBlade||0)>0){material='bronzeBlade';}
 if(material){t.items![material]!--;kind='swordsman';}else if((t.blades||0)>0){t.blades--;kind='swordsman';}else if((t.bows||0)>0){t.bows--;kind='archer';}else if((t.spears||0)>0){t.spears--;kind='spearman';}
 if(!kind)return false;
 interruptCampRelocation(g,u);const d=UNITS[kind];
 u.type=kind;u.militia=true;u.range=d.range;u.bladeMaterial=material;u.dmg=material?materialBladeDamage(t.age,material):weaponDamage(kind as 'spearman'|'archer'|'swordsman',t.age);u.rof=d.rof;
 if(kind==='archer'){u.arrows=0;fillQuiver(g,u);}else takeShield(t.items,u);
 completeWeaponKit(g,u);
 u.order='hold';u.stationOnArrival=undefined;u.job=null;u.node=null;u.target=null;u.emergency=undefined;u.workReason='Armed civilian — ready to defend or raid';
 return true;
}
/** Remember walkers so they arm themselves on arrival (merges with an existing call of the same team). */
export function rememberArmingCall(g:Game,team:number,ids:readonly number[]){
 const s=g.state,now=s.time,R=ARMING_CALL_RULES,calls=armingCalls(s);
 const index=calls.findIndex(c=>c.team===team),existing=calls[index];
 const cur=existing&&existing.until>now?existing:undefined;
 const merged=[...new Set([...(cur?.ids??[]),...ids])].slice(0,R.maximumIds);
 const next={team,ids:merged,since:cur?.since??now,until:now+R.maximumSeconds};
 if(index<0)calls.push(next);else calls[index]=next;
 setArmingCalls(s,calls);
}
export const armingCallStatus=(g:Game,team=0)=>{const c=armingCalls(g.state).find(call=>call.team===team);return c&&c.until>g.state.time?{waiting:c.ids.length,until:c.until}:{waiting:0,until:0};};
/** Settle this society's expired walks and free any places held by arrivals when the queue is full. */
export function armingWalkersForReissue(g:Game,team:number):ReadonlySet<number>{
 const calls=armingCalls(g.state),call=calls.find(c=>c.team===team);
 if(!call)return new Set();
 if(call.until<=g.state.time||call.ids.length>=ARMING_CALL_RULES.maximumIds){
  reviewArmingCall(g,call,new Map(g.state.units.map(u=>[u.id,u])));
  if(!call.ids.length)setArmingCalls(g.state,calls.filter(c=>c!==call));
 }
 return new Set(call.ids);
}
export function cancelArmingCall(g:Game){setArmingCalls(g.state,[]);}
export function removeArmingCaller(g:Game,id:number){
 const calls=armingCalls(g.state);
 let removed=false;
 for(const c of calls)if(c.ids.includes(id)){c.ids=c.ids.filter(actor=>actor!==id);removed=true;}
 if(removed)setArmingCalls(g.state,calls.filter(c=>c.ids.length>0));
}
function restoreArmingWork(u:Unit){
 if(u.called){u.job=u.called.job;u.jobLock=u.called.jobLock;u.foodRole=u.called.foodRole;delete u.called;}
}
function releaseArmingWalker(g:Game,u:Unit,reason:string){
 restoreArmingWork(u);
 delete u.stationOnArrival;
 u.order='idle';u.workCheckAt=0;u.workReason=reason;
 g.invalidateRoute(u);
}
const ARM_WALK='Walking to the stores to take up arms';
const ARM_ALTERNATE_WALK='Walking to a different store to take up arms';
const ARM_ARRIVAL='At your destination — waiting for orders';
const isArmingTravel=(u:Unit)=>u.order==='move'&&(u.workReason===ARM_WALK||u.workReason===ARM_ALTERNATE_WALK);
export function isArmingWalk(g:Game,u:Unit){
 return isArmingTravel(u)&&u.stationOnArrival===true&&!u.emergency&&
  armingCalls(g.state).some(call=>call.team===u.team&&call.until>g.state.time&&call.ids.includes(u.id));
}
/** A defense alarm replaces this temporary pickup, including a walker who
 * reached the store before its queue was reviewed. Ordinary posts stay put. */
export function interruptArmingPickup(g:Game,u:Unit){
 if(u.stationOnArrival!==true||!(isArmingTravel(u)||u.order==='hold'&&u.workReason===ARM_ARRIVAL)||
    !armingCalls(g.state).some(call=>call.team===u.team&&call.ids.includes(u.id)))return;
 delete u.stationOnArrival;
 removeArmingCaller(g,u.id);
}
function missingArmingRoute(u:Unit,stores:readonly SupplyDrop[]){
 return !stores.some(store=>Math.hypot(u.tx-store.x,u.tz-store.z)<armingRadius(store));
}
function canRecoverArmingWork(g:Game,u:Unit,custody:ReadonlySet<number>){
 return !u.called?.told&&u.called?.weaponSource!=='reserve'&&!u.reserve&&!u.emergency&&!u.target&&!u.demobilizing&&!u.disbanding&&
  !u.playerTactical&&!u.conflictIntent&&!u.townGoal&&!u.returnAfterCombat&&u.buildOrder===undefined&&u.shelterId===undefined&&
  !u.standingGuard&&!onGuardDuty(g,u)&&!custody.has(u.id)&&!squadOfUnit(g,u.id)&&!underOrder(u)&&!protectedDefenseDuty(g,u);
}
function carriesLegacyArmSalvage(u:Unit){
 return u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!u.repatriating&&
  u.order==='return'&&u.recalled===true&&u.stationOnArrival===false&&
  (u.carry>0&&!!u.carryType&&['a ruin','an old site','a fallen great work'].some(site=>u.workReason===`Salvage from ${site}: ${u.carry} ${u.carryType}`)||
   carriesWorkshopSalvage(u));
}
/** Older saves can retain the walk and saved job after the queue was discarded. */
export function restoreLostArmingCalls(g:Game){
 const units=g.state.units,pending=new Set(armingCalls(g.state).find(c=>c.team===0)?.ids);
 const custody=livePrisonerGuardIds(units);
 let released=false;
 for(const u of units){
  const call=u.called;
  if(!call||call.told||call.weaponSource==='reserve'||u.jobLock)continue;
  // Older Arm trips could be interrupted by ruin salvage. The recall still has to deliver that load.
  if(carriesLegacyArmSalvage(u)&&!isDependent(g,u)&&canRecoverArmingWork(g,u,custody)){
   restoreArmingWork(u);
   removeArmingCaller(g,u.id);
   released=true;
   continue;
  }
  if(u.recalled||u.stationOnArrival!==true||pending.has(u.id))continue;
  // The old walk wrote these two states. Ordinary Move clears the saved call.
  const walking=isArmingTravel(u);
  const arrived=u.order==='hold'&&u.workReason===ARM_ARRIVAL;
  if(!walking&&!arrived)continue;
  if(!armEligible(g,u,0,false)||!canRecoverArmingWork(g,u,custody))continue;
  releaseArmingWalker(g,u,'Arms call ended — returning to work');
  released=true;
 }
 if(released)g.workBoard.reset();
}
export function tickArmingCall(g:Game){
 const calls=armingCalls(g.state);if(!calls.length)return;
 if(g.state.time<(lastReview.get(g)??0))return;lastReview.set(g,g.state.time+ARMING_CALL_RULES.reviewSeconds);
 const live=new Map(g.state.units.map(u=>[u.id,u]));
 for(const call of calls)reviewArmingCall(g,call,live);
 setArmingCalls(g.state,calls.filter(c=>c.ids.length>0));
}
function reviewArmingCall(g:Game,c:ArmingCall,live:Map<number,Unit>){
 const expired=g.state.time>=c.until;
 let stock=weaponStockTotal(g,c.team),armed=0,released=0,unreachable=0;
 let stores:SupplyDrop[]|undefined,custody:ReturnType<typeof livePrisonerGuardIds>|undefined;
 const keep:number[]=[];
 for(const id of c.ids){
  const u=live.get(id);
  // A newer command clears the queue entry. An alarm takes over the trip
  // itself and must keep its saved work and the existing weapon issue path.
  if(!u||u.hp<=0||u.team!==c.team||u.type!=='worker'||u.militia||u.emergency||u.prisoner||u.expedition||u.boat||
     !u.stationOnArrival||(u.order!=='move'&&u.order!=='hold'))continue;
  if(expired||!stock){
   releaseArmingWalker(g,u,expired?'Call to arms ended — returning to work':'No weapons left at the stores — returning to work');
   released++;
   continue;
  }
  if(armEligible(g,u,c.team,false)){
   const walking=isArmingTravel(u),stalled=walking&&u.stuckT>ARMING_CALL_RULES.stalledWalkSeconds;
   if(nearStores(g,u)){
    if(armFromStock(g,u,c.team)){armed++;stock=weaponStockTotal(g,c.team);continue;}
   }else if((u.order==='hold'&&u.workReason===ARM_ARRIVAL||
             walking&&(stalled||missingArmingRoute(u,stores??=armingStores(g,c.team))))&&
            !u.recalled&&canRecoverArmingWork(g,u,custody??=livePrisonerGuardIds(g.state.units))){
    // Native steering has already tried to recover this walk. Give a sustained stall one distinct pickup.
    const triedAlternate=u.workReason===ARM_ALTERNATE_WALK;
    const avoid=stalled?{x:u.tx,z:u.tz}:undefined;
    const destination=stalled&&triedAlternate?null:armingDestination(g,u,stores??=armingStores(g,c.team),keep.length,avoid);
    if(!destination){
     releaseArmingWalker(g,u,'No reachable weapon store — returning to work');
     unreachable++;
     continue;
    }
    u.tx=destination.x;u.tz=destination.z;u.order='move';u.workReason=stalled||triedAlternate?ARM_ALTERNATE_WALK:ARM_WALK;
    g.invalidateRoute(u);
   }
  }
  keep.push(id);
 }
 if(released||unreachable)g.workBoard.reset();
 if(released&&c.team===0)g.banner(expired?'Call to arms ended. Waiting villagers return to work.':'No weapons left at the stores. Waiting villagers return to work.',3);
 else if(unreachable&&c.team===0)g.banner('Villagers who cannot reach the stores return to work.',3);
 else if(armed&&c.team===0)g.banner(`${armed} ${armed===1?'adult takes':'adults take'} up arms at the stores`,2);
 c.ids=keep;
}
export function validArmingCall(s:any){
 if(s.otherArmingCalls!==undefined&&(!Array.isArray(s.otherArmingCalls)||s.otherArmingCalls.length>s.tribes.length))return false;
 const calls=s.armingCall===undefined?s.otherArmingCalls??[]:[s.armingCall,...s.otherArmingCalls??[]];
 const teams=new Set<number>();
 for(const c of calls){
  if(!c||typeof c!=='object'||!Number.isInteger(c.team)||c.team<0||c.team>=s.tribes.length||teams.has(c.team)||
     !Array.isArray(c.ids)||c.ids.length>ARMING_CALL_RULES.maximumIds||![c.since,c.until].every(Number.isFinite)||
     !c.ids.every((id:unknown)=>Number.isInteger(id)&&(id as number)>=0&&(id as number)<s.nextId))return false;
  teams.add(c.team);
 }
 return true;
}
/** Read-only military stock for barracks, town hall and store panels: weapons in stores, people carrying them, adults still unarmed. */
export function weaponStockReport(g:Game,team=0){
 const t=g.tribe(team),armed={spearman:0,archer:0,swordsman:0,other:0};let free=0;
 for(const u of g.state.units){
  if(u.team!==team||u.hp<=0||u.prisoner)continue;
  if(u.militia){if(u.type==='spearman')armed.spearman++;else if(u.type==='archer')armed.archer++;else if(u.type==='swordsman')armed.swordsman++;else armed.other++;}
  else if(armEligible(g,u,team,false))free++;
 }
 const spears=t?.spears||0,bows=t?.bows||0,bronzeBlades=t?.items?.bronzeBlade||0,steelBlades=t?.items?.steelBlade||0,ironBlades=t?.items?.ironBlade||0,blades=(t?.blades||0)+bronzeBlades+ironBlades+steelBlades;
 const age=t?.age??0;return {grades:{spear:gradeName('spear',age),bow:gradeName('bow',age),blade:gradeName('blade',age)},spears,bows,blades,bronzeBlades,ironBlades,steelBlades,stored:spears+bows+blades,armed,armedTotal:armed.spearman+armed.archer+armed.swordsman+armed.other,unarmedAdults:free,waiting:armingCallStatus(g,team).waiting};
}
export const weaponStockText=(r:ReturnType<typeof weaponStockReport>)=>`In stores: ${r.spears} ${r.grades.spear} spears · ${r.bows} ${r.grades.bow}s · ${r.blades} ${r.grades.blade} blades${r.ironBlades?` (${r.ironBlades} iron swords)`:''}${r.bronzeBlades?` (${r.bronzeBlades} bronze-edged)`:''}${r.steelBlades?` (${r.steelBlades} steel-edged)`:''}. Under arms: ${r.armedTotal} (${r.armed.spearman} spear · ${r.armed.archer} bow · ${r.armed.swordsman} blade). Unarmed adults: ${r.unarmedAdults}${r.waiting?` · ${r.waiting} on their way to arm`:''}.`;

// Issue spare weapons only after reserving one primary for each other adult.
export function completeWeaponKit(g:Game,u:Unit){
 if(u.team!==0||!u.militia||u.fullWeaponKit||u.caravanArmed||u.prisoner||u.hp<=0||!['spearman','swordsman','archer'].includes(u.type))return false;
 const t=g.tribe(u.team);
 if((u.type!=='spearman'&&!(t.spears>0))||(u.type!=='archer'&&!(t.bows>0))||(u.type!=='swordsman'&&!(t.blades>0)))return false;
 if(!nearStores(g,u))return false;
 const reserve=g.state.units.filter(v=>v!==u&&v.team===u.team&&v.hp>0&&!v.prisoner&&v.type==='worker'&&!v.militia&&!isDependent(g,v)).length;
 if(!u.selected&&weaponStockTotal(g,u.team)<reserve+2)return false;
 if(u.type!=='spearman')t.spears--;
 if(u.type!=='archer')t.bows--;
 if(u.type!=='swordsman')t.blades--;
 u.fullWeaponKit=true;return true;
}
export function readyWeapon(g:Game,u:Unit,distance:number){
 if(!u.fullWeaponKit||!u.militia)return;
 const near=distance<=UNITS.spearman.range+.5||arrowsOf(u)>0,kind=!near?'spearman':distance<=UNITS.swordsman.range?'swordsman':distance<=UNITS.spearman.range+.5?'spearman':'archer';
 if(kind===u.type)return;
 const d=UNITS[kind],age=g.tribe(u.team).age;
 u.type=kind;u.range=d.range;u.rof=d.rof;
 u.dmg=kind==='swordsman'&&u.bladeMaterial?materialBladeDamage(age,u.bladeMaterial):weaponDamage(kind,age);
}

/** Return the same physical blade that was borrowed; legacy blade counters are unchanged. */
export function returnArmedWeapon(g:Game,u:Unit){const t=g.tribe(u.team);returnShield(t.items??={},u);if(bowman(u))emptyQuiver(g,u);
 if(u.fullWeaponKit){
  delete u.fullWeaponKit;t.spears++;t.bows++;
  if(!u.bladeMaterial){t.blades++;return;}
 }
 if(u.bladeMaterial){const items=t.items??={};items[u.bladeMaterial]=(items[u.bladeMaterial]||0)+1;delete u.bladeMaterial;}else if(u.type==='swordsman')t.blades++;else if(u.type==='archer')t.bows++;else t.spears++;}
