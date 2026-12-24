/** The people's own glass on the whole interface: colours and frames as CSS variables, so every panel, old or new, wears them. */
import type {CivTheme} from './civTheme';
import {ORNAMENT,outline,type Corner} from './ornament';
const CORNER:Record<CivTheme['dress']['stuff'],Corner>={wood:'cut',stone:'step',cloth:'scoop',plaster:'round'};
const uri=(svg:string)=>`url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g,'%27')}")`;
const rgb=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(a:string,b:string,t:number)=>{const x=rgb(a),y=rgb(b);return'#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('');};
/** One small frame, cut in nine by border-image: corners keep their shape at every size. */
function frame(t:CivTheme,k:number,alpha:number,line:boolean){
 const c=CORNER[t.dress.stuff],s=72,metal=t.pale?t.metalLo:t.metal;
 return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><path d="${outline(s,s,c,k,1)}" fill="${mix(t.glass[0],t.glass[1],.4)}" fill-opacity="${alpha}" stroke="#000" stroke-opacity=".5" stroke-width="1.6"/>${line?`<path d="${outline(s,s,c,k,4.5)}" fill="none" stroke="${metal}" stroke-width="1.3"/>`:''}</svg>`);
}
export const GLASS_VARS=(t:CivTheme):Record<string,string>=>{
 const [g,d]=t.glass,text=t.panelText,dark=!t.pale;
 return{
  '--hw-wood-950':dark?mix(d,'#000000',.35):d,'--hw-wood-900':d,'--hw-wood-800':g,'--hw-wood-700':mix(g,dark?t.metal:'#ffffff',dark?.1:.35),'--hw-wood-600':mix(g,t.metal,.25),
  '--hw-line':`rgba(${rgb(dark?t.metal:t.metalLo).join(',')},.34)`,'--hw-line-strong':`rgba(${rgb(dark?t.metalHi:t.metalLo).join(',')},.7)`,'--hw-tint':rgb(dark?t.metalHi:t.metalLo).join(','),
  '--hw-text':text,'--hw-dim':mix(text,g,dark?.2:.22),'--hw-gold':dark?t.metal:t.panelTitle,'--hw-gold-2':dark?t.metalHi:t.panelTitle,'--hw-gold-ink':dark?mix(d,'#000000',.3):'#fffaf0',
  '--hw-good':dark?'#a9d58c':'#2f6424','--hw-bad':dark?'#f4a287':'#9b2c17','--hw-warn':dark?'#f0c86e':'#7a5200','--hw-water':dark?'#8ccfe3':'#1d6379',
  '--hw-sub':mix(text,g,dark?.2:.22),'--hw-parch':g,'--hw-parch-2':d,'--hw-ink':text,'--panel-text':text,'--btn':dark?`linear-gradient(${t.metalHi},${t.metal})`:`linear-gradient(${t.panelTitle},${t.panelTitle})`,'--btn-ink':dark?'#1d150b':'#fffaf0','--color-bronze':dark?t.metal:t.panelTitle,'--color-dawn':dark?t.metalHi:t.panelTitle,'--panel-title':t.panelTitle,
  '--glass-frame':frame(t,14,dark?.95:.97,true),'--glass-sheet':frame(t,14,.985,true),'--glass-chip':frame(t,10,dark?.86:.92,false),
  '--glass-sign':uri(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="24" viewBox="0 0 24 12"><path d="${ORNAMENT[t.dress.motif]}" fill="none" stroke="${dark?t.metalHi:t.panelTitle}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`),
  '--metal':t.metal,'--metal-hi':t.metalHi,'--metal-lo':t.metalLo,'--glass':g,'--glass-deep':d,'--medal-mid':dark?g:d,
 };
};
/** Puts them on the page, and takes them off again. */
export function wearGlass(t:CivTheme|null){
 if(typeof document==='undefined')return;const r=document.documentElement,old=r.dataset.hwGlass;
 if(old)for(const k of old.split(' '))r.style.removeProperty(k);
 if(!t){delete r.dataset.hwGlass;delete r.dataset.hwPale;return;}
 const v=GLASS_VARS(t);for(const[k,x]of Object.entries(v))r.style.setProperty(k,x);
 r.dataset.hwGlass=Object.keys(v).join(' ');if(t.pale)r.dataset.hwPale='1';else delete r.dataset.hwPale;
}
