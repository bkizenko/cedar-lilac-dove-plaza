import {useState} from 'react';
import type {Engine} from '@/game/engine';
import {tongueChip,tierLine} from '@/game/languages/view';
import {LanguagePage} from './LanguagePage';
import './languages.css';
/** "Upland speech of the Krau. You follow about half." with the why line. Click opens that tongue's page. Nothing when languages are off. */
export function TongueChip({engine,team,at}:{engine:Engine;team:number;at?:{x:number;z:number}}){
 const [open,setOpen]=useState(false),chip=tongueChip(engine.game,team,at);
 if(!chip)return null;
 return <div className="lg-chip-wrap">
  <button type="button" className="lg-chip" aria-expanded={open} title={tierLine(chip.tier)} onClick={()=>setOpen(!open)}><b>{chip.text}</b>{chip.whyLine&&<small>{chip.whyLine}</small>}</button>
  {open&&<LanguagePage engine={engine} team={team} at={at}/>}
 </div>;
}
