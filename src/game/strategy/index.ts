/** Grand strategy: registration and the public surface. */
import {registerStateSanitizer} from '../extensions';
import {sanitizeStrategy} from './state';
registerStateSanitizer('strategy:schema',s=>sanitizeStrategy(s));
export {strategyOf,ensureStrategy,sanitizeStrategy,type StrategyTeam} from './state';
export {reviewStrategy,leaderOf,strategyFacts} from './runtime';
export {ROAD_AIM,ROADS,type Road} from './core';
export {regardFor,beliefAbout} from './neighbours';
export {COURSE_WORDS,type Course} from './regard';
