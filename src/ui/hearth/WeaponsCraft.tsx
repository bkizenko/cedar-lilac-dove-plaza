import {useRef,useState} from 'react';
import type {Engine} from '../../game/engine';
import type {Game} from '../../game/sim';
import {BUILDINGS} from '../../game/constants';
import {WEAPONS,weaponBenchFactor} from '../../game/warfare';
import {craftingBenches,craftingQueue} from '../../game/crafting';
import {HUNTING_WEAPONS} from '../../game/hunting';
import {equipmentAt} from '../../game/equipmentOrders';

const kinds=['spear','bow','arrows','shield'] as const;
type Kind=typeof kinds[number];

/** One row per weapon. Cancel at the original bench even if a faster one
 * has opened in the meantime. */
export function weaponRows(g:Game){
 const sites=g.state.buildings.filter(b=>b.hp>0&&b.team===0&&['workshop','townhall','barracks','hearth'].includes(b.type));
 const orders=g.state.equipmentOrders??[];
 const benches=sites.filter(b=>g.finished(b)&&equipmentAt(g,b).some(r=>r.kind==='spear')).map(b=>{
  const load=craftingQueue(g,b).length+orders.filter(o=>o.site===b.id).length;
  return {b,score:(1+Math.floor(load/craftingBenches(b)))*weaponBenchFactor('spear',b.type)};
 }).sort((a,b)=>a.score-b.score||a.b.id-b.b.id);
 const site=benches[0]?.b,unfinished=sites.find(b=>!g.finished(b)),t=g.tribe(0);
 const rows=kinds.map(kind=>{
  const waiting=orders.filter(o=>o.kind===kind&&benches.some(({b})=>b.id===o.site)),order=waiting[0];
  const work=g.state.units.filter(u=>u.hp>0&&u.team===0&&u.weaponWork?.kind===kind);
  const maker=work.find(u=>!u.weaponWork?.paused)?.weaponWork;
  const item=WEAPONS[kind],bag=t.items??{},stock=kind==='spear'?t.spears:kind==='bow'?t.bows:kind==='arrows'?Math.floor(bag.arrows??0):(bag.hideShield??0)+(bag.woodShield??0)+(bag.bronzeShield??0);
  const bench=order?benches.find(({b})=>b.id===order.site)?.b:site;
  const command=bench?{kind:'equipment-order' as const,item:kind,workplaceId:bench.id,cancel:!!order}:null;
  const seconds=bench?item.seconds*weaponBenchFactor(kind,bench.type):0;
  const status=[maker?`${work.length} in progress · ${Math.floor(maker.progress*100/maker.duration)}%`:work.length?'Work paused':'',
   waiting.length?`${waiting.length} queued`:'',order?.reason].filter(Boolean).join(' · ');
  return{kind,item,stock,command,seconds,status,bench};
 });
 return{site,unfinished,rows};
}
function WeaponMark({kind}:{kind:Kind}){
 return <svg aria-hidden="true" viewBox="0 0 60 60" width="50" height="50" fill="none" strokeLinecap="round" strokeLinejoin="round">
  {kind==='shield'?<>
   <circle cx="30" cy="30" r="22" fill="#9a6a3c" stroke="#e1af72" strokeWidth="3"/><path d="M30 9V51M19 12V48M41 12V48" stroke="#734220" strokeWidth="2"/><circle cx="30" cy="30" r="6" fill="#d8d3c0" stroke="#4c4435" strokeWidth="1.5"/>
  </>:kind==='arrows'?<>
   {[0,12,24].map(d=><g key={d}><path d={`M${8+d} 50L${26+d} 12`} stroke="#e1af72" strokeWidth="2.6"/><path d={`M${23+d} 14L${29+d} 6L${30+d} 16Z`} fill="#e2dfc7" stroke="#4c4435"/><path d={`M${6+d} 47L${11+d} 44M${8+d} 52L${13+d} 49`} stroke="#ece0ca" strokeWidth="2"/></g>)}
  </>:kind==='bow'?<>
   <path d="M10 8L50 51" stroke="#d2c49f" strokeWidth="1.4"/>
   <path d="M10 8Q24 5 40 20T50 51" stroke="#734220" strokeWidth="6"/>
   <path d="M10 7Q24 4 40 19T50 50" stroke="#e6ad64" strokeWidth="2.6"/>
   <path d="M35 15L44 24" stroke="#9a6949" strokeWidth="5"/>
   <path d="M8 52L50 10M41 12L51 9L48 19Z" stroke="#efd498" strokeWidth="2"/>
   <path d="M11 43L11 49L17 49M15 39L15 45L21 45" stroke="#ece0ca" strokeWidth="2"/>
  </>:<>
   <path d="M7 53L42 18" stroke="#8e5c32" strokeWidth="5"/>
   <path d="M6 52L41 17" stroke="#e1af72" strokeWidth="2"/>
   <path d="M37 18L42 10L55 5L50 18L42 23Z" stroke="#4c4435" strokeWidth="1.5" fill="#9fa196"/>
   <path d="M37 18L42 10L55 5L39 21Z" fill="#e2dfc7"/>
   <path d="M36 19L41 24M34 21L39 26M32 23L37 28" stroke="#d5bd8d" strokeWidth="1.5"/>
  </>}
 </svg>;
}
export function WeaponsCraft({engine,onChooseSite}:{engine:Engine;onChooseSite:()=>void}){
 const busy=useRef(false),[pending,setPending]=useState(false),[message,say]=useState('');
 const g=engine.game,epoch=engine.dispatchEpoch,{site,unfinished,rows}=weaponRows(g);
 const current=()=>!engine.disposed&&epoch===engine.dispatchEpoch;
 const disabled=pending||!!g.state.ended;
 async function send(kind:Kind,cancel:boolean){
  if(!current()||busy.current||disabled)return;
  const command=weaponRows(engine.game).rows.find(r=>r.kind===kind)?.command;
  if(!command||command.cancel!==cancel){say('The order changed. Check its progress below.');return;}
  busy.current=true;setPending(true);
  try{
   const result=await engine.dispatch(command);
   if(current()&&result.epoch===epoch){say(result.accepted?WEAPONS[kind].name+(cancel?' order cancelled.':' queued.'):result.reason);engine.pushHud();}
  }catch{if(current())say('Could not update this order.');}
  finally{busy.current=false;setPending(false);}
 }
 function showSite(){
  if(!current()||disabled)return;
  onChooseSite();
  if(unfinished)engine.focusMinimap(unfinished.x,unfinished.z);
  else engine.setPlacing('hearth');
  engine.pushHud();
 }
 return <section aria-label="Weapon crafting" className="hw-household" style={{gridTemplateColumns:'1fr'}}>
  <article className="hw-household-detail">
   <header><h3>Hunting &amp; defence</h3><small>Arm adults from village stores.</small></header>
   {rows.map(({kind,item,stock,status,bench,seconds,command})=><div className="hw-household-actions" key={kind}>
    <WeaponMark kind={kind}/>
    <div style={{flex:'1 1 155px'}}><strong>{item.name}</strong> · {stock} in store
     <small>{({spear:'Close defence against riders',bow:'Comes with a dozen arrows. Hunts from '+HUNTING_WEAPONS.bow.range+' m away',arrows:'For bowmen and towers. Fallen ones are gathered up',shield:'Stops arrows and blows from the front. A hide saves half the wood'} as const)[kind]}</small>
    </div>
    <div style={{flex:'1 1 155px'}}>{item.wood} logs · {item.stone} stone
     {bench&&<small>{BUILDINGS[bench.type].name} · {seconds}s</small>}
     {status&&<small>{status}</small>}
    </div>
    {command&&<button type="button" className={command.cancel?'':'is-primary'} disabled={disabled} onClick={()=>send(kind,command.cancel)}>
     {command.cancel?'Cancel':'Queue'} {kind}
    </button>}
   </div>)}
   {!site&&<div className="hw-household-actions">
    <button type="button" className="is-primary" disabled={disabled} onClick={showSite}>
     {unfinished?'Show unfinished '+BUILDINGS[unfinished.type].name.toLowerCase():'Place cooking hearth'}
    </button>
    <small>{unfinished?'Finish this workplace to make weapons.':BUILDINGS.hearth.wood+' logs · '+BUILDINGS.hearth.stone+' stone · Makes both weapons'}</small>
   </div>}
   {message&&<small role="status">{message}</small>}
  </article>
 </section>;
}
