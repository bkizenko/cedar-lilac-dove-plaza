/** Rival age pace (R2). The player's age gate (AGE_COST pop 50/75/100/125/150) sizes a growing player village; rival societies
 * at Normal rarely pass 30-50 people in three years, so on that gate they stayed in the Stone age and never became real opponents.
 *
 * Rivals keep every other age rule (institutions, building variety, material and food reserves: sim.ageUpIssue). Only the population
 * line is replaced, by two things a rival earns itself: its own population (a per-difficulty share of the player's number) and a
 * seeded pace — settled years since the world began, longer for each later age, varied per rival and quicker for a capable one.
 * A rival that already has the player's population for the age qualifies as before, so no rival advances later than it used to.
 * Pure: no Math.random, no new state, nothing granted. Super easy keeps the player's population gate and a slow pace. */
import {ageCostFor} from './ladder/ladderE';
import {difficultyId,type Difficulty} from './difficulty';
import {isRivalTeam} from './factions';
import {hash32} from './rulerCore';
import {rivalProfile,overallOf} from './rivalCompetence';
import {yearSecondsOf} from './calendarPacing';
import type {Game} from './sim';

/** popShare: fraction of AGE_COST pop a rival needs (floor `minPop`). years: settled years before the first advance; each later age adds `step` times as long. */
export const RIVAL_AGE_PACE:Record<Difficulty,{popShare:number;minPop:number;years:number;step:number}>={
 'super-easy':{popShare:1,minPop:50,years:4,step:1.5},
 easy:{popShare:.55,minPop:20,years:2,step:1.3},
 normal:{popShare:.34,minPop:14,years:1.2,step:1.2},
 hard:{popShare:.3,minPop:12,years:.9,step:1.15},
 survival:{popShare:.26,minPop:12,years:.75,step:1.1},
 apocalypse:{popShare:.22,minPop:10,years:.6,step:1.1},
};
const pace=(g:Game)=>RIVAL_AGE_PACE[difficultyId(g.state.difficulty)];
/** Residents a rival needs to enter `age`. */
export function rivalAgePopulation(g:Game,age:number){
 const c=ageCostFor(g,age),p=pace(g);if(!c)return Infinity;
 return Math.max(p.minPop,Math.ceil((c.pop||0)*p.popShare));
}
/** Seeded per-rival speed: 0.85-1.15 jitter, divided by 0.75-1.25 for competence (a dominant rival is about 1.5x a weak one). */
export function rivalAgePaceFactor(g:Game,team:number){
 const jitter=.85+.3*(hash32('rival-age-pace',g.state.seed,team)/4294967296);
 const prof=rivalProfile(g,team),ability=prof?overallOf(prof):.45;
 return jitter/(.75+.5*ability);
}
/** World time (s) from which a rival may enter `age`: cumulative settled years for every age up to it. */
export function rivalAgeReadyAt(g:Game,team:number,age:number){
 const p=pace(g);let years=0;for(let a=1;a<=age;a++)years+=p.years*p.step**(a-1);
 return years*yearSecondsOf(g.state)*rivalAgePaceFactor(g,team);
}
/** Replaces only the population line of ageUpIssue for a rival; null when ready. */
export function rivalAgePopulationIssue(g:Game,team:number):string|null{
 if(!isRivalTeam(team))return null;
 const next=g.tribe(team).age+1,need=rivalAgePopulation(g,next),pop=g.popNow(team);
 if(pop>=(ageCostFor(g,next)?.pop??Infinity))return null; // the player's own population gate still qualifies: the pace only ever lowers the bar
 if(pop<need)return `Need ${need} residents`;
 if(g.state.time<rivalAgeReadyAt(g,team,next))return 'Still settling into this age';
 return null;
}
