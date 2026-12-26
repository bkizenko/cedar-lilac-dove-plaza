/** WHAT IT IS ALL FOR. In the end a people wants one of two things: to leave this world and live on others, or to rule this one. Until machines make both thinkable, rulers follow nearer aims
 *  (imagine.ts); from then on only these two roads are left. Nobody is told which: a ruler who loves might looks at his neighbours, the others look up. A new ruler may see it the other way.
 *  The same for every people, the player's too. Whoever gets there first is remembered; the game goes on. */
import type {Game} from '../sim';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {isRivalTeam} from '../factions';
import {lifeEvent} from '../communities';
import {starShipOf,starsProgress,STARS as LEAVING} from '../eras/solar/colony';
import {dominations} from '../domination';
import {strategyOf} from './state';
export type Destiny='leave'|'rule';
export type Reached={team:number;how:Destiny;at:number};
export const DESTINY={/** the age from which nearer aims fall away */age:6,look:30,lastAge:9} as const;
const c01=(n:number)=>Math.max(0,Math.min(1,n));
/** Peoples that still stand on their own feet, besides this one. */
export function freeOthers(g:Game,team:number){return g.state.tribes.filter(t=>t.alive&&t.id!==team&&(t.id===0||isRivalTeam(t.id))&&!(team===0&&['tribute','forcedLabor','puppet','annexation'].includes(t.peaceTerm??''))&&!dominations(g).some(d=>d.phase==='active'&&d.subject===t.id&&d.overlord===team));}
export function destinyOf(g:Game,team:number,loves?:{might:number;people:number;plenty:number;renown:number;honour:number}):Destiny{
 if(starShipOf(g,team))return'leave';const s=strategyOf(g.state,team)?.star;if(s==='escape')return'leave';if(s==='dominion')return'rule';return loves&&loves.might>.5*(loves.people+loves.plenty+loves.renown+loves.honour)?'rule':'leave';
}
/** 0..1: how far along that road. */
export function nearTo(g:Game,team:number,d:Destiny):number{
 const t=g.tribe(team);if(!t?.alive)return 0;
 if(d==='leave'){if(starShipOf(g,team))return 1;const p=starsProgress(g,team);return c01(.55*c01(t.age/DESTINY.lastAge)+.25*c01(p.worlds/LEAVING.worlds)+.15*c01(p.closed/LEAVING.closed));}
 const all=g.state.tribes.filter(o=>o.alive&&(o.id===0||isRivalTeam(o.id))),free=freeOthers(g,team).length,others=Math.max(1,all.length-1),pop=all.reduce((n,o)=>n+g.popNow(o.id),0);
 return free===0&&!dominations(g).some(d=>d.phase==='active'&&d.subject===team)?1:c01(.5*(1-free/others)+.45*g.popNow(team)/Math.max(1,pop));
}
export type Runner={team:number;name:string;goal:Destiny;near:number;first?:true};
/** The race as it stands: ourselves, and those we know. */
export function raceNow(g:Game,knows:(team:number)=>boolean):Runner[]{
 const first=g.state.destiny?.[0]?.team;return g.state.tribes.filter(t=>t.alive&&(t.id===0||isRivalTeam(t.id)&&knows(t.id))).map(t=>{const leave=nearTo(g,t.id,'leave'),rule=nearTo(g,t.id,'rule'),goal=t.id===0?(leave>=rule?'leave':'rule'):destinyOf(g,t.id);return{team:t.id,name:t.name,goal,near:goal==='leave'?leave:rule,...(t.id===first?{first:true as const}:{})};}).sort((a,b)=>b.near-a.near).slice(0,8);
}
/** What the works must make for a people that means to go: ships, rods and tanks beyond the everyday. Whoever means to rule this world keeps to a colony or two. */
export function leavingWants(g:Game,team:number):{towns:number;ships:number;rods:number;tanks:number;chips:number;rockets:number}{
 const goes=destinyOf(g,team)==='leave',p=starsProgress(g,team),last=goes&&!starShipOf(g,team)&&p.worlds>=LEAVING.worlds&&p.closed>=LEAVING.closed;
 return last?{towns:0,ships:LEAVING.ships,rods:LEAVING.load.fuelRod,tanks:LEAVING.load.airTank,chips:LEAVING.load.microchip+8,rockets:4}:{towns:goes?6:2,ships:1,rods:goes?5:4,tanks:8,chips:0,rockets:4};
}
const at=new WeakMap<Game,number>();
registerTickHook('destiny:race',g=>{
 const now=g.state.time,n=at.get(g)??0;if(now<n&&n-now<=DESTINY.look)return;at.set(g,now+DESTINY.look);if(g.fieldOnly||g.state.away||g.state.founding)return;const done=g.state.destiny??[];
 for(const t of g.state.tribes){if(!t.alive||t.id!==0&&!isRivalTeam(t.id)||done.some(r=>r.team===t.id))continue;
  // to rule means that others were there to be ruled: a world that began empty is not a conquest
  const how:Destiny|null=starShipOf(g,t.id)?'leave':t.age>=1&&now>(g.state.yearLength??1800)*5&&g.state.tribes.filter(o=>isRivalTeam(o.id)||o.id===0).length>1&&nearTo(g,t.id,'rule')>=1?'rule':null;if(!how)continue;
  (g.state.destiny??=[]).push({team:t.id,how,at:now});const c=g.campOf(t.id),first=g.state.destiny!.length===1;
  lifeEvent(g,0,t.id===0?how==='rule'?'Every people of this world answers to us':'We have sent a town to another star':how==='rule'?`${t.name} rules every people of this world`:`${t.name} has left for another star${first?', the first people to do it':''}`,c.x,c.z);
  if(how==='rule')g.banner(t.id===0?'This world is ours. The game goes on':`${t.name} rules this world. It can still be undone`,8);
 }
});
registerStateSanitizer('destiny:race',s=>{const v=(s as {destiny?:unknown}).destiny;if(v===undefined)return;if(!Array.isArray(v)){delete s.destiny;return;}s.destiny=v.filter((r):r is Reached=>!!r&&Number.isInteger(r.team)&&(r.how==='leave'||r.how==='rule')&&Number.isFinite(r.at)).slice(0,64);});
