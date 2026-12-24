/** Who sends planes, at what, and when. The player presses it on the air base's card; rivals, and the player's own council where it leads the war, weigh it here. */
import type {Game} from '../../sim';
import type {Building} from '../../types';
import {registerTickHook} from '../../extensions';
import {governsItself} from '../../warLead';
import {activeCampaign,campaignsAgainst} from '../../rivalInvasion';
import {BUILDINGS} from '../../constants';
import {knownSettlementSite} from '../../barter';
import {societyRelation} from '../../societyRelations';
import {registerCardNote} from '../hooks';
import {registerChoices} from '../choices';
import {nameOf,peoples,stock} from '../future';
import {running} from '../grid';
import {FLIGHTS,HUBS,inAir,sendPlanes,sortieIssue,targetsOf} from '../flights';

export const AIR={every:30,/** seconds between two raids by the same people */rest:150,/** planes kept at home to guard the sky */keep:1} as const;
/** How badly a people wants arms now: enemies, a march under way, and what its neighbours are known to fly. 0 = at ease. */
export function armsWanted(g:Game,team:number):number{
 let n=0;for(const t of peoples(g))if(t.id!==team){if(g.isFoe(team,t.id))n+=2;else if(societyRelation(g,team,t.id).grievance>.5)n+=.5;}
 if(activeCampaign(g,team)||campaignsAgainst(g,team).length)n+=2;return Math.min(6,Math.ceil(n));
}
const enemies=(g:Game,team:number)=>peoples(g).filter(t=>t.id!==team&&g.isFoe(team,t.id)&&!!knownSettlementSite(g,t.id,team)).map(t=>t.id);
const last=new WeakMap<Game,Map<number,number>>();
/** Look first where nothing is known; then strike the one thing that would hurt most, with all but a guard. */
export function planAir(g:Game,team:number):boolean{
 if(inAir(g,team).length)return false;const base=running(g,team,'airfield')[0];if(!base)return false;let m=last.get(g);if(!m)last.set(g,m=new Map());const now=g.state.time,was=m.get(team);if(was!==undefined&&now>=was&&now-was<AIR.rest)return false;
 for(const foe of enemies(g,team)){
  const all=targetsOf(g,team,foe),best=all.find(b=>Math.hypot(b.x-base.x,b.z-base.z)<=FLIGHTS.range);
  if(!best||HUBS.indexOf(best.type)>HUBS.indexOf('bloomery')){const site=knownSettlementSite(g,foe,team)!;const seen=(g.state.structureReports??[]).some(r=>r.observer===team&&r.site.team===foe&&now-r.observedAt<600);if(!seen&&!sortieIssue(g,base,'look',site,1)&&sendPlanes(g,base,'look',foe,site,1)){m.set(team,now-AIR.rest+40);return true;}if(!best)continue;}
  const n=Math.min(FLIGHTS.sortie,Math.floor(stock(g,team,'aeroplane'))-AIR.keep,Math.floor(stock(g,team,'motorFuel')/FLIGHTS.fuel),Math.floor(stock(g,team,'shell')/FLIGHTS.shells));
  if(n>=1&&sendPlanes(g,base,'bomb',foe,best,n)){m.set(team,now);return true;}
 }
 return false;
}
const at=new WeakMap<Game,number>();
registerTickHook('electric:air',g=>{
 if(g.state.ladderG!==1)return;const now=g.state.time,next=at.get(g)??0;if(now<next&&next-now<=AIR.every)return;at.set(g,now+AIR.every);
 for(const t of peoples(g))if(t.age>=7&&governsItself(g.state,t.id))planAir(g,t.id);
});
registerChoices('air',{
 list:(g,b)=>{if(b.type!=='airfield')return [];const out:{answer:string;label:string;blocked?:string|null}[]=[];
  for(const t of peoples(g)){if(t.id===0||out.length>=9)continue;const site=knownSettlementSite(g,t.id,0);if(!site)continue;
   out.push({answer:`look-${t.id}-0`,label:`Fly over ${t.name} and look`,blocked:sortieIssue(g,b,'look',site,1)});
   if(!g.isFoe(0,t.id))continue;const n=Math.max(1,Math.min(FLIGHTS.sortie,Math.floor(stock(g,0,'aeroplane'))));
   for(const x of targetsOf(g,0,t.id).filter((x,i,l)=>l.findIndex(y=>y.type===x.type)===i).slice(0,4))out.push({answer:`bomb-${t.id}-${x.id}`,label:`Bomb the ${BUILDINGS[x.type].name.toLowerCase()} of ${t.name} with ${n}`,blocked:sortieIssue(g,b,'bomb',x,n)});}
  return out;},
 run:(g,b,a)=>{const[kind,foe,id]=a.split('-'),team=Number(foe),to=kind==='look'?knownSettlementSite(g,team,0):g.state.buildings.find(x=>x.id===Number(id)&&x.team===team&&x.hp>0);if(!b||!to)return{ok:false,reason:'Nothing is left there'};
  const n=kind==='look'?1:Math.max(1,Math.min(FLIGHTS.sortie,Math.floor(stock(g,0,'aeroplane')))),why=sortieIssue(g,b,kind as 'look'|'bomb',to,n);if(why)return{ok:false,reason:why};
  sendPlanes(g,b,kind as 'look'|'bomb',team,to as Building,n);return{ok:true,reason:kind==='look'?`A plane is on its way to ${nameOf(g,team)}`:`${n} planes are on their way`};}});
registerCardNote('electric:air',(g,b)=>{if(b.type!=='airfield')return null;const up=inAir(g,b.team).filter(f=>f.kind!=='rocket').reduce((n,f)=>n+f.n,0);return `${Math.floor(stock(g,b.team,'aeroplane'))} planes ready${up?`, ${up} in the air`:''}`;});
