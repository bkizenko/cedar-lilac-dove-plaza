import {calendar} from '../game/settlement';
import {noun} from '@/game/plural';
import {setFieldCrop,setFieldRest} from '../game/cultivation';
import type {CropKind} from '../game/types';
import {staffField,directFieldCrew} from '../game/fieldWork';
import {orderField} from './FieldOrders';
import type {Game} from '../game/sim';
import type {Building} from '../game/types';
import {BUILDINGS} from '../game/constants';
import {expansionCost,plotArea,maximumPlotAxisMultiple} from '../game/plots';
import {storeFoodRoom} from '../game/storeRoom';
import {cancelExpansion,planExpansion,expansionStatus,grainExpansionPracticeIssue} from '../game/plotExpansion';
import {compactGrainWorkplace} from '../game/cerealRules';
import {productionSlots} from '../game/production';
import {fieldProductionReport} from '../game/productionReport';
import {WaterControls} from './WaterControls';
import type {Engine} from '../game/engine';
import {terraceUpgradeQuote,terraceUpgradeIssue,terraceField,terraceLean,terrainV3} from '../game/terraceRuntime';
export function PlotControls({game:g,building:b,refresh,engine}:{game:Game;building:Building;refresh:()=>void;engine?:Engine|null}){
 const grainSite=compactGrainWorkplace(b.type),practiceIssue=grainExpansionPracticeIssue(g,b);
 const report=b.type==='farm'?fieldProductionReport(g,b):null;
 const cal=calendar(g),year=cal.year,sown=b.crop?.year===year&&(b.crop.planted||0)>0,resting=b.fallowYear===year;
 const crops=g.tribe(b.team).cultivated||[];
 const hill=b.type==='farm'&&b.team===0&&terrainV3(g)?terraceUpgradeQuote(g,b):null,hillIssue=hill?terraceUpgradeIssue(g,b):null,lean=hill?terraceLean(g,b):null,rec=b.site?.terrace;
 return <section className="rounded-lg border border-parchment/20 p-3 text-sm" aria-label={grainSite?"Workshop capacity":"Plot details"}>
   <div className="flex justify-between gap-2"><strong>{report?report.stage:b.type==='pen'?'Pasture enclosure':grainSite?'Workshop capacity':'Food storage contribution'}</strong><span>{report?`${report.staff}/${report.workerSlots} ${noun(report.workerSlots,'worker')}`:b.type==='pen'?`${b.w.toFixed(0)} × ${b.d.toFixed(0)} m`:grainSite?`${productionSlots(b)} work slots`:`+${storeFoodRoom(b)} food threshold`}</span></div>
   {report&&<div className="mt-2 grid grid-cols-2 gap-2"><div><span className="block text-parchment-dim">Harvest forecast</span><strong>{Number(report.projected.toFixed(1))} / {Number(report.potential.toFixed(1))}</strong><span className="block text-xs text-parchment-dim">{report.kind} · current / full care</span></div><div><span className="block text-parchment-dim">Work remaining</span><strong>{report.workSeconds}s</strong></div></div>}
   {report&&<p className="mt-2 text-sm text-parchment-dim">Soil {report.soil}% · Moisture {report.water}%</p>}
   {report?.canStaff&&!engine&&<button type="button" className="hw-primary" onClick={()=>{staffField(g,b);refresh();}}>Assign farmers</button>}
   {report&&<details className="craft-group mt-3"><summary>Crop & soil</summary><div className="craft-options">
     <label className="text-base">{sown||cal.phase!==0?'Next spring':'Plant'}<select aria-label="Field crop" className="mt-2 min-h-11 w-full rounded-md border border-parchment/30 bg-ink-soft p-2" value={b.cropType||report.kind} onChange={e=>{const crop=e.target.value as CropKind;if(engine)void orderField(engine,b.id,crop);else{setFieldCrop(g,b.id,crop);refresh();}}}>{crops.map(kind=><option key={kind} value={kind}>{kind==='grain'?'Grain':kind==='pulses'?'Pulses':'Tubers'}</option>)}</select></label>
     <p>Fertility {Math.round((b.fertility??1)*100)}% · Pulses tire soil less. Tubers suit woodland.</p>
     <button disabled={calendar(g).phase!==0||sown} onClick={()=>{if(engine)void orderField(engine,b.id,resting?'resume':'rest');else{setFieldRest(g,b.id,!resting);refresh();}}} className="rounded-md border border-bronze/40 p-2 disabled:opacity-40">{resting?'Plant this spring':'Rest soil this year'}</button>
     {(cal.phase!==0||sown)&&<p>Choose rest before spring sowing.</p>}
     {report.staff>0&&!engine&&<button type="button" className="hw-btn-wide" onClick={()=>{directFieldCrew(g,b,true);refresh();}}>Release crew · finish deliveries</button>}
   </div></details>}
   {hill&&rec&&<details className="craft-group mt-3"><summary>Hillside{rec.k==='none'?'':` · ${hill.from==='bund'?'earth bunds':'terraced'}`}</summary><div className="craft-options">
     <p>{rec.slope.toFixed(0)}° slope · {rec.k==='none'?'furrows along the contour, earth bank at the lower edge':hill.from==='bund'?'earth contour bunds':'terraced strips'} · loses about {(rec.eros*100).toFixed(1)}% of its soil a year{b.soilLoss?` · ${Math.round(b.soilLoss*100)}% already gone`:''}</p>
     {hill.to&&<p>{hill.detail}</p>}
     {lean?.leans&&<p className="text-parchment-dim">Your people favour terracing a slope like this.</p>}
     {hill.to&&<button disabled={!!hillIssue} onClick={()=>{terraceField(g,b);refresh();}} className="rounded-md border border-bronze/40 p-2 disabled:opacity-40">{hill.from==='none'?'Terrace this field':hill.label}<span className="block text-sm text-parchment-dim">{hillIssue??'Goods are spent now'}</span></button>}
     {!hill.to&&<p>{hill.issue}</p>}
   </div></details>}
   {b.type==='farm'&&b.team===0&&<WaterControls game={g} building={b} engine={engine} refresh={refresh}/>}
   {b.expansion?<div className="mt-3 space-y-2"><p>{expansionStatus(g,b)}</p><button className="w-full rounded-md border border-bronze/40 px-3 py-2" onClick={()=>{g.orderConstruction(b);refresh();}}>Assign extension builders</button>{!b.expansion.paid&&<button className="w-full rounded-md border border-parchment/20 px-3 py-2" onClick={()=>{cancelExpansion(g,b);refresh();}}>Cancel extension</button>}</div>:<details className="mt-3"><summary className="cursor-pointer py-2 text-base">{grainSite?'Expand workshop':'Expand plot'}</summary>{practiceIssue&&<p className="text-parchment-dim">{practiceIssue}</p>}<div className="mt-2 grid grid-cols-2 gap-2">{(['w','d'] as const).map(axis=>{
     const size={w:b.w,d:b.d};size[axis]=Math.min(BUILDINGS[b.type][axis]*maximumPlotAxisMultiple(b.type),size[axis]+BUILDINGS[b.type][axis]);const cost=expansionCost(b,size),max=size[axis]<=b[axis]+1e-6;
     return <button key={axis} disabled={max||!!practiceIssue||!!g.state.ended} className="rounded-md border border-bronze/40 px-2 py-2 disabled:opacity-40" onClick={()=>{planExpansion(g,b,axis);refresh();}}>{axis==='w'?'Wider':'Deeper'}<span className="block text-sm text-parchment-dim">{max?'Maximum':cost.seeds!==undefined?`${cost.seeds} seeds`:`${cost.wood} logs${cost.stone?` · ${cost.stone} stone`:''}`}{grainSite&&!max&&` · ${productionSlots({...b,...size})} slots`}</span></button>;
   })}</div></details>}
 </section>;
}

/** Placement-panel toggle for free-form painted fields (rectangle drag stays the default). */
export function PaintFieldButton({engine,active}:{engine:Engine;active:boolean}){
 return <span className="mt-1 flex items-center gap-2">
   <button type="button" aria-pressed={active} className={`rounded-md border px-2 py-1 text-sm ${active?'border-ok text-ok':'border-bronze/40'}`} onClick={()=>engine.setPaintMode(!active)}>{active?'Paint field: on':'Paint field'}</button>
   {active&&<><button type="button" aria-label="Smaller brush" className="rounded-md border border-bronze/40 px-2 py-1 text-sm" onClick={()=>engine.resizePaintBrush(-1)}>[</button><span className="text-xs text-parchment-dim">brush {engine.paintBrush}</span><button type="button" aria-label="Larger brush" className="rounded-md border border-bronze/40 px-2 py-1 text-sm" onClick={()=>engine.resizePaintBrush(1)}>]</button></>}
 </span>;
}
