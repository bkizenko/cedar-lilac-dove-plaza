import {useCallback,useEffect,useRef,useState} from 'react';
import type {Engine} from '../game/engine';
import type {BldType,HudSnapshot} from '../game/types';
import {AGES} from '../game/constants';
import {PEOPLES} from '../game/peoples';
import {applyLook,buildGround,describeBuild,finishAll,GROUNDS,readSettings,settingsQuery,stock,type BuildSettings} from '../game/buildSandbox';
import {BuildTray,PlacementCard,SelectionCard} from './hearth/parts';
import {PlacementUndoChip} from './PlacementUndoChip';
import {WallShapeControls} from './WallShapeControls';
import {RoadCard} from './RoadControls';
import {RotateButtons} from './hearth/RotateButtons';
import {SizeTierButtons} from './hearth/SizeTierButtons';
import {GateRotationControl} from './GateRotationControl';
import {PlacementForces} from './forces/PlacementForces';
import './hearth/hearth.css';
import './hearth/glance.css';
import './hearth/palette.css';
import './hearth/docks.css';
import './BuildSandbox.css';

const TOOLS:{type:BldType;label:string}[]=[{type:'palisade',label:'Palisade'},{type:'stonewall',label:'Stone wall'},{type:'gate',label:'Gate'},{type:'farm',label:'Field'},{type:'bridge',label:'Bridge'},{type:'house',label:'House'}];
const word=(s:string)=>s[0].toUpperCase()+s.slice(1);
/** A small piece of ground to try building on: the real engine, view, placing bar and building card; no village life and no saves. */
export default function BuildSandbox(){
 const canvas=useRef<HTMLCanvasElement>(null),[engine,setEngine]=useState<Engine|null>(null),[hud,setHud]=useState<HudSnapshot|null>(null),[round,setRound]=useState(0),[error,setError]=useState('');
 const [set,setSet]=useState(()=>readSettings(window.location.search)),live=useRef(set),[atOnce,setAtOnce]=useState(false),[tray,setTray]=useState(''),[copy,setCopy]=useState<string|null>(null);
 useEffect(()=>{
  let gone=false,made:Engine|null=null,timer=0;
  void (async()=>{
   try{
    const {Engine}=await import('../game/engine');await new Promise(r=>setTimeout(r,0));
    if(gone||!canvas.current)return;
    const e=made=new Engine(canvas.current,s=>{if(!gone)setHud(s);});
    e.beginSandbox(buildGround(live.current));e.view.dist=70;e.view.pitch=.85;setEngine(e);
    timer=window.setInterval(()=>stock(e.game,live.current),2000);
   }catch(x){console.error(x);if(!gone)setError('The ground could not be made. Reload the page to try again.');}
  })();
  return()=>{gone=true;clearInterval(timer);setEngine(null);setHud(null);void made?.dispose();};
 },[round]);
 useEffect(()=>{if(!engine||!atOnce)return;const t=setInterval(()=>{if(finishAll(engine.game))engine.pushHud();},700);return()=>clearInterval(t);},[engine,atOnce]);
 const change=(part:Partial<BuildSettings>)=>{
  const next={...live.current,...part};live.current=next;setSet(next);window.history.replaceState(null,'',window.location.pathname+settingsQuery(next));
  if(part.ground||!engine)setRound(n=>n+1);else{applyLook(engine.game,next);if(part.goods)stock(engine.game,next,true);engine.view.rebuild(engine.game);engine.pushHud();}
 };
 const say=useCallback((text:string)=>{if(engine){engine.game.banner(text,3);engine.pushHud();}},[engine]);
 const share=async()=>{
  if(!engine)return;const v=engine.view,text=describeBuild(engine.game,live.current,window.location.origin+window.location.pathname,{x:v.look.x,z:v.look.z,dist:v.dist,yaw:v.yaw,pitch:v.pitch});
  setCopy(text);try{await navigator.clipboard.writeText(text);say('Settings copied. Paste them in a message.');}catch{/* the text is on the page to copy by hand */}
 };
 const pick=(k:keyof BuildSettings,label:string,options:{value:string;label:string}[])=><label>{label}<select aria-label={label} value={String(set[k])} disabled={!engine} onChange={e=>change({[k]:k==='age'?Number(e.target.value):e.target.value} as Partial<BuildSettings>)}>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
 const placing=!!hud?.placing||!!engine?.roadMode;
 return <div id="game-root" className="hw-build">
  <canvas key={round} ref={canvas} tabIndex={0} aria-label="Ground to build on, with a few houses" style={{cursor:placing?'crosshair':'default'}}/>
  <div className="hw" data-hw="hearth">
   <nav className="hw-build-tools" aria-label="Drawing tools">
    <h1>Build sandbox</h1>
    {TOOLS.map(t=><button key={t.type} type="button" className="hw-btn-wide" aria-pressed={hud?.placing===t.type} disabled={!engine} onClick={()=>{setTray('');engine?.setPlacing(hud?.placing===t.type?null:t.type);}}>{t.label}</button>)}
    <button type="button" className="hw-btn-wide" aria-pressed={!!engine?.roadMode} disabled={!engine} onClick={()=>{setTray('');engine?.setRoadMode(!engine.roadMode);}}>Road</button>
    <button type="button" className="hw-btn-wide" aria-pressed={!!tray} disabled={!engine} onClick={()=>{engine?.setPlacing(null);setTray(t=>t?'':'Village');}}>All buildings</button>
   </nav>
   <aside className="hw-build-set" aria-label="Settings">
    {pick('ground','Ground',GROUNDS.map(v=>({value:v,label:word(v)})))}
    {pick('age','Age',AGES.map((a,i)=>({value:String(i),label:a})))}
    {pick('people','People',PEOPLES.map(p=>({value:p.id,label:p.name})))}
    {pick('houses','Houses',[{value:'timber',label:'Timber'},{value:'stone',label:'Stone'}])}
    {pick('goods','Goods',[{value:'plenty',label:'Plenty'},{value:'little',label:'Little'}])}
    <label className="hw-build-check"><input type="checkbox" checked={atOnce} onChange={e=>setAtOnce(e.target.checked)}/>Build at once</label>
    <button type="button" className="hw-btn-wide" disabled={!engine} onClick={()=>void share()}>Copy settings</button>
    <button type="button" className="hw-btn-wide" disabled={!engine} onClick={()=>setRound(n=>n+1)}>Reset</button>
   </aside>
   {(error||hud?.banner||!engine)&&<p className="hw-build-say" role="status">{error||hud?.banner||'Preparing the ground…'}</p>}
   {copy!==null&&<div className="hw-build-copy" role="dialog" aria-label="Copy settings"><textarea readOnly value={copy} rows={8} onFocus={e=>e.target.select()} autoFocus/><button type="button" className="hw-btn-wide" onClick={()=>setCopy(null)}>Close</button></div>}
   <div className="hw-bottom">
    {hud?.placing?<PlacementCard hud={hud} engine={engine} extra={engine&&<><WallShapeControls engine={engine}/>
      {hud.placing==='gate'&&<GateRotationControl facing={engine.gateFacing} onChange={f=>engine.setGateFacing(f)}/>}
      {engine.canRotateAnyPlacement()&&<RotateButtons engine={engine} gate={hud.placing==='gate'}/>}<SizeTierButtons engine={engine}/><PlacementForces engine={engine} type={hud.placing}/></>}/>
     :engine?.roadMode?<RoadCard engine={engine}/>
     :hud&&tray&&<BuildTray hud={hud} engine={engine} tab={tray} setTab={setTray} onPick={()=>setTray('')} onClose={()=>setTray('')}/>}
    <div className="hw-status"><PlacementUndoChip engine={engine} docked/></div>
    {hud&&!placing&&!tray&&<SelectionCard hud={hud} engine={engine} onOffer={()=>{}}/>}
   </div>
  </div>
 </div>;
}
