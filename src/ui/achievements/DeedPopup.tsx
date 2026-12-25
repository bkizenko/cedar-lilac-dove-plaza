import {useEffect,useState} from 'react';
import {achievementFact} from '../../game/achievementFacts';
import {Carved} from '../hearth/carved';
import {DEED_EVENT} from '../AchievementObserver';
import {deedSign} from './deedIcon';
import './achievements.css';
/** A medal, a name, gone again after a breath. Several at once (an older village opened) are told as one. */
export function DeedPopup(){
 const [queue,setQueue]=useState<string[][]>([]),now=queue[0];
 useEffect(()=>{const add=(e:Event)=>{const keys=(e as CustomEvent<string[]>).detail;if(keys?.length)setQueue(q=>[...q.slice(0,3),keys]);};window.addEventListener(DEED_EVENT,add);return()=>window.removeEventListener(DEED_EVENT,add);},[]);
 useEffect(()=>{if(!now)return;const t=setTimeout(()=>setQueue(q=>q.slice(1)),5200);return()=>clearTimeout(t);},[now]);
 const f=now&&achievementFact(now[0]);if(!now||!f)return null;
 return <DeedNote key={now.join()} sign={now[0]} title={now.length>1?`${now.length} deeds`:f.title} text={now.length>1?'See them under Realm, Deeds':f.text} shame={now.length===1&&f.kind==='shame'}/>;
}
export function DeedNote({sign,title,text,shame}:{sign:string;title:string;text:string;shame:boolean}){return <div className={shame?'hw-deedpop is-shame':'hw-deedpop'} role="status"><span className="deed-medal is-done"><Carved name={deedSign(sign)} size={34}/></span><div><b>{title}</b><p>{text}</p></div></div>;}
