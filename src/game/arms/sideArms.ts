import type {Game} from '../sim';
import type {Unit} from '../types';
import {gunOf} from './firearms';
/** What a shooter has at the belt when the enemy is upon them. Weaker than any real hand weapon of the time. */
export type SideArm={range:number;dmg:number;rof:number};
const KNIFE:SideArm={range:1.7,dmg:6,rof:1.1},SHORT:SideArm={range:1.8,dmg:8,rof:1.1};
export const sideArmOf=(g:Game,u:Unit):SideArm=>gunOf(g,u)?.hand??((g.tribe(u.team)?.age??0)>=2?SHORT:KNIFE);
