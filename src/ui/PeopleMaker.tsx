import {useEffect,useMemo,useState,type CSSProperties} from 'react';
import {Dices} from 'lucide-react';
import {EMBLEM_IDS} from '../scene/civSkin';
import {PEOPLES,peopleById} from '../game/peoples';
import {ownSkin,type OwnPeople,type SkinRequest} from '../game/skinState';
import {SWATCHES} from '../game/naming/colours';
import {flagOf} from '../game/naming/society';
import {NAME_RULES,nameIssue,tidyName} from '../game/naming/names';
import {rollName} from '../game/naming/toponyms';
import {playerPeopleName,playerSkin} from '../game/naming/player';
import {Emblem,SocietyFlag} from './SocietyFlag';

/** Emblems that read as a shape in one ink; three of the full set come out as a plain disc or square. */
const EMBLEMS=EMBLEM_IDS().filter(id=>!['glyphMask','crescentStar','knotRing'].includes(id));
/** The start screen and the New world form draw on the visitor's side only, never in the simulation. */
export const drawSeed=()=>Math.floor(Math.random()*2**31);
export const randomPeople=():SkinRequest=>({mode:'random',roll:drawSeed()});
/** Start a made people from whatever was on show, so the first look is already a whole one. */
export function ownFrom(value:SkinRequest):OwnPeople{
 const skin=playerSkin(value),base=peopleById(skin?.preset??skin?.grammar??'')?.id??PEOPLES[0].id,look=skin?.palette??playerSkin({mode:'preset',skinId:'civ:'+base})!.palette!;
 return {mode:'own',base,name:playerPeopleName(value)??rollName(base,drawSeed()),primary:look.cloth.hex,secondary:look.accent.hex,emblem:skin?.banner.emblem??EMBLEM_IDS()[0]};
}
export function PeopleFlag({value,size}:{value:SkinRequest;size:number}){
 const flag=useMemo(()=>{const s=playerSkin(value);return s?flagOf(s):undefined;},[value]);
 return flag?<SocietyFlag identity={flag} size={size} label="Your flag"/>:null;
}
export function RandomPeople({value,onChange}:{value:SkinRequest;onChange:(r:SkinRequest)=>void}){
 return <div className="pm-random"><PeopleFlag value={value} size={96}/><b>{playerPeopleName(value)}</b>
  <button type="button" className="pm-dice" onClick={()=>onChange(randomPeople())}><Dices size={24} aria-hidden/>Roll</button></div>;
}
function Colours({label,value,onPick}:{label:string;value:string;onPick:(hex:string)=>void}){
 const known=SWATCHES.some(s=>s.hex===value);
 return <div className="pm-row" role="group" aria-label={label}><span>{label}</span><div className="pm-swatches">
  {SWATCHES.map(s=><button key={s.hex} type="button" title={s.name} aria-label={s.name} aria-pressed={s.hex===value} style={{background:s.hex}} onClick={()=>onPick(s.hex)}/>)}
  <label className={known?'pm-any':'pm-any is-on'} title="Any colour" style={known?undefined:{background:value} as CSSProperties}><input type="color" aria-label={label+', any colour'} value={value} onChange={e=>onPick(e.target.value)}/></label>
 </div></div>;
}
export function OwnPeopleForm({value,onChange}:{value:OwnPeople;onChange:(r:SkinRequest)=>void}){
 const [text,setText]=useState(value.name),issue=nameIssue(text),flag=flagOf(ownSkin(value));
 useEffect(()=>{setText(t=>tidyName(t)===value.name?t:value.name);},[value.name]);
 const set=(o:Partial<OwnPeople>)=>onChange({...value,...o});
 const type=(t:string)=>{setText(t);if(!nameIssue(t))set({name:tidyName(t)});};
 return <div className="pm-own">
  <div className="pm-head">{flag&&<SocietyFlag identity={flag} size={72} label="Your flag"/>}
   <div className="pm-name"><label>Name<input aria-label="Name of your people" maxLength={NAME_RULES.max} value={text} aria-invalid={!!issue} onChange={e=>type(e.target.value)}/></label>
    <button type="button" className="pm-dice" aria-label="Roll a name" title="Roll a name" onClick={()=>{const n=rollName(value.base,drawSeed());setText(n);set({name:n});}}><Dices size={24} aria-hidden/></button>
    {issue&&<small role="status">{issue}</small>}</div></div>
  <Colours label="Main colour" value={value.primary} onPick={primary=>set({primary})}/>
  <Colours label="Second colour" value={value.secondary} onPick={secondary=>set({secondary})}/>
  <div className="pm-row" role="group" aria-label="Emblem"><span>Emblem</span><div className="pm-emblems">{EMBLEMS.map(id=><button key={id} type="button" aria-label={id.replace(/([A-Z])/g,' $1').toLowerCase()} aria-pressed={id===value.emblem} onClick={()=>set({emblem:id})}><svg viewBox="0 0 1 1" width="28" height="28" aria-hidden="true"><Emblem id={id} ink="currentColor"/></svg></button>)}</div></div>
  <label className="pm-row"><span>Buildings and speech</span><select aria-label="Buildings and speech" value={value.base} onChange={e=>set({base:e.target.value})}>{PEOPLES.map(p=><option key={p.id} value={p.id}>{p.name} · {p.line.split('; ')[1]}</option>)}</select></label>
 </div>;
}
