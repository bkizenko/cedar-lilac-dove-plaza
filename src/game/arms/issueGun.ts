import type {Game} from '../sim';
import type {Unit} from '../types';
import {UNITS} from '../constants';
import {unitEraIssue} from '../methodGates';
import {spendUnitItems,unitItemShortfall,UNIT_ITEM_COSTS} from '../lateAgeRules';
import {gunOf,isFirearm} from './firearms';
/** From the age of rifled arms whoever is called up is handed a rifle and powder while there are any, before a blade or a spear. The same for every people. */
export const gunsReady=(g:Game,team:number)=>(g.tribe(team)?.age??0)<6||unitItemShortfall(g,team,'rifleman')||unitEraIssue(g,'rifleman',team)?0:Math.floor((g.tribe(team).items as Record<string,number>).rifle/(UNIT_ITEM_COSTS.rifleman?.rifle??1));
export function issueGun(g:Game,u:Unit):boolean{
 if(!gunsReady(g,u.team))return false;spendUnitItems(g,u.team,'rifleman');const d=UNITS.rifleman;
 u.type='rifleman';u.militia=true;u.range=d.range;u.dmg=d.dmg;u.rof=d.rof;delete u.bladeMaterial;delete u.firearm;gunOf(g,u);return true;
}
/** The rifle goes back on the rack; the powder is spent. */
export function returnGun(g:Game,u:Unit):boolean{
 if(u.type!=='rifleman'||!isFirearm(u.firearm)&&u.firearm!==undefined)return false;const items=(g.tribe(u.team).items??={}) as Record<string,number>;items.rifle=(items.rifle??0)+(UNIT_ITEM_COSTS.rifleman?.rifle??1);delete u.firearm;delete u.bowAside;u.speed=UNITS.worker.speed;return true;
}
