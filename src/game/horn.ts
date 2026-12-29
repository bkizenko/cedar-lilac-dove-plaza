import type {Game} from './sim';
import type {Unit} from './types';
import {isDependent} from './settlement';
import {weaponStockTotal} from './armingCall';
import {isRouted} from './battleState';
import {missionMayTargetCivilian} from './conflictIntent';
import {canReturnAfterDefense,withdrawingRaider} from './demobilization';
import {livePrisonerGuardIds} from './prisonerGuardQueries';
import {DEFENSE_RULES,activeRaider,advanceHornDefenders,defenseMobilizationStatus,explicitArmedOrder,localLootPursuit,mobilize,onOffensiveOrder,protectedDefenseDuty,threatens,villageCenters,visibleLandDefenseThreat} from './defense';

/** The horn: everyone able goes for the nearest enemy they can reach, armed as they are. With no enemy in sight the village
 * watches the side where one was last seen for a short while, then goes back to work. */
export const HORN_RULES={/** an enemy this near our people or buildings counts, however far from a hall */nearOursMetres:48,/** those near a fight answer a village's horn from outside it */farthestLocal:118,
 detourMetres:6,watchMetres:24,seenMetres:160,reviewSeconds:.5} as const;
const R=HORN_RULES;
type Point={x:number;z:number};
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const able=(g:Game,u:Unit)=>!isDependent(g,u)&&u.hp>=u.maxHp*DEFENSE_RULES.healthyFraction;
const armed=(u:Unit)=>!!u.militia||u.type!=='worker'&&u.type!=='leader'||!!u.reserve;

/** Enemies worth a charge: any at a hall, and those bearing on our people or homes elsewhere. */
const known=new WeakMap<Game,{at:number;foes:Unit[]}>();
function hornFoes(g:Game,fresh=false):Unit[]{
 const now=g.state.time,old=known.get(g);if(old&&!fresh&&now>=old.at&&now-old.at<R.reviewSeconds)return old.foes;
 const halls=villageCenters(g,0),ours=[...g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&!u.boat),...g.state.buildings.filter(b=>b.team===0&&b.hp>0&&g.finished(b))];
 const foes=g.state.units.filter(e=>e.team!==0&&(e.militia||e.type!=='worker'||e.order==='attack'||e.order==='attackmove')&&visibleLandDefenseThreat(g,e)&&(halls.some(h=>dist(h,e)<=DEFENSE_RULES.localMobilizationMetres)||
  ours.some(o=>dist(o,e)<=R.nearOursMetres&&threatens(g,e,0,o))));
 known.set(g,{at:now,foes});return foes;
}
function nearestFoe(g:Game,u:Unit,foes:readonly Unit[]):Unit|null{
 let best:Unit|null=null,low=Infinity;
 for(const e of foes){const d=dist(u,e);if(d>=low||e.hp<=0||!g.visibleAt(e.x,e.z)||withdrawingRaider(e)&&!localLootPursuit(g,u,e)||!missionMayTargetCivilian(g,u,e))continue;
  if(g.attackDistance(u,e)>u.range+e.r+.35&&!g.workBoard.connected(g,u.x,u.z,e.x,e.z))continue;low=d;best=e;}
 return best;
}
/** Keep someone called by the horn on a living, visible enemy; remember where it was. */
export function hornTarget(g:Game,u:Unit){
 const horn=u.emergency!.horn!,t=u.target;
 if(t?.kind==='unit'&&t.hp>0&&!t.prisoner&&!t.shelterId&&g.visibleAt(t.x,t.z)&&g.isFoe(0,t.team)&&missionMayTargetCivilian(g,u,t)){if(!horn.fetch){horn.x=t.x;horn.z=t.z;}return;}
 u.target=null;if(!able(g,u))return;
 const next=nearestFoe(g,u,hornFoes(g).filter(e=>dist(e,u)<=R.farthestLocal));
 if(next){delete horn.fetch;u.emergency!.rush=true;u.target=next;horn.x=next.x;horn.z=next.z;g.invalidateRoute(u);}
}
/** Nobody to strike: go where the enemy was last seen, or to the place of watch, and stand there. */
export function hornWatch(g:Game,u:Unit,dt:number){
 const {horn,rush}=u.emergency!;u.target=null;u.workReason=rush?'Looking for the enemy':'On watch: no enemy in sight';
 if(dist(u,horn!)<(rush?5:1.5)||u.stuckT>2){u.order='hold';return;}
 u.order='move';u.tx=horn!.x;u.tz=horn!.z;g.steer(u,dt);
}
export const onTheWay=(u:Unit,spot:Point)=>!!u.target&&dist(u,spot)+dist(spot,u.target)-dist(u,u.target)<=R.detourMetres;

const lastSeen=new WeakMap<Game,Map<string,Point>>(),key=(c:Point)=>c.x+':'+c.z;
export function noteEnemySeen(g:Game,center:Point,foes:readonly Unit[]){
 let near:Unit|undefined,low:number=R.seenMetres;for(const e of foes){const d=dist(e,center);if(d<low){low=d;near=e;}}if(!near)return;
 let seen=lastSeen.get(g);if(!seen)lastSeen.set(g,seen=new Map());seen.set(key(center),{x:near.x,z:near.z});
}
function watchPlace(g:Game,u:Unit,center:Point,toward:Point|undefined,i:number):Point{
 const a=toward&&dist(toward,center)>1?Math.atan2(toward.x-center.x,toward.z-center.z):0,out=R.watchMetres+Math.floor(i/8)*2,side=(i%8-3.5)*2;
 const x=center.x+Math.sin(a)*out+Math.cos(a)*side,z=center.z+Math.cos(a)*out-Math.sin(a)*side,p=g.nearestWalk(u,x,z);
 return p&&g.workBoard.connected(g,u.x,u.z,p.x,p.z)?{x:p.x,z:p.z}:{x:u.x,z:u.z};
}
/** One call. `centres` are the halls that sound it; `everywhere` calls people wherever they are. */
export function soundHorn(g:Game,centres:readonly Point[],everywhere:boolean){
 const metrics=defenseMobilizationStatus(g);metrics.hornCalls++;
 const inside=(u:Point)=>centres.some(c=>dist(c,u)<=DEFENSE_RULES.localMobilizationMetres),all=hornFoes(g,true);
 const locals=everywhere?[]:g.state.units.filter(u=>u.team===0&&u.hp>0&&inside(u));
 const foes=everywhere?all:all.filter(e=>inside(e)||locals.some(u=>dist(u,e)<=R.nearOursMetres));
 // A direct attack on a returning loan bearer can be just outside the local
 // radius. Admit it for that resident only, within their own village's horn.
 const returningThreats=new Map<Unit,Unit[]>();
 if(!everywhere){
  const homes=villageCenters(g,0);
  const nearestHome=(point:Point)=>homes.reduce((a,b)=>dist(point,b)<dist(point,a)?b:a);
  const selectedHomes=new Set(centres.map(nearestHome));
  for(const enemy of all){
   const u=enemy.target;
   if(enemy.order!=='attack'||u?.kind!=='unit'||u.team!==0||!u.demobilizing||inside(u)||
      !canReturnAfterDefense(g,u)||dist(u,enemy)>=35||!centres.some(c=>dist(c,u)<=R.farthestLocal))continue;
   const home=homes.find(h=>'id' in h&&h.id===u.homeHall)??nearestHome(u);
   if(!selectedHomes.has(home))continue;
   let threats=returningThreats.get(u);
   if(!threats)returningThreats.set(u,threats=[]);
   threats.push(enemy);
  }
 }
 // Partial release or integration can clear the escort shortcut while
 // another prisoner still relies on the same guard.
 const custodyGuards=livePrisonerGuardIds(g.state.units);
 for(const c of centres)noteEnemySeen(g,c,foes);
 let charging=0,watching=0,sheltering=0,blocked=0,kept=0;const quiet:Unit[]=[];
 const alert=(u:Unit)=>{const known=!!u.emergency;mobilize(g,u);u.emergency!.until=Math.max(u.emergency!.until,g.state.time+DEFENSE_RULES.manualAlarmSeconds);if(!known){metrics.residentsAlerted++;if(!u.emergency!.defending)metrics.shelterOrders++;}};
 for(const u of g.state.units){
  if(u.team!==0||u.hp<=0||u.prisoner||u.boat||isRouted(u))continue;
  const direct=returningThreats.get(u),threats=direct?[...foes,...direct]:foes;
  const near=threats.some(e=>dist(e,u)<35);if(!near&&!inside(u)&&!(everywhere&&foes.length))continue;
  if(!near&&(protectedDefenseDuty(g,u)||custodyGuards.has(u.id))){kept++;continue;}
  // Already at the enemy, or marching there on the player's word: the horn asks nothing else of them.
  if(!u.emergency&&(onOffensiveOrder(u)||explicitArmedOrder(g,u)&&(u.order==='attack'||u.order==='attackmove')&&(u.order==='attackmove'||!!u.target&&u.target.hp>0))){charging++;continue;}
  if(!able(g,u)){if(inside(u)||near){alert(u);u.workReason='Horn: finding shelter';sheltering++;}continue;}
  delete u.withdraw;
  // Mobilizing first lets kept arms and loot pursuit count.
  const foe=nearestFoe(g,u,threats);if(!foe&&threats.length){blocked++;if(!inside(u))continue;}
  alert(u);const em=u.emergency!;
  if(!foe){quiet.push(u);continue;}
  em.horn={x:foe.x,z:foe.z};em.rush=true;const hall=everywhere?g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b)&&dist(b,foe)<=DEFENSE_RULES.localMobilizationMetres):undefined;if(hall)em.rallyHall=hall.id;
  if(!armed(u)&&!weaponStockTotal(g,0))metrics.toolDefenders++;
  u.target=foe;u.order='attack';u.tx=foe.x;u.tz=foe.z;u.workReason='Charging the enemy';g.invalidateRoute(u);charging++;
 }
 // Time to spare: as many as there are weapons go and fetch one, the rest keep watch.
 let spare=weaponStockTotal(g,0);const at=(u:Unit)=>centres.reduce((a,b)=>dist(b,u)<dist(a,u)?b:a),fetch=new Set(quiet.filter(u=>!armed(u)&&u.type==='worker').sort((a,b)=>dist(a,at(a))-dist(b,at(b))||a.id-b.id).slice(0,spare));spare=0;
 const places=new Map<Point,number>();
 for(const u of quiet){const c=at(u),i=places.get(c)??0;places.set(c,i+1);u.emergency!.horn={...watchPlace(g,u,c,lastSeen.get(g)?.get(key(c)),i),...(fetch.has(u)?{fetch:true as const}:{})};delete u.emergency!.rush;u.workReason='On watch: no enemy in sight';g.invalidateRoute(u);watching++;}
 metrics.protectedDuties+=kept;
 const raiders=foes.filter(e=>activeRaider(g,e));if(raiders.length&&!everywhere)advanceHornDefenders(g,centres,raiders,raiders);
 g.onSfx('horn');
 const attackSeen=foes.length||returningThreats.size;
 const said=charging?`${charging} charging`:attackSeen?'Nobody can reach them':'No enemy in sight',more=[attackSeen&&charging&&blocked?`${blocked} cannot reach them`:'',watching&&!charging?`${watching} on watch`:'',sheltering?`${sheltering} sheltering`:''].filter(Boolean);
 g.banner([said,...more].join(' · '),5);
 return {ready:charging+watching,vulnerable:sheltering,protected:kept+blocked};
}
