import {survivalStatus} from '../game/survivalNeeds';
import {fieldTransit,priorityHarvest} from '../game/fieldTransit';
import {FieldOrders} from './FieldOrders';
import type {Engine} from '../game/engine';
import type {BldType,Building} from '../game/types';
import {BUILDINGS} from '../game/constants';
import {createPortal} from 'react-dom';
import {useEffect,useRef,useState} from 'react';
import {FoodPreparation} from './FoodPreparation';
import {foodInventory} from '../game/pantry';
import {X} from 'lucide-react';
import {scopeBuildings,scopePeople,inScopePoint} from './hearth/settlementScope';
type Resource='food'|'wood'|'stone'|'copper'|'iron'|'water';
export function ResourceFunnel({engine,resource,hallId=null,onClose}:{engine:Engine;resource:Resource;hallId?:number|null;onClose:()=>void}){
 const [waterFeedback,setWaterFeedback]=useState('');
 const panel=useRef<HTMLElement>(null);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};
  const outside=(e:PointerEvent)=>{const target=e.target as Element|null;if(!panel.current?.contains(target)&&!target?.closest('.hw-supply-cell'))onClose();};
  const top=document.querySelector('.hw-top');
  const layout=()=>{const el=panel.current;if(el&&top)el.style.setProperty('--hw-funnel-top',Math.ceil(top.getBoundingClientRect().bottom-(el.parentElement?.getBoundingClientRect().top??0)+10)+'px');};
  layout();const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(layout):null;if(top)ro?.observe(top);
  window.addEventListener('resize',layout);window.addEventListener('keydown',key);window.addEventListener('pointerdown',outside);
  return()=>{ro?.disconnect();window.removeEventListener('resize',layout);window.removeEventListener('keydown',key);window.removeEventListener('pointerdown',outside);};
 },[onClose]);
 const g=engine.game,t=g.tribe(0),items=t.items??{},buildings=scopeBuildings(g,hallId).filter(b=>g.finished(b));
 const people=scopePeople(g,hallId),buildingIds=new Set(buildings.map(b=>b.id));
 const water=resource==='water'?survivalStatus(g):null;
 const fields=resource==='food'?fieldTransit(g,buildings):null;
 const harvest=fields&&priorityHarvest(fields);
 const active=(g.state.production?.projects??[]).filter(p=>p.team===0&&buildingIds.has(p.workplace)&&!['complete','lost'].includes(p.phase));
 const sum=(key:keyof typeof items)=> (hallId===null?(items[key]??0):0)+ (g.state.buildingStores?.stores.reduce((n,s)=>n+(buildingIds.has(s.id)?s.outputs[key]??0:0),0)??0);
 const amount=(v:number)=>Math.floor(v).toLocaleString();
 const stages:{label:string;value:number;types:BldType[];match:(r:string)=>boolean}[]=resource==='food'?[
  {label:'Ripe fields',value:fields?Array.from(fields.values()).filter(row=>row.ripe>0).length:0,types:['farm'],match:()=>false},
  {label:'Sheaves · thresh',value:sum('grainSheaves'),types:['threshingFloor','hearth'],match:r=>r.startsWith('threshCereal')},
  {label:'Grain · winnow',value:sum('roughGrain'),types:['threshingFloor','hearth'],match:r=>r.startsWith('winnowCereal')},
  {label:hallId===null?'Grain · mill':'Grain · mill (shared)',value:foodInventory(t).grain,types:['grindingStone','watermill','windmill','hearth'],match:r=>r.toLowerCase().includes('grind')},
 ]:[{label:'Known supply',value:resource==='water'?t.survival?.waterLiters??0:(resource==='wood'?g.state.trees:resource==='stone'?g.state.stones:g.state[resource]).filter(n=>g.exploredAt(n.x,n.z)&&inScopePoint(g,hallId,n)).reduce((n,node)=>n+node.amount,0),types:resource==='wood'?['lumber']:resource==='water'?['well','cistern']:['quarry'],match:()=>false},
 {label:'Carried home',value:people.filter(u=>u.carryType===resource).reduce((n,u)=>n+u.carry,0),types:[],match:()=>false},
 {label:hallId===null?'Stored':'Stored (shared)',value:resource==='water'?t.survival?.waterLiters??0:t[resource],types:['warehouse'],match:()=>false}];
 const focus=(b:Building)=>{if(engine.isWorkerSession)engine.setWorkerSelection({selectedUnitIds:[],selectedBuildingId:b.id});else g.selectEntity(b);engine.focusMinimap(b.x,b.z);engine.pushHud();onClose();};
 const root=document.querySelector('.hw')??document.body;
 return createPortal(<section ref={panel} onPointerDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()} className="hw-card hw-resource-funnel" aria-label={resource+' production funnel'}>
 <div className="flex justify-between items-center"><b style={{textTransform:'capitalize'}}>{resource} production{hallId!==null?' · local':''}</b><button aria-label="Close production funnel" onClick={onClose}><X size={20}/></button></div>
 {hallId!==null&&<p className="hw-sub">Worksites and deliveries in this village. Pantry and materials are shared.</p>}
 {water&&<div className="space-y-2 py-2">
  <p>{water.water.toFixed(1)} L in stores · {water.cisternLiters.toFixed(1)} L in cisterns</p>
  <p>{water.waterWorkers} active {water.waterWorkers===1?'carrier':'carriers'}{Number.isFinite(water.waterSeconds)&&(' · '+(water.waterSeconds<60?Math.floor(water.waterSeconds)+' sec':(water.waterSeconds/60).toFixed(1)+' min')+' left at 1×')}</p>
  <button type="button" className="hw-primary" onClick={async()=>{const result=await engine.dispatch({kind:'collect-water'});setWaterFeedback(result.reason);}}>Collect water</button>
  <p role="status">{waterFeedback||'Carriers bring drinking water from reachable freshwater banks, wells or filled cisterns.'}</p>
  {buildings.filter(b=>b.type==='well'||b.type==='cistern'||b.type==='greatCistern').slice(0,3).map(b=><button className="hw-btn-wide" key={b.id} onClick={()=>focus(b)}>Find {b.type}</button>)}
 </div>}
 {resource==='food'&&<FoodPreparation game={g} sites={buildings} jobs={active} focus={focus}/>}
 {harvest&&<div className="space-y-2 py-2">
  <button type="button" className="hw-btn-wide" onClick={()=>focus(harvest.field)}>Find field · {harvest.field.id}</button>
  <FieldOrders key={harvest.field.id} engine={engine} row={harvest} onLocate={onClose}/>
 </div>}
 {resource!=='water'&&stages.map(s=>{const sites=buildings.filter(b=>s.types.includes(b.type)),jobs=active.filter(p=>s.match(p.recipe)),blocked=jobs.filter(p=>p.blockedReason&&sites.some(b=>b.id===p.workplace)).map(p=>p.blockedReason)[0];if((s.label==='Sheaves · thresh'||s.label==='Grain · winnow')&&!s.value&&!jobs.length)return null;const staffed=new Set(sites.filter(b=>b.type==='farm'?!!fields?.get(b.id)?.assigned:resource==='food'?jobs.some(p=>p.workplace===b.id&&p.phase==='working'&&p.actorId!==null&&!p.blockedReason):people.some(u=>u.node?.id===b.id)));return <div key={s.label} style={{borderTop:'1px solid #ffffff20',padding:'8px 0'}}>
 <div className="flex justify-between gap-2"><span>{s.label}</span><b>{amount(s.value)}</b></div>
 {sites.length>0?<details><summary style={{fontSize:12,color:'#e2bf86'}}>{staffed.size}/{sites.length} active{jobs.length?' · '+jobs.length+' batches':''}</summary>{sites.map(b=><button key={b.id} className="block w-full text-left text-xs py-1" onClick={()=>focus(b)}>{BUILDINGS[b.type].name}{fields?.has(b.id)?' '+b.id+' · '+amount(fields.get(b.id)?.ripe||0)+' ripe':''} · {staffed.has(b)?'Working':'Idle'}{jobs.some(p=>p.workplace===b.id)?' · '+jobs.filter(p=>p.workplace===b.id).length+' batches':''}</button>)}</details>:s.types.length>0&&s.value>0?<small style={{color:'#efb080'}}>Build workplace</small>:null}
 {blocked&&<small style={{color:'#efb080'}}>{blocked}</small>}
 </div>})}
 </section>,root);
}
