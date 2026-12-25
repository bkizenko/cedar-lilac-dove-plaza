import {useEffect,useState} from 'react';
import type {Engine} from '@/game/engine';
import {COMPANY_ORDERS} from '@/game/fighterHands';
import './fighter.css';
/** Walk mode chrome: a crosshair, what it is on, the nearest quest by bearing, the free-cursor state, and the way out. Everything else is the normal HUD. */
export function FirstPersonOverlay({engine}:{engine:Engine}){
 if(engine.fighterView)return <FighterOverlay engine={engine}/>;
 const label=engine.firstPersonLabel;
 return <div aria-hidden={false} style={{position:'fixed',inset:0,pointerEvents:'none',display:'grid',placeItems:'center',zIndex:4}}>
  <span aria-hidden="true" style={{width:10,height:10,borderRadius:'50%',border:'2px solid rgba(255,255,255,.9)',boxShadow:'0 0 0 1px rgba(0,0,0,.55)'}}/>
  {label&&<span role="status" style={{position:'absolute',top:'calc(50% + 24px)',maxWidth:'min(80vw,420px)',padding:'4px 10px',borderRadius:8,background:'rgba(24,20,14,.72)',color:'#f6efe0',fontSize:15,textAlign:'center'}}>{label}</span>}
  {engine.firstPersonQuest&&<span role="status" aria-label="Quest bearing" style={{position:'absolute',top:'max(64px,calc(env(safe-area-inset-top) + 56px))',left:'50%',transform:'translateX(-50%)',maxWidth:'min(86vw,520px)',padding:'3px 10px',borderRadius:8,background:'rgba(24,20,14,.6)',color:'#f6efe0',fontSize:14,textAlign:'center'}}>{engine.firstPersonQuest}</span>}
  {engine.firstPersonCursorFree&&<span role="status" style={{position:'absolute',top:'calc(50% + 56px)',padding:'4px 10px',borderRadius:8,background:'rgba(24,20,14,.8)',color:'#f6efe0',fontSize:15,textAlign:'center'}}>Cursor free: use the panels, then click the view to walk on</span>}
  {engine.firstPersonHeld&&<span style={{position:'absolute',left:16,bottom:'max(16px,env(safe-area-inset-bottom))',padding:'4px 10px',borderRadius:8,background:'rgba(24,20,14,.72)',color:'#f6efe0',fontSize:15}}>{engine.firstPersonHeld}</span>}
  <button type="button" className="hw-btn-wide" style={{position:'absolute',bottom:'max(16px,env(safe-area-inset-bottom))',left:'50%',transform:'translateX(-50%)',pointerEvents:'auto'}} onClick={()=>engine.toggleFirstPerson()}>Walking · F talk/use · ` cursor · Y or Esc return</button>
 </div>;
}

/** Fighting as one of the people: weapon in hand, health and breath, and the company's few orders. Read four times as often as the rest of the interface. */
export function FighterOverlay({engine}:{engine:Engine}){
 const [,tick]=useState(0);
 useEffect(()=>{let id=0,last=0;const frame=(t:number)=>{id=requestAnimationFrame(frame);if(t-last>45){last=t;tick(n=>n+1);}};id=requestAnimationFrame(frame);return()=>cancelAnimationFrame(id);},[]);
 const v=engine.fighterView;if(!v)return null;const swing=v.swing<.45?v.swing/.45:1,blade=v.type==='swordsman'||v.type==='cavalry'||v.type==='warden';
 const hold=(on:(b:boolean)=>void)=>({onPointerDown:()=>on(true),onPointerUp:()=>on(false),onPointerLeave:()=>on(false)});
 return <div className="hw-fighter">
  <i className={'hw-fighter-aim'+(v.mark?' is-on':'')} aria-hidden="true"/>
  {v.hit&&<b className="hw-fighter-hit" role="status">{v.hit}</b>}
  <svg className={'hw-fighter-arm'+(v.guard?' is-guard':'')} viewBox="0 0 300 300" aria-hidden="true" style={{transform:v.far?`translateX(${swing<1?14*(1-swing):0}px)`:blade?`rotate(${-70*Math.sin(Math.PI*(1-swing))}deg)`:`translate(${-60*Math.sin(Math.PI*(1-swing))}px,${-70*Math.sin(Math.PI*(1-swing))}px)`}}>
   {v.far?<><path d="M190 20C120 80 120 220 190 290" fill="none" stroke="#6b4526" strokeWidth="11" strokeLinecap="round"/><path d={v.ready?'M190 20L235 155L190 290':'M190 20L190 290'} fill="none" stroke="#e9dfc6" strokeWidth="2"/>{v.ready&&<path d="M60 155H235" stroke="#caa56a" strokeWidth="5"/>}</>
    :blade?<><path d="M120 40L140 30L232 232L214 240Z" fill="#c8ccd0" stroke="#5a6068" strokeWidth="3"/><path d="M196 250L250 226" stroke="#8a6a35" strokeWidth="13" strokeLinecap="round"/><path d="M224 240L246 290" stroke="#5a3a22" strokeWidth="17" strokeLinecap="round"/></>
    :<><path d="M70 60L290 292" stroke="#7a5230" strokeWidth="13" strokeLinecap="round"/><path d="M28 16L84 50L62 74Z" fill="#c8ccd0" stroke="#5a6068" strokeWidth="3"/></>}
   {v.guard&&!v.far&&<path d="M20 120Q90 80 160 120V220Q90 292 20 220Z" fill="#6f4a2a" stroke="#c49a5a" strokeWidth="8"/>}
  </svg>
  <section className="hw-fighter-self" aria-label="You">
   <b>{v.name}</b>
   <span role="progressbar" aria-label="Health" aria-valuenow={Math.round(v.health*100)} aria-valuemin={0} aria-valuemax={100}><i className="hp" style={{width:100*v.health+'%'}}/></span>
   <span role="progressbar" aria-label="Breath" aria-valuenow={Math.round(v.breath*100)} aria-valuemin={0} aria-valuemax={100}><i className="air" style={{width:100*v.breath+'%'}}/></span>
  </section>
  <div className="hw-fighter-keys" role="group" aria-label="Your arms">
   <button type="button" {...hold(b=>engine.fighterStrike(b))}><kbd>F</kbd>{v.far?'Shoot':'Strike'}</button>
   <button type="button" aria-pressed={v.guard} {...hold(b=>engine.fighterGuard(b))}><kbd>C</kbd>Block</button>
   <button type="button" aria-pressed={v.run} onClick={()=>engine.fighterRun()}><kbd>R</kbd>Run</button>
  </div>
  <div className="hw-fighter-orders" role="group" aria-label={`Company of ${v.company}`}>
   <b>{v.company}</b>{COMPANY_ORDERS.map(([k,n],i)=><button key={k} type="button" aria-pressed={v.order===k} onClick={()=>engine.commandCompany(k)}><kbd>{i+1}</kbd>{n}</button>)}
   <button type="button" onClick={()=>engine.toggleFirstPerson()}><kbd>Y</kbd>Back above</button>
  </div>
  {engine.firstPersonCursorFree&&<p role="status">Click the view to fight on</p>}
 </div>;
}
