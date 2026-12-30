/** Peoples that run themselves lay rail as the player does: on a surfaced road, with an engine, iron, bricks and timber to spare. */
import type {Game} from '../../sim';
import {registerTickHook} from '../../extensions';
import {roadSurfaced,routeCorridors} from '../../routeWear';
import {queueRail,railIssue,railMetal,railQuote} from '../../ladder/rail';
export function planRail(g:Game,team:number):boolean{
 const t=g.tribe(team);if(!t?.alive||t.age<6)return false;const home=g.campOf(team);
 for(const c of routeCorridors(g)){if(!roadSurfaced(c)||c.surface?.rail)continue;if(Math.hypot(c.ax-home.x,c.az-home.z)>260||railIssue(g,team,c.id)||(t.wood||0)<railQuote(c.len).wood+120||railMetal(g,team)<railQuote(c.len).pigIron+8/* and a train to run on it */)continue;return queueRail(g,team,c.id).accepted;}return false;
}
const at=new WeakMap<Game,number>();
registerTickHook('modern:rails',g=>{if(g.state.ladderE!==1)return;const w=Math.floor(g.state.time/60);if(at.get(g)===w)return;at.set(g,w);for(const t of g.state.tribes)if(t.id!==3&&(t.id!==0||g.state.autoWorkEnabled===true))planRail(g,t.id);});
