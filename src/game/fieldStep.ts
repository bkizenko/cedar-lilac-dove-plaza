import type {Game} from './sim';
import type {Unit} from './types';
import {battleAI,hostBroken,tickBattle} from './battle';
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
import {riverboatAI,syncRiverboats} from './boats';
import {tickNaval} from './navalFleet';
import {tickSeaWar} from './sea/war';
import {tickGuns} from './guns/work';
import {tickLadders} from './wallTop';
import {tickFire} from './forces/fire';

const fled=new WeakMap<Game,Set<Unit>>();
/** Those who have left this field for good, by their own legs. */
export const fledFrom=(g:Game):ReadonlySet<Unit>=>fled.get(g)??new Set<Unit>();
export const clearFled=(g:Game)=>{fled.delete(g);};
/** On the way out and not on the player's order: broken, beaten, or too hurt to fight on. */
export const leavingField=(u:Unit)=>!!u.rout||!!u.withdraw&&u.withdraw.by!=='order'||hostBroken(u)||u.team!==0&&u.hp<=u.maxHp*.2||u.frontierArrival?.phase==='depart'||u.frontierArrival?.phase==='gone';
/** Open country has no town to run to: so far behind the place where an army stood, its runners are gone. The same for both, wherever the shore is. */
export const GONE_BEHIND=45;
const farBehind=(g:Game,u:Unit)=>{const l=g.fieldLines,a=l?.[u.team===0?0:1],b=l?.[u.team===0?1:0];if(!a||!b||u.team===3)return false;const d=Math.hypot(a.x-b.x,a.z-b.z)||1;return((u.x-a.x)*(a.x-b.x)+(u.z-a.z)*(a.z-b.z))/d>=GONE_BEHIND;};
/** Whoever is on the way out and comes to the edge of the field is gone. Nobody runs in circles along the shore. */
function letGo(g:Game){
 // A beaten man does not sit down between the armies: he keeps going until he is off the field.
 for(const u of g.state.units)if(u.team!==0&&u.team!==3&&u.hp>0&&!u.prisoner&&!u.rout&&!u.withdraw&&(u.order==='idle'||u.order==='hold')&&leavingField(u)){const c=g.campOf(u.team);u.stationOnArrival=undefined;u.target=null;u.order='move';u.tx=c.x;u.tz=c.z;u.workReason='Leaving the field';g.invalidateRoute(u);}
 const edge=(g.world.islandR??150)-12,out=g.state.units.filter(u=>u.hp>0&&!u.prisoner&&(u.hullRecovery?true:!u.boat&&(Math.max(Math.abs(u.x),Math.abs(u.z))>=edge||farBehind(g,u))&&leavingField(u)&&u.frontierArrival?.phase!=='approach'));
 if(!out.length)return;const all=fled.get(g)??new Set<Unit>();fled.set(g,all);for(const u of out)all.add(u);g.state.units=g.state.units.filter(u=>!all.has(u));
}
/** One tick of a field where only fighting happens. It calls the very rules a village uses, in the village's order (see stepSlice in sim.ts),
 * and leaves out everything that is not a fight: food, cold, thirst, age, work, trade, weather, families, saves and victory. */
export function stepField(g:Game,dt:number){
 const s=g.state;if(!(dt>0))return;
 if(s.walkDirty)g.rebuildWalk();
 g.beginFieldRoutes(dt);s.time+=dt;
 reconcileSiegeRams(g);if(s.buildings.length){tickVillageDefense(g);tickGates(g);}if(s.walkDirty)g.rebuildWalk();
 const town=s.buildings.length>0; // the alarm of a town: nothing to raise it for in open country
 if(!town)for(const u of s.units)if(u.emergency)delete u.emergency;
 tickGuns(g,dt);tickLadders(g,dt);if(s.fires)tickFire(g,dt);
 g.eachFieldActor((u:Unit)=>{
  if((u.boat||u.hullRecovery)&&riverboatAI(g,u,dt))return;
  if(raiderRetaliationAI(g,u,dt))return;
  if(u.frontierArrival&&u.seaRaid&&!u.prisoner&&(frontierArrivalAI(g,u,dt)||seaRaidAI(g,u,dt)))return;
  if(prisonerAI(g,u,dt)||battleAI(g,u,dt)||town&&emergencyResponse(g,u,dt)||siegeRamAI(g,u,dt)||captureIntentAI(g,u,dt)||massRaidAI(g,u,dt))return;
  guardDutyAI(g,u,dt);
  if(u.drill!=null&&(u.team===0||u.standingGuard)){g.drillAI(u,dt);return;}
  if(u.team!==0&&u.type!=='worker')g.barbarianAI(u,dt);else g.combatAI(u,dt);
 });
 if(s.boats?.length){syncRiverboats(g,dt);tickNaval(g,dt);tickSeaWar(g);}
 g.separate(dt);tickFormations(g,dt);tickBattle(g,dt);tickFightCues(g);
 tickGuardDuties(g);tickSquads(g);tickCompanies(g,dt);
 g.updateProjectiles(dt);g.updateTowers(dt);removeDepartedFrontierRaiders(g);
 g.defendHome(0);if((s.time|0)%2===0)for(const t of s.tribes)if(t.id!==0&&t.id!==3&&t.alive)g.defendHome(t.id);
 letGo(g);
 if(s.units.some(u=>u.hp<=0))s.units=s.units.filter(u=>u.hp>0);
 g.updateVision(dt);
}
