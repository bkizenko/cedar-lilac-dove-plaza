/**
 * How familiarity rises (design 3.4). Only physical events raise it, each logged with its cause; gains shrink as familiarity
 * nears 1. Registered as ONE society-event hook ('languages:learning'): no tick hook, zero per-step cost.
 * Opening a conversation gives nothing. Also the methods transfer modifier: foreign insight scales with understanding.
 */
import type {Game} from '../sim';
import type {SocietyEvent} from '../extensions';
import type {MethodTransferContext} from '../methods/state';
import type {LangId} from './schema';
import {LOG_CAP} from './schema';
import {addSpeaker,NATIVE_SKILL,GUEST_SKILL} from './interpreters';
import {understanding,mutualBase} from './understanding';

export type LearnCause='meeting'|'trade'|'visit'|'joined'|'lesson'|'guest'|'record';
/** Base gain per event before the (1 - familiarity) shrink. [UNVERIFIED tuning] */
export const LEARN_GAINS:Record<LearnCause,number>={meeting:.03,trade:.03,visit:.06,joined:.08,lesson:.06,guest:.15,record:.02};
/** A meeting counts once: further accepted actions with the same people inside this window add nothing. */
export const MEETING_WINDOW=60;
export const CAUSE_WORDS:Record<LearnCause,[string,string]>={meeting:['meeting','meetings'],trade:['trade','trades'],visit:['visit hosted','visits hosted'],joined:['person who came to live with you','people who came to live with you'],lesson:['lesson','lessons'],guest:['guest stay','guest stays'],record:['record studied','records studied']};

/** Raise the player's familiarity with a society's language. Returns the gain applied (0 when off, own tongue, or nothing to learn). */
export function learnLanguage(g:Game,team:number,cause:LearnCause):number{
 const s=g.state.languages;if(!s||team===0)return 0;
 const lang:LangId|undefined=s.byTeam[String(team)];if(lang===undefined||lang===s.byTeam['0'])return 0;
 const now=g.state.time;
 if(cause==='meeting'&&s.log.some(l=>l.lang===lang&&l.cause==='meeting'&&now-l.at<MEETING_WINDOW&&now>=l.at))return 0;
 const k=s.known[String(lang)]??0,gain=LEARN_GAINS[cause]*(1-k);if(!(gain>1e-6))return 0;
 s.known[String(lang)]=Math.min(1,k+gain);
 s.log.push({at:now,lang,cause,gain});if(s.log.length>LOG_CAP)s.log.splice(0,s.log.length-LOG_CAP);
 return gain;
}
/** The 'languages:learning' society-event hook. Only events where the player is the receiving side count. */
export function onLanguageSocietyEvent(g:Game,ev:SocietyEvent){
 const s=g.state.languages;if(!s||ev.team!==0)return;
 if(ev.kind==='meeting')learnLanguage(g,ev.other,'meeting');
 else if(ev.kind==='trade')learnLanguage(g,ev.other,ev.via==='visitor'?'visit':'trade');
 else if(ev.kind==='lesson')learnLanguage(g,ev.other,'lesson');
 else if(ev.kind==='record')learnLanguage(g,ev.other,'record');
 else if(ev.kind==='guestReturned')guestReturned(g,ev.other,ev.unitId);
 else if(ev.kind==='joined'){
  const lang=s.byTeam[String(ev.from)];if(lang===undefined||lang===s.byTeam['0'])return;
  if(s.speakers.some(x=>x.unitId===ev.unitId&&x.lang===lang))return; // once per person
  learnLanguage(g,ev.from,'joined');addSpeaker(s,g,ev.unitId,lang,NATIVE_SKILL);
 }
}
/** A guest sent to live at their hall and returned (design 3.4): large gain, and the person returns as an interpreter. For P2/envoy callers. */
export function guestReturned(g:Game,team:number,unitId:number){
 const s=g.state.languages;if(!s)return 0;const lang=s.byTeam[String(team)];if(lang===undefined)return 0;
 const gain=learnLanguage(g,team,'guest');addSpeaker(s,g,unitId,lang,GUEST_SKILL);return gain;
}
/**
 * Methods transfer modifier ('languages:transfer'): foreign insight scales with understanding. Watching and worked examples need
 * few words; lessons and records need many. Off (no state.languages) or unknown language = factor 1.
 */
export function languageTransferFactor(g:Game,ctx:MethodTransferContext):number{
 if(!g.state.languages)return 1;
 const u=ctx.toTeam===0?understanding(g,ctx.fromTeam)?.value:ctx.fromTeam===0?understanding(g,ctx.toTeam)?.value:mutualBase(g,ctx.fromTeam,ctx.toTeam);
 if(u===undefined)return 1;
 if(ctx.channel==='watching'||ctx.channel==='example'||ctx.channel==='practice')return .6+.4*u;
 if(ctx.channel==='captive'||ctx.channel==='inherited')return 1;
 return .25+.75*u;
}
/** Counts of logged causes for one language, for the "why" line. */
export function causeCounts(g:Game,lang:LangId){
 const out=new Map<string,number>();for(const l of g.state.languages?.log??[])if(l.lang===lang)out.set(l.cause,(out.get(l.cause)??0)+1);return out;
}
