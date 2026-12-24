/** Ground a building needs, and where a people of its own accord would look for it. Nothing registered = nothing changes. Calm, card notes and illness go through hooks.ts. */
import type {Game} from '../sim';
import type {Building} from '../types';
import {registerCardNote} from './hooks';
export type Ground=Pick<Game,'state'|'world'|'height'|'waterAt'|'withinWorld'>;
type Place=(g:Ground,x:number,z:number)=>string|null;type Home=(g:Game,team:number)=>{x:number;z:number}|null;
const places=new Map<string,Place>(),homes=new Map<string,Home>();
export const registerPlace=(type:string,fn:Place,home:Home)=>{places.set(type,fn);homes.set(type,home);};
export const erasPlaceIssue=(g:Ground,type:string,x:number,z:number)=>places.get(type)?.(g,x,z)??null;
/** undefined = anywhere in the village; null = this people has no such ground. */
export const erasHome=(g:Game,team:number,type:string)=>homes.has(type)?homes.get(type)!(g,team):undefined;
/** A card note for one type of building. */
export const noteFor=(type:string,fn:(g:Game,b:Building)=>string|null)=>registerCardNote('modern:'+type,(g,b)=>b.type===type?fn(g,b):null);
