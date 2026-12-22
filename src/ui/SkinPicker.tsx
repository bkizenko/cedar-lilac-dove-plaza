import {useMemo,useRef,useState,type KeyboardEvent} from 'react';
import {Dices,Home,Palette,Shuffle} from 'lucide-react';
import {isApprovedSkin,isCivId,listSkins,presetSkin,skinChips,type CivSkin} from '../scene/civSkin';
import {CIVS} from '../scene/civStyles';
import {emblemSvgFor} from '../scene/civPeople';
import type {SkinRequest} from '../game/skinState';
import {PEOPLES,peopleBySkinId} from '../game/peoples';
import './skinPicker.css';

const MODES:{mode:SkinRequest['mode'];label:string;Icon:typeof Palette}[]=[
 {mode:'preset',label:'Preset',Icon:Palette},{mode:'remix',label:'Remix',Icon:Shuffle},
 {mode:'random',label:'Random',Icon:Dices},{mode:'neutral',label:'Plain',Icon:Home},
];

/** One native lazy image for the selection. A custom colourway cannot use its
 * parent render faithfully. Give it a labelled material palette instead. */
export function SkinPreview({skin}:{skin:CivSkin}){
 const [failed,setFailed]=useState(false);
 const id=skin.grammar;
 if(id&&skin.id==='civ:'+id&&!failed){
  const base=import.meta.env?.BASE_URL??'/';
  return <img className="skin-preview" width="480" height="320" loading="lazy" decoding="async" draggable={false}
   src={base+'peoples/'+id+'.png'} alt={skin.name+' hall and home in a developed settlement'}
   onError={()=>setFailed(true)}/>;
 }
 return <div className="skin-palette" aria-label={skin.name+' materials'} role="group">
  {skinChips(skin).map((hex,i)=><span key={i}><i style={{background:hex}}/>{['Wall','Roof','Accent','Cloth'][i]}</span>)}
 </div>;
}

export function SkinBanner({skin}:{skin:CivSkin}){
 const svg=useMemo(()=>emblemSvgFor(skin,28),[skin]);
 return <span className="skin-banner" dangerouslySetInnerHTML={{__html:svg}} aria-hidden="true"/>;
}

/** Each group takes a single Tab stop. Read the actual wrapped grid for vertical
 * travel, so a narrow options pane and the wider start screen behave alike. */
function moveChoice(e:KeyboardEvent<HTMLDivElement>){
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
 const items=Array.from(e.currentTarget.querySelectorAll('button'));
 const index=items.findIndex(b=>b===e.target);
 if(index<0)return;
 e.preventDefault();e.stopPropagation();
 const columns=items.findIndex(b=>b.offsetTop!==items[0].offsetTop);
 const stride=columns>0?columns:1;
 const delta=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:e.key==='ArrowUp'?-stride:stride;
 const next=e.key==='Home'?0:e.key==='End'?items.length-1:(index+delta+items.length)%items.length;
 items[next].focus();
 items[next].click();
}

export function SkinPicker({value,onChange}:{value:SkinRequest;onChange:(r:SkinRequest)=>void}){
 const gallery=useRef<HTMLDivElement>(null);
 // Only move the outer pane on an explicit choice. Keep keyboard focus in the list.
 const reveal=()=>gallery.current?.scrollIntoView({block:'nearest',inline:'nearest'});
 const skins=useMemo(()=>{
  const rank=(id:string)=>{const i=PEOPLES.findIndex(p=>p.skinId===id);return i<0?PEOPLES.length:i;};
  return listSkins().filter(s=>s.mode==='preset').sort((a,b)=>rank(a.id)-rank(b.id));
 },[]);
 const remix=value.mode==='remix';
 // With no chosen remix base the simulation draws one from the world seed.
 const shown=value.mode==='preset'?skins.find(s=>s.id===value.skinId):
  remix&&isCivId(value.preset)?presetSkin(value.preset):null;
 const people=value.mode==='preset'?peopleBySkinId(value.skinId):undefined;
 const line=value.mode==='preset'?[shown?.name??'Village',people?.line].filter(Boolean).join(' · '):
  remix?shown?'Kin of '+shown.name:'A new branch of a random people':value.mode==='random'?'A generated people':'Plain village';
 const choices=remix?skins.filter(s=>isApprovedSkin(s.id)):skins;
 const active=choices.findIndex(s=>s.id===shown?.id);
 const modeChange=(mode:SkinRequest['mode'])=>{
  if(mode===value.mode)return;
  if(mode==='preset')onChange({mode,skinId:shown?.id??'civ:aureline'});
  else onChange({mode});
 };
 return (
  <details className="skin-pick" onToggle={e=>{if(e.currentTarget.open)reveal();}}>
   <summary><b>Your people</b> <span>{line}</span></summary>
   <div className="skin-modes" role="radiogroup" aria-label="Village look mode" onKeyDown={moveChoice}>
    {MODES.map(({mode,label,Icon})=>(
     <button key={mode} type="button" role="radio" aria-checked={value.mode===mode} tabIndex={value.mode===mode?0:-1}
      className={value.mode===mode?'is-on':''} onClick={()=>modeChange(mode)}>
      <Icon size={18} aria-hidden/><span>{label}</span>
     </button>
    ))}
   </div>
   {(value.mode==='preset'||remix)?<>
    <div className="skin-gallery" ref={gallery}>
     <div className="skin-chips" role="listbox" aria-label={remix?'Base civ to remix':'Preset skin'} onKeyDown={moveChoice}>
      {choices.map((s,i)=>
       <button key={s.id} type="button" role="option" aria-selected={i===active} tabIndex={i===Math.max(0,active)?0:-1}
        className={i===active?'is-on':''} title={s.name}
        onClick={()=>{onChange(remix?{mode:'remix',preset:s.preset}:{mode:'preset',skinId:s.id});reveal();}}>
        <span className="skin-dots" aria-hidden>{skinChips(s).map((h,j)=><i key={j} style={{background:h}}/>)}</span>
        <b>{s.name}</b>
       </button>)}
     </div>
     <div className="skin-view" aria-live="polite" aria-atomic="true">
      {shown?<><SkinPreview key={shown.id} skin={shown}/>
       <div className="skin-name"><SkinBanner skin={shown}/><b>{shown.name}</b></div>
       <small>{remix?'Base style. Colours, banners and clothing vary with the world.':
        people?people.line:shown.grammar&&shown.id==='civ:'+shown.grammar?CIVS[shown.grammar].culturalNote.replaceAll(';',','):
        [shown.grammar&&CIVS[shown.grammar].name+' architecture',shown.garb.cut,shown.garb.motif+' motif'].filter(Boolean).join(' · ')}</small>
      </>:<small>{remix?'Choose a people to see their buildings, or leave the choice to the world seed.':'Choose a people to see their buildings.'}</small>}
     </div>
    </div>
    <small className="skin-note">{people&&'Your people have their own names and speech. '}Buildings develop over time as your people learn new techniques and dyes.</small>
   </>:<small className="skin-note">{value.mode==='random'?'The world seed determines your people and their style.':'Your people use the original village buildings and colours.'}</small>}
  </details>
 );
}
