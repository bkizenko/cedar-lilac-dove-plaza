/** Resumable work. A generator that yields a progress fraction (0..1) at safe points is the same code as the plain function,
 * only interruptible: `drainSteps` runs it to the end in one go (what every synchronous caller and test does, so outputs are
 * identical by construction), and the engine's `runSliced` runs it in short slices between frames so the page never freezes.
 * Pure module: no DOM, no engine. */
export type Steps<T>=Generator<number,T,void>;
export function drainSteps<T>(steps:Steps<T>):T{for(;;){const r=steps.next();if(r.done)return r.value;}}
/** Scale a sub-generator's 0..1 progress into [from,to] of its parent's range. */
export function* scaleSteps<T>(steps:Steps<T>,from:number,to:number):Steps<T>{for(;;){const r=steps.next();if(r.done)return r.value;yield from+(to-from)*Math.max(0,Math.min(1,r.value));}}
