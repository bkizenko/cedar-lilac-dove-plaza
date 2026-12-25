/** Peoples meet where the food is. Two camps on one ground trade what each has dried, tell each other what they know, and some of their young people pair off.
 *  When there is too little for both, or somebody camps on another people's doorstep, they remember that instead. The same for every people. */
import type {Game} from '../sim';
import type {FoodKind,Unit} from '../types';
import type {CampStore,SeasonCamp} from './state';
import {peopleWay,yearOf} from './state';
import {exchangeGifts,GIFT_NAMES} from './gifts';
import {breakCamp} from './camps';
import {GROUNDS,keeperOf,nodesOf,fishThere,plantsThere,ownerOf} from './grounds';
import {isDependent,reserveSeconds} from '../settlement';
import {nudgeSocietyRelation,recordSocietyContact,societyRelation} from '../societyRelations';
import {notifySocietyEvent} from '../extensions';
import {noteMarriage} from '../societyRuntime';
import {noteArrivals,noteDepartures} from '../societyCivicRuntime';
import {isRivalTeam} from '../factions';
import {mateOf,scarcerSex,sexOf} from '../couples';
import {lifeEvent} from '../communities';

export const MEETING={/** camps this close share a ground */near:62,every:4,swap:12,trust:.08,kin:.14,quarrel:.06,/** trust before families agree to a match */match:.18,/** grown people a band must keep */keep:4,/** trust and food at the fires at which two camps feast together, and the part of the food it takes */feast:{trust:.2,food:30,share:.2,gain:.1}} as const;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const people=(g:Game,c:SeasonCamp)=>g.state.units.filter(u=>u.hp>0&&u.seasonCampId===c.id);
const most=(b:CampStore,not?:FoodKind)=>(Object.entries(b) as [FoodKind,number][]).filter(([k,n])=>k!==not&&n>=2).sort((a,b)=>b[1]-a[1])[0];
/** Food for food of another kind, or hides for food, out of what lies at the two fires. */
function swap(a:SeasonCamp,b:SeasonCamp):string{
 const x=most(a.dried),y=x&&most(b.dried,x[0]);
 if(x&&y){const n=Math.floor(Math.min(MEETING.swap,x[1]/2,y[1]/2));if(n>=1){a.dried[x[0]]!-=n;b.dried[x[0]]=(b.dried[x[0]]||0)+n;b.dried[y[0]]!-=n;a.dried[y[0]]=(a.dried[y[0]]||0)+n;return 'food';}}
 for(const [h,f] of [[a,b],[b,a]] as const){const z=most(f.dried);if(h.hides>=2&&f.hides<1&&z&&z[1]>=6){h.hides-=1;f.hides+=1;f.dried[z[0]]!-=3;h.dried[z[0]]=(h.dried[z[0]]||0)+3;return 'hides';}}
 return '';
}
const adults=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner);
const tied=(g:Game,u:Unit)=>(u.pregnantUntil??0)>g.state.time||g.state.units.some(c=>c.hp>0&&c.parents?.includes(u.id)&&isDependent(g,c));
/** One young grown person from the people that can better spare a pair of hands goes to live with the other. */
function match(g:Game,a:SeasonCamp,b:SeasonCamp):Unit|null{
 if([a,b].some(c=>peopleWay(g,c.team)?.keepsOwn))return null;
 if(Math.min(societyRelation(g,a.team,b.team).trust,societyRelation(g,b.team,a.team).trust)<MEETING.match)return null;
 const free=(t:number)=>adults(g,t).length-MEETING.keep,[from,to]=free(a.team)>=free(b.team)?[a,b]:[b,a];
 if(free(from.team)<1||reserveSeconds(g,to.team)<60||g.popNow(to.team)>=g.popCap(to.team)+2)return null;
 const lacks=scarcerSex(g.state.units,to.team,0),byId=new Map(g.state.units.map(u=>[u.id,u])),u=people(g,from).filter(u=>!tied(g,u)&&!u.selected&&!mateOf(u,byId)).sort((p,q)=>Number(sexOf(q)===lacks)-Number(sexOf(p)===lacks)||(q.maturesAt??0)-(p.maturesAt??0)||q.id-p.id)[0];if(!u||people(g,from).length<2)return null;
 from.members=from.members.filter(id=>id!==u.id);u.team=to.team;u.seasonCampId=to.id;to.members.push(u.id);u.homeHall=undefined;u.homeCamp=undefined;u.job=null;u.jobLock=false;u.selected=false;u.node=null;u.target=null;g.invalidateRoute(u);
 noteArrivals(g,to.team,1,false);noteDepartures(g,from.team,1);noteMarriage(g,from.team,to.team);notifySocietyEvent(g,{kind:'joined',team:to.team,from:from.team,unitId:u.id,via:'migrant'});g.workBoard.reset();
 for(const [p,q] of [[a.team,b.team],[b.team,a.team]])nudgeSocietyRelation(g,p,q,{trust:MEETING.kin,grievance:-MEETING.kin});
 const text=(t:number)=>`${u.name||'A young hunter'} of ${g.tribe(from.team).name} settles with ${t===to.team?'us':g.tribe(to.team).name} after the camp.`;lifeEvent(g,to.team,text(to.team),to.cx,to.cz);lifeEvent(g,from.team,text(from.team),to.cx,to.cz);return u;
}
/** Two peoples at one ground. Once a year for each pair. */
export function meet(g:Game,a:SeasonCamp,b:SeasonCamp):'friends'|'quarrel'|null{
 const year=yearOf(g.state),pa=peopleWay(g,a.team),pb=peopleWay(g,b.team);if(!pa||!pb||pa.met?.[b.team]===year)return null;
 const ua=people(g,a)[0],ub=people(g,b)[0];if(!ua||!ub)return null;
 (pa.met??={})[b.team]=year;(pb.met??={})[a.team]=year;if(!a.with?.includes(b.team))(a.with??=[]).push(b.team);if(!b.with?.includes(a.team))(b.with??=[]).push(a.team);
 recordSocietyContact(g,ua,ub);const nameA=g.tribe(a.team).name,nameB=g.tribe(b.team).name,say=(c:SeasonCamp,text:string)=>lifeEvent(g,c.team,text,c.cx,c.cz);
 if(a.team===0||b.team===0){const o=a.team===0?b.team:a.team;const k=(g.state.contacts??=[]);if(!k.includes(o))k.push(o);}
 const left=a.kind==='drive'||b.kind==='drive'?1e9:nodesOf(g,a).reduce((n,q)=>n+(a.kind==='run'?fishThere(g,q):plantsThere(q)),0);
 const foes=g.isFoe(a.team,b.team),bad=foes||left<(a.members.length+b.members.length)*6||Math.max(societyRelation(g,a.team,b.team).grievance,societyRelation(g,b.team,a.team).grievance)>.45;
 if(bad){const weak=a.members.length<b.members.length||a.members.length===b.members.length&&a.since>b.since?a:b,strong=weak===a?b:a;nudgeSocietyRelation(g,weak.team,strong.team,{grievance:MEETING.quarrel,trust:-MEETING.quarrel});nudgeSocietyRelation(g,strong.team,weak.team,{trust:-MEETING.quarrel/2});
  say(weak,`Not enough for two peoples: ${g.tribe(strong.team).name} held the ground and we left.`);say(strong,`${g.tribe(weak.team).name} wanted the same ground and gave way.`);if(weak.team===0||strong.team===0)g.banner(`Quarrel over a food ground: ${nameA} and ${nameB}.`,6);breakCamp(g,weak);return 'quarrel';}
 // a first friendly meeting is for trade; the feast is for those who came already trusting each other
 const known=Math.min(societyRelation(g,a.team,b.team).trust,societyRelation(g,b.team,a.team).trust),got=swap(a,b);for(const [p,q] of [[a.team,b.team],[b.team,a.team]])nudgeSocietyRelation(g,p,q,{trust:MEETING.trust,grievance:-MEETING.trust/2});
 const gifts=exchangeGifts(g,a.team,b.team);for(const [c,q] of [[a,gifts.toA],[b,gifts.toB]] as const)if(q)say(c,`${g.tribe(q.from).name} gave us ${GIFT_NAMES[q.kind]}${q.maker!==q.from?`, first from ${g.tribe(q.maker).name}`:''}.`);
 news(g,a.team,b);news(g,b.team,a);
 // hands watch hands: each sees a little of how the other works, and hears its speech
 if(b.team===0)notifySocietyEvent(g,{kind:'meeting',team:0,other:a.team,action:'camp',unitId:ub.id});else notifySocietyEvent(g,{kind:'meeting',team:a.team,other:b.team,action:'camp',unitId:ua.id});
 say(a,`We camped beside ${nameB}${got?` and traded ${got}`:''}.`);say(b,`We camped beside ${nameA}${got?` and traded ${got}`:''}.`);if(a.team===0||b.team===0)g.banner(`Camped beside ${a.team===0?nameB:nameA}${got?`, traded ${got}`:''}.`,6);
 if(feast(g,a,b,known)){say(a,`We feasted with ${nameB}.`);say(b,`We feasted with ${nameA}.`);if(a.team===0||b.team===0)g.banner(`A feast with ${a.team===0?nameB:nameA}.`,6);}
 match(g,a,b);return 'friends';
}
/** Full racks and good will: both sides give of their food, eat together and part closer. It costs winter food. */
function feast(g:Game,a:SeasonCamp,b:SeasonCamp,known:number){
 const F=MEETING.feast,sum=(c:SeasonCamp)=>[c.dried,c.fresh].reduce((n,b)=>n+Object.values(b).reduce((m,v)=>m+(v||0),0),0);if(known<F.trust||Math.min(sum(a),sum(b))<F.food/2||[a,b].some(c=>reserveSeconds(g,c.team)<60))return false;
 for(const c of [a,b])for(const bag of [c.dried,c.fresh])for(const k of Object.keys(bag) as FoodKind[])bag[k]!*=1-F.share;for(const [p,q] of [[a.team,b.team],[b.team,a.team]])nudgeSocietyRelation(g,p,q,{trust:F.gain,grievance:-F.gain*2});
 for(const c of [a,b]){const w=peopleWay(g,c.team);if(!w)continue;w.feasts=(w.feasts??0)+1;if(w.feasts===2)lifeEvent(g,c.team,'Peoples who feast together could raise standing stones on a hill.',c.cx,c.cz);}return true;
}
/** They say where they live: the ground around their home is known from now on, and their hall can be visited, traded with and helped. */
export function news(g:Game,team:number,other:{team:number;members:readonly number[]}){
 const h=g.campOf(other.team),hall=g.state.buildings.find(b=>b.team===other.team&&b.type==='townhall'&&b.hp>0&&g.finished(b)&&b.x===h.x&&b.z===h.z);
 if(hall){const seen=(g.state.observedSettlements??=[]),i=seen.findIndex(m=>m.observer===team&&m.siteId===hall.id),fact={version:1 as const,observer:team,owner:other.team,siteId:hall.id,x:hall.x,z:hall.z,observedAt:g.state.time,witnessId:0,active:true};if(i>=0)seen[i]=fact;else seen.push(fact);}
 if(team===0){const n=g.fowW,half=g.world.size/2,r=24;for(let z=h.z-r;z<=h.z+r;z+=g.world.size/n)for(let x=h.x-r;x<=h.x+r;x+=g.world.size/n){if(Math.hypot(x-h.x,z-h.z)>r)continue;const ix=Math.floor((x+half)/g.world.size*n),iz=Math.floor((z+half)/g.world.size*n);if(ix>=0&&iz>=0&&ix<n&&iz<n&&g.vision[iz*n+ix]<1)g.vision[iz*n+ix]=1;}return;}
 if(!isRivalTeam(team))return;const rows=(g.state.rivalKnowledge??=[]);let k=rows.find(q=>q.team===team);if(!k)rows.push(k={team,cells:[]});const half=g.world.size/2,cx=Math.floor((h.x+half)/g.world.size*32),cz=Math.floor((h.z+half)/g.world.size*32);
 for(const [dx,dz] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){const x=cx+dx,z=cz+dz,c=z*32+x;if(x>=0&&z>=0&&x<32&&z<32&&!k.cells.includes(c))k.cells.push(c);}
}
const next=new WeakMap<object,number>();
export function tickMeetings(g:Game){
 const f=g.state.foragers;if(!f||f.camps.length<1||(next.get(g.state)??0)>g.state.time)return;next.set(g.state,g.state.time+MEETING.every);
 const at=f.camps.filter(c=>c.phase==='working');
 for(let i=0;i<at.length;i++)for(let j=i+1;j<at.length;j++)if(at[i].team!==at[j].team&&dist({x:at[i].cx,z:at[i].cz},{x:at[j].cx,z:at[j].cz})<MEETING.near&&f.camps.includes(at[i])&&f.camps.includes(at[j]))meet(g,at[i],at[j]);
 // camped at somebody's door
 for(const c of at){if(!f.camps.includes(c))continue;const o=ownerOf(g,c.team,{x:c.cx,z:c.cz})??keeperOf(g,c,c.kind);if(o===undefined||o===c.team||c.with?.includes(o))continue;(c.with??=[]).push(o);if(societyRelation(g,o,c.team).trust>=GROUNDS.guest)continue;
  nudgeSocietyRelation(g,o,c.team,{grievance:MEETING.quarrel,trust:-MEETING.quarrel/2});if(o===0)g.banner(`${g.tribe(c.team).name} are camping on your ground.`,6);}
}

