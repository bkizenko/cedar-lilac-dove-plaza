/** What comes with people: newcomers bring their crafts, pupils bring lessons, traders and guests bring what they saw. */
import type {Game} from '../sim';
import type {SocietyEvent} from '../extensions';
import {methodsOn,teamTracked,methodAdjacent,methodRecord,ensureMethodRecord,grantMethodInsight,addMethodHolder,pushProvenance,stageWorks,methodWorking} from './state';
import {newcomerBrings,topicsOf} from './tinker';
import {methodForRecipe} from './insight';
import {methodTrialSite} from './trial';
import {proveMethod} from './prove';

const SEEN={trade:.05,meeting:.03,guestReturned:.15} as const;
export function onMethodSocietyEvent(g:Game,ev:SocietyEvent){
 if(!methodsOn(g)||!teamTracked(g,ev.team))return;const u='unitId'in ev?g.state.units.find(u=>u.id===ev.unitId):undefined;
 if(ev.kind==='joined'){
  if(!u)return;const name=g.tribe(ev.from)?.name??'another people';
  for(const d of newcomerBrings(g,ev.from,u)){
   const m=ensureMethodRecord(g,ev.team,d.id);if(!m)continue;const channel=ev.via==='captive'?'captive':'inherited';
   if(stageWorks(m.stage)){addMethodHolder(g,ev.team,d.id,u.id,channel,`Came from ${name}`);continue;}
   if(!methodAdjacent(g,ev.team,d.id))continue;
   pushProvenance(m,{kind:channel==='captive'?'captured':'inherited',at:g.state.time,summary:`Came with a newcomer from ${name}`,sourceTeam:ev.from,sourceName:name,sourcePersonId:u.id,method:d.id});
   if(methodTrialSite(g,ev.team,d))proveMethod(g,ev.team,d,u);else grantMethodInsight(g,ev.team,d.id,1,channel);
  }
  return;
 }
 if(ev.kind==='lesson'&&u){
  const last=Object.entries(u.productionSkills??{}).sort((a,b)=>(b[1]?.lastTaughtAt??-1)-(a[1]?.lastTaughtAt??-1))[0],d=last&&methodForRecipe(last[0]);
  if(d&&d.parents.length)grantMethodInsight(g,ev.team,d.id,1,'lesson',{summary:'A lesson was brought home',sourceTeam:ev.other,sourceName:g.tribe(ev.other)?.name,contributorIds:[u.id],method:d.id});
  return;
 }
 if(ev.kind==='trade'||ev.kind==='meeting'||ev.kind==='guestReturned')for(const[a,b]of [[ev.team,ev.other],[ev.other,ev.team]] as const){
  if(!teamTracked(g,a))continue;let n=0;
  for(const{d}of topicsOf(g,a)){if(n>=3)break;if(!methodWorking(g,b,d.id)||!methodRecord(g,b,d.id))continue;n++;
   grantMethodInsight(g,a,d.id,SEEN[ev.kind],ev.kind==='guestReturned'?'example':'watching',{summary:'Seen on a visit',sourceTeam:b,sourceName:g.tribe(b)?.name,method:d.id});}
 }
}
