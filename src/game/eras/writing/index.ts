/** Writing grows out of counting. While a people is small, one good memory holds its stores, dues and bargains. Past that, things go missing.
 *  Marks and seals, then tallies, stretch memory. Lists need scribes: grown people at the tablet house who are not in the fields. Lists give
 *  true counts and room to run more; they also mean dues are never forgotten, and people feel it. Letters carry orders as given, so more
 *  towns can be held, and deals outlive those who made them. Crafts set down on tablets outlive the last master, if somebody can still read.
 *  Few can: when the scribes die, the script dies with them, the letters stop and far towns slip away. A script of few signs, made from
 *  somebody else's, can be learned by many. All of it is a service that runs out, a good in store or a craft held by living people.
 * Sources: Schmandt-Besserat, From Accounting to Writing (University of Texas); The Met on the alphabet, made by Semitic speakers from Egyptian signs
 * and carried by merchants (docs/ERAS-STATUS.md). That few signs spread more widely is general knowledge [UNVERIFIED]. Amounts are game units. */
import type {Game} from '../../sim';
import type {ReportInput} from '../../realm/reports';
import {registerCounterReader,registerProductionPracticeHook,registerStorageLossModifier} from '../../extensions';
import {methodWorking,methodsOn,teamTracked} from '../../methods/state';
import {contactsOf} from '../../methods/minds';
import {setTerm,termOn} from '../state';
import {serviceOn} from '../../ages/serving';
import {registerCardNote,registerPeace} from '../hooks';
import {yearScaleOf,yearSecondsOf} from '../../calendarPacing';

export const WRITING={/** what memory holds, by the best craft a people has for counting */memory:6,seals:10,tallies:15,lists:40,/** spoilage and theft added when twice too much is kept in the head */muddle:.25,
 /** how long a count or a round of letters serves, in a Classic year */term:500,lettersHold:2,alphabetHold:1,accountsRoom:32,resent:3,/** metres an unwritten message goes in a second */walk:3,far:150,lateMost:240} as const;
const works=(g:Game,team:number,id:string)=>methodsOn(g)&&teamTracked(g,team)&&methodWorking(g,team,id);
export const canRead=(g:Game,team:number)=>works(g,team,'record.lists')||works(g,team,'record.alphabet');
export const accountsKept=(g:Game,team:number)=>canRead(g,team)&&termOn(g.state,'accounts:'+team);
export const lettersSent=(g:Game,team:number)=>canRead(g,team)&&works(g,team,'record.letters')&&termOn(g.state,'letters:'+team);
/** Scribes at work: what they set down serves for a while, then the world has moved on. */
registerProductionPracticeHook('writing:scribes',(g,ev)=>{const k=ev.recipe==='keepAccounts'?'accounts:':ev.recipe==='writeLetters'?'letters:':null;if(k)setTerm(g.state,k+ev.team,WRITING.term*yearScaleOf(g.state));});
type Load={at:number;load:number;halls:number};const loads=new WeakMap<Game,Map<number,Load>>();
/** All there is to keep in mind: people, stores, towns, bargains under way. */
function loadOf(g:Game,team:number):Load{
 let m=loads.get(g);if(!m)loads.set(g,m=new Map());const had=m.get(team);if(had&&g.state.time>=had.at&&g.state.time-had.at<10)return had;
 const t=g.tribe(team),halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)).length,year=yearSecondsOf(g.state);
 const deals=(g.state.tradeNeeds?.offers??[]).filter(o=>(o.from===team||o.to===team)&&g.state.time-o.createdAt<year).length;
 const r={at:g.state.time,halls,load:g.popNow(team)/20+((t?.food||0)+(t?.wood||0)+(t?.stone||0)+(t?.copper||0)+(t?.iron||0))/600+2*Math.max(0,halls-1)+Math.min(6,deals*.5)};m.set(team,r);return r;
}
export const memoryLoad=(g:Game,team:number)=>loadOf(g,team).load;
export const memoryRoom=(g:Game,team:number)=>accountsKept(g,team)?WRITING.lists:works(g,team,'record.tallies')?WRITING.tallies:works(g,team,'record.seals')?WRITING.seals:WRITING.memory;
/** How far a people has outgrown its memory (0 to 1). */
export const muddle=(g:Game,team:number)=>methodsOn(g)&&teamTracked(g,team)?Math.max(0,Math.min(1,memoryLoad(g,team)/memoryRoom(g,team)-1)):0;
registerStorageLossModifier('eras:muddle',(g,team)=>1+WRITING.muddle*muddle(g,team));
/** 'memory:load' what there is to remember; 'memory:halls' towns beyond the first; 'memory:foreign' peoples we deal with who write. */
registerCounterReader('memory',(g,team,key)=>key==='load'?Math.floor(memoryLoad(g,team)):key==='halls'?Math.max(0,loadOf(g,team).halls-1):key==='foreign'?contactsOf(g,team).filter(c=>canRead(g,c.team)).length:0);
/** Towns that can be held beyond what governors and custom allow. */
export const writtenHold=(g:Game,team:number)=>lettersSent(g,team)?WRITING.lettersHold+(works(g,team,'record.alphabet')?WRITING.alphabetHold:0):0;
/** Building room under good accounts. */
export const writtenRoom=(g:Game,team:number)=>accountsKept(g,team)?WRITING.accountsRoom:0;
/** A bargain both sides set down binds the house, not only the hand that made it. */
export const writtenDeal=(g:Game,a:number,b:number)=>works(g,a,'record.letters')&&works(g,b,'record.letters')&&canRead(g,a)&&canRead(g,b);
/** Crafts set down on tablets, where somebody can still read them. Reading itself is kept only by readers. */
export const recordsSpeak=(g:Game,team:number,methodId:string)=>!/^record\.(seals|tallies|lists|letters|alphabet)$/.test(methodId)&&canRead(g,team)&&((g.tribe(team)?.items as Record<string,number>|undefined)?.tablet??0)>0;
/** Signs by the hundred belong to those who use them daily; a script of few signs spreads like any other craft. */
export const fewKnow=(g:Game,team:number,methodId:string)=>!serviceOn(g,team,'lendBooks')&&(methodId==='record.lists'||methodId==='record.letters')&&!works(g,team,'record.alphabet');

/* ---------- news from far towns ---------- */
const waiting=new WeakMap<Game,{at:number;input:ReportInput}[]>();
/** Small news from a far town comes at the pace of a walker who has to remember it. Alarms, and things to decide, are never held back. */
export function newsDelay(g:Game,r:ReportInput):number{
 if(r.scope.kind!=='village'||r.severity!=='info'&&r.severity!=='notice'||r.options||!methodsOn(g)||!teamTracked(g,0)||lettersSent(g,0)||serviceOn(g,0,'broadcast'))return 0;
 const id=r.scope.hallId,halls=g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0),far=halls.find(b=>b.id===id),home=halls[0];if(!far||!home||far===home)return 0;
 const d=Math.hypot(far.x-home.x,far.z-home.z);return d<WRITING.far?0:Math.min(WRITING.lateMost,d/WRITING.walk);
}
export function holdNews(g:Game,input:ReportInput,delay:number){const l=waiting.get(g)??[];waiting.set(g,l);if(l.length<64)l.push({at:g.state.time+delay,input});}
export function newsArrived(g:Game):ReportInput[]{const l=waiting.get(g);if(!l?.length)return [];const now=l.filter(x=>x.at<=g.state.time);if(now.length)waiting.set(g,l.filter(x=>x.at>g.state.time));return now.map(x=>x.input);}

/** One line for the hall's card. */
export function memoryNote(g:Game,team:number):string|null{
 if(!methodsOn(g)||!teamTracked(g,team))return null;const m=muddle(g,team);
 if(lettersSent(g,team))return `Letters reach every town: ${writtenHold(g,team)} more can be held`;
 if(m>0)return `Too much to remember: stores go missing (${Math.round(WRITING.muddle*m*100)}% more loss)`;
 return accountsKept(g,team)?'Scribes keep true counts':null;
}
registerCardNote('writing:memory',(g,b)=>b.type==='townhall'?memoryNote(g,b.team):b.type!=='tabletHouse'?null:!canRead(g,b.team)?'Nobody left here can read':[accountsKept(g,b.team)?'Stores are counted: less goes missing and more can be built':null,lettersSent(g,b.team)?'Letters go out: more towns can be held':null].filter(Boolean).join(' · ')||'Idle. Scribes can count stores or write letters');
registerPeace('writing:dues',(g,team)=>accountsKept(g,team)?{calm:-WRITING.resent,why:'Every due is written down and none is forgotten'}:null);
