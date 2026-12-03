import type {Game} from './sim';
import type {Unit} from './types';
/** Leaf module (no runtime imports): the practice-builder picker registry. It lives here, not in autoLabour.ts, because autoDefence.ts registers on load: in the production bundle autoDefence's
 * top-level code ran before autoLabour's `let`/`const` declarations existed ('Vgt is not a function', BT11), while the unit-test loader happened to order the modules the other way. */
let practicePicker:(g:Game)=>Unit|null=()=>null;
export const registerPracticeBuilderPicker=(f:(g:Game)=>Unit|null)=>{practicePicker=f;};
export const practiceBuilder=(g:Game)=>practicePicker(g);
