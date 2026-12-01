/**
 * Leader speech in the leader's language with a subtitle (design 8.1). Pure: (seed, languages, line, understanding) -> data.
 * - native: the line rendered word by word in their tongue (names kept as spoken).
 * - subtitle: one entry per word; a word resolves when hash(seed, language, concept) is under the understanding, so the same
 *   words always come first and resolved words only ever increase as understanding rises. Goods and number words have half
 *   the threshold. A word within one sound of the player's own word is always shown and marked recognised.
 * - At Fluent the subtitle is the full English line, unchanged.
 * Data only: UI components are package L3. Nothing here writes state.
 */
import type {Game} from '../sim';
import type {LangGenome} from './schema';
import {hash32} from '../rulerCore';
import {word,editDistance,CONCEPTS} from './lexicon';
import {understanding,teamLangNow,tierLabel,type Tier,type MeetingPoint,type Understanding} from './understanding';
import {causeCounts,CAUSE_WORDS,type LearnCause} from './learning';
import type {LeaderLineWrap} from '../leaderScreenDialogue';

export type SubtitleWord={text:string;known:boolean;recognised?:boolean};
export type LeaderSpeech={native:string;subtitle:SubtitleWord[];understood:number;tier:Tier;why:string[];
 /** language name, e.g. "Upland speech of the Krau" */name:string;lang:number;
 /** one-line tongue chip: "Upland speech of the Krau. You follow about half." */chip:string};

const LISTED=new Set(CONCEPTS);
const GOODS=new Set(['food','grain','bread','meat','fish','fruit','water','salt','wood','stone','copper','tin','iron','cloth','wool','hide','pot','tool','spear','bow','boat','gold','silver','seed','herd','timber','stores','goods']);
const NUMBERS=new Set(['one','two','three','four','five','six','seven','eight','nine','ten','many','few','all','none']);
/** Map an English word to a concept: a listed concept, its singular, or the word itself (which renders from a hash). */
export function conceptOf(w:string){
 const x=w.toLowerCase().replace(/'s$/,'').replace(/[^a-z'-]/g,'');
 if(LISTED.has(x))return x;
 if(x.endsWith('s')&&LISTED.has(x.slice(0,-1)))return x.slice(0,-1);
 return x;
}
/** The fixed point (0..1) at which a concept resolves for one language. Goods and numbers resolve at half. */
export function wordThreshold(seed:number,lang:number,concept:string){
 const t=hash32('sub',seed,lang,concept)/4294967296;return GOODS.has(concept)||NUMBERS.has(concept)?t*.5:t;
}
const FLUENT=.8;
const dots=(n:number)=>'·'.repeat(Math.max(2,Math.min(6,n)));
const capFirst=(s:string)=>s?s[0].toUpperCase()+s.slice(1):s;
/** Native line and subtitle for one English line. names = proper names to keep verbatim and always show. */
export function renderSpeech(seed:number,theirs:LangGenome,own:LangGenome|undefined,line:string,understood:number,names:readonly string[]=[]){
 const nameWords=new Set(names.flatMap(n=>n.split(/\s+/)).map(w=>w.replace(/[^A-Za-z'-]/g,'').toLowerCase()).filter(Boolean));
 const native:string[]=[],subtitle:SubtitleWord[]=[];
 for(const chunk of line.split(/\s+/).filter(Boolean)){
  const m=/^([^A-Za-z]*)([A-Za-z][A-Za-z'-]*)(.*)$/.exec(chunk);
  if(!m){native.push(chunk);subtitle.push({text:chunk,known:true});continue;}
  const [,pre,core,post]=m,isName=nameWords.has(core.toLowerCase());
  if(isName){native.push(chunk);subtitle.push({text:chunk,known:true});continue;}
  const c=conceptOf(core),theirW=word(theirs,c),up=core[0]===core[0].toUpperCase();
  native.push(pre+(up?capFirst(theirW):theirW)+post);
  if(understood>=FLUENT-1e-12){subtitle.push({text:chunk,known:true});continue;}
  if(own&&own.id!==theirs.id&&editDistance(theirW,word(own,c))<=1){subtitle.push({text:chunk,known:true,recognised:true});continue;}
  const known=own?.id===theirs.id||wordThreshold(seed,theirs.id,c)<understood;
  subtitle.push(known?{text:chunk,known:true}:{text:pre+dots(core.length)+post,known:false});
 }
 return {native:native.join(' '),subtitle};
}
export const followWords=(u:number)=>u>=.95?'every word':u>=.8?'nearly everything':u>=.6?'most of it':u>=.4?'about half':u>=.2?'a little':u>=.05?'a few words':'almost nothing';
/** Why the player understands as much as they do: kinship of tongues, logged events, interpreter. */
export function whyLines(g:Game,u:Understanding):string[]{
 const out:string[]=[];
 if(u.base>=.999)out.push('Your own speech');
 else if(u.base>0)out.push(`Close to your own speech (${u.distanceWhy})`);
 else out.push(`A distant tongue (${u.distanceWhy})`);
 const counts=causeCounts(g,u.lang),parts:string[]=[];
 for(const [cause,n] of counts){const w=CAUSE_WORDS[cause as LearnCause];parts.push(w?`${n} ${n===1?w[0]:w[1]}`:`${n} ${cause}`);}
 if(parts.length)out.push(parts.join(', '));
 if(u.related>.05)out.push('A cousin tongue you know helps');
 if(u.interpreter)out.push(u.interpreter.via==='chain'?`${u.interpreter.name} is interpreting for a price`:`${u.interpreter.name}${u.interpreter.native?', born among them,':''} is interpreting`);
 return out;
}
/** The full speech record for a society's line. undefined when the feature is off or either side has no language. */
export function speechFor(g:Game,team:number,line:string,opts:{at?:MeetingPoint;names?:readonly string[];understanding?:Understanding}={}):LeaderSpeech|undefined{
 if(!g.state.languages||!line)return undefined;
 const u=opts.understanding??understanding(g,team,opts.at),theirs=teamLangNow(g,team);if(!u||!theirs)return undefined;
 const r=renderSpeech(g.state.seed,theirs,teamLangNow(g,0),line,u.value,opts.names);
 const why=whyLines(g,u);
 return {native:r.native,subtitle:r.subtitle,understood:u.value,tier:u.tier,why,name:u.name,lang:u.lang,chip:`${u.name}. You follow ${followWords(u.value)} (${tierLabel(u.tier)}).`};
}
export const subtitleText=(s:Pick<LeaderSpeech,'subtitle'>)=>s.subtitle.map(w=>w.text).join(' ');
/**
 * A wrapLine for leaderScreenView (E3). Returns undefined when the feature is off, so the screen is unchanged. The wrapped line
 * is the subtitle text (what the player follows; the English line at Fluent); the full speech record of the last wrapped line
 * (native line, subtitle words, tongue chip) is kept on the returned object for the L3 components. Game narration
 * (ctx.source 'game') is not the leader speaking and is left as written.
 */
export function speechLineWrap(g:Game,team:number,at?:MeetingPoint):{wrap:LeaderLineWrap;speech?:LeaderSpeech}|undefined{
 if(!g.state.languages||!teamLangNow(g,team)||!teamLangNow(g,0))return undefined;
 const out:{wrap:LeaderLineWrap;speech?:LeaderSpeech}={wrap:(line,ctx)=>{
  if(ctx.source==='game')return line;
  const sp=speechFor(g,team,line,{at,names:[ctx.speaker,ctx.society]});out.speech=sp;return sp?subtitleText(sp):line;
 }};
 return out;
}
