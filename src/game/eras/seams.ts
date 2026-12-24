/** Small lists the later ages add to, so shared files need one line for all of them. Nothing registered = nothing changes. */
import type {Game} from '../sim';
import type {Building} from '../types';
export type Peace={calm:number;why:string};
const peace=new Map<string,(g:Game,team:number)=>Peace[]>(),notes=new Map<string,(g:Game,b:Building)=>string|null>(),places=new Map<string,(g:Pick<Game,'state'|'world'|'height'|'waterAt'|'withinWorld'>,x:number,z:number)=>string|null>(),homes=new Map<string,(g:Game,team:number)=>{x:number;z:number}|null>();
/** Points of unrest taken off (or, below zero, added), each with its cause in plain words. */
export const registerPeace=(id:string,fn:(g:Game,team:number)=>Peace[])=>{peace.set(id,fn);};
export function erasPeace(g:Game,team:number):Peace[]{const out:Peace[]=[];for(const f of peace.values())out.push(...f(g,team));return out;}
/** One line on a building's card, by building type. */
export const registerCardNote=(type:string,fn:(g:Game,b:Building)=>string|null)=>{notes.set(type,fn);};
export const erasCardNote=(g:Game,b:Building)=>notes.get(b.type)?.(g,b)??null;
/** Ground a building needs, by building type; and where a people of its own accord would look for it (null = nowhere). */
export const registerPlace=(type:string,fn:Parameters<typeof places.set>[1],home:(g:Game,team:number)=>{x:number;z:number}|null)=>{places.set(type,fn);homes.set(type,home);};
export const erasPlaceIssue=(g:Pick<Game,'state'|'world'|'height'|'waterAt'|'withinWorld'>,type:string,x:number,z:number)=>places.get(type)?.(g,x,z)??null;
export const erasHome=(g:Game,team:number,type:string)=>homes.has(type)?homes.get(type)!(g,team):undefined;
