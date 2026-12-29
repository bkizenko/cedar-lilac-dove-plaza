import {hullLossRecoveryAI} from './hullLossRecovery';
import {handOf} from './fighterHands';
import {backToHeights,betterHere,onHeed,toldToFight} from './heed';
import type {Game} from './sim';
import type {Unit} from './types';
import {riverboatAI} from './boats';
import {battleAI,hostBroken,ownSpot,takeFinishedWoundedRout,tickBattle,wasSent} from './battle';
import {tickFormations} from './combatDoctrine';
import {tickFightCues} from './fightCues';
import {emergencyResponse,tickVillageDefense} from './defense';
import {frontierArrivalAI,removeDepartedFrontierRaiders} from './frontierRaids';
import {seaRaidAI} from './raiders';
import {raiderRetaliationAI} from './raiderRetaliation';
import {prisonerAI} from './captivity';
import {siegeRamAI,reconcileSiegeRams} from './siegeRam';
import {captureIntentAI} from './conflictIntent';
import {massRaidAI} from './massRaid';
import {guardDutyAI,tickGuardDuties} from './guardDuty';
import {tickCompanies} from './company/life';
import {tickGates} from './fortifications';
import {tickSquads} from './squads';
import {tickGuns} from './guns/work';
import {tickAir} from './air/work';
import {tickLadders} from './wallTop';
import {tickFire} from './forces/fire';

const fled=new WeakMap<Game,Set<Unit>>();
/** Those who have left this field for good, by their own legs. */
export const fledFrom=(g:Game):ReadonlySet<Unit>=>fled.get(g)??new Set<Unit>();
export const clearFled=(g:Game)=>{fled.delete(g);};
/** On the way out and not on the player's order: broken, beaten, or too hurt to fight on. */
export const leavingField=(u:Unit)=>!!u.rout||!!u.withdraw&&u.withdraw.by!=='order'||hostBroken(u)||u.frontierArrival?.phase==='depart'||u.frontierArrival?.phase==='gone';
/** Open country has no town to run to: so far behind the place where an army stood, its runners are gone. The same for both, wherever the shore is. */
export const GONE_BEHIND=45;
const farBehind=(g:Game,u:Unit)=>{const l=g.fieldLines,a=l?.[u.team===0?0:1],b=l?.[u.team===0?1:0];if(!a||!b||u.team===3)return false;const d=Math.hypot(a.x-b.x,a.z-b.z)||1;return((u.x-a.x)*(a.x-b.x)+(u.z-a.z)*(a.z-b.z))/d>=GONE_BEHIND;};
/** Whoever gets away is safe, not gone: they sit down behind their own line where everybody can see them. Once they have caught their breath they may be led back,
 * and whoever was sent to attack goes back in of himself, hurt or not, on both sides. Only who has run three times stays down, and he too defends himself when somebody comes for him. While a whole side sits there, it has lost the field. */
const runs=new WeakMap<Unit,number>();
export const doneFighting=(u:Unit)=>!toldToFight(u)&&!(u.team===0&&wasSent(u))&&(runs.get(u)??0)>=3;
/** Who has had an order of the player's on this field: he does that and nothing else. The others are not statues. */
const told=new WeakSet<Unit>();
onHeed((g,u)=>{told.add(u);runs.delete(u);fled.get(g)?.delete(u);});
function letGo(g:Game){
 const all=fled.get(g)??new Set<Unit>();fled.set(g,all);
 // A beaten man does not sit down between the armies: he keeps going until he is behind his own line.
 for(const u of g.state.units)if(u.team!==3&&u.hp>0&&!u.prisoner&&!u.rout&&!u.withdraw&&!all.has(u)&&(u.order==='idle'||u.order==='hold')&&leavingField(u)){const c=ownSpot(g,u,g.campOf(u.team),9);if(Math.hypot(c.x-u.x,c.z-u.z)<2.5)continue;u.stationOnArrival=undefined;u.target=null;u.order='move';u.tx=c.x;u.tz=c.z;u.workReason='Leaving the field';g.invalidateRoute(u);}
 const edge=(g.world.islandR??150)-12;
 for(const u of [...all])if(u.hp<=0||u.prisoner||!doneFighting(u)&&!leavingField(u))all.delete(u);
 for(const u of g.state.units){
  if(u.hp<=0||u.prisoner||all.has(u)||!leavingField(u)||u.frontierArrival?.phase==='approach')continue;
  if(takeFinishedWoundedRout(u)||Math.max(Math.abs(u.x),Math.abs(u.z))>=edge||farBehind(g,u)){all.add(u);if(u.rout){runs.set(u,(runs.get(u)??0)+1);u.rout.x=u.x;u.rout.z=u.z;g.invalidateRoute(u);}u.target=null;u.assault=undefined;}
 }
 // Over the edge of the land they are gone; and raiders are gone when they are gone.
 const over=(u:Unit)=>all.has(u)&&(u.team===3||Math.max(Math.abs(u.x),Math.abs(u.z))>=edge);if(g.state.units.some(over)){const left=g.state.units.filter(over);for(const u of left)runs.set(u,9);g.state.units=g.state.units.filter(u=>!over(u));}
 for(const u of all)if(u.team!==3&&!u.rout&&doneFighting(u)&&u.order!=='hold'&&!u.withdraw&&!(u.target&&u.target.hp>0&&Math.hypot(u.target.x-u.x,u.target.z-u.z)<13)){u.order='hold';u.target=null;u.attackDestination=null;u.tx=u.x;u.tz=u.z;u.workReason='Safe behind the line';}
}
/** Nobody on a battlefield stands about while there is a battle. Whoever was sent to attack and has got his breath goes in again; the other side goes for whoever shoots at it, comes near or simply waits too long. */
const nextLook=new WeakMap<Game,number>();
export const KEEP_AT_IT={every:1,/** an enemy this near is met */meet:34,/** and this near when they are being shot at */shotAt:75,/** seconds a side that holds its ground will wait */patience:40,/** the enemy so near, a line without orders goes to meet him */near:26} as const;
const nearestOf=(u:Unit,l:readonly Unit[])=>l.reduce((a,b)=>(b.x-u.x)**2+(b.z-u.z)**2<(a.x-u.x)**2+(a.z-u.z)**2?b:a,l[0]??u);
/** Nobody storms a hill without being told to. */
const uphill=(g:Game,u:Unit,f:Unit)=>g.height(f.x,f.z)-g.height(u.x,u.z)>=2.5;
const waitsHere=(u:Unit)=>!!u.holdFire||!!u.wallStand;
function keepAtIt(g:Game){
 const s=g.state,due=nextLook.get(g)??0;if(s.time<due&&due-s.time<=KEEP_AT_IT.every)return;nextLook.set(g,s.time+KEEP_AT_IT.every);const started=g.fieldStarted?.();if(!started)return;
 const up=s.units.filter(u=>u.hp>0&&!u.prisoner&&!u.rout&&!u.withdraw&&u.type!=='worker'&&u.type!=='leader');
 // An army that has been told nothing still fights as one: when the first of them are come to blows or shot at, the whole line goes in together, not one man after another.
 const mineUp=up.filter(u=>u.team===0),foesUp=up.filter(u=>u.team!==0&&g.isFoe(0,u.team)),pressed=mineUp.some(u=>u.hp<u.maxHp-1)||mineUp.some(u=>foesUp.some(f=>(f.x-u.x)**2+(f.z-u.z)**2<KEEP_AT_IT.near**2));
 if(started.enemy==='hold')backToHeights(g,up.filter(u=>u.team!==0));
 for(const u of up){
  if(u.team===3||u.gunId!==undefined||u.wallStand||u.boat||handOf(u)||u.assault||u.emergency||u.drill!=null||doneFighting(u)&&!up.some(f=>f.team!==u.team&&(f.x-u.x)**2+(f.z-u.z)**2<144)||!['hold','idle'].includes(u.order)||u.target&&u.target.hp>0)continue;const mine=u.team===0;
  if(mine&&!wasSent(u)&&!(pressed&&!told.has(u)&&!waitsHere(u)&&!betterHere(g,u,nearestOf(u,foesUp))&&!uphill(g,u,nearestOf(u,foesUp))))continue;if(!mine&&!started.enemy)continue;
  let near:Unit|undefined,d=Infinity;for(const f of up)if(f.team!==u.team&&g.isFoe(u.team,f.team)){const k=(f.x-u.x)**2+(f.z-u.z)**2;if(k<d){d=k;near=f;}}if(!near)continue;d=Math.sqrt(d);
  if(!mine&&started.enemy==='hold'&&betterHere(g,u,near))continue;
  if(!mine&&started.enemy==='hold'&&d>KEEP_AT_IT.meet&&!(d<KEEP_AT_IT.shotAt&&up.some(o=>o.team===u.team&&o.hp<o.maxHp&&(o.x-u.x)**2+(o.z-u.z)**2<400))&&s.time-started.at<KEEP_AT_IT.patience)continue;
  u.order='attackmove';u.stationOnArrival=undefined;u.tx=near.x;u.tz=near.z;u.attackDestination={x:near.x,z:near.z};u.workReason=mine?'Back into the fight':'Going for them';g.invalidateRoute(u);
 }
}
/** One tick of a field where only fighting happens. It calls the very rules a village uses, in the village's order (see stepSlice in sim.ts),
 * and leaves out everything that is not a fight: food, cold, thirst, age, work, trade, weather, families, saves and victory. */
export function stepField(g:Game,dt:number){
 const s=g.state;if(!(dt>0))return;
 if(s.walkDirty)g.rebuildWalk();
 g.beginFieldRoutes(dt);s.time+=dt;
 reconcileSiegeRams(g);const hall=!g.fieldQuiet&&s.buildings.some(b=>b.type==='townhall');if(s.buildings.length&&!g.fieldQuiet){if(hall)tickVillageDefense(g);tickGates(g);} // a bridge in open country has no horn to blow
if(s.walkDirty)g.rebuildWalk();
 const town=!g.fieldQuiet&&s.buildings.some(b=>b.type==='townhall'); // the alarm of a town: nothing to raise it for in open country
 if(!town)for(const u of s.units)if(u.emergency)delete u.emergency;
 // The horn calls a town's own people. Those who came to take it have no home here to run to, and soldiers do not hide from the fight they were sent to.
 const home=new Set(town?s.buildings.filter(b=>b.type==='townhall'&&b.hp>0).map(b=>b.team):[]);if(town)for(const u of s.units)if(u.emergency&&(!home.has(u.team)||u.type!=='worker'&&!u.emergency.defending))delete u.emergency;
 tickAir(g,dt);tickGuns(g,dt);tickLadders(g,dt);if(s.fires)tickFire(g,dt);
 g.eachFieldActor((u:Unit)=>{
  if(u.boat){riverboatAI(g,u,dt);return;}if(g.fieldSea)return;if(u.hullRecovery&&hullLossRecoveryAI(g,u,dt))return;
  if(raiderRetaliationAI(g,u,dt))return;
  if(u.frontierArrival&&u.seaRaid&&!u.prisoner&&(frontierArrivalAI(g,u,dt)||seaRaidAI(g,u,dt)))return;
  if(prisonerAI(g,u,dt)||battleAI(g,u,dt)||town&&home.has(u.team)&&emergencyResponse(g,u,dt)||siegeRamAI(g,u,dt)||captureIntentAI(g,u,dt)||massRaidAI(g,u,dt))return;
  guardDutyAI(g,u,dt);
  if(u.drill!=null&&(u.team===0||u.standingGuard)){g.drillAI(u,dt);return;}
  if(u.team!==0&&u.type!=='worker')g.barbarianAI(u,dt);else g.combatAI(u,dt);
 });
 g.separate(dt);tickFormations(g,dt);tickBattle(g,dt);tickFightCues(g);
 tickGuardDuties(g);tickSquads(g);tickCompanies(g,dt);
 g.updateProjectiles(dt);g.updateTowers(dt);removeDepartedFrontierRaiders(g);
 if(hall&&home.has(0))g.defendHome(0);if(hall&&(s.time|0)%2===0)for(const t of s.tribes)if(t.id!==0&&t.id!==3&&t.alive&&home.has(t.id))g.defendHome(t.id);
 letGo(g);keepAtIt(g);g.fieldRule?.(g,dt);
 if(s.units.some(u=>u.hp<=0))s.units=s.units.filter(u=>u.hp>0);
 g.updateVision(dt);
}
