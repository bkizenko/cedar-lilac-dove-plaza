import type {Game} from './sim';

export const stonePeriods=['Paleolithic','Mesolithic','Neolithic','Copper'] as const;
const nextGoal=['Establish a hearth and a crafting shelter','Establish a farm or a livestock pen','Smelt copper in a kiln','Prepare for the Bronze Age'];
export function stoneProgress(g:Game,team:number){
 const t=g.tribe(team),s=t.stoneStage??0;
 return {name:stonePeriods[s],next:nextGoal[s],index:s};
}
// Subdivide the Stone Age without renumbering any stored age, building or treaty.
export function updateStoneStages(g:Game){
 for(const t of g.state.tribes){
  if(!t.alive||t.age!==0||t.id===3||t.stoneStage===3)continue;
  const built=(kind:string)=>g.state.buildings.some(b=>b.team===t.id&&b.type===kind&&b.hp>0&&g.finished(b));
  const before=t.stoneStage??0;
  if((t.productionPractice?.smeltCopper?.batches??0)>0)t.stoneStage=3;
  else if(built('farm')||built('pen'))t.stoneStage=2;
  else if(!before&&built('hearth')&&built('workshop'))t.stoneStage=1;
  if(t.id===0&&(t.stoneStage??0)>before)g.banner(stoneProgress(g,t.id).name+' · '+stoneProgress(g,t.id).next,4);
 }
}
