/** Begin where you like: a world whose peoples already have towns, at an age you choose, beside neighbours who are level, behind, ahead or mixed. It can also end at an age you choose. */
import type {Game} from './sim';
import {isRivalTeam} from './factions';
import {lastWorldAge} from './ladder/industry';
import {beginRaiderLife} from './raiderLife';
import {labTown} from './testTown';
import {penAnimals} from './husbandry';
import {penHousingCapacity} from './penGeometry';
import {herdMaturity,herdRules} from './animalSpecies';
import {METHOD_DEFS} from './methods/defs';
import {ensureMethodRecord,methodInWorld,methodsOn,pushProvenance,stageWorks,teamTracked} from './methods/state';

export const OTHERS=['same','behind','mixed','ahead'] as const;
export type Others=typeof OTHERS[number];
export const OTHERS_WORD:Record<Others,string>={same:'Level with you',behind:'Behind you',mixed:'Mixed',ahead:'Ahead of you'};
export type SettledRequest={startAge?:number;others?:Others;lastAge?:number;/** live as a raider band among settled peoples */raiders?:boolean};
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
/** Their pen is not empty either: a small herd that breeds, and from the age of stables one that carries. */
export function herdFor(g:Game,team:number){
 const pen=g.state.buildings.find(b=>b.team===team&&b.type==='pen'&&b.hp>0&&g.finished(b));if(!pen||penAnimals(g,pen.id).length)return 0;
 const stable=g.state.buildings.some(b=>b.team===team&&b.type==='stables'&&b.hp>0),kind=stable?(['cattle','donkey'] as const)[(g.state.seed+team)%2]:'goat' as const,rules=herdRules(kind),n=Math.min(5,Math.floor(penHousingCapacity(pen)/rules.places)),hp=kind==='goat'?2:6;
 for(let i=0;i<n;i++){const x=pen.x+(i%3-1)*pen.w*.2,z=pen.z+(Math.floor(i/3)-.5)*pen.d*.25;(g.state.livestock??=[]).push({id:g.id(),species:kind,x,y:g.height(x,z),z,facing:i,vx:0,vz:0,wanderT:i,fly:0,hp,maxHp:hp,scale:1,adultScale:1,team,pen:pen.id,sex:i%3?'female':'male',born:g.state.time-herdMaturity(kind,g.state),tamedAt:g.state.time,hunger:5,milk:0,pregnancy:0});}
 return n;
}
export function settleWorld(g:Game,q:SettledRequest){
 const top=lastWorldAge(g.state),last=q.lastAge===undefined?top:Math.max(1,Math.min(top,q.lastAge));if(last<top)g.state.lastAge=last;else delete g.state.lastAge;
 const start=Math.max(q.raiders?1:0,Math.min(last,Math.floor(q.startAge??0))),others=q.others??'same';
 if(q.raiders){knowing(g,0,start);beginRaiderLife(g);}
 else if(start>0){knowing(g,0,start);labTown(g,start,0,true);herdFor(g,0);g.state.founding=false;g.state.placing=null;}
 for(const t of g.state.tribes){if(!isRivalTeam(t.id)||!t.alive)continue;const age=neighbourAge(g.state.seed,t.id,start,others,last);if(age<1)continue;knowing(g,t.id,age);labTown(g,age,t.id,true);herdFor(g,t.id);}
 g.state.walkDirty=true;g.rebuildWalk();g.workBoard.reset();
}
