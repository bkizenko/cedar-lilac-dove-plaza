import type {Game} from './sim';
import type {BldType} from './types';

export const stonePeriods=['Paleolithic','Mesolithic','Neolithic','Copper'] as const;
const nextGoal=['Establish a hearth and a crafting shelter','Establish a farm or a livestock pen','Smelt copper in a kiln','Prepare for the Bronze Age'];
const campBuildings=new Set<BldType>(['hut','hearth','snare','dryrack']);
type CampState={stoneCampVersion?:1;tribes:readonly {id:number;age?:number;stoneStage?:number}[]};

/** Only newly founded bands use camp rules. Old villages retain their exact construction options. */
export function isStoneCamp(s:CampState,team=0){
 if(s.stoneCampVersion!==1||team===3)return false;
 const t=s.tribes[team];
 return t?.age===0&&!t.stoneStage;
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
  next=missing.length?'Finish '+missing.join(' and ')+' to reach the Mesolithic':'Camp ready for the Mesolithic';
 }
 return {name:stonePeriods[s],next,index:s};
}
// Subdivide the Stone Age without renumbering any stored age, building or treaty.
export function updateStoneStage(g:Game,team:number){
 const t=g.tribe(team);
 if(!t?.alive||t.age!==0||t.id===3||t.stoneStage===3)return;
 const before=t.stoneStage??0;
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
export function updateStoneStages(g:Game){
 for(const t of g.state.tribes)updateStoneStage(g,t.id);
}
