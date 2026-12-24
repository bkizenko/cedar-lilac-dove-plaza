import {useActionFeedback,FeedbackList} from './council/useActionFeedback';
import type {Engine} from '../game/engine';
import {useOwnerReadModels} from './useOwnerReadModels';
import {GovernanceCard} from './council/GovernanceCard';
import {AdvisorControls} from './hearth/AdvisorControls';
import {CouncilPanelClassic} from './council/CouncilPanelClassic';
import {PartiesCard,ElderCounselLine,HandoverCard,FameFeed,NeighbourNews,FactionsStrip,GloryBars,Card} from './council/CouncilParts';
import {CapitulationTerms} from './council/CapitulationTerms';
import {SocietiesStrip,focusKnownSettlement} from './council/SocietiesStrip';
import {AttentionInbox} from './council/AttentionInboxPanel';
import {DiplomacySheet} from './council/DiplomacySheet';
import {DiplomacyTimeline} from './council/DiplomacyTimeline';
import {DiplomacyLedger} from './council/DiplomacyLedger';
import {useCouncilLayout} from './council/councilLayout';
import {LanguagesCard} from './languages/LanguagePage';
import {RegaliaPanel} from './AdornPanel';
import {MindCard} from './council/MindCard';
import {StandingsCard} from './council/StandingsCard';
const QUERY={kind:'rulers-council'} as const,QELDER={kind:'elder-counsel'} as const;
const MODE_LABEL:Record<string,string>={stay:'Content to stay',settle:'Looking to settle new ground',migrate:'Pressed to move on',conquer:'Eyeing a neighbour',trade:'Seeking trade',explore:'Itching to explore',mission:'Wanting to spread the faith'};
const STAGE_NOTE:Record<string,string>={household:'A small household. The leader and kin are people, not yet a house.',kingroup:'A growing kin-group. Heirs and fosterage matter.',house:'A ruling house. Marriage alliances and succession now matter.',dynasty:'A dynasty. Claims, regents and factions shape the realm.'};
/** Council (current layout): ruler, handover, factions, renown, chronicle, expansion and neighbours. `classic` layout keeps the archived panel. */
export function CouncilPanel({engine}:{engine:Engine}){
 const [layout,setLayout]=useCouncilLayout();
 const read=useOwnerReadModels(engine,[QUERY,QELDER]),res=read(QUERY),c=res.model?.council,elder=read(QELDER).model?.elder;
 const fb=useActionFeedback(engine);
 if(layout==='classic')return <><LayoutToggle layout={layout} set={setLayout}/><AdvisorControls engine={engine}/><CouncilPanelClassic engine={engine}/></>;
 if(!c)return <p className="text-xs text-parchment-dim">{res.issue}</p>;
 if(!c.enabled)return <><AdvisorControls engine={engine}/><CapitulationTerms engine={engine}/><GovernanceCard engine={engine}/><MindCard engine={engine}/><StandingsCard engine={engine}/><p className="text-xs text-parchment-dim">This village predates ruling houses.</p></>;
 const marry=(team:number,kind:'marry-houses'|'foster-houses'|'exchange-hostages'='marry-houses')=>fb.send({kind,team});
 return <section aria-label="Council" className="mt-2 space-y-2 text-xs">
  <LayoutToggle layout={layout} set={setLayout}/>
  <AdvisorControls engine={engine}/>
  <CapitulationTerms engine={engine}/>
  <GovernanceCard engine={engine}/>
  <MindCard engine={engine}/><StandingsCard engine={engine}/>
  <p className="text-parchment-dim">{STAGE_NOTE[c.stage]}</p>
  {c.ruler&&<Card label="Ruler" title={c.house?`House ${c.house.name} · generation ${c.house.generation+1}`:'Ruler'}>
   <h5 className="text-sm font-semibold text-parchment">{c.ruler.name}, {c.ruler.age}</h5>
   <p>{c.ruler.headline}.{c.ruler.contradiction&&<> {c.ruler.contradiction}.</>}</p>
   {c.ruler.wants.length>0&&<p className="text-parchment-dim">Wants: {c.ruler.wants.join(', ')}. Fears: {c.ruler.fears}.</p>}
   <ElderCounselLine elder={elder}/>
   <RegaliaPanel engine={engine}/>
   {c.house&&<ul className="grid grid-cols-2 gap-x-3 border-t border-parchment/10 pt-1.5">{c.house.family.map(p=><li key={p.name+p.age}>{p.name} <span className="text-parchment-dim">{p.role}, {p.age}</span></li>)}</ul>}
  </Card>}
  <AttentionInbox council={c} onFocus={t=>focusKnownSettlement(engine,t)} onAnswer={(team,kind)=>fb.send({kind,team})}/>
  <SocietiesStrip neighbours={c.neighbours} onFocus={t=>focusKnownSettlement(engine,t)}/>
  {c.handover&&<HandoverCard h={c.handover} mourning={c.mourning}/>}
  {c.showFactions&&<FactionsStrip factions={c.factions} coalitionLoss={c.coalitionLoss}/>}
  <GloryBars glory={c.glory} score={c.gloryScore}/>
  <FameFeed log={c.log}/>
  <NeighbourNews news={c.news??[]} nameOf={t=>c.neighbours.find(n=>n.team===t)?.name??'A neighbour'}/>
  {c.expansion&&<Card label="Expansion" title={MODE_LABEL[c.expansion.mode]??c.expansion.mode}>
   {c.expansion.why.length>0?<p className="text-parchment-dim">Because {c.expansion.why.join('; ')}.</p>:<p className="text-parchment-dim">Nothing presses the people to leave.</p>}</Card>}
  {!!c.parties?.length&&<PartiesCard parties={c.parties}/>}
  <DiplomacyTimeline council={c} onFocus={t=>focusKnownSettlement(engine,t)}/>
  <DiplomacyLedger council={c} onFocus={t=>focusKnownSettlement(engine,t)}/>
  <LanguagesCard engine={engine}/>
  <DiplomacySheet neighbours={c.neighbours} news={c.news??[]} onCentre={t=>focusKnownSettlement(engine,t)} onAct={(t,k)=>void marry(t,k)}/>
  <FeedbackList items={fb.items}/>
 </section>;
}
function LayoutToggle({layout,set}:{layout:'current'|'classic';set:(l:'current'|'classic')=>void}){
 return <button type="button" className="float-right text-[10px] text-parchment-dim underline" onClick={()=>set(layout==='classic'?'current':'classic')}>{layout==='classic'?'New layout':'Classic layout'}</button>;
}
