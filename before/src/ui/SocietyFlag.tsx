import type {Game} from '../game/sim';
import {societyIdentity,type SocietyIdentity} from '../game/societyIdentity';
import {emblemById} from '../scene/civSkin';
/** A people's own emblem, the same drawing its banners carry in the world. */
export function Emblem({id,ink}:{id:string;ink:string}){
 return <>{emblemById(id).prims.map((p,i)=>p.k==='poly'?<polygon key={i} points={p.pts.map(q=>q.join(',')).join(' ')} fill={ink}/>:p.k==='circle'?<circle key={i} cx={p.c[0]} cy={p.c[1]} r={p.r} fill={ink}/>:<polyline key={i} points={p.pts.map(q=>q.join(',')).join(' ')} fill="none" stroke={ink} strokeWidth={p.w} strokeLinecap="round"/>)}</>;
}
export function SocietyFlag({game,team,identity,label,size=24}:{game?:Game;team?:number;identity?:SocietyIdentity;label?:string;/** height in pixels */size?:number}){
 const f=identity||(game&&team!==undefined?societyIdentity(game,team):undefined);if(!f)return null;
 const frame={width:size*4/3,height:size,viewBox:'0 0 32 24',role:'img','aria-label':label||`${game?.state.tribes.find(t=>t.id===team)?.name||'Community'} flag`,className:'inline-block shrink-0 align-middle'} as const;
 if(f.crest)return <svg {...frame}><rect width="32" height="24" rx="1" fill={f.primary}/><rect width="6" height="24" rx="1" fill={f.secondary}/><g transform="translate(9.5 2.5) scale(19)"><Emblem id={f.crest} ink={f.emblem}/></g></svg>;
 return <svg {...frame}><rect width="32" height="24" rx="1" fill={f.primary}/>{f.pattern==='split'&&<path d="M16 0H32V24H16Z" fill={f.secondary}/>} {f.pattern==='band'&&<path d="M0 7H32V17H0Z" fill={f.secondary}/>}<g fill="none" stroke={f.emblem} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{f.symbol==='sun'?<><circle cx="16" cy="12" r="3.5"/>{[[16,4,16,6],[16,18,16,20],[8,12,10,12],[22,12,24,12],[10,6,12,8],[20,16,22,18],[10,18,12,16],[20,8,22,6]].map((v,i)=><line key={i} x1={v[0]} y1={v[1]} x2={v[2]} y2={v[3]}/>)}</>:f.symbol==='river'?<><path d="M10 5Q22 7 14 12T20 19"/><path d="M15 5Q27 7 19 12T25 19"/></>:f.symbol==='mountain'?<><path d="M7 18L14 6L21 18ZM18 18L23 10L28 18"/></>:f.symbol==='sprout'?<><path d="M16 20V10M16 13Q6 13 8 6Q17 5 16 13M16 16Q25 16 25 9Q17 8 16 16"/></>:<path d="M16 4L18.5 9L24 10L20 14L21 20L16 17L11 20L12 14L8 10L13.5 9Z"/>}</g></svg>;
}
