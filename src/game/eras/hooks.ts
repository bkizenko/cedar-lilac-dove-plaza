/** Seams the ages share, so that a new age adds a folder and never edits another's file. Register from src/game/eras/<age>/; run by ages/runtime.ts and healthRisk.ts.
 *  Every rule takes a team and holds for every people. Pure reads: none may change the world. */
import type {Game} from '../sim';
import type {Building} from '../types';
type Peace=(g:Game,team:number)=>{/** points of unrest spared; negative = resentment */calm:number;why:string}|null;
type Note=(g:Game,b:Building)=>string|null;
type Factor=(g:Game,team:number)=>number;
const peace=new Map<string,Peace>(),notes=new Map<string,Note>(),illness=new Map<string,Factor>();
/** What calms or angers a whole people. */
export const registerPeace=(id:string,fn:Peace)=>{peace.set(id,fn);};
/** One short line on the card of a finished building. */
export const registerCardNote=(id:string,fn:Note)=>{notes.set(id,fn);};
/** Share of the usual illness risk (above 1 = worse): smoke, crowded roads, foul rivers. */
export const registerIllness=(id:string,fn:Factor)=>{illness.set(id,fn);};
export const eraPeace=(g:Game,team:number)=>[...peace.values()].flatMap(fn=>{const r=fn(g,team);return r&&r.calm?[r]:[];});
export const eraNotes=(g:Game,b:Building)=>[...notes.values()].flatMap(fn=>fn(g,b)??[]).join(' · ')||null;
export const eraIllness=(g:Game,team:number)=>{let f=1;for(const fn of illness.values())f*=Math.max(0,fn(g,team));return f;};
/** What makes others look up to a people: fine places kept open, kin on other worlds. */
type Fame=(g:Game,team:number)=>{id:string;points:number}|null;
const fame=new Map<string,Fame>();
export const registerFame=(id:string,fn:Fame)=>{fame.set(id,fn);};
export const eraFame=(g:Game,team:number)=>[...fame.values()].flatMap(fn=>{const r=fn(g,team);return r&&r.points?[r]:[];});
