/** The account of a war between two peoples: who fell, whose hosts were beaten, which towns changed hands. It says who is winning, for the rulers and for the player's screen alike,
 *  and a hall remembers every people it belonged to, so that a lost town is a reason to come back. Saved as state.warAccounts (absent = no war yet). */
import type {Game} from '../sim';
import type {GameState} from '../types';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {registerInvasionModifier} from '../invasionModifiers';
import {hostPower,type InvasionCampaign} from '../rivalInvasion';
import {societyPower} from '../rivalConquest';
import type {CapitulationState} from '../capitulation';
import {yearSecondsOf} from '../calendarPacing';
import {validLessons} from './tactics';
export type WarAccount={/** the lower team number */a:number;b:number;since:number;/** last blow, march or change of a town */lastAt:number;/** dead of a, of b */fallen:[number,number];/** hosts of a, of b that were beaten or turned back */beaten:[number,number];/** halls a took, b took */taken:[number[],number[]];/** campaigns already counted */seen:number[];/** when somebody last sent word */asked?:number};
export const ACCOUNT={look:5,most:64,town:.4,host:.18,fallen:.35,atGates:.15,power:.15,/** what a lost town adds to the wish to go back for it */claim:.45,past:6} as const;
const st=(s:object)=>s as GameState&{warAccounts?:WarAccount[]};
const pair=(x:number,y:number):[number,number]=>x<y?[x,y]:[y,x];
export const accountOf=(g:Game,x:number,y:number)=>{const [a,b]=pair(x,y);return st(g.state).warAccounts?.find(w=>w.a===a&&w.b===b);};
export function openAccount(g:Game,x:number,y:number):WarAccount{
 const old=accountOf(g,x,y);if(old)return old;const [a,b]=pair(x,y),list=st(g.state).warAccounts??=[];while(list.length>=ACCOUNT.most)list.shift();
 const w:WarAccount={a,b,since:g.state.time,lastAt:g.state.time,fallen:[0,0],beaten:[0,0],taken:[[],[]],seen:[]};list.push(w);return w;
}
export function closeAccount(g:Game,x:number,y:number){const s=st(g.state),[a,b]=pair(x,y);if(s.warAccounts)s.warAccounts=s.warAccounts.filter(w=>w.a!==a||w.b!==b);}
/** Who is winning, seen by `team`: -1 beaten .. 1 victorious. */
export function standing(g:Game,team:number,other:number):number{
 const w=accountOf(g,team,other);if(!w)return 0;const me=w.a===team?0:1,them=1-me,sum=w.fallen[0]+w.fallen[1];
 const live=g.state.rivalInvasion?.campaigns??[],gates=(t:number,o:number)=>live.some(c=>c.team===t&&c.target===o&&c.phase==='siege')?1:0;
 const mine=hostPower(g,team),theirs=societyPower(g,other,false),edge=Math.max(-1,Math.min(1,Math.log2(Math.max(.2,mine)/Math.max(.2,theirs))));
 const v=ACCOUNT.town*Math.max(-2.2,Math.min(2.2,w.taken[me].length-w.taken[them].length))+ACCOUNT.host*Math.max(-2,Math.min(2,w.beaten[them]-w.beaten[me]))+ACCOUNT.fallen*(w.fallen[them]-w.fallen[me])/(sum+6)+ACCOUNT.atGates*(gates(team,other)-gates(other,team))+ACCOUNT.power*edge;
 return Math.max(-1,Math.min(1,v));
}
/** Plain reasons, the weightiest first, for the player's screen. */
export function warTale(g:Game,team:number,other:number):string[]{
 const w=accountOf(g,team,other);if(!w)return [];const me=w.a===team?0:1,them=1-me,out:string[]=[],n=(k:number,one:string,many:string)=>`${k} ${k===1?one:many}`;
 if(w.taken[me].length)out.push(`We took ${n(w.taken[me].length,'town','towns')}`);if(w.taken[them].length)out.push(`They took ${n(w.taken[them].length,'town','towns')}`);
 if(w.beaten[them])out.push(`${n(w.beaten[them],'host of theirs','hosts of theirs')} beaten`);if(w.beaten[me])out.push(`${n(w.beaten[me],'host of ours','hosts of ours')} beaten`);
 if(w.fallen[0]+w.fallen[1])out.push(`Fallen: ${w.fallen[me]} ours, ${w.fallen[them]} theirs`);return out.length?out:['No battle yet'];
}
/** Called when a campaign ends: its dead and its fate go into the account. */
export function countCampaign(g:Game,c:InvasionCampaign){
 if(!c.initialArmy)return;const w=openAccount(g,c.team,c.target);if(w.seen.includes(c.id))return;w.seen.push(c.id);if(w.seen.length>24)w.seen.shift();const me=w.a===c.team?0:1;
 const dead=c.fallen??0,front=(g.state as {capitulation?:CapitulationState}).capitulation?.fronts.filter(f=>f.hallId===c.hallId&&f.attackerTeam===c.team&&f.openedAt>=c.createdAt).reduce((n,f)=>n+f.casualties,0)??0;
 w.fallen[me]+=dead;w.fallen[1-me]+=front;if(c.phase==='withdrawn'&&c.outcome!=='Peace was made')w.beaten[me]++;w.lastAt=g.state.time;
}
/** Halls that changed hands: remembered on the hall and in the account. */
const halls=new WeakMap<Game,Map<number,number>>(),due=new WeakMap<Game,number>();
export function watchHalls(g:Game){
 const was=halls.get(g),now=new Map<number,number>();
 for(const b of g.state.buildings){if(b.type!=='townhall'||b.hp<=0||b.team===3)continue;now.set(b.id,b.team);const old=was?.get(b.id);if(old===undefined||old===b.team)continue;
  b.pastTeams=[...(b.pastTeams??[]).filter(t=>t!==old),old].slice(-ACCOUNT.past);
  if(g.isFoe(old,b.team)){const w=openAccount(g,old,b.team),k=w.a===b.team?0:1;w.taken[1-k]=w.taken[1-k].filter(id=>id!==b.id);if(!w.taken[k].includes(b.id))w.taken[k].push(b.id);w.lastAt=g.state.time;}}
 halls.set(g,now);
}
/** Halls of `holder` that once were `team`'s. */
export const lostTo=(g:Game,team:number,holder:number)=>g.state.buildings.filter(b=>b.type==='townhall'&&b.hp>0&&b.team===holder&&!!b.pastTeams?.includes(team));
registerTickHook('war:account',g=>{const now=g.state.time,at=due.get(g)??0;if(now<at&&at-now<=ACCOUNT.look)return;due.set(g,now+ACCOUNT.look);watchHalls(g);});
registerInvasionModifier((g,from,to)=>lostTo(g,from,to).length?ACCOUNT.claim:0);
registerStateSanitizer('war:account',s=>{
 const x=st(s),n=s.tribes?.length??0;if(s.warLessons!==undefined&&!validLessons(s.warLessons,n))delete s.warLessons;
 const ok=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0,two=(v:unknown,f:(q:unknown)=>boolean)=>Array.isArray(v)&&v.length===2&&v.every(f),ids=(v:unknown)=>Array.isArray(v)&&v.length<=64&&v.every(ok);
 if(x.warAccounts!==undefined){if(!Array.isArray(x.warAccounts))delete x.warAccounts;else x.warAccounts=x.warAccounts.filter(w=>!!w&&ok(w.a)&&ok(w.b)&&w.a<w.b&&w.b<n&&ok(w.since)&&ok(w.lastAt)&&two(w.fallen,ok)&&two(w.beaten,ok)&&two(w.taken,ids)&&ids(w.seen)&&(w.asked===undefined||ok(w.asked))).slice(-ACCOUNT.most);}
 for(const b of s.buildings??[])if(b.pastTeams!==undefined&&(!Array.isArray(b.pastTeams)||b.pastTeams.length>ACCOUNT.past||!b.pastTeams.every(t=>Number.isInteger(t)&&t>=0&&t<n)))delete b.pastTeams;
});
export const warYears=(g:Game,w:WarAccount)=>(g.state.time-w.since)/yearSecondsOf(g.state);
