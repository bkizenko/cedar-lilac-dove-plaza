import {useLayoutEffect,useRef,type CSSProperties,type ReactNode} from 'react';
import {paintFrame,type FrameShape} from './civFrame';
import type {CivTheme} from './civTheme';
/** Painted panels are kept: the same people, size and place never paint twice. */
const kept=new Map<string,ImageData>();
export const themeVars=(t:CivTheme)=>({'--civ-text':t.text,'--civ-quiet':t.quiet,'--civ-title':t.title,'--civ-accent':t.accent,'--civ-field':t.dress.field,'--panel-text':t.panelText,'--panel-title':t.panelTitle,'--medal-mid':t.pale?t.glass[1]:t.glass[0],'--metal':t.metal,'--metal-hi':t.metalHi,'--metal-lo':t.metalLo,'--glass':t.glass[0],'--glass-deep':t.glass[1],color:t.text}) as CSSProperties;
export function CivPanel({theme,band=0,sides='none',calm=.8,seed=1,className='',style,children,as:Tag='div'}:{theme:CivTheme;band?:number;sides?:FrameShape['sides'];calm?:number;seed?:number;className?:string;style?:CSSProperties;children?:ReactNode;as?:'div'|'section'|'header'|'nav'}){
 const box=useRef<HTMLElement|null>(null),canvas=useRef<HTMLCanvasElement>(null);
 useLayoutEffect(()=>{
  const el=box.current,c=canvas.current;if(!el||!c)return;let last='';
  const paint=()=>{const w=el.offsetWidth,h=el.offsetHeight;if(!w||!h)return;const scale=Math.min(2,Math.max(1,window.devicePixelRatio||1)),shape:FrameShape={width:w,height:h,band,sides,seed,calm,scale},key=JSON.stringify([theme.dress,shape]);if(key===last)return;last=key;
   let im=kept.get(key);if(!im){const p=paintFrame(theme.dress,shape);im=new ImageData(p.data,p.width,p.height);kept.set(key,im);if(kept.size>80)kept.delete(kept.keys().next().value!);}
   c.width=im.width;c.height=im.height;c.getContext('2d')!.putImageData(im,0,0);};
  paint();const watch=new ResizeObserver(paint);watch.observe(el);return()=>watch.disconnect();
 },[theme,band,sides,calm,seed]);
 return <Tag ref={(e:HTMLElement|null)=>{box.current=e;}} className={'civ-panel '+className} style={style}><canvas ref={canvas} aria-hidden="true"/>{children}</Tag>;
}
