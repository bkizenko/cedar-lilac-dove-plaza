import type {Game} from '../sim';
import type {Unit} from '../types';
import {UNITS} from '../constants';
import {unitEraIssue} from '../methodGates';
import {spendUnitItems,UNIT_ITEM_COSTS} from '../lateAgeRules';
import {gunOf,isFirearm} from './firearms';
import {resetGunCycle} from './gunfire';
import {loadBelt,QUIVER_RULES} from './quiver';

const rifleCost=UNIT_ITEM_COSTS.rifleman;
/** From the age of rifled arms whoever is called up is handed a rifle and powder while there are any, before a blade or a spear. The same for every people. */
export function gunsReady(g:Game,team:number):number{
 const tribe=g.tribe(team);
 if(!tribe||tribe.age<6||!tribe.items)return 0;
 const count=Math.min(Math.floor((tribe.items.rifle??0)/rifleCost.rifle),Math.floor((tribe.items.gunpowder??0)/rifleCost.gunpowder));
 return count>0&&!unitEraIssue(g,'rifleman',team)?count:0;
}
export function issueGun(g:Game,u:Unit):boolean{
 if(u.reserve||!gunsReady(g,u.team))return false;
 spendUnitItems(g,u.team,'rifleman');
 const d=UNITS.rifleman;
 u.type='rifleman';u.militia=true;u.range=d.range;u.dmg=d.dmg;u.rof=d.rof;
 delete u.bladeMaterial;delete u.firearm;delete u.bowAside;
 loadBelt(u,QUIVER_RULES.full);
 resetGunCycle(u);gunOf(g,u);return true;
}
/** The rifle goes back on the rack; the powder is spent. */
export function returnGun(g:Game,u:Unit):boolean{
 if(u.type!=='rifleman'||!isFirearm(u.firearm)&&u.firearm!==undefined)return false;
 const items=g.tribe(u.team).items??={};
 items.rifle=(items.rifle??0)+rifleCost.rifle;
 if(!u.reserve){delete u.arrows;resetGunCycle(u);}
 delete u.firearm;delete u.gunLoadSpent;delete u.bowAside;u.speed=UNITS.worker.speed;return true;
}
