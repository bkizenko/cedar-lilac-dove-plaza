import {useMemo,useState} from 'react';
import {ArrowLeftRight,Gift,Handshake,Shuffle,Swords,X} from 'lucide-react';
import {listSkins,skinFromCiv,type CivSkin} from '@/scene/civSkin';
import {emblemSvgFor} from '@/scene/civPeople';
import {generateCiv} from '@/game/civGenerator';
import {leaderScreenView,moodFromRelation,type LeaderAction,type LeaderActionId,type LeaderReaction} from '@/game/leaderScreenDialogue';
import {sampleGenome} from '@/game/languages/genome';
import {renderSpeech} from '@/game/languages/speech';
import {lookForSkin} from '@/scene/peopleLook';
import {themeOf} from '../theme/civTheme';
import {themeVars} from '../theme/CivPanel';
import {GlassPanel,Rule} from '../theme/GlassPanel';
import {LeaderView} from './LeaderView';
import {after,answers,bearing,moveFor,type Feeling,type Move,type Offer} from './stance';
import '../theme/glass.css';
import './relations.css';
/** Meet a leader and see what moves them: every people, every feeling by hand, the game's own words and models. Nothing else runs and nothing is saved. */
const START:Feeling={trust:.35,fear:.2,quarrel:.1,war:false,gift:0,tongue:.4};
const SLIDES:[keyof Feeling,string][]=[['trust','Trust'],['fear','Fear of you'],['quarrel','Old hurts'],['gift','Gifts given'],['tongue','Their speech you know']];
const OFFER:Partial<Record<LeaderActionId,Offer>>={gift:'gift',trade:'trade',peace:'peace',ally:'pact',tribute:'threat'};
const ICON:Partial<Record<LeaderActionId,typeof Gift>>={gift:Gift,trade:ArrowLeftRight,peace:Handshake,ally:Handshake,tribute:Swords,leave:X};
const NAMES=['Marena','Orsolt','Ishilel','Dirne','Halume','Belusric','Tamsin','Korath'];
export default function RelationsSandbox(){
 const skins=useMemo(()=>listSkins().filter(s=>s.grammar),[]),[skin,setSkin]=useState<CivSkin>(()=>skins.find(s=>s.id==='civ:rusvolt')??skins[0]),[era,setEra]=useState(3),[who,setWho]=useState(3),[f,setF]=useState(START);
 const [last,setLast]=useState<LeaderReaction|null>(null),[beat,setBeat]=useState(0),[moves,setMoves]=useState<Move[]>([]);
 const theme=useMemo(()=>themeOf(skin),[skin]),flag=useMemo(()=>'data:image/svg+xml;utf8,'+encodeURIComponent(emblemSvgFor(skin,56)),[skin]),name=NAMES[(who*3+skin.id.length)%NAMES.length];
 const mood=moodFromRelation({hostile:f.war,known:true,trust:f.trust,grievance:f.quarrel}),actions:LeaderAction[]=[{id:'gift',available:true,label:'Give a gift'},f.war?{id:'peace',available:true,label:'Offer peace'}:{id:'trade',available:true,label:'Offer a trade'},...(f.war?[]:[{id:'ally' as const,available:true,label:'Offer a pact'}]),{id:'tribute',available:true,label:'Demand tribute'}];
 const view=leaderScreenView({name,society:skin.name,mood,manner:['warm','stern','guarded','proud','plain'][who%5],actions,last,seed:who+skin.id.length});
 const speech=useMemo(()=>{const theirs=sampleGenome(41+who+skin.id.length*7,0,1,{x:210,z:90},''),own=sampleGenome(7,0,0,{x:0,z:0},'');return renderSpeech(7,theirs,own,view.line,f.tongue>.96?1:f.tongue,[name,skin.name]);},[view.line,f.tongue,who,skin,name]);
 const offer=(id:LeaderActionId)=>{const o=OFFER[id];if(!o)return;const yes=answers(f,o);setLast({action:id,ok:yes});setMoves(moveFor(f,o,yes));setBeat(b=>b+1);setF(after(f,o,yes));};
 const fresh=(s:CivSkin)=>{setSkin(s);setLast(null);setWho(w=>w+1);};
 return <main className={theme.pale?'rs is-pale':'rs'} style={themeVars(theme)}>
  <LeaderView dressKey={`${skin.id}:${era}:${who}`} dressed={()=>({skin,look:lookForSkin(skin),era,id:100+who,gear:{garment:{item:era?'woolCoat':'hideCoat',condition:.95},...(f.war&&era?{armor:{kind:'paddedTorso',condition:1}}:{})},teamColor:skin.garb.body,worldSeed:345})} bearing={bearing(f)} moves={moves} beat={beat} name={name}/>
  <GlassPanel theme={theme} className="rs-talk">
   <header><img src={flag} alt=""/><div><h1>{name}</h1><p>{skin.name}</p></div></header><Rule theme={theme} width={300}/>
   <div className="rs-line" aria-live="polite">{f.tongue>.96?<p className="rs-own">{view.line}</p>:<><p className="rs-own" lang="x-hearthwild">{speech.native}</p><p className="rs-sub">{speech.subtitle.map((w,i)=><span key={i} data-known={w.known}>{w.text} </span>)}</p></>}</div>
   <ul className="rs-offers">{view.options.filter(o=>o.id!=='leave').map(o=>{const I=ICON[o.id]??Gift;return <li key={o.id}><button type="button" onClick={()=>offer(o.id)}><I size={24} aria-hidden="true"/>{o.label}</button></li>;})}</ul>
  </GlassPanel>
  <GlassPanel theme={theme} className="rs-set" crest={false}>
   {SLIDES.map(([k,l])=><label key={k}><span>{l}</span><input type="range" min={0} max={1} step={.01} value={f[k] as number} onChange={e=>setF({...f,[k]:Number(e.target.value)})}/></label>)}
   <label className="rs-war"><input type="checkbox" checked={f.war} onChange={e=>setF({...f,war:e.target.checked})}/><span>At war</span></label>
   <div className="rs-pick"><select aria-label="People" value={skins.includes(skin)?skin.id:''} onChange={e=>fresh(skins.find(s=>s.id===e.target.value)??skin)}>{!skins.includes(skin)&&<option value="">{skin.name}</option>}{skins.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
    <select aria-label="Age" value={era} onChange={e=>setEra(Number(e.target.value))}>{['Stone','Bronze','Iron','Classical','Medieval','Renaissance'].map((a,i)=><option key={a} value={i}>{a}</option>)}</select>
    <button type="button" aria-label="Another leader" title="Another leader" onClick={()=>fresh(who%2?skinFromCiv(generateCiv(9001+who*17,who%6,'free')):skins[(skins.indexOf(skin)+1+skins.length)%skins.length])}><Shuffle size={22}/></button></div>
  </GlassPanel>
 </main>;
}
