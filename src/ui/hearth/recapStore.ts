/** UI5 / BT10-2: pure module store for the notes that ride in the dock's recap handle (see recapDock.tsx). Module state, not game state. */
export type RecapNote={id:string;label:string;heading:string;tally?:string;lines?:readonly string[];detail?:{summary:string;items:readonly string[]};dismiss:()=>void;ttlMs?:number};
/** About a minute and a half of real time: long enough to read, short enough that it is never "last year" news. */
export const RECAP_TTL_MS=90_000;
let notes:readonly RecapNote[]=[];const subs=new Set<()=>void>();
const emit=()=>subs.forEach(f=>f());
export function publishRecap(n:RecapNote){notes=[...notes.filter(x=>x.id!==n.id),n];emit();}
export function clearRecap(id:string){if(notes.some(x=>x.id===id)){notes=notes.filter(x=>x.id!==id);emit();}}
export const recapNotes=()=>notes;
export const subscribeRecap=(f:()=>void)=>{subs.add(f);return()=>{subs.delete(f);};};
/** Schedule a note's own expiry: calls its dismiss then clears it. Returns the cancel function. ttl 0 means no expiry. */
export function expireRecap(n:RecapNote,timer:{set:(f:()=>void,ms:number)=>unknown;clear:(h:unknown)=>void}=defaultTimer){
 const ttl=n.ttlMs??RECAP_TTL_MS;if(ttl<=0)return()=>{};
 const h=timer.set(()=>{n.dismiss();clearRecap(n.id);},ttl);return()=>timer.clear(h);
}
const defaultTimer={set:(f:()=>void,ms:number)=>globalThis.setTimeout(f,ms),clear:(h:unknown)=>globalThis.clearTimeout(h as number)};
