import type {Game} from './sim';
import type {Unit,Building} from './types';
import {isDependent} from './settlement';
import {MIN_RAID_PARTY,raidPartyViable} from './raidParty';
import {queueStandDown} from './demobilization';
import {releaseGuardDuty} from './guardDuty';
import {embarkHost,seaWay} from './sea/landings';

function dispatch(u:Unit,b:Building){
 u.massRaidTarget=undefined;u.returnAfterCombat=true;u.recalled=undefined;u.demobilizing=undefined;
 u.order='attackmove';u.pillage=b.team;u.target=null;u.node=null;u.stationOnArrival=false;
 u.tx=b.x;u.tz=b.z;u.attackDestination={x:b.x,z:b.z};u.workReason='Mass raid — marching to the rival town hall';
}
export function massRaid(g:Game,buildingId:number){
 const b=g.state.buildings.find(b=>b.id===buildingId&&b.team!==0&&b.type==='townhall'&&b.hp>0&&!b.plannedCost);
 if(!b||!g.exploredAt(b.x,b.z)){g.banner('Discover a living rival town hall first.',4);return 0;}
 const people=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&!u.shelterId&&u.boat?.phase!=='aboard'&&!u.hullRecovery&&!isDependent(g,u)&&(u.militia||!['worker','leader'].includes(u.type)));
 if(!raidPartyViable(people.length)){g.banner(`A raid needs at least ${MIN_RAID_PARTY} armed adults. Equip more villagers first.`,6);return 0;}
 for(const u of people){
  // This is the player's all-out command, including guards and paid soldiers.
  // Leaving a duty here makes guardDutyAI redirect the army to its old post.
  delete u.standingGuard;releaseGuardDuty(g,u.id);
  g.interruptMission(u);u.huntOnly=false;u.jobLock=false;u.pillage=-1;u.target=null;u.node=null;
  u.massRaidTarget=b.id;
  if(u.carry>0||u.expedition){u.recalled=true;u.stationOnArrival=false;u.order='return';u.workReason='Unloading supplies before joining the mass raid';}
  else dispatch(u,b);
 }
 // No dry way: those who find a seat go in the ships.
 const door=people.length?g.interactionSpot(people[0],b):null,way=people.length&&(!door||!g.workBoard.connected(g,people[0].x,people[0].z,door.x,door.z))?seaWay(g,0,b):null;
 if(way){const gone=embarkHost(g,people,way);for(const u of people)if(gone.includes(u))u.massRaidTarget=b.id;else{u.massRaidTarget=undefined;queueStandDown(g,u);}g.banner(gone.length?`${gone.length} go down to the ships to raid ${g.tribe(b.team).name}`:'Nobody could reach the ships',6);return gone.length;}
 g.banner(people.length?`${people.length} armed residents ordered to raid ${g.tribe(b.team).name}. Loaded carriers unload first; temporary militia return to work afterward.`:'No armed adults are available. Equip villagers first.',6);
 return people.length;
}
export function massRaidAI(g:Game,u:Unit,dt:number){
 if(u.massRaidTarget===undefined)return false;
 const b=g.state.buildings.find(b=>b.id===u.massRaidTarget&&b.team!==u.team&&b.hp>0);
 if(!b){queueStandDown(g,u);return false;}
 if(u.carry>0||u.expedition){u.recalled=true;u.stationOnArrival=false;g.workerAI(u,dt);return true;}
 dispatch(u,b);return false;
}
