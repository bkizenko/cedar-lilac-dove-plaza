import type {Game} from './sim';
import type {Unit} from './types';
import {battleAI,tickBattle} from './battle';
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
import {tickCommanders} from './commanders';
import {tickGates} from './fortifications';
import {tickSquads} from './squads';

/** One tick of a field where only fighting happens. It calls the very rules a village uses, in the village's order (see stepSlice in sim.ts),
 * and leaves out everything that is not a fight: food, cold, thirst, age, work, trade, weather, families, saves and victory. */
export function stepField(g:Game,dt:number){
 const s=g.state;if(!(dt>0))return;
 if(s.walkDirty)g.rebuildWalk();
 g.beginFieldRoutes(dt);s.time+=dt;
 reconcileSiegeRams(g);if(s.buildings.length){tickVillageDefense(g);tickGates(g);}if(s.walkDirty)g.rebuildWalk();
 const town=s.buildings.length>0; // the alarm of a town: nothing to raise it for in open country
 g.eachFieldActor((u:Unit)=>{
  if(raiderRetaliationAI(g,u,dt))return;
  if(u.frontierArrival&&u.seaRaid&&!u.prisoner&&(frontierArrivalAI(g,u,dt)||seaRaidAI(g,u,dt)))return;
  if(prisonerAI(g,u,dt)||battleAI(g,u,dt)||town&&emergencyResponse(g,u,dt)||siegeRamAI(g,u,dt)||captureIntentAI(g,u,dt)||massRaidAI(g,u,dt))return;
  guardDutyAI(g,u,dt);
  if(u.drill!=null&&(u.team===0||u.standingGuard)){g.drillAI(u,dt);return;}
  if(u.team!==0&&u.type!=='worker')g.barbarianAI(u,dt);else g.combatAI(u,dt);
 });
 g.separate(dt);tickFormations(g,dt);tickBattle(g,dt);tickFightCues(g);
 tickGuardDuties(g);tickSquads(g);tickCommanders(g,dt);
 g.updateProjectiles(dt);g.updateTowers(dt);removeDepartedFrontierRaiders(g);
 g.defendHome(0);if((s.time|0)%2===0)for(const t of s.tribes)if(t.id!==0&&t.id!==3&&t.alive)g.defendHome(t.id);
 if(s.units.some(u=>u.hp<=0))s.units=s.units.filter(u=>u.hp>0);
 g.updateVision(dt);
}
