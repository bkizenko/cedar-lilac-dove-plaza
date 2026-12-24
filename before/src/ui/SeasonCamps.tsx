import {useRef,useState} from 'react';
import {Tent} from 'lucide-react';
import type {Engine} from '../game/engine';
import {campOffers,campsOf,type CampOffer} from '../game/foragers/camps';
import {wayOf} from '../game/foragers/ways';
import {giftBound} from '../game/foragers/gifts';
import {wildSupply} from '../game/foragers/tending';
import {yearNeed} from '../game/foragers/ways';
import {useLifecycleAction} from './useLifecycleAction';
const WHAT={run:'Fish run',stand:'Ripe plants',drive:'Herd'} as const;
const where=(dx:number,dz:number)=>['east','south-east','south','south-west','west','north-west','north','north-east'][Math.round(((Math.atan2(dz,dx)+Math.PI*2)%(Math.PI*2))/(Math.PI/4))%8];
/** Village › Camp: what the people live on, and the far food they could camp beside this season. */
export function SeasonCamps({engine}:{engine:Engine}){
 const action=useLifecycleAction(engine),[said,setSaid]=useState(''),g=engine.game,look=useRef<{at:number;g:unknown;offers:CampOffer[];supply:number}|null>(null);
 if(!g.state.foragers||g.tribe(0).age>1)return null;
 // the land is read every few seconds, not on every redraw
 if(!look.current||look.current.g!==g.state||Math.abs(g.state.time-look.current.at)>3)look.current={at:g.state.time,g:g.state,offers:campOffers(g,0),supply:wildSupply(g,0)};
 const home=g.campOf(0),{offers,supply}=look.current,out=campsOf(g,0),way=wayOf(g,0),need=yearNeed(g,0),selected=g.selectedUnits().filter(u=>u.team===0).map(u=>u.id),closed=!!g.state.foragers.peoples[0]?.keepsOwn;
 const send=(command:Parameters<Engine['dispatch']>[0])=>void action.run(()=>engine.dispatch(command),reply=>{setSaid(reply.reason);look.current=null;engine.pushHud();});
 const share=(n:number)=>way?Math.round(n/Math.max(1,way.plants+way.fish+way.game+way.field+way.herd)*100):0;
 const bound=g.state.tribes.filter(t=>t.id!==0&&t.id!==3&&t.alive&&giftBound(g,0,t.id));
 return <section className="hw-card" aria-label="Season camps"><div className="hw-card-head"><Tent size={24}/><h3>Season camps</h3></div>
  {way&&way.plants+way.fish+way.game+way.field+way.herd>0&&<p className="hw-sub">Food from plants {share(way.plants)}% · fish {share(way.fish)}% · hunting {share(way.game)}%{way.field>0?` · fields ${share(way.field)}%`:''}{way.herd>0?` · herds ${share(way.herd)}%`:''}</p>}
  <p className={need>supply?'hw-sub t-warn':'hw-sub'}>{need>supply?'More mouths than the wild land here can feed':need*1.35>supply?'The wild land here is nearly full':'The wild land here feeds you'}</p>
  {out.map(c=><div key={c.id} className="hw-card-head"><p>{WHAT[c.kind]} · {c.members.length} {c.members.length===1?'person':'people'} · {c.phase==='going'?'on the way':`${Math.floor(Object.values(c.dried).reduce((a,n)=>a+(n||0),0))} dried`}</p><button type="button" className="hw-ctl-s" disabled={action.busy} onClick={()=>send({kind:'end-season-camp',campId:c.id})}>Come home</button></div>)}
  {offers.map(o=><div key={o.kind+Math.round(o.x)+Math.round(o.z)} className="hw-card-head"><p>{o.species?`Herd of ${o.species}`:WHAT[o.kind]} · {Math.round(o.distance)} m {where(o.x-home.x,o.z-home.z)} · about {Math.round(o.food)} food{o.with.length?` · ${o.with.map(t=>g.tribe(t).name).join(', ')} there`:''}{o.owner!==undefined?` · ${g.tribe(o.owner).name} will mind`:''}{o.reason?` · ${o.reason}`:''}</p>
   <button type="button" className="hw-ctl-s" disabled={action.busy||!!o.reason} title="Chosen people go first" onClick={()=>send({kind:'season-camp',x:o.x,z:o.z,unitIds:selected.slice(0,8)})}>Send {o.people||''}</button></div>)}
  {!offers.length&&!out.length&&<p className="hw-empty">No far food worth a camp now.</p>}
  {bound.length>0&&<p className="hw-sub">Friends in hunger: {bound.map(t=>g.tribe(t.id).name).join(', ')}</p>}
  <label className="hw-sub"><input type="checkbox" checked={!closed} onChange={e=>send({kind:'camp-marriages',open:e.target.checked})}/> Marriages at camp</label>
  {(said||action.error)&&<p role="status" className="hw-feedback">{action.error||said}</p>}
 </section>;
}
