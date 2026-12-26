import {useEffect,useState,type ReactNode} from 'react';
import {Droplet,Hand,MapPin,PawPrint,Shovel,Snowflake,Sprout,Sun,Trash2,Wheat} from 'lucide-react';
import type {Engine} from '@/game/engine';
import type {CropKind} from '@/game/types';
import {cropLine,groundOf,plotsOf,plotWord,seedStory,THIRST,wetness,type Plot} from '@/game/foragers/plots';
import {calendar} from '@/game/settlement';
import {plantsThere} from '@/game/foragers/grounds';
import {cx} from '../hearth/kit';
import './discovery.css';
type Tone='good'|'warn'|'bad'|'off';
/** One sign: a picture, a colour and a word on hover. */
export function Sign({icon,label,tone,tip}:{icon:ReactNode;label:string;tone:Tone;tip?:string}){return <span className={cx('dc-sign','is-'+tone)} role="img" aria-label={`${label}${tip?`. ${tip}`:''}`} title={tip??label}>{icon}<small>{label}</small></span>;}
/** The four seasons, with those it can be eaten in. */
const RIPE:Record<CropKind,number[]>={grain:[1,2],pulses:[1,2],tubers:[1,2]};
function Seasons({now,ripe}:{now:number;ripe:number[]}){return <ol className="dc-seasons" aria-label={`Ripe in ${ripe.map(i=>['spring','summer','autumn','winter'][i]).join(' and ')}`}>{['Spring','Summer','Autumn','Winter'].map((s,i)=><li key={s} className={cx(ripe.includes(i)&&'is-ripe',i===now&&'is-now')} aria-current={i===now?'time':undefined}>{ripe.includes(i)?<Wheat size={16}/>:null}{s}</li>)}</ol>;}
export function PlantCard({engine}:{engine:Engine}){
 const g=engine.game,[said,setSaid]=useState(''),[busy,setBusy]=useState(false),plot=g.selectedPlotId!==null?g.state.foragers?.plots?.find(p=>p.id===g.selectedPlotId):undefined,node=g.selectedResource,kind=plot?.kind??node?.cropCandidate;
 // choosing a place ends with the card it belongs to
 const shown=plot?`p${plot.id}`:node?`n${node.id}`:'';useEffect(()=>()=>{if(engine.sowing)engine.setSowing(null);},[engine,shown]);
 if(!kind||!g.state.foragers)return null;
 const send=(c:Parameters<Engine['dispatch']>[0])=>{if(busy)return;setBusy(true);void engine.dispatch(c,undefined,{notice:false}).then(r=>setSaid(r.reason)).catch(()=>setSaid('That did not reach the village')).finally(()=>{setBusy(false);engine.pushHud();});};
 const own=!plot||plot.team===0,known=!!g.tribe(0).cultivated?.includes(kind),have=Math.floor(g.tribe(0).cropSamples?.[kind]??0),story=own?seedStory(g,kind):`${g.tribe(plot!.team).name} grow this.`,trying=plotsOf(g,0).find(p=>p.kind===kind&&!p.spill&&!p.dead);
 const field=<button type="button" className="hw-primary" onClick={()=>{const p=plot??trying;if(p)engine.focusMinimap(p.x,p.z);engine.setPlacing('farm');}}><Wheat size={24}/>Make a field</button>;
 const look=engine.sowing===kind?engine.sowLook:null;
 return <div className="dc-plant">
  {plot?<PlotSigns engine={engine} p={plot}/>:<Seasons now={calendar(g).phase} ripe={RIPE[kind]}/>}
  {story&&<p className="dc-story">{story}</p>}
  {engine.sowing===kind?<div className="dc-choose" role="status"><b>Click the ground</b>{look&&(look.issue?<Sign icon={<MapPin/>} label={look.issue} tone="bad"/>:<><Sign icon={<Droplet/>} label={look.dry?'Dry':'Moist'} tone={look.dry?'bad':'good'}/><Sign icon={<Shovel/>} label={look.thin?'Thin soil':'Good soil'} tone={look.thin?'warn':'good'}/><Sign icon={<Sun/>} label={look.late?'Late':'In time'} tone={look.late?'warn':'good'}/></>)}<button type="button" className="hw-ctl-s" onClick={()=>engine.setSowing(null)}>Stop</button></div>
  :own&&<div className="hw-actions">
   {known?field:!plot||plot.spill||plot.dead?<><button type="button" className="hw-primary" disabled={busy||have<2} title={have<2?'Bring some home first':undefined} onClick={()=>engine.setSowing(kind)}><Sprout size={24}/>Try it in the ground</button><span className="dc-have" title="Seed at home"><Sprout size={18}/>{have}</span></>:null}
   {node&&!plot&&<button type="button" className="hw-btn-wide" disabled={busy||plantsThere(node)<1} title={plantsThere(node)<1?'Not ripe yet':undefined} onClick={()=>send({kind:'gather-seed',nodeId:node.id})}><Hand size={22}/>{plantsThere(node)<1?'Not ripe':'Gather'}</button>}
   {plot&&!plot.spill&&!known&&<button type="button" className="hw-btn-wide" disabled={busy} onClick={()=>send({kind:'drop-plot',plotId:plot.id})}><Trash2 size={20}/>Give up</button>}
  </div>}
  {said&&<p role="status" className="hw-feedback">{said}</p>}
 </div>;
}
function PlotSigns({engine,p}:{engine:Engine;p:Plot}){
 const g=engine.game,wet=wetness(g,p.x,p.z)>=THIRST[p.kind],soil=groundOf(g,p),eaten=(p.loss.eaten??0)>.08,cold=calendar(g).phase===3,safe=!!p.fence;
 return <>
  <div className="dc-grow"><b>{plotWord(p)}</b><span className="dc-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.max(0,p.grow)*100)} aria-label="Growth"><i style={{width:`${Math.max(p.dug<1?0:3,p.grow*100)}%`}}/></span></div>
  <div className="dc-signs">
   <Sign icon={<Droplet/>} label={wet?'Moist':'Dry'} tone={wet?'good':'bad'}/>
   <Sign icon={<Shovel/>} label={soil>=.4?'Good soil':'Thin soil'} tone={soil>=.4?'good':'warn'}/>
   {!p.spill&&<Sign icon={<Hand/>} label={p.care>.3?'Weeded':'Weeds'} tone={p.care>.3?'good':'warn'}/>}
   <Sign icon={<PawPrint/>} label={safe?'Fenced':eaten?'Nibbled':'Open'} tone={safe?'good':eaten?'bad':'off'}/>
   {cold&&p.kind!=='grain'&&<Sign icon={<Snowflake/>} label="Frost" tone="bad"/>}
  </div>
  {p.by&&!p.dead&&p.team===0&&<p className="dc-story">{p.by} {p.who!==undefined?'is there now':'looks after it'}.</p>}
 </>;
}
/** Seed knowledge at a glance, for the page of ages. */
export const seedKnown=(engine:Engine,kind:CropKind)=>!!cropLine(engine.game,0,kind)?.works;
