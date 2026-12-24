/**
 * Language UI read model (claude/DESIGN-languages-civs-settlements.md 8.1, 8.2; package L3). Pure reads of state.languages:
 * every function returns undefined (or an empty list) when the feature is off. Nothing here writes state or runs per step.
 */
import type {Game} from '../sim';
import type {LangGenome} from './schema';
import {distance} from './distance';
import {word,editDistance} from './lexicon';
import {understanding,teamLangNow,genomeNow,tierLabel,tierMin,TIERS,type Tier,type MeetingPoint,type Understanding} from './understanding';
import {speakersFor} from './interpreters';
import {whyLines,followWords,wordThreshold,type LeaderSpeech} from './speech';

export type TongueChip={team:number;lang:number;name:string;tier:Tier;tierLabel:string;value:number;percent:number;follow:string;
 /** "Upland speech of the Krau. You follow about half." */text:string;why:string[];
 /** "Why: ..." joined for one line */whyLine:string};
/** The tongue chip for a society (design 8.1). undefined when off or the society has no language. */
export function tongueChip(g:Game,team:number,at?:MeetingPoint):TongueChip|undefined{
 const u=understanding(g,team,at);return u?chipOf(g,u):undefined;
}
function chipOf(g:Game,u:Understanding):TongueChip{
 const why=whyLines(g,u),follow=followWords(u.value);
 return {team:u.team,lang:u.lang,name:u.name,tier:u.tier,tierLabel:tierLabel(u.tier),value:u.value,percent:Math.round(u.value*100),follow,
  text:`${u.name}. You follow ${follow}.`,why,whyLine:why.length?`Why: ${why.join('; ')}.`:''};
}
/** The chip from an already-built speech record (leader screen). */
export function chipFromSpeech(s:LeaderSpeech):{text:string;whyLine:string;tier:Tier;tierLabel:string;percent:number}{
 return {text:s.chip,whyLine:s.why.length?`Why: ${s.why.join('; ')}.`:'',tier:s.tier,tierLabel:tierLabel(s.tier),percent:Math.round(s.understood*100)};
}

/** What each tier lets the player do, in one plain line. */
export const TIER_LINES:Record<Tier,string>={
 gestures:'Gestures only: greetings, gifts, goods pointed at.',
 'trade-talk':'Trade-talk: needs, trade, a ceasefire.',
 conversant:'Conversant: every topic, pacts and tribute terms.',
 fluent:'Fluent: marriage ties and the full story.'};
export const tierLine=(t:Tier)=>TIER_LINES[t];
/** Ticks for the understanding bar: where each tier begins (0..1). */
export const tierMarks=()=>TIERS.filter(t=>t.min>0).map(t=>({tier:t.id,label:t.label,at:t.min}));

/** The line shown before the first word is spoken (design 8.2). undefined when off. */
export function firstContactLine(g:Game,team:number,at?:MeetingPoint):string|undefined{
 const u=understanding(g,team,at);if(!u)return undefined;
 if(u.tier==='gestures')return u.base>=.1?'A strange tongue, but a few sounds ring familiar. Gestures only.':'A distant tongue. Gestures only.';
 if(u.tier==='trade-talk')return 'A far tongue. You catch trade words.';
 if(u.tier==='conversant')return 'A kindred tongue. You follow most of it.';
 return 'You speak as they do.';
}

/** Subtitle rows pairing each native word with what the player follows: dots for unresolved, a mark for recognised cognates. */
export type WordPair={native:string;text:string;known:boolean;recognised:boolean};
export function wordPairs(s:Pick<LeaderSpeech,'native'|'subtitle'>):WordPair[]{
 const nat=s.native.split(/\s+/).filter(Boolean);
 return s.subtitle.map((w,i)=>({native:nat[i]??w.text,text:w.text,known:w.known,recognised:!!w.recognised}));
}
export const resolvedCount=(s:Pick<LeaderSpeech,'subtitle'>)=>s.subtitle.filter(w=>w.known).length;

/** Gestures tier: reply choices as an icon and a short plain label. Icon keys are mapped to drawings by the UI. */
export type GestureIcon='greet'|'speak'|'point'|'offer'|'open-hands'|'accept'|'refuse'|'demand'|'clasp'|'ring'|'more'|'leave';
export const GESTURES:Record<string,{icon:GestureIcon;label:string}>={
 greet:{icon:'greet',label:'Greet'},talk:{icon:'speak',label:'Speak slowly'},trade:{icon:'point',label:'Point at goods'},gift:{icon:'offer',label:'Offer a gift'},
 peace:{icon:'open-hands',label:'Show open hands'},'accept-peace':{icon:'accept',label:'Accept'},'decline-peace':{icon:'refuse',label:'Refuse'},
 tribute:{icon:'demand',label:'Demand'},ally:{icon:'clasp',label:'Clasp hands'},marry:{icon:'ring',label:'Offer a bond'},more:{icon:'more',label:'More'},leave:{icon:'leave',label:'Part'}};
export const gestureChoice=(id:string)=>GESTURES[id]??{icon:'more' as GestureIcon,label:id};

// ---- Language page ----
const CAUSE_TEXT:Record<string,string>={meeting:'Met their people',trade:'Traded with them',visit:'Hosted their trader',joined:'One of theirs came to live with you',lesson:'A paid lesson',guest:'A guest stay among them',record:'Studied their record'};
export type LogRow={at:number;cause:string;text:string;gain:number};
export type InterpreterRow={unitId:number;name:string;skill:number;native:boolean;where:string};
export type GlossaryRow={concept:string;own:string;theirs:string;resolved:boolean;cognate:boolean};
export type RelatedRow={lang:number;name:string;distance:number;relation:string;known:number;own:boolean};
export type TonguePage={team:number;society:string;chip:TongueChip;unaided:number;marks:ReturnType<typeof tierMarks>;log:LogRow[];interpreters:InterpreterRow[];glossary:GlossaryRow[];related:RelatedRow[]};
export const GLOSSARY_CONCEPTS=['hello','farewell','thanks','yes','no','friend','peace','war','gift','trade','food','water','salt','wood','copper','iron','one','two','many','village','chief','give','take'] as const;

function whereIs(g:Game,u:{x:number;z:number}){
 const camp=g.campOf(0),d=Math.round(Math.hypot(u.x-camp.x,u.z-camp.z));
 return d<=30?'at your camp':`${d} m from your camp`;
}
export function glossaryFor(g:Game,theirs:LangGenome,value:number):GlossaryRow[]{
 const own=teamLangNow(g,0);if(!own)return [];
 return GLOSSARY_CONCEPTS.map(c=>{const w=word(theirs,c),o=word(own,c),cognate=own.id!==theirs.id&&editDistance(w,o)<=1;
  return {concept:c,own:o,theirs:w,cognate,resolved:value>=.8-1e-12||cognate||wordThreshold(g.state.seed,theirs.id,c)<value};});
}
export function relatedTongues(g:Game,theirs:LangGenome,limit=5):RelatedRow[]{
 const s=g.state.languages;if(!s)return [];const ownId=s.byTeam['0'];const out:RelatedRow[]=[];
 for(const x of s.langs){
  if(x.id===theirs.id)continue;const L=genomeNow(g,x.id);if(!L)continue;
  const d=distance(theirs,L),parent=theirs.parent===x.id,daughter=x.parent===theirs.id;
  if(!(d<=.5||parent||daughter))continue;
  out.push({lang:x.id,name:L.name,distance:d,relation:parent?'its parent tongue':daughter?'a daughter tongue':d<=.25?'a close cousin':'a cousin',known:s.known[String(x.id)]??0,own:x.id===ownId});
 }
 return out.sort((a,b)=>a.distance-b.distance).slice(0,limit);
}
/** One page per foreign tongue the player has met (any familiarity or logged contact), strongest first. Empty when off. */
export function languagePages(g:Game):TonguePage[]{
 const s=g.state.languages;if(!s)return [];const out:TonguePage[]=[];const ownId=s.byTeam['0'];const seen=new Set<number>();
 for(const [k,lang] of Object.entries(s.byTeam)){
  const team=Number(k);if(team===0||lang===ownId||seen.has(lang))continue;
  if(!((s.known[String(lang)]??0)>0)&&!s.log.some(l=>l.lang===lang))continue;
  const u=understanding(g,team);const theirs=teamLangNow(g,team);if(!u||!theirs)continue;seen.add(lang);
  out.push({team,society:g.tribe(team)?.name??u.name,chip:chipOf(g,u),unaided:u.unaided,marks:tierMarks(),
   log:s.log.filter(l=>l.lang===lang).slice().reverse().map(l=>({at:l.at,cause:l.cause,gain:l.gain,text:`${CAUSE_TEXT[l.cause]??l.cause} (+${Math.max(1,Math.round(l.gain*100))})`})),
   interpreters:speakersFor(g,theirs).map(x=>{const un=g.state.units.find(y=>y.id===x.unitId)!;return {unitId:x.unitId,name:un.name||`Resident ${un.id}`,skill:x.skill,native:x.native,where:whereIs(g,un)};}),
   glossary:glossaryFor(g,theirs,u.value),related:relatedTongues(g,theirs)});
 }
 return out.sort((a,b)=>b.chip.value-a.chip.value);
}

// ---- Party send-off ----
/** The nearest living foreign society (with a language) to a point. Used when a party has a heading but no named destination. */
export function nearestSociety(g:Game,at:{x:number;z:number}):number|undefined{
 const s=g.state.languages;if(!s)return undefined;let best:number|undefined,bd=Infinity;
 for(const t of g.state.tribes){
  if(t.id===0||t.id===3||!t.alive||s.byTeam[String(t.id)]===undefined||s.byTeam[String(t.id)]===s.byTeam['0'])continue;
  const c=g.campOf(t.id),d=Math.hypot(c.x-at.x,c.z-at.z);if(d<bd){bd=d;best=t.id;}
 }
 return best;
}
/**
 * Warning shown before a party leaves: nobody in it speaks to the destination society (no member is a recorded speaker of
 * that tongue or a cousin of it at trade-talk level or better). members = unit ids; 'realm' for caravans whose carriers are
 * chosen on leaving (warns only when nobody in the whole realm speaks it). undefined = no warning (or feature off).
 */
export function partySendOffWarning(g:Game,members:readonly number[]|'realm',team:number):string|undefined{
 const theirs=teamLangNow(g,team);if(!g.state.languages||!theirs||team===0)return undefined;
 const sp=speakersFor(g,theirs).filter(x=>members==='realm'||members.includes(x.unitId));
 if(sp.some(x=>x.skill>=tierMin('trade-talk')))return undefined;
 const u=understanding(g,team);if(!u)return undefined;
 const who=g.tribe(team)?.name??u.name;
 return `${members==='realm'?'No one among your people':'No one in this party'} speaks to ${who}. ${u.tier==='gestures'?'Expect gestures only.':`You follow only ${tierLabel(u.tier)}.`}`;
}
/** For an exploration party: warn about the society nearest its heading (or its home when it has none). */
export function explorationSendOffWarning(g:Game,members:readonly number[],goal?:{x:number;z:number}):string|undefined{
 if(!g.state.languages)return undefined;
 const team=nearestSociety(g,goal??g.campOf(0));return team===undefined?undefined:partySendOffWarning(g,members,team);
}
