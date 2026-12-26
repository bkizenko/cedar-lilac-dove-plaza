// Shared pieces for the later-age tests: a people that can do named crafts, held by living people.
export {ensureMethodsState} from '../../src/game/methods/index.ts';
export {ERAS_METHOD_DEFS} from '../../src/game/methods/defs-eras.ts';
import {ensureMethodsState} from '../../src/game/methods/index.ts';
export function knows(f,...ids){const {g,team}=f,m=ensureMethodsState(g.state).teams[String(team)]??={};
 for(const id of ids)m[id]={v:1,stage:'working',insight:1,ceiling:1,trials:1,failures:0,holders:[f.people[0].id,f.people[1].id],provenance:[],firstAt:g.state.time,workingAt:g.state.time,lastPractisedAt:g.state.time};return m;}

import {beginProduction,productionIssue,resumeProduction,PRODUCTION_RECIPES} from '../../src/game/production.ts';
import {run} from './age-buildings.mjs';
import assert from 'node:assert/strict';
/** A rival's carrier starts from the stores, as when somebody has just brought goods home. */
/** Three free hands near the goods. Nobody with a batch in hand is moved: he would never get there with his load. */
export function atStores({g,hall,people}){for(const u of people.slice(2,5)){if((g.state.production?.projects??[]).some(p=>p.actorId===u.id&&!['complete','lost'].includes(p.phase)))continue;const s=g.interactionSpot(u,hall);if(s){u.x=s.x;u.z=s.z;u.order='idle';}}}
/** One real batch by whichever of these people can reach the goods: the same for the player and a rival. */
export function work(f,recipe){const {g,team}=f,b=g.state.buildings.find(b=>b.team===team&&b.type===PRODUCTION_RECIPES[recipe].workplace);let why='nobody',p;
 const begin=()=>{for(const u of f.people){if(u.team!==team||u.hp<=0)continue;why=productionIssue(g,recipe,b.id,u.id);if(why===null&&beginProduction(g,recipe,b.id,u.id))return p=g.state.production.projects.at(-1);if(why&&!/adult/.test(why))assert.fail(`${recipe}: ${why}`);}};
 if(team!==0)atStores(f);
 run(g,120,()=>p||begin());// a maker who was called away (illness, thirst) leaves paid work behind: press Resume, as a player would
 const again=()=>{if(p.phase==='paused'||p.phase==='stored')for(const u of f.people)if(u.team===team&&u.hp>0&&resumeProduction(g,p.id,u.id))break;};
 run(g,PRODUCTION_RECIPES[recipe].workSeconds*2+240,()=>{again();return p.phase==='complete';});return p;}
