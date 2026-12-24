/**
 * Era gates for buildings, units and trade hull classes (P1b, DESIGN-discovery-and-empire-abstraction.md 2.9).
 *
 * In a methods game (state.methods present, society tracked) the gate's method decides through the extension
 * resolver, and a closed gate names the missing method. Otherwise (resolveGate returns undefined) the old age rule
 * and its exact wording apply, so games without state.methods behave byte for byte as before.
 */
import {campBuildingIssue} from './stoneStages';
import type {Game} from './sim';
import type {BldType,UnitType} from './types';
import {AGES,BUILDINGS,UNITS} from './constants';
import {resolveGate} from './extensions';
import {ladderEBuildingIssue,ladderEUnitIssue} from './ladder/ladderE';
import {ageName} from './ladder/industry';

/** null = may place; string = why not. */
export function buildingEraIssue(g:Game,type:BldType,team=0):string|null{
 const d=BUILDINGS[type];if(!d)return null;
 if(type==='inkhouse'&&g.state.ladderD!==1)return 'This world has no oak gall sources';
 if(type==='tabletHouse'&&!g.state.methods)return 'Nobody here knows writing';
 if(type==='henhouse')return buildingEraIssue(g,'pen',team); // whoever can pen animals can keep hens
 const world=ladderEBuildingIssue(g,type);if(world)return world; // ironworks: ladder E worlds only
 const camp=campBuildingIssue(g,type,team);if(camp)return camp;
 if(type==='watchtower'&&g.tribe(team).age>=1)return null;
 // The settled era grants basic mill engineering; a working method still lets
 // a society discover a mill ahead of that era. Existing advanced saves otherwise
 // can lose the entire mill tile when their method holder dies.
 if((type==='watermill'||type==='windmill')&&g.tribe(team).age>=d.age)return null;
 const m=resolveGate(g,team,`building:${type}`);if(m!==undefined)return m;
 return g.tribe(team).age<d.age?"Requires "+(AGES[d.age]??(d.age>=6?ageName(d.age):undefined))+" Age":null;
}
/** null = may train; string = why not. */
export function unitEraIssue(g:Game,type:UnitType,team=0):string|null{
 const d=UNITS[type];if(!d)return null;
 const world=ladderEUnitIssue(g,type);if(world)return world; // rifleman: ladder E worlds only
 const m=resolveGate(g,team,`unit:${type}`);if(m!==undefined)return m;
 return g.tribe(team).age<d.age?"Requires "+(AGES[d.age]??(d.age===6?ageName(6):undefined))+" Age":null;
}
/** Whether a trade hull class is open to the society; undefined age argument = the society's own age. */
export function shipClassOpen(g:Game,team:number,c:{id:string;minAge:number},age=g.tribe(team)?.age??0):boolean{
 const m=resolveGate(g,team,`shipClass:${c.id}`);if(m!==undefined)return m===null;
 return c.minAge<=age;
}
/** Extra age-advance check in a methods game (decision D1 b): enough of the next era's methods working. null otherwise. */
export function ageMethodsIssue(g:Game,team:number,nextAge:number):string|null{
 return resolveGate(g,team,`age:${nextAge}`)??null;
}
