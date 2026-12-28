import {useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {ChevronLeft} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {answerEncounter,contactActions,performContactAction,contactApproachStatus,cancelContactApproach} from '@/game/encounters';
import {leaderDialogue,chooseLeaderDialogue,voiceOf,leaderScreenView,moodFromRelation,faceForExpression,type LeaderAction,type LeaderActionId,type LeaderMood,type LeaderReaction,type LeaderTopic} from '@/game/leaderDialogue';
import {societyRelation} from '@/game/societyRelations';
import {knownDiplomaticRelation,COMPACT_RULES} from '@/game/diplomaticKnowledge';
import {ceasefireEligible} from '@/game/peace';
import {knownSettlement} from '@/game/barter';
import {diplomaticVoice} from '@/game/diplomaticVoice';
import {rulersOf} from '@/game/rulersState';
import {personName} from '@/game/people';
import {cultureLabel} from '@/game/cultureNaming';
import {cultureStyle} from '@/game/vocab';
import {SocietyFlag} from './SocietyFlag';
import {ContactPortrait,portraitSpec} from './hearth/ContactPortrait';
import {lookOfPerson} from './hearth/FirstContact';
import {TradedTeachingActions} from './ContactActions';
import {CaptiveSaleActions} from './CaptiveSaleActions';
import {TradeProposal} from './TradeProposal';
import {useEscapeClose} from './hearth/escapeStack';
import {landOptions} from '@/game/campaign/land';
import {gateLeaderActions} from '@/game/languages/gates';
import {speechLineWrap} from '@/game/languages/speech';
import {SpeechLine} from './languages/SpeechLine';
import {TongueChip} from './languages/TongueChip';
import {GestureChoices} from './languages/GestureChoices';
import {FirstContactLine} from './languages/Warnings';
import {tongueChip} from '@/game/languages/view';
import {LeaderView} from './relations/LeaderView';
import {bearing,moveFor,type Move,type Offer} from './relations/stance';
import {dressedOf,feelingTowardsUs} from './relations/dressed';
import './leaderScreen.css';
import './relations/relations.css';
const OFFER_OF:Partial<Record<LeaderActionId,Offer>>={gift:'gift',trade:'trade',peace:'peace','accept-peace':'peace','decline-peace':'threat',ally:'pact',marry:'pact',tribute:'threat'};

/** Result of choosing an option: whether it went through, what the leader says, and an optional panel to open. */
type Outcome={ok:boolean;text?:string;panel?:'talk'|'trade'|'more';close?:boolean};
type Handler=()=>Outcome|Promise<Outcome>;
export type LeaderScreenModel={team:number;name:string;society:string;role:string;mood:LeaderMood;manner:string;culture:string;speakerId?:number;actions:LeaderAction[];handlers:Partial<Record<LeaderActionId,Handler>>};

const dispatchText=async(engine:Engine,cmd:Parameters<Engine['dispatch']>[0]):Promise<Outcome>=>{
 try{const r=await engine.dispatch(cmd,undefined,{notice:true});return {ok:r.accepted,text:r.accepted?undefined:r.reason};}catch(e){return {ok:false,text:e instanceof Error?e.message:'Not sent'};}
};
/** A society's ruler manner (warm, stern, guarded, proud, plain) from the ruler's existing traits; 'plain' without rulers. */
export function mannerOfTeam(engine:Engine,team:number):string{
 try{const g=engine.game,o=rulersOf(g.state)?.societies[String(team)];return diplomaticVoice(o?.dynasty.people[o.dynasty.rulerId]?.ruler?.traits??o?.civ.ruler.traits,g.tribe(team)?.name??'').manner;}catch{return 'plain';}
}
function relationMood(engine:Engine,team:number):LeaderMood{
 const g=engine.game,rel=societyRelation(g,0,team),t=g.tribe(team);
 return moodFromRelation({hostile:g.isFoe(0,team)||rel.hostile,ally:!!t?.ally,known:rel.known,trust:rel.trust,grievance:rel.grievance});
}
const leaderOf=(engine:Engine,team:number)=>engine.game.state.units.find(u=>u.team===team&&u.hp>0&&u.type==='leader')??engine.game.state.units.find(u=>u.team===team&&u.hp>0&&!u.prisoner);

/** Meeting in the field (an encounter): every option is an existing contact verb or leader-dialogue topic. */
export function meetingModel(engine:Engine):LeaderScreenModel|null{
 const g=engine.game,enc=g.state.encounter;if(!enc)return null;
 const stranger=g.state.units.find(u=>u.id===enc.stranger),person=g.state.units.find(u=>u.id===enc.person),t=g.tribe(enc.team);if(!t)return null;
 const hostile=g.isFoe(0,t.id),acts=contactActions(g,enc.stranger,enc.person);
 const view=stranger&&person?leaderDialogue(g,person.id,stranger.id,'welcome'):null;
 const peaceChoice=stranger&&person?leaderDialogue(g,person.id,stranger.id,'treaties').choices.find(c=>c.kind==='peace'):undefined;
 const ceasefire=!hostile&&ceasefireEligible(g,t.id);
 const actions:LeaderAction[]=[];const handlers:LeaderScreenModel['handlers']={};
 if(!hostile){actions.push({id:'greet',available:!!view&&!view.issue,reason:view?.issue});handlers.greet=()=>({ok:true,text:view?.reply||undefined});}
 if(view&&!view.issue&&view.choices.length){actions.push({id:'talk',available:true});handlers.talk=()=>({ok:true,panel:'talk'});}
 if(!hostile){actions.push({id:'trade',available:true,hint:stranger?.carryType&&stranger.carry>0?`They carry ${Math.floor(stranger.carry)} ${stranger.carryType}`:undefined});handlers.trade=()=>({ok:true,panel:'trade'});}
 if(peaceChoice&&person&&stranger){actions.push({id:'accept-peace',available:true,label:peaceChoice.label});handlers['accept-peace']=()=>{const r=chooseLeaderDialogue(g,person.id,stranger.id,'treaties',peaceChoice.id);return {ok:r.accepted,text:r.reply};};}
 if(t.alive&&(hostile||ceasefire)){actions.push({id:'peace',available:true,label:hostile?'Ask for peace':'Offer a ceasefire',hint:hostile?'A messenger carries your offer':'No raids either way for ten minutes'});handlers.peace=()=>dispatchText(engine,{kind:'propose-peace',team:t.id});}
 if(!acts.prisoner&&stranger){actions.push({id:'tribute',available:!acts.demand.reason,reason:acts.demand.reason});handlers.tribute=()=>{const r=performContactAction(g,'demand',enc.stranger,enc.person);return {ok:r.accepted,text:r.report||r.reason,close:r.accepted};};}
 actions.push({id:'more',available:true,hint:'Force, teaching, captives and every other verb'});handlers.more=()=>({ok:true,panel:'more'});
 actions.push({id:'leave',available:true,label:hostile?'Withdraw':'Part as friends'});handlers.leave=()=>{answerEncounter(g,hostile?'observe':'greet');return {ok:true,close:true};};
 gateLeaderActions(g,t.id,actions,person?{x:person.x,z:person.z}:undefined,peaceChoice?.term); // languages games: lock by tier with the cause
 return {team:t.id,name:stranger?personName(stranger):'Stranger',society:t.name,role:stranger?.type==='leader'?'Leader':'Representative',mood:relationMood(engine,t.id),manner:mannerOfTeam(engine,t.id),culture:cultureStyle(cultureLabel(g.state.seed,t.id)),speakerId:stranger?.id,actions,handlers};
}
/** Neighbour minimum shape the court screen reads from the Council model. */
export type CourtNeighbour={team:number;name:string;hostile?:boolean;canMarry?:boolean;peace?:{canOffer:boolean;sent:boolean;incoming?:{term:string;label:string;expiresIn:number}};voice?:{greeting:string;manner:string}};
/** Receiving a neighbour's leader from the Council: every option is an existing command or delegation. */
export function courtModel(engine:Engine,n:CourtNeighbour):LeaderScreenModel{
 const g=engine.game,team=n.team,t=g.tribe(team),hostile=!!n.hostile||g.isFoe(0,team),known=knownSettlement(g,team),rel=knownDiplomaticRelation(g,team);
 const leader=leaderOf(engine,team),v=voiceOf(g,leader,team),food=g.tribe(0)?.food??0;
 const envoy=(k:string)=>g.state.units.some(u=>u.hp>0&&u.envoy?.kind===k&&u.envoy.team===team);
 const actions:LeaderAction[]=[];const handlers:LeaderScreenModel['handlers']={};
 const delegate=(kind:'gift'|'compact',text:string):Handler=>()=>{const ok=g.sendDelegation(team,kind);engine.pushHud();return {ok,text:ok?text:undefined};};
 if(!hostile){actions.push({id:'greet',available:true});handlers.greet=()=>({ok:true,text:n.voice?.greeting});}
 actions.push({id:'talk',available:true,label:'Ask how things stand'});handlers.talk=()=>({ok:true,text:!rel.known?v.relations.unknown:v.relations.known(!!rel.stale,rel.hostile?'hostile':rel.ally?'ally':'peace',rel.compactUntil>g.state.time)});
 if(n.peace?.incoming){actions.push({id:'accept-peace',available:true,label:`Accept: ${n.peace.incoming.label}`,hint:`Expires in ${n.peace.incoming.expiresIn}s`});handlers['accept-peace']=()=>dispatchText(engine,{kind:'accept-peace',team});
  actions.push({id:'decline-peace',available:true});handlers['decline-peace']=()=>dispatchText(engine,{kind:'decline-peace',team});}
 if(hostile){actions.push({id:'peace',available:!!n.peace?.canOffer,reason:n.peace?.sent?'A messenger is already on the way':'They must be known to you first',hint:'What it would cost, and whom'});handlers.peace=()=>{engine.openPeace(team);return {ok:true,close:true};};}
 else if(t?.alive&&ceasefireEligible(g,team)){actions.push({id:'peace',available:!envoy('peace'),reason:'A messenger is already on the way',label:'Offer a ceasefire',hint:'No raids either way for ten minutes'});handlers.peace=()=>dispatchText(engine,{kind:'propose-peace',team});}
 if(!hostile&&known&&landOptions(g,team).length){actions.push({id:'land',available:!envoy('peace'),reason:'A messenger is already on the way',label:'Buy or sell a town',hint:'The price is paid in logs'});handlers.land=()=>{engine.openPeace(team);return {ok:true,close:true};};}
 if(!hostile){actions.push({id:'trade',available:known,reason:'Find their settlement first'});handlers.trade=()=>({ok:true,panel:'trade'});}
 actions.push({id:'gift',available:known&&food>=30,reason:!known?'Find their settlement first':'Needs 30 food',label:'Send a gift · 30 food'});handlers.gift=delegate('gift','A carrier sets out with the gift.');
 if(!hostile){const active=(rel.compactUntil||0)>g.state.time;actions.push({id:'ally',available:known&&!active&&!envoy('compact')&&food>=COMPACT_RULES.food,reason:!known?'Find their settlement first':active?'A compact already holds':envoy('compact')?'An envoy is already on the way':`Needs ${COMPACT_RULES.food} food`,label:`Propose a grazing compact · ${COMPACT_RULES.food} food`,hint:'Shared grass and calmer borders while it lasts'});handlers.ally=delegate('compact','An envoy carries the compact.');}
 if(n.canMarry){actions.push({id:'marry',available:true});handlers.marry=()=>dispatchText(engine,{kind:'marry-houses',team});}
 actions.push({id:'leave',available:true});handlers.leave=()=>({ok:true,close:true});
 gateLeaderActions(g,team,actions,undefined,n.peace?.incoming?.term); // languages games: lock by tier with the cause
 return {team,name:leader?personName(leader):`Ruler of ${n.name}`,society:n.name,role:leader?.type==='leader'?'Leader':'Envoy',mood:relationMood(engine,team),manner:n.voice?.manner??mannerOfTeam(engine,team),culture:cultureStyle(cultureLabel(g.state.seed,team)),speakerId:leader?.id,actions,handlers};
}

/** Animated leader figure: the person's own genome portrait, breathing, with gestures and an expression that follows mood. */
function LeaderFigure({engine,speakerId,name,expression,gesture,beat}:{engine:Engine;speakerId?:number;name:string;expression:ReturnType<typeof leaderScreenView>['expression'];gesture:string;beat:number}){
 const who=useMemo(()=>speakerId===undefined?null:lookOfPerson(engine,speakerId),[engine,speakerId]);
 const era=who?engine.game.tribe(who.u.team)?.age??0:0;
 const spec=who?portraitSpec(who.look,who.ind,{era,mood:faceForExpression(expression),cold:era<=0}):null;
 return <div className="ls-figure" data-expression={expression}>
  <div key={`${gesture}:${beat}`} className={`ls-gesture ls-g-${gesture}`}>
   <div className="ls-breathe">{spec?<ContactPortrait spec={spec} name={name} width={300} floating className="ls-portrait"/>:<div className="ls-silhouette" aria-label={`Portrait of ${name}`} role="img"/>}</div>
  </div>
 </div>;
}

/** The leader screen: themed backdrop, animated leader, their line, and 2-5 options built by leaderScreenView. */
export function LeaderScreen({engine,model,onClose,more,onDismiss,start=null}:{/** begin at the goods: they came to trade */start?:null|'trade';engine:Engine;model:LeaderScreenModel;onClose:()=>void;more?:ReactNode;onDismiss?:()=>void}){
 const [last,setLast]=useState<LeaderReaction|null>(null),[beat,setBeat]=useState(0),[panel,setPanel]=useState<null|'talk'|'trade'|'more'>(start),[busy,setBusy]=useState(false);
 const [topic,setTopic]=useState<LeaderTopic>('welcome');
 // UI6 / BT12-3: the docked card clamps the line to two lines (CSS) and offers "more" only when the line really is longer; a new line starts clamped again.
 const lineRef=useRef<HTMLDivElement>(null),[expand,setExpand]=useState(false),[over,setOver]=useState(false);
 useEffect(()=>{setExpand(false);},[beat]);
 useLayoutEffect(()=>{const el=lineRef.current;if(!el||expand)return;const m=()=>setOver(el.scrollHeight>el.clientHeight+1);m();
  if(typeof ResizeObserver==='undefined')return;const ro=new ResizeObserver(m);ro.observe(el);return()=>ro.disconnect();},[beat,expand,last,panel]);
 const [approach,setApproach]=useState<{at:number;person:number;stranger:number}|null>(null),[ended,setEnded]=useState<string|null>(null),[tick,setTick]=useState(0);
 // Languages games (L2): the line is shown as the subtitle the player follows; speech.speech holds the native line, subtitle words and tongue chip for L3.
 const encPerson=engine.game.state.encounter?engine.game.state.units.find(u=>u.id===engine.game.state.encounter!.person):undefined;
 const meetAt=encPerson?{x:encPerson.x,z:encPerson.z}:undefined,speech=speechLineWrap(engine.game,model.team,meetAt),chip=tongueChip(engine.game,model.team,meetAt);
 const view=leaderScreenView({name:model.name,society:model.society,mood:model.mood,manner:model.manner,culture:model.culture,actions:model.actions,last,seed:(model.speakerId??model.team)+engine.game.state.seed,setting:'meeting',...(speech?{wrapLine:speech.wrap}:{})});
 const feeling=feelingTowardsUs(engine.game,model.team),[moves,setMoves]=useState<Move[]>([]);
 const choose=async(id:LeaderActionId)=>{
  const h=model.handlers[id];if(!h||busy)return;setBusy(true);
  try{const r=await h();engine.pushHud();if(r.close){onClose();return;}if(r.panel)setPanel(r.panel);setLast({action:id,ok:r.ok,text:r.text});const o=OFFER_OF[id];setMoves(o?moveFor(feeling,o,r.ok):id==='greet'||id==='talk'?['nod']:[]);setBeat(b=>b+1);}
  finally{setBusy(false);}
 };
 const g=engine.game,enc=g.state.encounter;
 const talkChoices=panel==='talk'&&enc?leaderDialogue(g,enc.person,enc.stranger,topic).choices.filter(c=>c.kind==='topic'):[];
 const tradeOpts=panel==='trade'&&enc?contactActions(g,enc.stranger,enc.person):null;
 const sub=(label:string,line:string|undefined,ok:boolean,onPick:()=>void,key:string)=><li key={key}><button type="button" className="ls-opt" data-tone={ok?'neutral':'firm'} onClick={onPick}><b>{label}</b>{line&&<small>{line}</small>}</button></li>;
 const meetingTrade=(id:string,offer?:string)=>{if(!enc)return;const r=performContactAction(g,id as never,enc.stranger,enc.person,offer);setLast({action:'trade',ok:r.accepted,text:r.report||r.reason});setBeat(b=>b+1);
  if(id==='approach-trade'&&r.accepted)setApproach({at:g.state.time,person:enc.person,stranger:enc.stranger});engine.pushHud();};
 // BT3-8: a Step closer approach is watched every second; when the stranger walks on or time runs out the carrier is freed and the panel says so.
 const approachStatus=approach?contactApproachStatus(g,approach.stranger,approach.person,approach.at):null;
 useEffect(()=>{if(!approach)return;const id=globalThis.setInterval(()=>setTick(t=>t+1),1000);return()=>globalThis.clearInterval(id);},[approach]);
 useEffect(()=>{if(!approach||!approachStatus)return;
  if(approachStatus.phase==='left'||approachStatus.phase==='timeout'){cancelContactApproach(g,approach.person);setApproach(null);setEnded(approachStatus.text);setLast({action:'trade',ok:false,text:approachStatus.text});setBeat(b=>b+1);engine.pushHud();}
  else if(approachStatus.phase==='arrived'){setApproach(null);setLast({action:'trade',ok:true,text:approachStatus.text});setBeat(b=>b+1);}
 },[approach,approachStatus?.phase,tick]);
 const stopWaiting=()=>{if(approach)cancelContactApproach(g,approach.person);setApproach(null);setLast({action:'trade',ok:false,text:'You stop waiting. Your carrier goes back to work.'});setBeat(b=>b+1);engine.pushHud();};
 const endMeeting=()=>{answerEncounter(g,'greet');engine.pushHud();onClose();};
 return <div className="ls" data-culture={view.backdrop.culture} data-sky={view.backdrop.sky} data-mood={model.mood}>
  <div className="ls-stage" aria-hidden="true"><i className="ls-hills"/><i className="ls-fire"/></div>
  {/* the small card that stands beside a running game has no room for a figure */}
  {!onDismiss&&<LeaderView key={model.speakerId??model.team} dressKey={`${model.speakerId}:${g.tribe(model.team)?.age}`} dressed={()=>dressedOf(g,model.team,model.speakerId)} bearing={bearing(feeling)} moves={moves} beat={beat} name={model.name}
   fallback={<LeaderFigure engine={engine} speakerId={model.speakerId} name={model.name} expression={view.expression} gesture={view.gesture} beat={beat}/>}/>}
  <section className="ls-panel" aria-labelledby="ls-name">
   <header className="ls-head"><SocietyFlag game={g} team={model.team}/><div><h2 id="ls-name">{model.name}</h2><p>{model.role} of {model.society}</p></div>{onDismiss&&<button type="button" className="ls-dismiss" aria-label="Close this meeting (observe)" title="Close (Esc)" onClick={onDismiss}>×</button>}</header>
   <div className="ls-talk">
   {chip&&!last&&<FirstContactLine engine={engine} team={model.team} at={meetAt}/>}
   <blockquote className="ls-line" role="log" aria-live="polite" aria-label="Leader says" data-tier={chip?.tier} data-clamp={expand?undefined:'2'} data-over={over?'1':undefined}><div key={beat} ref={lineRef}>{speech?.speech?<SpeechLine speech={speech.speech} fallback={view.line}/>:<p>{view.line}</p>}</div>{over&&<button type="button" className="ls-more" aria-expanded={expand} onClick={()=>setExpand(v=>!v)}>{expand?'less':'more'}</button>}</blockquote>
   {chip&&<TongueChip engine={engine} team={model.team} at={meetAt}/>}
   </div>
   {!panel&&chip?.tier==='gestures'&&<div className="ls-replies"><GestureChoices options={view.options.map(o=>({id:o.id,disabled:o.disabled,reason:o.reason}))} busy={busy} onPick={id=>void choose(id as LeaderActionId)}/></div>}
   {!panel&&chip?.tier!=='gestures'&&<div className="ls-replies"><ul className="ls-opts" aria-label="Reply">{view.options.map(o=><li key={o.id}><button type="button" className="ls-opt" data-option={o.id} data-tone={o.tone} disabled={o.disabled||busy} title={o.reason||o.hint} onClick={()=>void choose(o.id)}><b>{o.label}</b>{(o.reason||o.hint)&&<small>{o.disabled?o.reason:o.hint}</small>}</button></li>)}</ul></div>}
   {panel&&<div className="ls-sub">
    <button type="button" className="ls-back" onClick={()=>setPanel(null)}><ChevronLeft size={18}/>Back</button>
    {panel==='talk'&&enc&&<ul className="ls-opts">{talkChoices.map(c=>c.blocked?sub(c.label,c.blocked,false,()=>{setLast({action:'talk',ok:false,text:c.blocked});setBeat(b=>b+1);},c.id):sub(c.label,undefined,true,()=>{const next=leaderDialogue(g,enc.person,enc.stranger,c.topic);setTopic(c.topic!);setLast({action:'talk',ok:!next.issue,text:next.issue||next.reply});setBeat(b=>b+1);},c.id))}</ul>}
    {panel==='trade'&&ended&&<ul className="ls-opts">{sub('End the meeting',ended,true,endMeeting,'end')}</ul>}
    {panel==='trade'&&enc&&tradeOpts&&!ended&&<><ul className="ls-opts">
     {approachStatus?.phase==='walking'&&sub('Stop waiting',approachStatus.text,false,stopWaiting,'stop')}
     {tradeOpts.trade.options.map(o=>sub(o.label,undefined,true,()=>meetingTrade('trade',o.id),o.id))}
     {!approach&&!tradeOpts.trade.options.length&&(tradeOpts.invite.reason===null?sub('Invite them to your village','They walk to your hall; trade there.',true,()=>meetingTrade('invite-trade'),'invite'):tradeOpts.approach.reason===null?sub('Step closer to trade',undefined,true,()=>meetingTrade('approach-trade'),'approach'):<li key="none" className="ls-quiet">{tradeOpts.trade.reason}</li>)}
    </ul>
    <div className="ls-quiet"><TradedTeachingActions engine={engine} teacherId={enc.stranger} personId={enc.person} open quietWhenEmpty/></div>
    <div className="ls-quiet"><CaptiveSaleActions engine={engine} buyerId={enc.stranger}/></div></>}
    {panel==='trade'&&!enc&&<div className="ls-legacy">{knownSettlement(g,model.team)?<TradeProposal engine={engine} team={model.team} expanded/>:<p>Find their settlement before sending a shipment.</p>}</div>}
    {panel==='more'&&more}
   </div>}
  </section>
 </div>;
}
/** Court mode: the Council opens a neighbour's leader as a full-screen overlay. Escape closes it (and only it). */
export function CourtLeaderScreen({engine,neighbour,onClose,start}:{start?:'trade';engine:Engine;neighbour:CourtNeighbour;onClose:()=>void}){
 useEscapeClose(onClose,true);
 const model=courtModel(engine,neighbour);
 return <div className="ls-overlay" role="dialog" aria-modal="true" aria-label={`Meeting the leader of ${neighbour.name}`} data-ui>
  <button type="button" className="ls-close" aria-label="Close" onClick={onClose}>×</button>
  <LeaderScreen engine={engine} model={model} onClose={onClose} start={start}/>
 </div>;
}
