import {useMemo,useState} from 'react';
import {Shuffle} from 'lucide-react';
import {listSkins,skinFromCiv,type CivSkin} from '@/scene/civSkin';
import {emblemSvgFor} from '@/scene/civPeople';
import {generateCiv} from '@/game/civGenerator';
import {themeOf} from './theme/civTheme';
import {themeVars} from './theme/CivPanel';
import {GlassPanel,Medal,Rule} from './theme/GlassPanel';
import {Carved,type Relief} from './hearth/carved';
import './theme/glass.css';
import './HudSandbox.css';
/** One page for the new everyday interface: every people, made or drawn at random, over a still picture. Nothing else runs. */
const DOCK:{name:Relief;label:string}[]=[{name:'build',label:'Build'},{name:'people',label:'People'},{name:'stores',label:'Stores'},{name:'council',label:'Council'},{name:'map',label:'World'},{name:'ages',label:'Ages'}];
const GOODS:{name:Relief;label:string;n:string}[]=[{name:'grain',label:'Food',n:'612'},{name:'water',label:'Water',n:'31'},{name:'wood',label:'Wood',n:'240'},{name:'stone',label:'Stone',n:'96'},{name:'copper',label:'Copper',n:'18'}];
const LOOKS=[['glass','Glass and metal'],['hide','Ink on hide'],['bare','Bare'],['dial','Season dial']] as const;
/** The year as a ring: four seasons, and the sun where the year stands. */
function Dial({at}:{at:number}){
 const p=(a:number,r:number)=>`${(70+Math.sin(a*Math.PI*2)*r).toFixed(1)} ${(70-Math.cos(a*Math.PI*2)*r).toFixed(1)}`,hue=['#8aa35a','#d2a748','#b3643a','#a9bcc6'],[x,y]=p(at,57).split(' ');
 return <svg className="hs-dial" width="140" height="140" viewBox="0 0 140 140" aria-hidden="true">{hue.map((c,i)=><path key={c} d={`M${p(i/4+.012,57)}A57 57 0 0 1 ${p(i/4+.238,57)}`} fill="none" stroke={c} strokeWidth="7" strokeLinecap="round"/>)}{Array.from({length:24},(_,i)=><path key={i} d={`M${p(i/24,64)}L${p(i/24,i%6?66:69)}`} stroke="var(--metal-hi)" strokeWidth="1.3"/>)}<circle cx={x} cy={y} r="8" fill="var(--metal-hi)" stroke="var(--glass-deep)" strokeWidth="2.5"/></svg>;
}
export default function HudSandbox(){
 const skins=useMemo(()=>listSkins(),[]),[skin,setSkin]=useState<CivSkin>(()=>skins.find(s=>s.id==='civ:rusvolt')??skins[0]),[n,setN]=useState(1),[open,setOpen]=useState<string|null>(null),[look,setLook]=useState<string>('glass');
 const theme=useMemo(()=>themeOf(skin),[skin]),emblem=useMemo(()=>'data:image/svg+xml;utf8,'+encodeURIComponent(emblemSvgFor(skin,44)),[skin]),face=skins.indexOf(skin)%2?'a':'b';
 const another=()=>{setSkin(skinFromCiv(generateCiv(9001+n*17,n%6,'free')));setN(n+1);};
 return <main className={theme.pale?"hs pale-medals":"hs"} data-look={look} style={themeVars(theme)}>
  <div className="hs-shade"/>
  <svg width="0" height="0" aria-hidden="true" style={{position:'absolute'}}><filter id="hs-torn" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter></svg>
  {look==='dial'&&<Dial at={.04}/>}
  <header className="hs-us"><Medal size={92}><img src={`/sandbox/face-${face}.jpg`} alt=""/><img className="hs-flag" src={emblem} alt=""/></Medal><div><h1>{skin.name}</h1><p>143 people</p></div></header>
  <div className="hs-goods"><ul>{GOODS.map(g=><li key={g.name} title={g.label}><Carved name={g.name} size={27}/>{g.n}</li>)}</ul><Rule theme={theme} width={460}/></div>
  <div className="hs-time"><b>Early spring</b><span>Year 12</span></div>
  <GlassPanel theme={theme} className="hs-card"><Medal size={76}><Carved name="person" size={48}/></Medal><div><h2>Marena</h2><Rule theme={theme} width={170}/><p>Weaver · dyeing wool</p></div></GlassPanel>
  <nav className="hs-dock">{DOCK.map(d=><button key={d.name} type="button" aria-pressed={open===d.name} onClick={()=>setOpen(open===d.name?null:d.name)}><Medal size={62}><Carved name={d.name} size={38}/></Medal><span>{d.label}</span></button>)}</nav>
  <GlassPanel theme={theme} as="div" className="hs-map"><img src="/sandbox/map.jpg" alt="Map"/></GlassPanel>
  <GlassPanel theme={theme} className="hs-try"><select aria-label="Look" value={look} onChange={e=>setLook(e.target.value)}>{LOOKS.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select><select aria-label="People" value={skins.includes(skin)?skin.id:''} onChange={e=>setSkin(skins.find(s=>s.id===e.target.value)??skin)}>{!skins.includes(skin)&&<option value="">{skin.name}</option>}{skins.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select><button type="button" onClick={another}><Shuffle size={17}/>Random</button></GlassPanel>
 </main>;
}
