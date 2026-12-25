import {memo,type ReactNode} from 'react';
/** Drawn again only when `sig` changes. The panel inside keeps its own buttons, clocks and open folds; only the wave from the top stops here.
 *  Put into `sig` whatever the panel shows that is not its own state. Handlers inside must not read values that `sig` leaves out. */
export const Still=memo(function Still({children}:{sig:string|number;children:ReactNode}){return <>{children}</>;},(a,b)=>a.sig===b.sig);
/** A count that goes up once in so many milliseconds: panels that read the village by themselves look again with it. */
export const beat=(ms:number)=>Math.floor(performance.now()/ms);
