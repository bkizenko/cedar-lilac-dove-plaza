/** Begin where you like: a world whose peoples already have towns, at an age you choose, beside neighbours who are level, behind, ahead or mixed. It can also end at an age you choose. */
import type {Game} from './sim';
import {isRivalTeam} from './factions';
import {lastWorldAge} from './ladder/industry';
import {labTown} from './testTown';
import {METHOD_DEFS} from './methods/defs';
import {ensureMethodRecord,methodInWorld,methodsOn,pushProvenance,stageWorks,teamTracked} from './methods/state';

export const OTHERS=['same','behind','mixed','ahead'] as const;
export type Others=typeof OTHERS[number];
export const OTHERS_WORD:Record<Others,string>={same:'Level with you',behind:'Behind you',mixed:'Mixed',ahead:'Ahead of you'};
export type SettledRequest={startAge?:number;others?:Others;lastAge?:number};
/** How old the way of life of one neighbour is. */
export function neighbourAge(seed:number,team:number,start:number,others:Others,last:number){
 const r=((Math.imul(seed^team*7919,0x45d9f3b)>>>8)%1000)/1000,d=others==='behind'?-1-Math.round(r):others==='ahead'?1:others==='mixed'?Math.floor(r*4)-2:0;return Math.max(0,Math.min(last,start+d));
}
/** Everything their forebears worked out by then. */
function knowing(g:Game,team:number,age:number){
 const t=g.tribe(team);t.age=age;if(team===0)g.state.age=age;if(age<1)return;t.cultivated=['grain','pulses','tubers'];t.cropTrial=undefined;t.seeds=Math.max(t.seeds??0,120);
 if(!methodsOn(g)||!teamTracked(g,team))return;
 for(const d of METHOD_DEFS){if(!d.parents.length||d.eraHint>age||!methodInWorld(g,d.id))continue;const m=ensureMethodRecord(g,team,d.id);if(!m||stageWorks(m.stage))continue;m.stage='working';m.insight=1;m.ceiling=1;m.workingAt=g.state.time;pushProvenance(m,{kind:'unrecorded',at:g.state.time,summary:'Handed down from their forebears',method:d.id});}
}
export function settleWorld(g:Game,q:SettledRequest){
 const top=lastWorldAge(g.state),last=q.lastAge===undefined?top:Math.max(1,Math.min(top,q.lastAge));if(last<top)g.state.lastAge=last;else delete g.state.lastAge;
 const start=Math.max(0,Math.min(last,Math.floor(q.startAge??0))),others=q.others??'same';
 if(start>0){knowing(g,0,start);labTown(g,start,0,true);g.state.founding=false;g.state.placing=null;}
 for(const t of g.state.tribes){if(!isRivalTeam(t.id)||!t.alive)continue;const age=neighbourAge(g.state.seed,t.id,start,others,last);if(age<1)continue;knowing(g,t.id,age);labTown(g,age,t.id,true);}
 g.state.walkDirty=true;g.rebuildWalk();g.workBoard.reset();
}
