/** Earth against stone balls: a wall with a bank of earth behind and before it. Hands and a little timber, one section at a time, for every people alike.
 *  The player asks for it on the wall's own card; Auto and the rivals do it when what they fear calls for it. */
import type {Game} from '../sim';
import type {Building} from '../types';
import {registerChoices} from '../eras/choices';
import {registerCardNote} from '../eras/hooks';
import {isDependent} from '../settlement';
import {availableToPlanner} from '../workCommitments';
import {governsItself} from '../warLead';
import {seasonSafe} from '../autoWorth';
import {SIEGE_RULES} from './rules';
import {wallAdvice} from './means';
const B=SIEGE_RULES.bank,WALL=['stonewall','palisade'],dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export function bankIssue(g:Game,b:Building):string|null{
 if(!g.state.siege)return 'Not in this world';if(!WALL.includes(b.type)||b.hp<=0||!g.finished(b))return 'Needs a finished wall';if((b.banked??0)>=1)return 'Banked already';if(b.banked!==undefined)return 'Being banked';
 return (g.tribe(b.team).wood||0)<B.wood?`Needs ${B.wood} timber`:null;
}
export function bankWall(g:Game,b:Building):boolean{if(bankIssue(g,b))return false;g.tribe(b.team).wood-=B.wood;b.banked=.01;return true;}
/** The rest of the wall this section belongs to, joined end to end. */
function run(g:Game,b:Building):Building[]{const all=g.state.buildings.filter(o=>o.team===b.team&&o.hp>0&&['stonewall','palisade','gate'].includes(o.type)),out=[b],seen=new Set([b.id]);for(let i=0;i<out.length&&out.length<120;i++)for(const o of all)if(!seen.has(o.id)&&dist(o,out[i])<=6){seen.add(o.id);out.push(o);}return out;}
/** Once a second with the siege clock. */
export function tickBanks(g:Game,dt:number){
 const open=g.state.buildings.filter(b=>b.banked!==undefined&&b.banked<1&&b.hp>0);if(!open.length)return;
 for(const b of open){
  const near=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&u.type==='worker'&&!u.militia&&!isDependent(g,u)&&!u.prisoner&&!u.boat&&dist(u,b)<=B.reach&&availableToPlanner(u)).sort((p,q)=>dist(p,b)-dist(q,b)||p.id-q.id).slice(0,B.hands),here=near.filter(u=>dist(u,b)<=5);
  if(here.length)b.banked=Math.min(1,b.banked!+dt*here.length/B.seconds);
  if(b.banked!<1)for(const u of near)if(['idle','gather','hold'].includes(u.order)&&dist(u,b)>5){const p=g.nearestWalk(u,b.x,b.z);if(p){u.order='move';u.tx=p.x;u.tz=p.z;u.node=null;u.stationOnArrival=undefined;u.workReason='Piling earth against the wall';}break;}
 }
}
const at=new WeakMap<Game,Map<number,number>>();
export function planBanks(g:Game,team:number):void{
 let m=at.get(g);if(!m)at.set(g,m=new Map());const now=g.state.time,due=m.get(team)??0;if(now<due&&due-now<=60)return;m.set(team,now+45);
 const walls=g.state.buildings.filter(b=>b.team===team&&b.type==='stonewall'&&b.hp>0);if(!walls.length||walls.filter(b=>b.banked!==undefined&&b.banked<1).length>=2||!wallAdvice(g,team).earth||!seasonSafe(g,team,400))return;
 const next=walls.find(b=>!bankIssue(g,b));if(next&&(g.tribe(team).wood||0)>60)bankWall(g,next);
}
export const banksFor=(g:Game)=>{for(const t of g.state.tribes)if(t?.alive&&t.id!==3&&(t.id!==0||g.state.autoWorkEnabled===true||governsItself(g.state,0)))planBanks(g,t.id);};
registerChoices('bank',{
 list:(g,b)=>!g.state.siege||!WALL.includes(b.type)||(b.banked??0)>=1||(g.tribe(0).age??0)<1?[]:[{answer:'one',label:`Pile earth against this wall (${B.wood} timber)`,blocked:bankIssue(g,b)},{answer:'all',label:'Pile earth along the whole wall',blocked:(g.tribe(0).wood||0)<B.wood?`Needs ${B.wood} timber a section`:null}],
 run:(g,b,a)=>{if(!b)return{ok:false,reason:'That wall is gone'};let n=0;for(const o of a==='one'?[b]:run(g,b))if(bankWall(g,o))n++;return n?{ok:true,reason:`Earth goes up against ${n} ${n===1?'section':'sections'}`}:{ok:false,reason:bankIssue(g,b)??'Nothing to do'};}});
registerCardNote('siege:bank',(g,b)=>b.banked===undefined?null:b.banked>=1?'Banked with earth: cannon balls sink into it':`Earth going up: ${Math.round(b.banked*100)}%`);
