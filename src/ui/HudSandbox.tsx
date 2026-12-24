import {useMemo,useState} from 'react';
import {Shuffle} from 'lucide-react';
import {listSkins,skinFromCiv,type CivSkin} from '@/scene/civSkin';
import {emblemSvgFor} from '@/scene/civPeople';
import {generateCiv} from '@/game/civGenerator';
import {themeOf} from './theme/civTheme';
import {CivPanel,themeVars} from './theme/CivPanel';
import {Carved,type Relief} from './hearth/carved';
import './theme/civPanel.css';
import './HudSandbox.css';
/** One page for the new everyday interface: every people, made or drawn at random, over a still picture. Nothing else runs. */
const DOCK:{name:Relief;label:string}[]=[{name:'build',label:'Build'},{name:'people',label:'People'},{name:'stores',label:'Stores'},{name:'council',label:'Council'},{name:'map',label:'World'},{name:'ages',label:'Ages'}];
const GOODS:{name:Relief;label:string;n:number}[]=[{name:'grain',label:'Food',n:612},{name:'wood',label:'Wood',n:240},{name:'stone',label:'Stone',n:96},{name:'water',label:'Water',n:31}];
export default function HudSandbox(){
 const skins=useMemo(()=>listSkins(),[]),[skin,setSkin]=useState<CivSkin>(()=>skins.find(s=>s.id==='civ:rusvolt')??skins[0]),[n,setN]=useState(1);
 const theme=useMemo(()=>themeOf(skin),[skin]),emblem=useMemo(()=>'data:image/svg+xml;utf8,'+encodeURIComponent(emblemSvgFor(skin,44)),[skin]);
 const another=()=>{setSkin(skinFromCiv(generateCiv(9001+n*17,n%6,'free')));setN(n+1);};
 return <main className="hs" style={themeVars(theme)}>
  <CivPanel as="header" theme={theme} band={9} sides="bottom" className="hs-top">
   <img src={emblem} alt=""/><strong>{skin.name}</strong><span className="hs-n">143 people</span>
   <ul>{GOODS.map(g=><li key={g.name} title={g.label}><Carved name={g.name} size={30}/>{g.n}</li>)}</ul>
   <span className="hs-time">Early spring<small>Year 12</small></span>
  </CivPanel>
  <CivPanel as="nav" theme={theme} seed={3} className="hs-dock">{DOCK.map(d=><button key={d.name} type="button" aria-label={d.label} title={d.label}><Carved name={d.name} size={46}/></button>)}</CivPanel>
  <CivPanel theme={theme} seed={5} className="hs-map"><img src="/sandbox/map.jpg" alt="Map"/></CivPanel>
  <CivPanel as="section" theme={theme} seed={7} className="hs-card"><Carved name="person" size={44}/><div><h2>Marena the weaver</h2><p>Dyeing wool. Teaching her daughter.</p></div></CivPanel>
  <CivPanel as="section" theme={theme} seed={9} className="hs-try"><label>People<select value={skins.includes(skin)?skin.id:''} onChange={e=>setSkin(skins.find(s=>s.id===e.target.value)??skin)}>{!skins.includes(skin)&&<option value="">{skin.name}</option>}{skins.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><button type="button" onClick={another}><Shuffle size={18}/>Random people</button></CivPanel>
 </main>;
}
