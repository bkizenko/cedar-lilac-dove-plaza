import {useEffect,useRef,useState} from 'react';
import type {Engine} from '@/game/engine';
import {WALK_PANELS} from '@/game/walkMode';
import {COMPANY_ORDERS,FIELD_KEYS} from '@/game/fighterHands';
import type {WalkView} from '@/game/walkMode';
import './fighter.css';
/** Walk mode chrome. As one of the people: WalkOverlay. As a witness without a body: a crosshair, what it is on, and the way out. */
export function FirstPersonOverlay({engine}:{engine:Engine}){
 if(engine.fighterView)return <WalkOverlay engine={engine}/>;
 const label=engine.firstPersonLabel;
 return <div className="hw-fighter">
  <i className="hw-fighter-aim" aria-hidden="true"/>
  {label&&<p className="hw-walk-label" role="status">{label}</p>}
  {engine.firstPersonQuest&&<p className="hw-walk-quest" role="status" aria-label="Quest bearing">{engine.firstPersonQuest}</p>}
  {engine.firstPersonCursorFree&&<p className="hw-walk-free" role="status">Click the view to walk on</p>}
  <button type="button" className="hw-btn-wide hw-fighter-out" onClick={()=>engine.toggleFirstPerson()}><kbd>Esc</kbd>Back</button>
 </div>;
}
const TURN=Math.PI*2,WINDS=['N','NE','E','SE','S','SW','W','NW'];
/** Where a bearing falls on a compass strip that shows a third of the round, -1 to 1, or null when it is behind. yaw 0 looks north, + turns left. */
export function onCompass(yaw:number,bearing:number,half=1.15):number|null{const d=((bearing+yaw+Math.PI)%TURN+TURN)%TURN-Math.PI;return Math.abs(d)>half?null:d/half;}
/** Health, breath, compass, what lies before the eye, and what is in the hand. Few words; everything that moves is moved without React. */
export function WalkOverlay({engine}:{engine:Engine}){
 const [v,setV]=useState<WalkView|null>(engine.fighterView),root=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  let id=0,last='';
  const frame=()=>{
   id=requestAnimationFrame(frame);const w=engine.fighterView,r=root.current;if(!w||!r)return;
   const set=(n:string,x:number)=>r.style.setProperty(n,x.toFixed(3));set('--hp',w.health);set('--air',w.breath);set('--draw',w.drawn);set('--side',w.side);set('--load',w.gun?.loading??0);set('--hurt',Math.max(w.hurt*.8,w.health<.3?.35:0));
   for(const el of r.querySelectorAll<HTMLElement>('.hw-walk-compass [data-to]')){const at=onCompass(w.yaw,+el.dataset.to!);el.style.visibility=at===null?'hidden':'visible';if(at!==null){el.style.left=50+at*50+'%';el.style.opacity=String(1-Math.abs(at)**4);}}
   // two names in one place: the nearer keeps its name, the other only its mark
   {const taken:number[]=[];for(const el of [...r.querySelectorAll<HTMLElement>('.hw-walk-compass b')].filter(e=>e.style.visibility!=='hidden').sort((a,b)=>+a.dataset.far!-+b.dataset.far!)){const x=parseFloat(el.style.left),full=taken.some(q=>Math.abs(q-x)<21);el.classList.toggle('is-tight',full);if(!full)taken.push(x);}}
   // React only hears of what changes the words, the marks or the shapes.
   const sig=[w.name,w.foe&&[w.foe.name,Math.round(w.foe.health*50),w.foe.since<.35,w.foe.down].join(),w.guard,w.shield,w.far,w.mark,w.hit,w.order,w.company,w.seen?.word,w.seen?.can,w.call,w.working,w.task&&Math.round(w.task.at*100)+w.task.word,w.out,w.things.map(t=>t.key+t.on).join(),w.arrows,w.torch,w.gun&&[w.gun.name,w.gun.mag,w.gun.spare,w.gun.loading!==null].join(),w.scope,w.crouch,w.shoulder,w.wheel?.pick,!!w.wheel,w.paused,w.load,w.places.map(p=>p.name+Math.round(Math.atan2(p.x-w.x,-(p.z-w.z))*20)+Math.round(Math.hypot(p.x-w.x,p.z-w.z)/5)).join(),engine.firstPersonCursorFree,engine.mouseWanted].join('|');
   if(sig!==last){last=sig;setV(w);}
  };
  id=requestAnimationFrame(frame);return()=>cancelAnimationFrame(id);
 },[engine]);
 if(!v)return null;
 const word=v.working?'Stop':v.seen?.word;
 return <div className="hw-fighter hw-walk" ref={root}>
  <div className="hw-walk-hurt" aria-hidden="true"/>
  <div className="hw-walk-compass" aria-hidden="true">
   {WINDS.map((n,i)=><span key={n} data-to={i*TURN/8} className={i%2?'is-half':''}>{n}</span>)}
   {v.places.map((p,i)=><b key={i} data-to={Math.atan2(p.x-v.x,-(p.z-v.z))} data-far={Math.hypot(p.x-v.x,p.z-v.z)} className={'is-'+p.kind}><i/>{p.name}<small>{Math.round(Math.hypot(p.x-v.x,p.z-v.z))} m</small></b>)}
  </div>
  <i className={'hw-fighter-aim'+(v.mark?' is-on':'')+(v.crouch?' is-low':'')} aria-hidden="true"/>
  <i className="hw-walk-draw" aria-hidden="true"/>
  {v.foe&&<div className={'hw-walk-foe'+(v.foe.down?' is-down':'')} role="status"><b>{v.foe.name}</b><span><i style={{width:v.foe.health*100+'%'}}/></span></div>}
  {v.foe&&v.foe.since<.35&&<i className={'hw-walk-struck'+(v.foe.down?' is-down':'')} aria-hidden="true"/>}
  {v.hit&&<b className="hw-fighter-hit" role="status">{v.hit}</b>}
  {v.task&&<div role="progressbar" aria-label="Work" aria-valuenow={Math.round(v.task.at*100)} style={{position:'absolute',left:'50%',top:'calc(50% + 74px)',transform:'translateX(-50%)',width:220,textAlign:'center',color:'#fff',fontSize:13,fontWeight:600,textShadow:'0 1px 3px #000'}}><div style={{height:8,borderRadius:4,background:'rgba(20,16,12,.6)',overflow:'hidden',marginBottom:4}}><div style={{height:'100%',width:`${Math.max(2,v.task.at*100)}%`,background:v.task.fire?'#ff9a3c':'#9fd07a',transition:'width .25s linear'}}/></div>{v.task.word}</div>}
  {word&&(v.working||v.seen?.can?<p className="hw-walk-word" role="status"><kbd>E</kbd>{word}{v.call&&<span style={{marginLeft:16}}><kbd>G</kbd>Call for help</span>}</p>:<p className="hw-walk-word is-name">{word}</p>)}
  {(engine.firstPersonCursorFree||engine.mouseWanted)&&<p className="hw-walk-free" role="status">Click to look around</p>}
  {v.paused&&!engine.firstPersonCursorFree&&!engine.mouseWanted&&<p className="hw-walk-free" role="status"><kbd>P</kbd>Paused</p>}
  <section className="hw-walk-self" aria-label={v.name}>
   <b>{v.name}</b>
   <span role="progressbar" aria-label="Health" aria-valuenow={Math.round(v.health*100)} aria-valuemin={0} aria-valuemax={100}><i className="hp"/></span>
   <span role="progressbar" aria-label="Breath" aria-valuenow={Math.round(v.breath*100)} aria-valuemin={0} aria-valuemax={100}><i className="air"/></span>
   {v.load&&<small>Carrying {v.load}</small>}
  </section>
  {v.scope&&<div className="hw-walk-scope" aria-hidden="true"/>}
  {v.gun&&v.type==='tank'&&<div className="hw-walk-gun" role="status"><small>{v.gun.loading===null?'Loaded':'Loading'}</small></div>}
  {v.gun&&v.type!=='tank'&&<div className={'hw-walk-gun'+(v.gun.mag<=v.gun.size*.25?' is-low':'')} role="status" aria-label={`${v.gun.mag} rounds in the gun, ${v.gun.spare} more`}><b>{v.gun.mag}</b><span>/ {v.gun.spare}</span>
   {v.gun.loading!==null?<small>Loading<i/></small>:v.gun.mag+v.gun.spare===0?<small>No ammunition</small>:v.gun.size>1&&v.gun.mag<v.gun.size&&v.gun.spare>0?<small><kbd>R</kbd>Reload</small>:null}</div>}
  <ol className="hw-walk-things" aria-label="In the hand">
   {v.things.map((t,i)=><li key={t.key} className={t.on?'is-on':''}><kbd>{i+1}</kbd>{t.name}{t.key==='arm'&&v.arrows!==null&&<small>{v.arrows}</small>}</li>)}
   {!engine.game.fieldOnly&&<li className={v.torch?'is-on':''}><kbd>T</kbd>Torch</li>}
  </ol>
  {v.leads&&v.company>0&&engine.game.fieldOnly&&<p style={{position:'absolute',left:'50%',bottom:64,transform:'translateX(-50%)',display:'flex',gap:14,margin:0,padding:'8px 14px',borderRadius:10,background:'rgba(20,16,12,.72)',color:'#fff',fontWeight:600,fontSize:14,whiteSpace:'nowrap'}}><span>{v.company} men</span>{COMPANY_ORDERS.map(([k,n])=><span key={k} style={v.order===n||String(v.order)===k?{color:'#f0b54a'}:undefined}><kbd>{FIELD_KEYS[k]}</kbd> {n}</span>)}<span><kbd>Z</kbd> Hold fire</span><span><kbd>V</kbd> Fire!</span></p>}
  {v.leads&&v.company>0&&!v.wheel&&!engine.game.fieldOnly&&<p className="hw-walk-company"><kbd>Q</kbd>{v.company} with you {COMPANY_ORDERS.filter(([k])=>k!=='follow').map(([k,n])=><span key={k} style={{marginLeft:10}}><kbd>{FIELD_KEYS[k]}</kbd>{n}</span>)}</p>}
  {v.wheel&&<div className="hw-walk-wheel" role="group" aria-label={`Orders for ${v.company}`}>
   <b>{v.company}</b>
   {COMPANY_ORDERS.map(([k,n],i)=>{const a=i/COMPANY_ORDERS.length*TURN;return <span key={k} className={v.wheel!.pick===i?'is-on':''} style={{left:50+Math.sin(a)*42+'%',top:50-Math.cos(a)*42+'%'}}><kbd>{i+1}</kbd>{n}</span>;})}
  </div>}
  {!engine.game.fieldOnly&&<p className="hw-walk-pages" style={{position:'absolute',right:18,bottom:62,margin:0,display:'flex',gap:12,color:'#fff',fontWeight:600,fontSize:13,textShadow:'0 1px 3px #000'}}>{WALK_PANELS.map(([k,,n])=><span key={k}><kbd>{k.slice(3)}</kbd> {n}</span>)}</p>}
  <button type="button" className="hw-fighter-out" onClick={()=>engine.toggleFirstPerson()}><kbd>Esc</kbd>Back above</button>
 </div>;
}
