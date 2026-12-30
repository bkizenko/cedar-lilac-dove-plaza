import type {Game} from './sim';
import type {Building,Unit} from './types';
import {isDependent} from './settlement';
import {hasTaskCommitment} from './workCommitments';
import {registerTickHook} from './extensions';
/** A new player sends everybody for food and wood, then lays out a fire and a hut, and nobody comes: all five had their orders. Laying a building out is an order too.
 *  When nobody is free, the two nearest gatherers build it and then go back to the work they were given. */
type Lent={job:Unit['job'];since:number};
const lent=new WeakMap<Game['state'],Map<number,Lent>>();
export function borrowGatherers(g:Game,b:Building):Unit[]{
 if(b.team!==0||g.state.fullAutonomy)return [];
 return g.state.units.filter(u=>u.team===0&&u.type==='worker'&&u.hp>0&&u.jobLock&&!!u.job&&!isDependent(g,u)&&['idle','hold','gather','return'].includes(u.order)&&!u.huntOnly&&!u.stationOnArrival&&!u.resting&&u.buildOrder===undefined&&
  !u.constructionQueue&&!u.shelterId&&!u.prisoner&&!u.emergency&&!u.militia&&!u.recalled&&!u.tributeJourney&&!u.trade&&!u.envoy&&!u.scout&&!u.expedition&&!u.foundingJourney&&!u.visit&&u.drill==null&&u.escortId===undefined&&!hasTaskCommitment(u));
}
export function rememberWork(g:Game,people:readonly Unit[]){let m=lent.get(g.state);if(!m)lent.set(g.state,m=new Map());for(const u of people)if(u.jobLock&&u.job)m.set(u.id,{job:u.job,since:g.state.time});}
export function backToWork(g:Game){
 const m=lent.get(g.state);if(!m?.size)return;
 for(const[id,w]of m){const u=g.state.units.find(u=>u.id===id);if(!u||u.hp<=0||u.team!==0||u.prisoner||u.job||u.jobLock){if(!u||u.job||u.jobLock||u.hp<=0||u.team!==0)m.delete(id);continue;}
  if(g.state.time-w.since<2||u.buildOrder!==undefined||u.constructionQueue||u.sitePreparationId!==undefined||u.emergency||!['idle','hold'].includes(u.order)||hasTaskCommitment(u))continue;
  u.job=w.job;u.jobLock=true;u.workCheckAt=0;if(u.order==='hold')u.order='idle';m.delete(id);g.workBoard.reset();}
}
const looked=new WeakMap<Game['state'],number>();
registerTickHook('borrowed-hands',(g:Game)=>{const at=looked.get(g.state)??-1;if(g.state.time>=at&&g.state.time-at<1&&at>=0)return;looked.set(g.state,g.state.time);backToWork(g);});
/** After one is laid out the hand is empty, except for what is wanted by the row: fields, homes, walls. The very first hut is one too (a second click used to lay out a second and a third fire). */
const ROWS=new Set(['farm','hut','house','palisade','stonewall','gate','trench','moat','stakePit','watchtower','grove','bridge','snare','graves']);
export const oneIsEnough=(buildings:readonly Pick<Building,'type'|'team'|'hp'>[],type:string)=>!ROWS.has(type)||(type==='hut'||type==='house')&&buildings.filter(b=>b.team===0&&b.hp>0&&(b.type==='hut'||b.type==='house')).length<=1;
