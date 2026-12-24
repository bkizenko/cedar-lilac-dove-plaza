/** Box selection names hostile targets, never gives orders to foreign people. */
import type {Game} from './sim';
import {activeRaider} from './defense';
export type RaiderScreenBox={minx:number;maxx:number;miny:number;maxy:number};
export function boxRaiderIds(g:Game,box:RaiderScreenBox,project:(x:number,y:number,z:number)=>{x:number;y:number;behind?:boolean},additive=false){
 const boxed:number[]=[],selected:number[]=[];
 for(const u of g.state.units){
  if(!activeRaider(g,u)||!g.visibleAt(u.x,u.z))continue;
  if(additive&&u.selected)selected.push(u.id);
  const p=project(u.x,u.y+.6,u.z);
  if(!p.behind&&p.x>=box.minx&&p.x<=box.maxx&&p.y>=box.miny&&p.y<=box.maxy)boxed.push(u.id);
 }
 return boxed.length?[...new Set([...selected,...boxed])].slice(0,128):[];
}
