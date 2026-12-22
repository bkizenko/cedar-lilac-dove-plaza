import type{Engine}from'../game/engine';import{personName}from'../game/people';
import{FARM_TOOLS,FARM_TOOL_MAINTENANCE,farmToolCondition,farmToolRepairIssue,beginFarmToolRepair,resumeFarmToolWork}from'../game/farmTools';
export function FarmToolRepairControls({engine,workplaceId}:{engine:Engine;workplaceId?:number}){
 const g=engine.game,selected=new Set(g.selectedUnits().map(u=>u.id)),people=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.farmTool&&(!selected.size||selected.has(u.id))&&(farmToolCondition(u)<.75||u.farmToolWork?.mode==='repair')).sort((a,b)=>farmToolCondition(a)-farmToolCondition(b));if(!people.length)return null;
 return <details className="tool-maintenance"><summary>Tool repairs · {people.length} · Auto below 55%</summary>{people.slice(0,12).map(u=>{
 const work=u.farmToolWork,repair=work?.mode==='repair',issue=repair?null:farmToolRepairIssue(g,u.id,workplaceId),cost=FARM_TOOL_MAINTENANCE.repair[u.farmTool!];
 return <div key={u.id} style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}><small title={FARM_TOOLS[u.farmTool!].name}>{personName(u)} · {Math.round(farmToolCondition(u)*100)}%</small>{repair?work.paused?<button type="button" onClick={()=>{resumeFarmToolWork(g,u,workplaceId);engine.pushHud();}}>Resume</button>:<small>Repairing {Math.floor(work.progress/work.duration*100)}%</small>:<button type="button" disabled={!!issue||!!g.state.ended} title={issue??[cost.wood+' log',cost.stone?cost.stone+' stone':'',cost.copper?cost.copper+' copper':'',cost.iron?cost.iron+' iron':''].filter(Boolean).join(' · ')} onClick={()=>{beginFarmToolRepair(g,u.id,workplaceId);engine.pushHud();}}>Repair</button>}</div>;
 })}</details>;
}
