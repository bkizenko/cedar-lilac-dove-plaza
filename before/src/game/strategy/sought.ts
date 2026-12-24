/** What a people is looking for in order to make something, or to carry on to a neighbour who asked. Written by making.ts, read by the trade needs: so the wish for a bronze axe
 *  becomes a wish for tin, the tin people hear of it, and may come with tin before they are asked. Rebuilt every few seconds, so it is never saved. */
export type Sought=Record<string,number>;
const all=new WeakMap<object,Map<number,Sought>>();
export function setSought(s:object,team:number,v:Sought){let m=all.get(s);if(!m)all.set(s,m=new Map());m.set(team,v);}
export function soughtAmount(s:object,team:number,good:string):number{return all.get(s)?.get(team)?.[good]??0;}
