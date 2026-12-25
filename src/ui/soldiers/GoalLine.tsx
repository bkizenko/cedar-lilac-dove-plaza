import {useEffect,useState} from 'react';
import type {Engine} from '@/game/engine';
import {goalOf} from '@/game/battleField';
import {fieldSettings} from '@/game/battleOpen';
import './goalLine.css';
/** What this ground is fought for, in one sentence, and how far it has come. */
export function GoalLine({engine}:{engine:Engine}){
 const [v,setV]=useState<{text:string;share:number}|null>(null);
 useEffect(()=>{const look=()=>{const q=goalOf(engine.game,fieldSettings()),n=q&&{text:q.text,share:Math.round(q.share*100)/100};setV(o=>o?.text===n?.text&&o?.share===n?.share?o:n);};look();const id=setInterval(look,300);return()=>clearInterval(id);},[engine]);
 return v&&<div className="hw-goal" role="status"><b>{v.text}</b><i><em style={{transform:`scaleX(${v.share})`}}/></i></div>;
}
