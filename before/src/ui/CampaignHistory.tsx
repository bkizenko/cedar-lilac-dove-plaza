import {AGES} from '../game/constants';
import {useState} from 'react';
import type {GameState} from '../game/types';
import {stride,metrics,type AnnualRecord} from '../game/campaignHistory';
import {lossLabels,type FatalCause} from '../game/losses';
import './campaignHistory.css';

const series=(r:AnnualRecord,m:number)=>Array.from({length:r.data.length/stride},(_,i)=>r.data[i*stride+m+1]);
const end=(r:AnnualRecord,m:number)=>r.data[r.data.length-stride+1+m];
const seasons=['Spring','Summer','Autumn','Winter'];
const display=(n:number)=>n<0?'—':n.toLocaleString();
const colors=['#f5c979','#a8cf83','#dea574','#82cce2','#dbac85','#d3cdbe','#dc956b','#adc7d1','#eaa197'];

function Plot({values,mark,color,onPick,label}:{values:number[];mark:number;color:string;onPick:(i:number)=>void;label:string}){
 const high=Math.max(1,...values),x=(i:number)=>values.length===1?50:i*100/(values.length-1);
 const y=(n:number)=>95-90*Math.max(0,n)/high;
 const line=values.map((n,i)=>n<0?'':(i===0||values[i-1]<0?'M':'L')+x(i)+' '+y(n)).join(' ');
 return <div className="ch-plot">
  <div><span>{display(high)}</span><span>0</span></div>
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={label}
   onPointerDown={e=>{const box=e.currentTarget.getBoundingClientRect();onPick(Math.round(Math.min(1,Math.max(0,(e.clientX-box.left)/box.width))*(values.length-1)));}}>
   {[5,50,95].map(v=><path key={v} d={'M0 '+v+' H100'} stroke="#f4dfb02b" vectorEffect="non-scaling-stroke"/>)}
   <path d={line} stroke={color} strokeWidth="2.4" strokeLinejoin="round" fill="none" vectorEffect="non-scaling-stroke"/>
   <path d={'M'+x(mark)+' 0 V100'} stroke="#fff7de" strokeDasharray="3 3" vectorEffect="non-scaling-stroke"/>
  </svg>
  {values[mark]>=0&&<i style={{left:x(mark)+'%',top:y(values[mark])+'%',background:color}}/>}
 </div>;
}

// Compare within-year peaks to later troughs, including the prior closing
// population. A recovery before winter must not erase an earlier disaster.
export function largestDrop(rows:AnnualRecord[]){
 let best={amount:0,index:0,slot:0};
 rows.forEach((r,index)=>{
  let peak=index?end(rows[index-1],0):r.data[1];
  for(let j=1;j<r.data.length;j+=stride){
   peak=Math.max(peak,r.data[j]);
   const amount=peak-r.data[j];
   if(amount>best.amount)best={amount,index,slot:(j-1)/stride};
  }
 });
 return best;
}

export function CampaignHistory({state}:{state:GameState}){
 const [year,choose]=useState<number|null>(null),[metric,setMetric]=useState(0),[tick,setTick]=useState<number|null>(null);
 const rows=state.campaignHistory??[];
 if(!rows.length)return <p>History starts when the simulation runs. Earlier years have no recorded samples.</p>;
 const found=rows.findIndex(r=>r.year===year),idx=found<0?rows.length-1:found,r=rows[idx];
 const select=(i:number)=>{choose(rows[i].year);setTick(null);};
 const values=series(r,metric),slot=Math.min(tick??values.length-1,values.length-1);
 const work=r.work?.[slot];
 const prev=idx?end(rows[idx-1],0):r.data[1],loss=end(r,0)-prev;
 const dead=Object.entries(r.deaths).map(([k,n])=>lossLabels[k as FatalCause]+' '+n);
 const decline=largestDrop(rows);
 const shelter=r.shelterBreakdown?.[slot];
 const changes=[...r.events,...(r.stories??[])];
 const cursor=r.data[slot*stride],season=seasons[Math.floor(cursor*4)];
 return <section className="ch-panel" aria-label="Campaign history">
  <div className="ch-row"><strong>Year {r.year}</strong>
   <span>Residents {prev} → {end(r,0)} ({loss>0?'+':''}{loss})</span>
   <button type="button" disabled={idx===0} onClick={()=>select(idx-1)} aria-label="Previous year">‹</button>
   <select aria-label="Inspect year" value={idx} onChange={e=>select(+e.target.value)}>{rows.map((a,i)=><option key={a.year} value={i}>Year {a.year}</option>)}</select>
   <button type="button" disabled={idx===rows.length-1} onClick={()=>select(idx+1)} aria-label="Next year">›</button>
   <button type="button" aria-pressed={year===null} onClick={()=>{choose(null);setTick(null);}}>Latest</button>
  </div>
  {decline.amount>0&&<button type="button" onClick={()=>{choose(rows[decline.index].year);setMetric(0);setTick(decline.slot);}}>Largest drop within a year · Year {rows[decline.index].year} · −{decline.amount} residents →</button>}
  <div className="ch-keys">{metrics.map((name,m)=>end(r,m)<0?null:<button key={name} type="button" aria-pressed={metric===m} onClick={()=>setMetric(m)}>
   <span>{name}</span><b style={{color:colors[m]}}>{display(r.data[slot*stride+m+1])}</b></button>)}</div>
  <div className="ch-caption"><b>{metrics[metric]} · last reading each year</b><span>Years {rows[0].year}–{rows.at(-1)!.year}</span></div>
  <Plot values={rows.map(a=>end(a,metric))} color={colors[metric]} mark={idx} onPick={select} label={metrics[metric]+' by year'}/>
  <input type="range" min="0" max={rows.length-1} value={idx} aria-label="Year" aria-valuetext={'Year '+r.year} onChange={e=>select(+e.target.value)}/>
  <div className="ch-caption"><b>Year {r.year} · {season}</b><span>Low {display(Math.min(...values))} · High {display(Math.max(...values))}</span></div>
  <Plot values={values} color={colors[metric]} mark={slot} onPick={setTick} label={metrics[metric]+' within year '+r.year}/>
  <input type="range" aria-label="Reading within year" min="0" max={values.length-1} value={slot} onChange={e=>setTick(+e.target.value)}/>
  <div className="ch-caption"><span>Reading {slot+1} of {values.length}</span><span>Raw food includes unmilled crops</span></div>
  {shelter&&r.data[slot*stride+9]>0&&<div>Emergency shelter · {shelter[0]} children · {shelter[1]} adults below half health · {shelter[2]} other adults<br/>Rest or weather cover · {shelter[3]}</div>}
  {work&&<div>Food assignments {work[0]} · Gathering orders {work[1]} · Returning with food {work[2]}<br/>Idle {work[3]} · On alarm {work[4]} · Livestock {work[5]}</div>}
  {!!r.rivals?.length&&<details><summary>Known rivals · last reading of year {r.year}</summary>
   {r.rivals.map(v=>{
    const prior=rows[idx-1]?.rivals?.find(p=>p.id===v.id&&p.name===v.name);
    const change=prior?v.people-prior.people:0;
    return <div key={v.id} className="ch-caption"><b>{v.name}</b><span>{v.people} residents {change?'('+(change>0?'+':'')+change+')':''} · {AGES[v.age]??'Age '+v.age}</span></div>;
   })}</details>}
  <strong>Deaths · {dead.join(' · ')||'None recorded'}</strong>
  {changes.length>0&&<ul>{changes.map((e,i)=><li key={i}>{e}</li>)}</ul>}
  <small>Realm totals sampled twice a month. Recording begins in year {rows[0].year}. Up to 512 years retained.</small>
 </section>;
}
