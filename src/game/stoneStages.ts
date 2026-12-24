import type {Game} from './sim';
import type {BldType} from './types';
import {wayNext,wayOf} from './foragers/ways';

export const stonePeriods=['Paleolithic','Mesolithic','Neolithic','Copper'] as const;
const nextGoal=['Establish a hearth and a crafting shelter','Establish a farm or a livestock pen','Smelt copper in a kiln','Prepare for the Bronze Age'];
const campBuildings=new Set<BldType>(['hut','hearth','snare','dryrack']);
type CampState={stoneCampVersion?:1;foragers?:{peoples:Record<string,{home?:1}>};tribes:readonly {id:number;age?:number;stoneStage?:number}[]};

/** Only newly founded bands use camp rules. Old villages retain their exact construction options. */
export function isStoneCamp(s:CampState,team=0){
 if(s.stoneCampVersion!==1||team===3)return false;
 const t=s.tribes[team];
 return t?.age===0&&!t.stoneStage&&!s.foragers?.peoples[team]?.home;
}
export function campBuildingIssue(g:Game,type:BldType,team=0){
 if(!isStoneCamp(g.state,team)||campBuildings.has(type))return null;
 return stoneProgress(g,team).next;
}
function built(g:Game,team:number,kind:BldType){
 return g.state.buildings.some(b=>b.team===team&&b.type===kind&&b.hp>0&&g.finished(b));
}
export function stoneProgress(g:Game,team:number){
 const t=g.tribe(team),s=t.stoneStage??0;
 let next=nextGoal[s];
 if(isStoneCamp(g.state,team)){
  const missing=[!built(g,team,'hut')&&'a hut',!built(g,team,'hearth')&&'a cooking hearth'].filter(Boolean);
  next=g.state.foragers?missing.length?'Finish '+missing.join(' and ')+' for a home camp':'Home camp ready':missing.length?'Finish '+missing.join(' and ')+' to reach the Mesolithic':'Camp ready for the Mesolithic';
 }else if(g.state.foragers&&s<2)next=wayNext(g,team,s);
 return {name:stonePeriods[s],next,index:s};
}
// Subdivide the Stone Age without renumbering any stored age, building or treaty.
export function updateStoneStage(g:Game,team:number){
 const t=g.tribe(team);
 if(!t?.alive||t.age!==0||t.id===3||t.stoneStage===3)return;
 const before=t.stoneStage??0;
 if(g.state.foragers)return liveStage(g,team,before);
 if(isStoneCamp(g.state,team)){
  if(!built(g,team,'hearth')||!built(g,team,'hut'))return;
  t.stoneStage=1;
 }else if((t.productionPractice?.smeltCopper?.batches??0)>0)t.stoneStage=3;
 else if(built(g,team,'farm')||built(g,team,'pen'))t.stoneStage=2;
 else if(!before&&built(g,team,'hearth')&&built(g,team,'workshop'))t.stoneStage=1;
 if(t.id===0&&(t.stoneStage??0)>before){
  const step=stoneProgress(g,t.id);
  g.banner(g.state.stoneCampVersion===1&&step.index===1
   ? 'Mesolithic · Build a storehouse or crafting shelter. Try a field or pen next.'
   : step.name+' · '+step.next,4);
 }
}
/** With an account of what a people eats, its period is how it lives: a broad and well kept wild living, then fields or herds that feed it, then copper. Nobody has to go on. */
function liveStage(g:Game,team:number,before:number){
 const t=g.tribe(team),way=wayOf(g,team),mine=g.state.foragers!.peoples[team];if(!way||!mine)return;
 if(isStoneCamp(g.state,team)){if(!built(g,team,'hearth')||!built(g,team,'hut'))return;mine.home=1;if(team===0)g.banner('A home camp · Send people out to far food from Village › Camp.',5);}
 const now=(t.productionPractice?.smeltCopper?.batches??0)>0?3:way.farming?2:way.broad?1:0;if(now<=before)return;t.stoneStage=now as 1|2|3;
 if(team===0){const step=stoneProgress(g,0);g.banner(step.name+' · '+step.next,5);}
}
export function updateStoneStages(g:Game){
 for(const t of g.state.tribes)updateStoneStage(g,t.id);
}
