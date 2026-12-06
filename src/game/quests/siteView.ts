/** Read-only view of the site quests for the Journal (Journeys dock). Plain data, second person. Fog-respecting: a site shows its exact
 *  place only once it stands on explored ground; a rumour gives a bearing rounded to the nearest hundred metres and nothing else. */
import type {Game} from '../sim';
import {siteTemplate,type Template} from './siteDefs';
import {siteState,siteWhere,fitOf,approachNeeds,approachIssue,partyCandidates,type Where} from './sites';
import type {Site,Grade} from './siteSchema';

export type ApproachRow={id:string;label:string;note:string;risk:0|1|2;needs:string[];min:number;armed:number};
export type LeadRow={id:number;title:string;clue:string;giver:string|null;where:Where;approaches:ApproachRow[];status:'open'|'party'};
export type RumourRow={id:number;text:string;compass:string;metres:number};
export type PartyRow={id:number;siteId:number;title:string;approach:string;phase:'out'|'work';members:string[];arrived:number};
export type HistoryRow={id:number;title:string;status:'done'|'failed'|'passed';grade?:Grade;outcome:string;by:string;where:Where|null};
export type JournalView={leads:LeadRow[];rumours:RumourRow[];parties:PartyRow[];history:HistoryRow[];log:{at:number;text:string}[];stats:{solved:number;failed:number;copied:number}};
const sub=(g:Game,s:Site,text:string)=>text.replace(/\{actor\}/g,s.actor?g.tribe(s.actor)?.name??'them':'the people there').replace(/\{other\}/g,s.other?g.tribe(s.other)?.name??'their neighbours':'their neighbours');
const known=(g:Game,s:Site,t:Template|undefined)=>!!t&&(g.tribe(0)?.age??0)>=t.minAge;
export function journalView(g:Game):JournalView|null{
 const st=siteState(g);if(!st)return null;
 const leads:LeadRow[]=[],rumours:RumourRow[]=[],history:HistoryRow[]=[];
 for(const s of st.sites){
  const t=siteTemplate(s.tmpl);if(!t||!known(g,s,t))continue;
  if((s.status==='open'||s.status==='party')&&s.seen)leads.push({id:s.id,title:t.title,clue:sub(g,s,t.clue),giver:s.actor?g.tribe(s.actor)?.name??null:null,where:siteWhere(g,s),status:s.status,
   approaches:t.approaches.map(a=>({id:a.id,label:sub(g,s,a.label),note:sub(g,s,a.note),risk:a.risk,needs:approachNeeds(a),min:a.need.min??1,armed:a.need.armed??0}))});
  else if(s.status==='open'&&s.heard){const w=siteWhere(g,s);rumours.push({id:s.id,text:sub(g,s,t.rumour),compass:w.compass,metres:Math.max(100,Math.round(w.meters/100)*100)});}
  else if((s.status==='done'||s.status==='failed'||s.status==='passed')&&s.seen)history.push({id:s.id,title:t.title,status:s.status,grade:s.grade,outcome:s.outcome??'',by:s.by===undefined?'':s.by===0?'You':g.tribe(s.by)?.name??'',where:siteWhere(g,s)});
 }
 const parties:PartyRow[]=st.parties.map(p=>{const s=st.sites.find(x=>x.id===p.siteId),t=s&&siteTemplate(s.tmpl);
  return{id:p.id,siteId:p.siteId,title:t?.title??'A quest',approach:t?.approaches.find(a=>a.id===p.approach)?.label??p.approach,phase:p.phase,
   members:p.members.map(id=>g.state.units.find(u=>u.id===id)?.name??`Resident ${id}`),arrived:s?p.members.filter(id=>{const u=g.state.units.find(x=>x.id===id);return !!u&&Math.hypot(u.x-s.x,u.z-s.z)<=16;}).length:0};});
 leads.sort((a,b)=>a.where.meters-b.where.meters);rumours.sort((a,b)=>a.metres-b.metres);
 return{leads,rumours,parties,history:history.slice(-8).reverse(),log:st.log.slice(-6).reverse().map(l=>({at:l.at,text:l.text})),stats:{solved:st.stats.solved,failed:st.stats.failed,copied:st.stats.copied}};
}
/** What choosing these people for this answer would mean, before anything is paid (design rule 7: see the cause first). */
export type Preview={issue:string|null;word:'Good'|'Fair'|'Poor';odds:{good:number;fair:number;bad:number};weakest:string;risk:string};
export function previewAnswer(g:Game,siteId:number,approachId:string,memberIds:number[]):Preview|null{
 const st=siteState(g);const s=st?.sites.find(x=>x.id===siteId),t=s&&siteTemplate(s.tmpl),a=t?.approaches.find(x=>x.id===approachId);if(!s||!t||!a)return null;
 const ids=new Set(memberIds),cand=partyCandidates(g).filter(c=>ids.has(c.id)&&!c.issue),ms=g.state.units.filter(u=>cand.some(c=>c.id===u.id));
 const fit=fitOf(g,ms,a),issue=ms.length?approachIssue(g,0,a,ms):'Choose who goes.';
 return{issue,word:fit.word,odds:fit.odds,weakest:fit.weakest,risk:a.risk===2?'Someone may not come home.':a.risk===1?'Someone may be hurt.':'No danger to your people.'};
}
