/**
 * V1 victory paths (claude/MASTER-BACKLOG-RECONCILED.md MIL-09: prosperity, commerce, dominion, knowledge, legacy, with continuation).
 *
 * Optional saved state `state.victory`, created by the new-game option victoryVersion 1. Absent = off: the tick hook, the society
 * event hook and the view return at once, so old saves and default games are unchanged. The existing hall-fall defeat and
 * last-rival conquest win in sim.ts checkVictory are untouched and still end the run.
 *
 * A path is reached when its measure holds for its hold time (some hold for part of a year so a one-day spike does not count).
 * Reaching one never ends the run: it is written to state.victory.won, announced once, and the game keeps playing. A path can be
 * reached once; later paths stack. Measures read only state that already exists (halls, food reserve, trade meetings, rival
 * peace terms, working methods or age, wonders and the quest ledger), so nothing here changes the simulation.
 * Deterministic: no Math.random, no wall clock. Hard caps on every list.
 */
import {isNomad} from './nomads';
import type {Game} from './sim';
import type {GameState} from './types';
import {registerTickHook,registerSocietyEventHook,registerStateSanitizer,type SocietyEvent} from './extensions';
import {isRivalTeam} from './factions';
import {reserveSeconds} from './settlement';
import {playerHalls} from './quests/runtime';
import {score,STREAMS} from './glory';
import {wonderPrestige} from './wonderEffects';
import {methodsEnabled} from './methods/index';
import {methodWorking} from './methods/state';
import {lifeEvent} from './communities';
import {STARS,starShipOf,starsProgress} from './eras/solar/colony';

export const VICTORY_PATHS=['prosperity','commerce','dominion','knowledge','legacy','stars'] as const;
export type VictoryPath=typeof VICTORY_PATHS[number];
export const VICTORY_RULES=Object.freeze({
 version:1,checkSeconds:10,maxPartners:8,maxWon:VICTORY_PATHS.length,
 /** prosperity: Classical age or later, this many people, and a food reserve of this fraction of a year, held for a year */prosperity:{age:3,people:80,reserveYear:.5,holdYears:1},
 /** commerce: trade meetings with this many different societies and this many meetings in all */commerce:{partners:3,meetings:20},
 /** dominion: finished halls plus subject or fallen rivals, held for a quarter of a year */dominion:{halls:3,subjects:2,holdYears:.25},
 /** knowledge: Renaissance age, and when discovery by practice is on, this many working methods */knowledge:{age:5,methods:12},
 /** legacy: ambition ledger renown with this many active streams, or this much wonder prestige */legacy:{renown:200,streams:4,wonderPrestige:60},
});
export type VictoryWin={path:VictoryPath;at:number;text:string};
export type VictoryState={version:1;
 /** trade meetings the player has had with rival societies, and the distinct partners (team ids) */trades:number;partners:number[];
 /** path -> game time its measure first held (cleared when it stops holding) */since:Partial<Record<VictoryPath,number>>;
 won:VictoryWin[];
 /** how many entries of won the player has already been shown (the screen opens while shown < won.length) */shown:number;
 nextCheckAt:number};
export const emptyVictoryState=():VictoryState=>({version:1,trades:0,partners:[],since:{},won:[],shown:0,nextCheckAt:0});
export const victoryEnabled=(s:Pick<GameState,'victory'>)=>s.victory!==undefined;
export function ensureVictoryState(s:GameState){s.victory??=emptyVictoryState();return s.victory;}

export const PATH_INFO:Record<VictoryPath,{name:string;goal:string;win:string}>={
 prosperity:{name:'A Land of Plenty',goal:'Reach the Classical Age with a large, well-fed people and keep the stores full for a year.',win:'Your people have eaten well for a full year. Children here do not remember hunger.'},
 commerce:{name:'The Crossroads',goal:'Trade with several different societies, again and again.',win:'Strangers from many peoples know the road to your hall, and your goods are carried far beyond it.'},
 dominion:{name:'A Wide Dominion',goal:'Hold several halls and bring rival peoples under tribute, puppet rule or annexation.',win:'Your halls and your tributaries cover the land. Few would now cross you.'},
 knowledge:{name:'The Keepers of Craft',goal:'Reach the Renaissance Age; with discovery by practice, keep many methods in daily use.',win:'What your people learned is kept, taught and improved. Your craft will outlast you.'},
 stars:{name:'To Another Star',goal:'Live on several worlds, then send a town of people to another star.',win:'A town of your people has left the Sun behind. None of them will see the end of the road. Their children will.'},
 legacy:{name:'A Name That Lasts',goal:'Earn great renown across many streams of glory, or raise wonders.',win:'Your name is on stone and in songs. The ages to come will know who stood here.'},
};

const yearOf=(g:Game)=>g.state.yearLength??1800;
function subjectsOf(g:Game){let n=0;for(const t of g.state.tribes){if(!isRivalTeam(t.id)||isNomad(g,t.id))continue;if(!t.alive||t.peaceTerm==='tribute'||t.peaceTerm==='forcedLabor'||t.peaceTerm==='puppet'||t.peaceTerm==='annexation')n++;}return n;}
function workingMethods(g:Game){const m=g.state.methods?.teams?.['0'];if(!m)return 0;let n=0;for(const [id,r] of Object.entries(m))if(methodWorking(g,0,id)&&!(r.provenance.length&&r.provenance.every(p=>p.kind==='unrecorded')))n++;return n;} // what the forebears handed down was not learned here
function wonderPoints(g:Game){try{return wonderPrestige(g.state,0).total;}catch{return 0;}}

export type Measure={path:VictoryPath;met:boolean;/** 0..1 */progress:number;lines:string[]};
/** Pure read of where each path stands. Never mutates. */
export function measurePaths(g:Game):Measure[]{
 const s=g.state,v=s.victory,R=VICTORY_RULES,t=g.tribe(0),halls=playerHalls(g).length,pop=g.popNow(0);
 const c01=(x:number)=>Math.max(0,Math.min(1,x));
 const out:Measure[]=[];
 {const p=R.prosperity,reserve=reserveSeconds(g,0),need=yearOf(g)*p.reserveYear,ageOk=t.age>=p.age,pplOk=pop>=p.people,resOk=reserve>=need;
  out.push({path:'prosperity',met:ageOk&&pplOk&&resOk&&halls>0,progress:c01((c01(t.age/p.age)+c01(pop/p.people)+c01(reserve/need))/3),lines:[`Age ${t.age}/${p.age}`,`People ${pop}/${p.people}`,`Food reserve ${Math.round(c01(reserve/need)*100)}%`]});}
 {const p=R.commerce,partners=v?.partners.length??0,trades=v?.trades??0;
  out.push({path:'commerce',met:partners>=p.partners&&trades>=p.meetings,progress:c01((c01(partners/p.partners)+c01(trades/p.meetings))/2),lines:[`Partners ${partners}/${p.partners}`,`Trade meetings ${trades}/${p.meetings}`]});}
 {const p=R.dominion,sub=subjectsOf(g);
  out.push({path:'dominion',met:halls>=p.halls&&sub>=p.subjects,progress:c01((c01(halls/p.halls)+c01(sub/p.subjects))/2),lines:[`Halls ${halls}/${p.halls}`,`Subject or fallen rivals ${sub}/${p.subjects}`]});}
 {const p=R.knowledge,useMethods=methodsEnabled(s),m=useMethods?workingMethods(g):0,ageOk=t.age>=p.age,mOk=!useMethods||m>=p.methods;
  out.push({path:'knowledge',met:ageOk&&mOk,progress:c01(useMethods?(c01(t.age/p.age)+c01(m/p.methods))/2:t.age/p.age),lines:[`Age ${t.age}/${p.age}`,...(useMethods?[`Working methods ${m}/${p.methods}`]:[])]});}
 {const p=R.legacy,q=s.quests,renown=q?score(q.ledger):0,active=q?STREAMS.filter(k=>q.ledger[k]>=4).length:0,wp=wonderPoints(g);
  const ledgerOk=renown>=p.renown&&active>=p.streams,wonderOk=wp>=p.wonderPrestige;
  out.push({path:'legacy',met:ledgerOk||wonderOk,progress:c01(Math.max((c01(renown/p.renown)+c01(active/p.streams))/2,wp/p.wonderPrestige)),lines:[`Renown ${renown}/${p.renown} across ${active}/${p.streams} streams`,`Wonder prestige ${wp}/${p.wonderPrestige}`]});}
 {const p=starsProgress(g,0),gone=!!starShipOf(g,0);
  out.push({path:'stars',met:gone,progress:gone?1:c01((c01(t.age/9)*2+c01(p.worlds/STARS.worlds)+c01(p.closed/STARS.closed))/5),lines:[`Age ${t.age}/9`,`Worlds ${p.worlds}/${STARS.worlds}`,`Towns that need nobody ${p.closed}/${STARS.closed}`]});}
 return out;
}
const holdSeconds=(g:Game,p:VictoryPath)=>p==='prosperity'?yearOf(g)*VICTORY_RULES.prosperity.holdYears:p==='dominion'?yearOf(g)*VICTORY_RULES.dominion.holdYears:0;

/** Review the paths (about every checkSeconds). Returns the paths reached on this call. Without state.victory returns []. */
export function reviewVictory(g:Game,force=false):VictoryPath[]{
 const v=g.state.victory;if(!v||g.state.founding||g.state.ended)return[];
 const now=g.state.time;if(!force&&now>=v.nextCheckAt-VICTORY_RULES.checkSeconds&&now<v.nextCheckAt)return[];
 v.nextCheckAt=now+VICTORY_RULES.checkSeconds;
 const reached:VictoryPath[]=[];
 for(const m of measurePaths(g)){
  if(v.won.some(w=>w.path===m.path)){delete v.since[m.path];continue;}
  if(!m.met){delete v.since[m.path];continue;}
  v.since[m.path]??=now;
  if(now-(v.since[m.path] as number)>=holdSeconds(g,m.path)){
   const info=PATH_INFO[m.path];v.won.push({path:m.path,at:now,text:info.win});delete v.since[m.path];reached.push(m.path);
   lifeEvent(g,0,`${info.name}: ${info.win}`);g.banner(`${info.name} — the run goes on.`,6);g.onSfx('win');
  }
 }
 return reached;
}
/** The player has read the victory screen. The run continues either way. */
export function dismissVictory(g:Game){const v=g.state.victory;if(!v)return false;v.shown=v.won.length;return true;}

export type VictoryView={won:{path:VictoryPath;name:string;text:string;at:number}[];open:{path:VictoryPath;name:string;goal:string;progress:number;lines:string[]}[];pending:boolean;score:number};
export function victoryView(g:Game):VictoryView|null{
 const v=g.state.victory;if(!v)return null;
 const ms=measurePaths(g);
 return{won:v.won.map(w=>({path:w.path,name:PATH_INFO[w.path].name,text:w.text,at:w.at})),
  open:ms.filter(m=>!v.won.some(w=>w.path===m.path)).map(m=>({path:m.path,name:PATH_INFO[m.path].name,goal:PATH_INFO[m.path].goal,progress:Math.round(m.progress*100)/100,lines:m.lines})),
  pending:v.shown<v.won.length,score:v.won.length};
}

function onSociety(g:Game,ev:SocietyEvent){
 const v=g.state.victory;if(!v||ev.kind!=='trade'||ev.team!==0||!isRivalTeam(ev.other))return;
 v.trades=Math.min(1e6,v.trades+1);
 if(!v.partners.includes(ev.other)&&v.partners.length<VICTORY_RULES.maxPartners)v.partners.push(ev.other);
}
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
/** Repairs state.victory in place; drops it when it is not a version 1 record. Never throws. */
export function sanitizeVictoryState(s:GameState){
 const raw=(s as {victory?:unknown}).victory;if(raw===undefined)return;
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||(raw as {version?:unknown}).version!==1){delete (s as {victory?:unknown}).victory;return;}
 const r=raw as Record<string,unknown>,paths=VICTORY_PATHS as readonly string[];
 const won:VictoryWin[]=[];
 if(Array.isArray(r.won))for(const w of r.won){if(!w||typeof w!=='object')continue;const x=w as Record<string,unknown>;
  if(typeof x.path!=='string'||!paths.includes(x.path)||won.some(y=>y.path===x.path)||!fin(x.at)||x.at<0)continue;
  won.push({path:x.path as VictoryPath,at:x.at,text:typeof x.text==='string'?x.text.slice(0,300):PATH_INFO[x.path as VictoryPath].win});}
 const since:Partial<Record<VictoryPath,number>>={};
 if(r.since&&typeof r.since==='object')for(const p of VICTORY_PATHS){const x=(r.since as Record<string,unknown>)[p];if(fin(x)&&x>=0)since[p]=x;}
 const partners=(Array.isArray(r.partners)?r.partners.filter((x):x is number=>Number.isInteger(x)&&(x as number)>0&&x!==3):[]).filter((x,i,a)=>a.indexOf(x)===i).slice(0,VICTORY_RULES.maxPartners);
 s.victory={version:1,trades:fin(r.trades)&&r.trades>=0?Math.min(1e6,Math.floor(r.trades)):0,partners,since,won,
  shown:Math.max(0,Math.min(won.length,fin(r.shown)?Math.floor(r.shown):0)),nextCheckAt:fin(r.nextCheckAt)&&r.nextCheckAt>=0?r.nextCheckAt:0};
}
registerTickHook('victory:review',g=>{if(g.state.victory)reviewVictory(g);});
registerSocietyEventHook('victory:trade',onSociety);
registerStateSanitizer('victory:schema',sanitizeVictoryState);
