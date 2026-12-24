import type {Game} from './sim';
import {FORTIFICATIONS} from './fortifications';
import type {BldType} from './types';
import {BUILDINGS} from './constants';
import {ageCostFor,finalAge} from './ladder/ladderE';
import {foodDemand} from './settlement';

export const AGE_FOOD_BUFFER_SECONDS=300;
/** Index 6 is read only in ladder E worlds (the step into the Industrial Age). */
export const AGE_BUILDING_VARIETY=[0,4,5,6,7,8,10,11,12,13,14];

/** All prerequisites are available in the current era. These are working civic
 * institutions, not points, a timer, or ore locked behind the destination age. */
export function missingAgeBuildings(g:Game,team:number):BldType[]{
  const age=g.tribe(team).age;
  if(age>=finalAge(g))return [];
  const built=new Set(g.state.buildings.filter(b=>b.team===team&&g.finished(b)&&!FORTIFICATIONS.includes(b.type)).map(b=>b.type));
  const needed:BldType[]=['warehouse','workshop'];
  if(age>=1)needed.push('forge');
  if(age===3&&!built.has('market')&&!built.has('temple'))needed.push('market');
  if(age>=4)needed.push('market','temple');
  if(age>=5)needed.push('university','ironworks'); // ladder E only: age 5 is final elsewhere
  if(age>=6)needed.push('powerStation'); // ladder F only: age 6 is final elsewhere
  if(age>=7)needed.push('reactor'); // the later steps exist only where the ladder goes on past Electric
  if(age>=8)needed.push('dataHall');
  if(age>=9)needed.push('spaceport');
  return needed.filter(type=>!built.has(type));
}
export function ageInfrastructureIssue(g:Game,team:number):string|null{
  const missing=missingAgeBuildings(g,team);
  if(missing.length)return `Complete ${missing.map(type=>BUILDINGS[type].name).join(' and ')} before advancing`;
  const kinds=new Set(g.state.buildings.filter(b=>b.team===team&&g.finished(b)&&!FORTIFICATIONS.includes(b.type)).map(b=>b.type));
  const required=AGE_BUILDING_VARIETY[g.tribe(team).age+1]||0;
  return kinds.size<required?`Need ${required} different completed building types (${kinds.size} standing)`:null;
}
export function ageFoodReserve(g:Game,team:number){return Math.ceil(foodDemand(g,team)*AGE_FOOD_BUFFER_SECONDS);}
export function ageReserveIssue(g:Game,team:number):string|null{
  const t=g.tribe(team),cost=ageCostFor(g,t.age+1);
  if(!cost)return null;
  const buffer=ageFoodReserve(g,team),needed=Math.max(cost.food||0,buffer);
  if(t.food>=needed)return null;
  const storage=g.stockCap(team)<needed?' Expand food storage to hold that reserve.':'';
  return `Have ${needed} food in reserve for your people. Reserves are kept when advancing.${storage}`;
}
