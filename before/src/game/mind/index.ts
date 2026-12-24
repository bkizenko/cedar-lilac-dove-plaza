/** Society mind: registration. One goal-driven mind for every society (mind/core.ts, mind/runtime.ts). Optional saved state `state.mind`,
 * created by the new-game option mindVersion 1 (every New game); absent = off and nothing here runs. */
import {registerTickHook,registerStateSanitizer} from '../extensions';
import '../strategy/index';
import {tickMind} from './runtime';
import {sanitizeMindState} from './state';
registerTickHook('mind:review',g=>{if(g.state.mind)tickMind(g);});
registerStateSanitizer('mind:schema',s=>sanitizeMindState(s as {mind?:unknown}));
export {ensureMindState,sanitizeMindState,type MindState} from './state';
export {mindReport,apparentAim,mindOn,mindActs,stepRing,mindReserved,towerSpot,layFieldBlock,fieldArea,fieldsOf,reviewMind,tickMind,assess,planRing,ringStatus,hallOf} from './runtime';
