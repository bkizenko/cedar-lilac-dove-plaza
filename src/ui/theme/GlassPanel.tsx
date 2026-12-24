import {useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import type {CivTheme} from './civTheme';
import {ORNAMENT,outline,type Corner} from './ornament';
const CORNER:Record<CivTheme['dress']['stuff'],Corner>={wood:'cut',stone:'step',cloth:'scoop',plaster:'round'};
/** The people's sign between two fading lines. */
export function Rule({theme,width=180}:{theme:CivTheme;width?:number}){
 const id=useId();
 return <svg className="glass-rule" width={width} height="14" viewBox={`0 0 ${width} 14`} aria-hidden="true"><defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2={width} y1="0" y2="0"><stop offset="0" stopColor={theme.metal} stopOpacity="0"/><stop offset=".5" stopColor={theme.metal}/><stop offset="1" stopColor={theme.metal} stopOpacity="0"/></linearGradient></defs>
  <path d={`M0 6.5H${width/2-20}M${width/2+20} 6.5H${width}`} stroke={`url(#${id})`} strokeWidth="1.2" vectorEffect="non-scaling-stroke"/><path d={ORNAMENT[theme.dress.motif]} transform={`translate(${width/2-12} 1)`} fill="none" stroke={theme.metal} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
/** Smoked glass in the people's own dark dye, one line of their metal, their sign on top. */
export function GlassPanel({theme,crest=true,className='',children,as:Tag='section'}:{theme:CivTheme;crest?:boolean;className?:string;children?:ReactNode;as?:'section'|'div'|'nav'|'header'}){
 const id=useId(),box=useRef<HTMLElement|null>(null),[[w,h],setSize]=useState([0,0]);
 useLayoutEffect(()=>{const el=box.current;if(!el)return;const read=()=>setSize([el.offsetWidth,el.offsetHeight]);read();const o=new ResizeObserver(read);o.observe(el);return()=>o.disconnect();},[]);
 const c=CORNER[theme.dress.stuff],k=c==='round'?14:12;
 return <Tag ref={(e:HTMLElement|null)=>{box.current=e;}} className={(theme.pale?'glass is-pale ':'glass ')+className}>{w>0&&<svg aria-hidden="true" width={w} height={h} viewBox={`0 0 ${w} ${h}`}><defs>
   <linearGradient id={id+'g'} x2="0" y2="1"><stop offset="0" stopColor={theme.glass[0]} stopOpacity={theme.pale?.97:.95}/><stop offset="1" stopColor={theme.glass[1]} stopOpacity={theme.pale?.94:.88}/></linearGradient>
   <linearGradient id={id+'m'} x2="1" y2="1"><stop offset="0" stopColor={theme.metalHi}/><stop offset=".35" stopColor={theme.metal}/><stop offset=".7" stopColor={theme.metalLo}/><stop offset="1" stopColor={theme.metal}/></linearGradient></defs>
   <path className="g-fill" d={outline(w,h,c,k,1)} fill={`url(#${id}g)`} stroke="rgba(0,0,0,.55)" strokeWidth="2"/><path className="g-line" d={outline(w,h,c,k,5)} fill="none" stroke={theme.pale?theme.metalLo:`url(#${id}m)`} strokeWidth="1.3"/>
   {crest&&<g transform={`translate(${w/2-18} -4)`}><path className="g-gap" d="M-8 9H44" stroke={theme.glass[0]} strokeWidth="7"/><path className="g-sign" d={ORNAMENT[theme.dress.motif]} transform="scale(1.5)" fill="none" stroke={theme.pale?theme.panelTitle:`url(#${id}m)`} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></g>}
  </svg>}{children}</Tag>;
}
/** A round medal: a ring of their metal around dark enamel. */
export function Medal({size,children,className=''}:{size:number;children?:ReactNode;className?:string}){return <span className={'glass-medal '+className} style={{width:size,height:size}}>{children}</span>;}
