import {followBuildings} from './movedBuilding';
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {BUILDINGS,BUILD_TIME} from './constants';
import {expandablePlot,expansionCost,expansionBalance,expansionStatus,fundExpansion,reservedPlot,plotArea,validPlot,maximumPlotAxisMultiple} from './plots';
import {assignPlacedConstruction} from './construction';
import {compactGrainWorkplace} from './cerealRules';
import {DOUBLE_GRAIN_BATCH_RULES} from './production';
import {enlargedAisle,enlargementSpanIssue} from './forces/buildings';
import {AISLE_RULES,aislePosts} from './buildingTraits';

export function grainExpansionPracticeIssue(g:Game,b:Building){
 const recipe=b.type==='threshingFloor'?'threshCerealFloor':b.type==='grindingStone'?'grindGrainStation':b.type==='oven'?'bakeBreadOven':null;
 if(!recipe)return null;
 const practice=g.tribe(b.team).productionPractice;
 const batches=(practice?.[recipe]?.batches??0)+(b.type==='threshingFloor'?(practice?.winnowCerealFloor?.batches??0):0);
 const required=DOUBLE_GRAIN_BATCH_RULES.minimumDemonstrations;
 return batches<required?`Complete ${required} standard batches at this kind of workplace (${batches}/${required})`:null;
}
export {expansionStatus} from './plots';
export function cancelExpansion(g:Game,b:Building){
 const e=b.expansion,t=g.tribe(b.team);
 if(!e||e.paid||b.hp<=0||!t||g.state.ended||!g.state.buildings.includes(b))return false;
 if(e.reserved){t.wood+=e.reserved.wood;t.stone+=e.reserved.stone;}
 b.expansion=undefined;
 g.workBoard.reset();
 return true;
}
/** Logs for the rows of posts a wider roof needs, on top of the plain price. */
export function extensionPosts(g:Game,b:Building,size:{w:number;d:number}){const rows=enlargedAisle(g,b,size);return Math.max(0,aislePosts(size.w,size.d,rows)-aislePosts(b.w,b.d,b.aisled??0))*AISLE_RULES.woodPerPost;}
/** Ask people who stand about on ground that is about to be built over to step outside it. Those at work pass through by themselves. */
export function stepAside(g:Game,to:{x:number;z:number;w:number;d:number},except:number){
 for(const p of g.state.units){if(p.id===except||p.hp<=0||p.prisoner||!['idle','hold'].includes(p.order)||p.buildingRepairId!==undefined||p.roadWorkId!==undefined||Math.abs(p.x-to.x)>=to.w/2+p.r||Math.abs(p.z-to.z)>=to.d/2+p.r)continue;
  const out=[[to.x+to.w/2+p.r+1.4,p.z],[to.x-to.w/2-p.r-1.4,p.z],[p.x,to.z+to.d/2+p.r+1.4],[p.x,to.z-to.d/2-p.r-1.4]].filter(([x,z])=>g.walkable(x,z)).sort((a,b)=>Math.hypot(a[0]-p.x,a[1]-p.z)-Math.hypot(b[0]-p.x,b[1]-p.z))[0];
  if(out){p.order='move';p.node=null;p.target=null;p.tx=out[0];p.tz=out[1];g.invalidateRoute(p);}}
}
export function planExpansion(g:Game,b:Building,axis:'w'|'d',team=0,/** ground already chosen (biggerTaller.ts): it may lie to one side */to?:{x:number;z:number;w:number;d:number}){
 if(g.state.ended||b.team!==team||!g.finished(b)||!expandablePlot(b.type)||b.expansion||b.shape)return false; // a painted field is re-painted, not stretched
 const practiceIssue=grainExpansionPracticeIssue(g,b);
 if(practiceIssue){if(team===0)g.banner(practiceIssue,4);return false;}
 const size={w:b.w,d:b.d};size[axis]=Math.min(BUILDINGS[b.type][axis]*maximumPlotAxisMultiple(b.type),size[axis]+BUILDINGS[b.type][axis]);
 if(to&&b.type!=='farm'){size.w=to.w;size.d=to.d;}const at=to&&b.type!=='farm'?{x:to.x,z:to.z}:{x:b.x,z:b.z};
 if(size[axis]<=b[axis]+1e-6||!validPlot(b.type,size))return false;
 const issue=g.placementIssue(b.type,at.x,at.z,b.team,size,b.id);if(issue){if(team===0)g.banner(issue,4);return false;}
 if(b.type==='farm'){
  const cost=expansionCost(b,size);
  if(!g.canAfford(b.team,cost)){if(team===0)g.banner(`Need ${Math.max(0,(cost.seeds||0)-(g.tribe(b.team).seeds||0))} more seeds to mark the extension`,4);return false;}
  const oldArea=plotArea(b),newArea=plotArea({...b,...size});g.spend(b.team,cost);
  if(b.crop){b.crop.planted*=oldArea/newArea;b.crop.tended*=oldArea/newArea;}
  b.w=size.w;b.d=size.d;g.state.walkDirty=true;g.workBoard.reset();
  if(team===0)g.banner('Field extended — new ground still needs sowing',3);return true;
 }
 const span=enlargementSpanIssue(g,b,size);if(span){if(team===0)g.banner(span,4);return false;}
 const posts=extensionPosts(g,b,size);
 b.expansion={...size,...(at.x!==b.x||at.z!==b.z?at:{}),progress:0,paid:false,...(posts?{posts}:{})};g.workBoard.reset();
 // With Auto off people wait under `hold`, and a plain call for idle hands finds nobody: ask the way a newly placed building does.
 if(team===0)assignPlacedConstruction(g,b);else g.assignBuilders(b);
 if(team===0)g.banner('Extension planned — original area stays open',3);return true;
}
export function expansionWork(g:Game,u:Unit,b:Building,dt:number){
 const e=b.expansion;if(!e)return false;
 if(b.hp<=0||u.team!==b.team){u.node=null;u.order='idle';return true;}
 const to=reservedPlot(b),issue=g.placementIssue(b.type,to.x,to.z,b.team,e,b.id);
 if(issue||g.state.weather==='storm'){u.workReason=issue||'Extension waits for the storm';return true;}
 if(!e.paid)fundExpansion(g,b);
 const target={...b,...to};
 // interactionSpot normally samples the 0.4× collision rectangle, while a
 // warehouse commit clears the full half-footprint. At 3× width that placed
 // the only builder inside their own future store and pinned progress at 100%.
 // Survey the real outer frontage; the physical target and cost stay unchanged.
 const warehouse=b.type==='warehouse';
 const frontage=warehouse?{...target,w:target.w*1.25,d:target.d*1.25}:target;
 const approach=g.interactionSpot(u,frontage);
 if(!approach){u.workReason='Extension needs a clear approach';u.node=null;u.order='idle';return true;}
 const grainSite=compactGrainWorkplace(b.type);
 if(Math.hypot(u.x-approach.x,u.z-approach.z)>((grainSite||warehouse) ? .55 : 1.2)) {u.tx=approach.x;u.tz=approach.z;g.steer(u,dt);return true;}
 if(!e.paid){
  const due=expansionBalance(b);
  if(due.wood||due.stone||!g.canAfford(b.team,due)){u.workReason=expansionStatus(g,b);u.node=null;u.order='idle';return true;}
  // Only a legacy farm drawing can still need seeds. Reserved goods have
  // already left stores and are consumed once, at first hammer stroke.
  if(due.seeds)g.spend(b.team,due);
  delete e.reserved;e.paid=true;
 }
 u.vx=0;u.vz=0;u.stride+=dt*8;u.facing=Math.atan2(b.x-u.x,b.z-u.z);u.workReason='Building the extension';
 const oldArea=plotArea(b),newArea=plotArea(target);
 e.progress=Math.min(1,e.progress+dt/((BUILD_TIME[b.type]||16)*(newArea-oldArea)*.8));
 if(e.progress<1)return true;
 if(b.type==='warehouse'&&g.state.units.some(p=>p.hp>0&&Math.abs(p.x-to.x)<e.w/2+p.r&&Math.abs(p.z-to.z)<e.d/2+p.r)){
   stepAside(g,to,u.id);u.workReason='Waiting for people to step out of the new store';return true;
 }
 if(grainSite&&g.solidBuilding(b)&&g.state.units.some(p=>p.hp>0&&Math.abs(p.x-to.x)<e.w*.4+p.r+.15&&Math.abs(p.z-to.z)<e.d*.4+p.r+.15)){
   stepAside(g,to,u.id);u.workReason='Waiting for people to step out of the new workshop';return true;
 }
 // New ground is unsown. Preserve absolute planted area and any existing harvest.
 if(b.crop)b.crop.planted*=oldArea/newArea;
 const rows=enlargedAisle(g,b,e);if(rows)b.aisled=rows; // the wider roof rests on posts from the first day, exactly like a hall built this wide
 b.x=to.x;b.z=to.z;b.w=e.w;b.d=e.d;b.expansion=undefined;followBuildings(g.state,b.id);g.state.walkDirty=true;g.workBoard.reset();
 u.node=null;u.order='idle';u.buildOrder=undefined;if(b.team===0)g.banner(`${BUILDINGS[b.type].name} expanded`,3);return true;
}
