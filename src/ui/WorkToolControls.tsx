import type{Engine}from'../game/engine';import{personName}from'../game/people';
import{productionIssue}from'../game/production';
import{residentToolRows,toolStockRows,replacementChoice,toolShortageAlerts,WORK_TOOL_CLASSES,WORK_TOOL_CLASS_LABEL,type ReplacementChoice}from'./workToolModel';
import type{WorkToolClass}from'../game/workTools';
/** Alert strings for VillageAlerts. */
export function workToolAlerts(g:Engine['game']){return toolShortageAlerts(g.state.units,g.tribe(0)?.items,n=>g.resKind(n));}
function choiceFor(g:Engine['game'],cls:WorkToolClass,preferred?:number):ReplacementChoice{
  const benches=g.state.buildings.filter(b=>b.team===0&&g.finished(b));
  return replacementChoice(cls,benches,(recipe,id)=>productionIssue(g,recipe,id),preferred);
}
function CraftButton({engine,cls,workplaceId,wanted}:{engine:Engine;cls:WorkToolClass;workplaceId?:number;wanted:boolean}){
  if(!wanted)return null;const g=engine.game,c=choiceFor(g,cls,workplaceId);
  return<div><button type="button" className="rounded-md border border-bronze/40 px-2 py-1 text-left text-xs disabled:opacity-50" disabled={!!g.state.ended||!c.recipe} title={c.issue??undefined}
    onClick={()=>{if(c.recipe&&c.workplaceId!==null){void engine.dispatch({kind:'begin-production',recipe:c.recipe,workplaceId:c.workplaceId}).then(()=>engine.pushHud());}}}>{c.label}</button>{c.issue&&<p className="text-[11px] text-parchment-dim">{c.issue}</p>}</div>;
}
/** view='residents': carried tool and wear bar for the selected residents, with a replacement order when a tool is worn out.
 *  view='stock': tool stock by class and tier, with a craft order for any class that is empty. */
export function WorkToolControls({engine,view,workplaceId}:{engine:Engine;view:'residents'|'stock';workplaceId?:number}){
  const g=engine.game;
  if(view==='stock'){
    const rows=toolStockRows(g.tribe(0)?.items);
    return<section className="mt-2 space-y-1 text-xs" aria-label="Work tools in stores"><h3 className="font-semibold">Work tools</h3>
      {rows.map(r=><div key={r.cls}><p className="flex justify-between gap-2"><span>{r.label}</span><span>{r.total?r.tiers.map(t=>`${t.count} ${t.name.toLowerCase()}`).join(' · '):'none'}</span></p>
        <CraftButton engine={engine} cls={r.cls} workplaceId={workplaceId} wanted={r.total===0}/></div>)}</section>;
  }
  const people=g.selectedUnits().filter(u=>u.team===0&&u.hp>0&&u.type==='worker').slice(0,12);if(!people.length)return null;
  const stock=toolStockRows(g.tribe(0)?.items);
  return<section className="mt-2 space-y-2 text-xs" aria-label="Work tools">{people.map(u=>{const rows=residentToolRows(u);
    return<div key={u.id}><p className="font-semibold">{personName(u)} · {rows.length?'Tools':'Bare hands'}</p>
      {rows.map(r=><div key={r.cls}><p>{r.name} · {r.state==='worn'?'worn, about to break':`${Math.round(r.fraction*100)}% left`}</p>
        <progress className="h-1.5 w-full" aria-label={`${r.name} wear`} value={Math.round(r.fraction*100)} max={100}/>
        <CraftButton engine={engine} cls={r.cls} workplaceId={workplaceId} wanted={r.state==='worn'&&stock.find(s=>s.cls===r.cls)!.total===0}/></div>)}</div>;})}
    {WORK_TOOL_CLASSES.every(c=>!people.some(u=>u.workTools?.[c]))&&<p className="text-parchment-dim">No {WORK_TOOL_CLASSES.map(c=>WORK_TOOL_CLASS_LABEL[c].toLowerCase()).join(', ')} carried; workers draw from stores when they start a task.</p>}</section>;
}
