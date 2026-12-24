import type {Game} from './sim';
import type {Unit} from './types';
/** Leaf module (no runtime imports): the practice-builder picker registry. It lives here, not in autoLabour.ts, because autoDefence.ts registers on load: in the production bundle autoDefence's
 * top-level code ran before autoLabour's `let`/`const` declarations existed ('Vgt is not a function', BT11), while the unit-test loader happened to order the modules the other way. */
// Optional material headcount belongs to one synchronous labour decision.
// A picker that does not need a scan leaves it for the caller to collect.
export type CrewCount={worker:Unit;adults:number;wood:number;stone:number;counted:boolean};
type Picker=(g:Game,crew?:CrewCount,team?:number)=>Unit|null;
let practicePicker:Picker=()=>null;
export const registerPracticeBuilderPicker=(f:Picker)=>{practicePicker=f;};
export const practiceBuilder=(g:Game,crew?:CrewCount,team=0)=>practicePicker(g,crew,team);
