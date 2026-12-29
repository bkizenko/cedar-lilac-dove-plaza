import {useMemo,useState} from 'react';
import {Users,Clock3,ChevronDown} from 'lucide-react';
import type {Engine} from '../game/engine';
import {measureVillageWorkload} from '../game/villageWorkload';
import {stuckJobGroups} from './stuckJobs';
export function workloadTime(seconds:number){if(seconds<60)return`${Math.ceil(seconds)}s`;return`${Math.floor(seconds/60)}m ${Math.ceil(seconds%60)}s`;}
/** Read-only workload view. No assignment, inventory or speed changes occur. */
export function WorkloadPanel({engine,expanded=false}:{engine:Engine;expanded?:boolean}){
 const [open,setOpen]=useState(false),g=engine.game;
 // Wall time keeps4x play from multiplying report work; replaced saves/worlds
 // invalidate immediately even inside the same500ms refresh window.
 const refreshWindow=Math.floor(performance.now()/500);
 const report=useMemo(()=>measureVillageWorkload(g),[g,g.state,g.world,refreshWindow]);
 const percent=report.workloadPercent,stuck=report.idleBlocked,label=percent===null?'No available hands':`~${Math.round(percent)}%${stuck.people?` · ${stuck.people} stuck`:''}`,over=percent!==null&&percent>100;
 const details=(expanded||open)&&<div className="space-y-3 px-3 pb-3 text-xs text-parchment">
  <p>{percent===null?'Nobody is free to work.':percent>100?`There is ${(percent/100).toFixed(1)} times more work than your people can do in the next ${Math.round(report.horizonSeconds/60)} minutes.`:`Your people can do all the work of the next ${Math.round(report.horizonSeconds/60)} minutes.`}</p>
  {!!report.plannedConstruction.count&&<p>{report.plannedConstruction.count} {report.plannedConstruction.count===1?'building waits':'buildings wait'} to be raised{report.plannedConstruction.paused?`, ${report.plannedConstruction.paused} on hold`:''}.</p>}
  <div className="h-1.5 overflow-hidden rounded bg-ink-soft" aria-hidden="true"><div className={over?'h-full bg-blood':'h-full bg-bronze'} style={{width:`${Math.min(100,percent??0)}%`}}/></div>
  {stuck.people>0&&<p className="text-blood">{stuck.people} of {report.civilianAdults} grown people cannot work: {stuck.reasons.join('; ')}</p>}
  <p>{report.civilianAdults} grown people · {report.dependents} growing up · {report.freeNow} free now</p>
  {report.manual&&<p className="text-parchment-dim">You give the work yourself. This page only shows what is waiting.</p>}
  {report.warnings.map(w=><p className={over?'text-blood':'text-parchment-dim'} key={w}>{w}</p>)}
  <div><strong>What comes first</strong><ul className="mt-1 space-y-2">{report.tasks.filter(t=>t.status!=='paused').slice(0,8).map(t=><li key={t.id}><div className="flex justify-between gap-2"><span>{t.label}</span><span>{workloadTime(t.personSeconds)} · {t.status}</span></div>{t.blocker&&<p className="text-parchment-dim">{t.blocker}</p>}{t.deadlineSeconds!==undefined&&<p className="text-parchment-dim">{workloadTime(t.deadlineSeconds)} left this season</p>}</li>)}</ul>{!report.tasks.length&&<p className="text-parchment-dim">Nothing is waiting.</p>}</div>
  {report.tasks.length>8&&<details><summary className="cursor-pointer">All work ({report.tasks.length})</summary><ul className="mt-2 space-y-2">{report.tasks.map(t=><li key={t.id}>{t.label} · {workloadTime(t.personSeconds)} · {t.status}{t.blocker&&<p className="text-parchment-dim">{t.blocker}</p>}</li>)}</ul></details>}
  {!!report.timedQueues.length&&<p className="text-parchment-dim">{report.timedQueues.length} in training</p>}
  {(()=>{const groups=stuckJobGroups(report.tasks);return groups.length>0&&<details data-stuck-jobs><summary className="cursor-pointer text-base">Why work is stuck ({groups.reduce((n,g)=>n+g.jobs.length,0)})</summary><ul className="mt-1 space-y-2 text-base">{groups.map(g=><li key={g.cause}><strong>{g.cause}</strong><ul className="space-y-1">{g.jobs.map((j,i)=><li key={i}>{j.label} — {j.reason}</li>)}</ul></li>)}</ul></details>;})()}
  {!!report.waiting.length&&<div><strong>Why people are waiting</strong><ul className="mt-1 space-y-1">{report.waiting.slice(0,6).map(w=><li key={w.actorId}>{w.name}: {w.reason}</li>)}</ul></div>}
  <p className="text-parchment-dim">Better tools, practice and baskets or carts make the work shorter. Tired people stop to rest.</p>
  <details><summary className="cursor-pointer">People and estimate</summary><ul className="mt-2 space-y-1">{report.people.map(p=><li key={p.id}>{p.name} · {p.role} · {workloadTime(p.capacitySeconds)} available · fatigue {Math.round(p.fatigue*100)}%{p.carrying?` · carrying ${p.carrying.toFixed(0)}`:''}{p.activeTask?` · ${p.activeTask}`:''}</li>)}</ul><p className="mt-2 text-parchment-dim">{report.estimate}</p></details>
 </div>;
 if(expanded)return<section aria-label="Village workload"><h3>Village workload · {label}</h3>{details}</section>;
 return<details className="hud-panel max-w-full" aria-label="Village workload" onToggle={e=>setOpen(e.currentTarget.open)}><summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3 py-2 text-xs"><Users className="size-3"/><span className={over?'text-blood':'text-bronze-bright'}>Workload {label}</span><Clock3 className="ml-auto size-3"/><span>next {Math.round(report.horizonSeconds/60)} min</span><ChevronDown className="size-3" aria-hidden="true"/></summary>{open&&details}</details>;
}
