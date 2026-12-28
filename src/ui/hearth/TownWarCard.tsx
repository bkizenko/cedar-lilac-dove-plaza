import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Swords,Package,Crown,Flame,Users,Flag,Shield,Handshake,Moon,Ear,X} from 'lucide-react';
import type {Engine} from '../../game/engine';
import type {TownGoal} from '../../game/townGoal';
import type {TownWarModel} from '../../game/townWar';
import {useOwnerReadModels} from '../useOwnerReadModels';
import {useEscapeClose} from './escapeStack';
import './townWar.css';
const QUERY={kind:'town-war'} as const;
export type TownChoice={id:string;label:string;line:string;icon:ReactNode;harsh?:boolean};
export const GOALS:(TownChoice&{id:TownGoal})[]=[
 {id:'raid',label:'Raid',line:'Break open the stores, carry goods home.',icon:<Package size={30}/>},
 {id:'prisoners',label:'Take prisoners',line:'Beat the fighters, bring people back.',icon:<Users size={30}/>},
 {id:'conquer',label:'Conquer',line:'Hold the hall. The town stays whole.',icon:<Crown size={30}/>},
 {id:'burn',label:'Burn down',line:'Torch every house. Nothing is left.',icon:<Flame size={30}/>,harsh:true}];
const SPY:TownChoice={id:'spy',label:'Send a spy',line:'One listens at their hall by night.',icon:<Ear size={30}/>};
const BY_NIGHT:TownChoice[]=[
 {id:'steal',label:'Steal at night',line:'No war. If caught: prison or death.',icon:<Moon size={30}/>},
 {id:'torch',label:'Set one fire',line:'Burn this house by night, no war.',icon:<Flame size={30}/>}];
const OFFER:TownChoice[]=[
 {id:'annex',label:'Annex',line:'The town and its people become yours.',icon:<Crown size={30}/>},
 {id:'puppet',label:'Puppet',line:'Own ruler. Pays tribute, joins your wars.',icon:<Handshake size={30}/>},
 {id:'loot',label:'Pillage',line:'Carry off goods, then go home.',icon:<Package size={30}/>},
 {id:'captives',label:'Take prisoners',line:'Lead its people away.',icon:<Users size={30}/>},
 {id:'raze',label:'Burn',line:'Torch every house. Others will hate you.',icon:<Flame size={30}/>,harsh:true}];
const DEFEAT:TownChoice[]=[
 {id:'fight',label:'Fight on',line:'Stand your ground a while longer.',icon:<Shield size={30}/>},
 {id:'pay',label:'Give them goods',line:'They take what they can carry and leave.',icon:<Package size={30}/>},
 {id:'yield',label:'Lay down arms',line:'The fighting ends. They do as they came to do.',icon:<Flag size={30}/>,harsh:true}];
/** One centred card: a headline, one short line, and the choices. */
export function WarSheet({icon,title,line,choices,onPick,onClose,note,closeLabel='Not now',children}:{children?:ReactNode;icon:ReactNode;title:string;line?:string;choices:readonly TownChoice[];onPick:(id:string)=>void;onClose:()=>void;note?:string;closeLabel?:string}){
 const first=useRef<HTMLButtonElement>(null);useEscapeClose(onClose,true);useEffect(()=>{first.current?.focus();},[title]);
 return <div className="hw-townwar-back" role="presentation"><section className="hw-townwar" role="alertdialog" aria-modal="true" aria-label={title}>
  <button type="button" className="hw-townwar-x" aria-label={closeLabel} title={closeLabel} onClick={onClose}><X size={24}/></button>
  <span className="hw-townwar-icon">{icon}</span><h1>{title}</h1>{line&&<p>{line}</p>}{children}
  {choices.length>0?<div className={'hw-townwar-choices n'+choices.length}>{choices.map((c,i)=><button key={c.id} ref={i===0?first:undefined} type="button" className={c.harsh?'is-harsh':''} onClick={()=>onPick(c.id)}>{c.icon}<b>{c.label}</b><small>{c.line}</small></button>)}</div>
   :<button ref={first} type="button" className="hw-townwar-ok" onClick={onClose}>Continue</button>}
  {note&&<p role="status" className="hw-townwar-note">{note}</p>}
 </section></div>;
}
const NEWS:Record<TownWarModel['news'][number]['kind'],(n:TownWarModel['news'][number])=>[string,string]>={
 taken:n=>[`${n.town}'s town is yours`,'Leave guards there, or it may be lost again.'],burned:n=>[`${n.town}'s hall has fallen`,'Nobody rules there now.'],
 lost:n=>['Your town is lost',`${n.by} holds the hall now.`],lostBurned:()=>['Your hall is destroyed','Your people scatter. Raise a new hall or win back the ground.']};
/** What still stands between the fighters and the town, written over the town itself. */
function SiegeSigns({engine,sieges}:{engine:Engine;sieges:TownWarModel['sieges']}){
 const refs=useRef(new Map<number,HTMLDivElement>());
 useEffect(()=>{let frame=0;const place=()=>{for(const s of sieges){const el=refs.current.get(s.hallId);if(!el)continue;const p=engine.view.project(s.x,s.y,s.z);
   const w=innerWidth,h=innerHeight,on=!p.behind&&p.x>-60&&p.x<w+60&&p.y>-40&&p.y<h+40;el.style.visibility=on?'visible':'hidden';
   if(on)el.style.transform=`translate(${Math.max(130,Math.min(w-130,p.x))}px,${Math.max(200,Math.min(h-190,p.y))}px) translate(-50%,calc(-100% - 40px))`;}
  frame=requestAnimationFrame(place);};frame=requestAnimationFrame(place);return()=>cancelAnimationFrame(frame);},[engine,sieges]);
 return <>{sieges.map(s=><div key={s.hallId} ref={el=>{if(el)refs.current.set(s.hallId,el);else refs.current.delete(s.hallId);}} className={'hw-siege-sign'+(s.ours?' is-ours':'')} role="status"><b>{s.ours?'Your town':s.town}</b><span>{s.text}</span></div>)}</>;
}
export function TownWarCard({engine,blocked}:{engine:Engine;blocked:boolean}){
 const war=useOwnerReadModels(engine,[QUERY])(QUERY).model?.war,[later,setLater]=useState<ReadonlySet<string>>(new Set()),[note,setNote]=useState('');
 const born=useRef(engine.game.state.time),ask=engine.townAttack,put=(k:string)=>setLater(s=>new Set([...s,k]));
 const send=(c:Parameters<Engine['dispatch']>[0],done:()=>void)=>{setNote('');void engine.dispatch(c).then(r=>{if(r.accepted)done();else setNote(r.reason);engine.pushHud();}).catch(e=>setNote(String(e)));};
 const news=war?.news.filter(n=>n.at>=born.current&&!later.has(`n${n.id}:${n.at}`)).at(-1),offer=war?.offers.find(o=>!later.has('o'+o.frontId)),beaten=war?.beaten&&!later.has('b'+war.beaten.frontId+':'+Math.floor(engine.game.state.time/90))?war.beaten:undefined;
 let card:ReactNode=null;
 if(!blocked){
  if(news){const [title,line]=NEWS[news.kind](news),mine=news.kind==='taken'||news.kind==='burned';card=<WarSheet icon={mine?<Crown size={54}/>:<Flag size={54}/>} title={title} line={line} choices={[]} closeLabel="Continue" onClose={()=>put(`n${news.id}:${news.at}`)} onPick={()=>{}}/>;}
  else if(beaten)card=<WarSheet icon={<Flag size={54}/>} title="Your town is beaten" line={`${beaten.by} holds the ground. ${beaten.why}.`} choices={DEFEAT} note={note} onClose={()=>put('b'+beaten.frontId+':'+Math.floor(engine.game.state.time/90))} onPick={id=>send({kind:'answer-defeat',frontId:beaten.frontId,answer:id as 'yield'|'pay'|'fight'},()=>{})}/>;
  else if(offer)card=<WarSheet icon={<Flag size={54}/>} title={`${offer.town} surrenders`} line={`${offer.why[0].toUpperCase()}${offer.why.slice(1)}. Keep your fighters there.`} choices={OFFER} note={note} onClose={()=>put('o'+offer.frontId)}
   onPick={id=>send(id==='annex'?{kind:'accept-conquest',frontId:offer.frontId,choice:'annex',people:'integrate'}:{kind:'accept-capitulation',frontId:offer.frontId,outcome:id as 'puppet'|'captives'|'loot'|'raze'},()=>put('o'+offer.frontId))}/>;
  else if(ask)card=<WarSheet icon={<Swords size={54}/>} title={ask.town} line={`${ask.all.length} ${ask.all.length===1?'person':'people'}, at the ${ask.house.name}. What should they do?${ask.heard?` Our spy: ${ask.heard}`:''}`} choices={[...(ask.unitIds.length&&ask.hallId>=0?GOALS.map(c=>c.id==='raid'&&ask.pays!==undefined?{...c,line:ask.pays?'They would sooner pay than fight.':'They would fight. Bring more.'}:c):[]),...(ask.hallId>=0?[SPY]:[]),...(ask.house.rob?[BY_NIGHT[0]]:[]),...(ask.house.burn?[BY_NIGHT[1]]:[])]} note={note} closeLabel="Leave them alone" onClose={()=>engine.closeTownAttack()}
   onPick={id=>id==='steal'||id==='torch'||id==='spy'?send({kind:'night-raid',unitIds:ask.all,buildingId:id==='spy'?ask.hallId:ask.house.id,deed:id==='torch'?'burn':id==='spy'?'spy':'steal'},()=>engine.closeTownAttack()):send({kind:'attack-town',unitIds:ask.unitIds,hallId:ask.hallId,goal:id as TownGoal},()=>engine.closeTownAttack())}/>;
 }
 return <>{!blocked&&!card&&!!war?.sieges.length&&<SiegeSigns engine={engine} sieges={war.sieges}/>}{card}</>;
}
