/** Rulers that think: registration and the public surface. */
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {sanitizeStrategy} from './state';
import {tickThoughts} from './brain';
registerStateSanitizer('strategy:schema',s=>sanitizeStrategy(s));
registerTickHook('strategy:think',g=>tickThoughts(g));
export {strategyOf,ensureStrategy,sanitizeStrategy,stepOf,type StrategyTeam,type Step} from './state';
export {reviewStrategy,look,phrase,heartOf,mindsetOf} from './brain';
