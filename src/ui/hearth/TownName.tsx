import {useEffect,useRef,useState} from 'react';
import {Check,Dices,PenLine,X} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {NAME_RULES,nameIssue} from '@/game/naming/names';
import {rollTownName} from '@/game/naming/society';
import './townName.css';

/** One name the player may change: click it, type or roll, Enter keeps it and Esc leaves it. */
function EditableName({name,label,title,onRoll,onSave}:{name:string;label:string;title?:string;onRoll:()=>string;onSave:(n:string)=>Promise<string|null>}){
 const [text,setText]=useState<string|null>(null),[problem,setProblem]=useState(''),input=useRef<HTMLInputElement>(null),open=text!==null;
 useEffect(()=>{if(open)input.current?.select();},[open]);
 if(text===null)return <button type="button" className="hw-name" aria-label={`${name}. ${label}`} title={title??label} onClick={()=>{setProblem('');setText(name);}}><span>{name}</span><PenLine size={18} aria-hidden/></button>;
 const close=()=>setText(null),save=async()=>{const p=nameIssue(text)??await onSave(text);if(p)setProblem(p);else close();};
 return <form className="hw-name-edit" onSubmit={e=>{e.preventDefault();void save();}} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();}}}>
  <input ref={input} aria-label={label} maxLength={NAME_RULES.max} value={text} onChange={e=>{setText(e.target.value);setProblem('');}}/>
  <button type="button" aria-label="Roll a name" title="Roll a name" onClick={()=>setText(onRoll())}><Dices size={22} aria-hidden/></button>
  <button type="submit" aria-label="Keep this name" title="Keep"><Check size={22} aria-hidden/></button>
  <button type="button" aria-label="Leave the name" title="Leave" onClick={close}><X size={22} aria-hidden/></button>
  {problem&&<small role="status">{problem}</small>}
 </form>;
}
/** Title of the town card: the town's name and, under it, whose town it is. Both can be renamed in place. */
export function TownName({engine,hall,name}:{engine:Engine;hall:number;name:string}){
 const g=engine.game,town=g.state.communities?.find(c=>c.hall===hall),people=g.tribe(0).name,dice=useRef(0);
 const roll=()=>rollTownName(g,++dice.current*7919+Math.floor(performance.now()));
 const send=async(command:{kind:'rename-town';hall:number;name:string}|{kind:'rename-people';name:string})=>{const r=await engine.dispatch(command,undefined,{notice:false});engine.pushHud();return r.accepted?null:r.reason??'Not changed';};
 return <><h2>{town?<EditableName key={'t'+hall} name={name} label="Rename town" title={town.why?`“${town.why}” · rename`:undefined} onRoll={roll} onSave={n=>send({kind:'rename-town',hall,name:n})}/>:name}</h2>
  <div className="hw-name-of"><EditableName key="people" name={people} label="Rename your people" onRoll={roll} onSave={n=>send({kind:'rename-people',name:n})}/></div></>;
}
