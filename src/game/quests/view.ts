/** Read-only quest view for the UI (top-down and first-person alike). Plain data, second-person text. */
import type {Game} from '../sim';
import {score,STREAMS} from '../glory';
import {questWhere,questHasPlace,declineQuest} from './runtime';
import {goalProgress} from './ageGoals';
import type {QuestKind} from './schema';

export type QuestRow={id:number;kind:QuestKind;title:string;text:string;cult?:string;/** null: the quest has no place to look (BT3-7) */where:{x:number;z:number;meters:number;compass:string}|null;status:'open'|'done'|'lapsed';/** how far an age goal has come, "2/3" */progress?:string};
export type QuestsView={open:QuestRow[];recent:QuestRow[];renown:number;streams:{id:string;value:number}[]};
export function questsView(g:Game):QuestsView|null{
 const st=g.state.quests;if(!st)return null;
 const row=(q:typeof st.open[number]):QuestRow=>({id:q.id,kind:q.kind,title:q.title,text:q.text,cult:q.cult,where:questHasPlace(g,q)?questWhere(g,q):null,status:q.status,...(q.kind==='ageGoal'&&q.status==='open'?{progress:goalProgress(g,q)}:{})});
 return{open:[...st.open].sort((a,b)=>+(b.kind==='ageGoal')-+(a.kind==='ageGoal')).map(row),recent:st.closed.slice(-5).reverse().map(row),renown:score(st.ledger),streams:STREAMS.map(id=>({id,value:Math.round(st.ledger[id]*10)/10})).filter(x=>x.value>0)};
}
export {declineQuest};
