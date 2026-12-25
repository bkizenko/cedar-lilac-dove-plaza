/** Peace that shows who is winning. A ruler who has had enough sends a real envoy with terms: nothing, goods, tribute, a town. The other hall weighs them against how the war stands,
 *  its pride, its hunger and how tired it is. Everybody uses this: rivals among themselves, the player by hand, the player's council. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {registerTickHook} from '../extensions';
import {agreeSocietyTruce,nudgeSocietyRelation,societyRelation} from '../societyRelations';
import {yearSecondsOf} from '../calendarPacing';
import {reserveSeconds,isDependent} from '../settlement';
import {rulerOf} from '../rulersRuntime';
import {governsItself} from '../warLead';
import {fighter,isLeaving,strength} from '../battle';
import {knownSettlementSite,beginSettlementJourney} from '../barter';
import {availableToPlanner} from '../workCommitments';
import {remember} from '../societyRuntime';
import {prepareOwnedHandover} from '../communityHandover';
import {releasePrisoner} from '../captivity';
import {concludeSale,landOptions,saleIssue,saleLeaning} from './land';
import {accountOf,closeAccount,lostTo,standing,warTale,warYears} from './account';

export type PeaceTerms={/** who gives goods or tribute, and to whom */from:number;to:number;/** loads of 20 logs brought at once */pay?:number;/** loads of 20 logs, one each half year */tribute?:number;/** a hall that changes hands */town?:number;/** who gives it up */townFrom?:number;/** a town bought in peace (campaign/land.ts) */sale?:boolean};
export const PEACE={/** what each thing weighs on the scale of `standing` */pay:.2,tribute:.32,town:.42,/** a town bought back: the price in loads */price:5,loads:4,years:1.5,ask:20,again:110,tiredYears:3,/** a host in the field, stronger than those at home, is not sent back for little */host:.3,/** a war nobody fights any more dies down */stale:1.6,grudge:.12,log:20} as const;
const P=PEACE,ok=(n:unknown,max:number):n is number=>Number.isInteger(n)&&Number(n)>=0&&Number(n)<=max;
export const validTerms=(t:unknown,teams=64):t is PeaceTerms=>{const q=t as PeaceTerms;return !!q&&typeof q==='object'&&ok(q.from,teams)&&ok(q.to,teams)&&q.from!==q.to&&(q.sale===undefined||q.sale===true&&!!q.pay&&q.town!==undefined&&q.townFrom===q.to&&!q.tribute)&&(q.pay===undefined||ok(q.pay,q.sale?30:6)&&q.pay>0)&&(q.tribute===undefined||ok(q.tribute,6)&&q.tribute>0)&&!(q.pay&&q.tribute)&&(q.town===undefined?q.townFrom===undefined:ok(q.town,1e12)&&(q.townFrom===q.from||q.townFrom===q.to));};
const halls=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
/** What these terms are worth to `team`, on the scale of `standing`. */
export function gain(q:PeaceTerms,team:number):number{let v=0;const s=(giver:number)=>giver===team?-1:1;if(q.pay)v+=s(q.from)*P.pay*Math.min(1.4,q.pay/P.loads);if(q.tribute)v+=s(q.from)*P.tribute;if(q.town!==undefined)v+=s(q.townFrom!)*P.town;return v;}
const traits=(g:Game,team:number)=>rulerOf(g,team)?.ruler?.traits;
/** How much a people longs for quiet, 0..1. */
export function weariness(g:Game,team:number,other:number):number{const w=accountOf(g,team,other);if(!w)return 0;const me=w.a===team?0:1,folk=Math.max(1,g.popNow(team));return Math.min(1,warYears(g,w)/P.tiredYears*.6+Math.min(.5,w.fallen[me]/folk)+(reserveSeconds(g,team)<150?.25:0)+.1*w.beaten[me]);}
/** A victor does not hold out for everything his victory might be worth, nor for more than the other has to give. */
const bar=(g:Game,s:number,other:number)=>s>0?Math.min(s*.65,P.tribute+(halls(g,other).length>1?P.town:0)):s;
/** What a people with a host on the road to the other already counts as its own: nothing if the town could throw it back. */
function inHand(g:Game,team:number,other:number):number{const c=g.state.rivalInvasion?.campaigns.find(c=>c.team===team&&c.target===other&&(c.phase==='marching'||c.phase==='siege'));if(!c)return 0;
 const ids=new Set(c.armyIds),might=(l:Unit[])=>l.reduce((n,u)=>n+strength(u),0),us=might(g.state.units.filter(u=>ids.has(u.id)&&u.hp>0&&!isLeaving(u))),them=might(g.state.units.filter(u=>u.team===other&&u.hp>0&&fighter(u)&&!isLeaving(u)&&Math.hypot(u.x-c.x,u.z-c.z)<80));
 return P.host*Math.max(0,Math.min(1,(us/Math.max(1,them)-1)/1.5));}
/** Above 0: they would sign. */
export function leaning(g:Game,team:number,q:PeaceTerms):number{const other=q.from===team?q.to:q.from,pride=(traits(g,team)?.pride??50)/100;return gain(q,team)-inHand(g,team,other)-bar(g,standing(g,team,other),other)+.12+.3*weariness(g,team,other)-.22*pride;}
export function termsIssue(g:Game,q:PeaceTerms):string|null{
 if(!g.tribe(q.from)?.alive||!g.tribe(q.to)?.alive)return 'One of the two peoples is gone';if(q.sale)return saleIssue(g,q);if(!g.isFoe(q.from,q.to))return 'There is no war to end';
 if((q.pay||q.tribute)&&g.tribe(q.from).tribute)return 'They already pay somebody';
 if(q.town!==undefined){const h=g.state.buildings.find(b=>b.id===q.town&&b.hp>0&&b.type==='townhall');if(!h||h.team!==q.townFrom)return 'That town has changed hands';if(halls(g,q.townFrom!).length<2)return 'Nobody gives up their last town';}
 return null;
}
/** A town the giver could part with: first one that was the other's, then the one farthest from his own seat. */
export function townToGive(g:Game,giver:number,taker:number):Building|undefined{const own=halls(g,giver);if(own.length<2)return undefined;const seat=g.campOf(giver);return lostTo(g,taker,giver)[0]??own.sort((a,b)=>Math.hypot(b.x-seat.x,b.z-seat.z)-Math.hypot(a.x-seat.x,a.z-seat.z))[0];}
export type PeaceOption={id:string;terms:PeaceTerms;label:string;line:string;/** how the other side leans */mood:'yes'|'perhaps'|'no'};
/** What `team` could put before `other`: what it might ask for when winning, what it might give when losing. */
export function peaceOptions(g:Game,team:number,other:number):PeaceOption[]{
 const out:PeaceOption[]=[],they=g.tribe(other)?.name??'They',add=(id:string,terms:PeaceTerms,label:string,line:string)=>{if(termsIssue(g,terms))return;const l=leaning(g,other,terms);out.push({id,terms,label,line,mood:l>.08?'yes':l>-.12?'perhaps':'no'});};
 const base={from:other,to:team},give={from:team,to:other},theirs=townToGive(g,other,team),ours=townToGive(g,team,other),back=lostTo(g,team,other).filter(h=>halls(g,other).includes(h))[0];
 add('white',base,'Just stop','Both go home. Prisoners are freed.');
 if(standing(g,team,other)>-.1){add('tribute',{...base,tribute:P.loads},'They pay tribute',`${P.log} logs every half year, ${P.loads} times.`);if(theirs)add('town',{...base,town:theirs.id,townFrom:other},theirs.pastTeams?.includes(team)?'They give our town back':'They give up a town',`The town ${place(g,theirs)} and its people.`);if(theirs)add('both',{...base,tribute:P.loads,town:theirs.id,townFrom:other},'A town and tribute','For a war that is won.');}
 if(back)add('buy',{...give,pay:P.price,town:back.id,townFrom:other},'Buy our town back',`${P.price*P.log} logs for the town ${place(g,back)}.`);
 if(standing(g,team,other)<.25){add('pay',{...give,pay:P.loads},'We pay for peace',`${P.loads*P.log} logs, brought to them.`);add('owe',{...give,tribute:P.loads},'We pay tribute',`${P.log} logs every half year, ${P.loads} times.`);if(ours)add('cede',{...give,town:ours.id,townFrom:team},'We give up a town',`${they} gets the town ${place(g,ours)}.`);}
 return out;
}
export const placeOf=(g:Game,h:Building)=>place(g,h);
function place(g:Game,h:Building){const c=g.campOf(h.team),dx=h.x-c.x,dz=h.z-c.z;return Math.hypot(dx,dz)<60?'by their seat':Math.abs(dx)>Math.abs(dz)?dx>0?'in the east':'in the west':dz>0?'in the south':'in the north';}
/** What a ruler would send: the most he may hope to get, or the least he has to give. */
export function wisestOffer(g:Game,team:number,other:number):PeaceTerms|null{
 const l=peaceOptions(g,team,other).filter(o=>o.mood==='yes'||o.mood==='perhaps'&&(traits(g,team)?.boldness??50)>60).filter(o=>leaning(g,team,o.terms)>0);return l.sort((a,b)=>gain(b.terms,team)-gain(a.terms,team))[0]?.terms??null;
}
/** The words of a treaty, seen by `team`. */
export function termsWords(g:Game,q:PeaceTerms,team:number):string{
 const n=(t:number)=>t===team?'We':g.tribe(t)?.name??'They';if(q.sale){const h=g.state.buildings.find(b=>b.id===q.town);return `${n(q.from)} pay${q.from===team?'':'s'} ${q.pay!*P.log} logs for the town${h?' '+place(g,h):''}`;}const s=(t:number)=>t===team?'':'s',out:string[]=[];
 if(q.pay)out.push(`${n(q.from)} give${s(q.from)} ${q.pay*P.log} logs`);if(q.tribute)out.push(`${n(q.from)} pay${s(q.from)} ${P.log} logs every half year, ${q.tribute} times`);
 if(q.town!==undefined){const h=g.state.buildings.find(b=>b.id===q.town);out.push(`${n(q.townFrom!)} give${s(q.townFrom!)} up the town${h?' '+place(g,h):''}`);}
 return out.length?out.join('. '):'Both sides just stop';
}
/** For studies only (scripts/study.mjs). */
export const PEACE_LOG:{made?:(q:PeaceTerms,stood:number)=>void}={};
/** The war is over on these terms. Goods are carried by real people; a town goes over whole; the loser does not forget. */
export function concludePeace(g:Game,q:PeaceTerms):{ok:boolean;reason:string}{
 if(q.sale)return concludeSale(g,q);const why=termsIssue(g,q);if(why)return{ok:false,reason:why};const {from,to}=q,harm=Math.max(0,-gain(q,from)),harmTo=Math.max(0,-gain(q,to));
 const stood=standing(g,to,from);
 if(q.town!==undefined){const no=handTownIssue(g,q.town,q.townFrom===from?to:from);if(no)return{ok:false,reason:no};}
 const year=yearSecondsOf(g.state),long=year*P.years;agreeSocietyTruce(g,from,to,long);if(from===0||to===0){const r=from===0?to:from;g.agreeTruce(r);const t=g.tribe(r);t.compactUntil=g.state.time+long;t.recoveryUntil=g.state.time+long;t.peaceOffer=undefined;t.peaceTerm='whitePeace';agreeSocietyTruce(g,from,to,long);}
 for(const u of [...g.state.units]){const p=u.prisoner;if(p&&p.phase!=='released'&&(p.originTeam===from&&p.captorTeam===to||p.originTeam===to&&p.captorTeam===from))releasePrisoner(g,u.id);}
 if(q.pay||q.tribute){const t=g.tribe(from),n=q.pay??q.tribute!;t.tribute={amount:P.log,remaining:n,next:g.state.time,owed:0,paid:0,to,every:q.pay?20:year/2};if(from!==0)t.peaceTerm='tribute';}
 // a hard peace is remembered; it feeds the next war
 for(const [t,o,h] of [[from,to,harm],[to,from,harmTo]] as const)if(h>.1)nudgeSocietyRelation(g,t,o,{grievance:P.grudge+.5*h,trust:-.2*h});
 PEACE_LOG.made?.(q,stood);closeAccount(g,from,to);for(const t of [from,to]){remember(g,t,'peace',termsWords(g,q,t),t===from?to:from);}
 if(from===0||to===0)g.banner(`Peace with ${g.tribe(from===0?to:from).name}. ${termsWords(g,q,0)}.`,10);else if(societyRelation(g,0,from).known||societyRelation(g,0,to).known)g.banner(`${g.tribe(from).name} and ${g.tribe(to).name} make peace. ${termsWords(g,q,-1)}.`,7);
 return{ok:true,reason:'Peace'};
}
/** A town goes over with its houses and the people who live there. */
export const handTown=(g:Game,hallId:number,to:number):boolean=>handTownIssue(g,hallId,to)===null;
/** Hands it over and says nothing, or says why it could not. */
export function handTownIssue(g:Game,hallId:number,to:number):string|null{
 const h=g.state.buildings.find(b=>b.id===hallId&&b.hp>0&&b.type==='townhall');if(!h||h.team===to)return 'That town has changed hands';const from=h.team,own=halls(g,from),near=(b:{x:number;z:number})=>own.reduce((m,o)=>Math.hypot(o.x-b.x,o.z-b.z)<Math.hypot(m.x-b.x,m.z-b.z)?o:m,h)===h;
 const siteIds=g.state.buildings.filter(b=>b.team===from&&b.hp>0&&Math.hypot(b.x-h.x,b.z-h.z)<=75&&near(b)).map(b=>b.id),sites=new Set(siteIds);
 const residentIds=g.state.units.filter(u=>u.team===from&&u.hp>0&&!u.prisoner&&u.type!=='leader'&&!u.boat&&(u.homeHall===h.id||u.homeHall===undefined&&near(u)&&Math.hypot(u.x-h.x,u.z-h.z)<60)&&!(u.envoy||u.trade||u.visit||u.host!==undefined)).map(u=>u.id);
 const plan=prepareOwnedHandover(g,from,to,{siteIds:sites.has(h.id)?siteIds:[h.id,...siteIds],residentIds,boatIds:[],occupationId:0});if(!plan.accepted)return plan.reason;g.commitCommunityState(plan.state);return null;
}
/** Send someone with terms. The envoy walks there, is heard, and brings the answer home (deals/treaties.ts). */
export function sendPeace(g:Game,q:PeaceTerms,by:number):{ok:boolean;reason:string}{
 const other=q.from===by?q.to:q.from,why=termsIssue(g,q);if(why)return{ok:false,reason:why};if(g.state.units.some(u=>u.team===by&&u.hp>0&&u.envoy?.kind==='peace'&&u.envoy.team===other))return{ok:false,reason:'An envoy is already on the way'};
 const known=knownSettlementSite(g,other,by),site=(known?g.state.buildings.filter(b=>b.team===other&&b.type==='townhall'&&b.hp>0&&g.finished(b)).sort((a,b)=>Math.hypot(a.x-known.x,a.z-known.z)-Math.hypot(b.x-known.x,b.z-known.z))[0]:undefined)??(accountOf(g,by,other)?halls(g,other)[0]:undefined);if(!site)return{ok:false,reason:'We do not know the way to their hall'};
 const home=halls(g,by)[0],u=home&&g.state.units.filter(p=>p.team===by&&p.hp>p.maxHp*.5&&p.type==='worker'&&!p.militia&&!isDependent(g,p)&&!p.boat&&!p.prisoner&&availableToPlanner(p)&&!p.playerTactical).sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z)).find(p=>g.interactionSpot(p,site)&&g.interactionSpot(p,home));
 if(!u)return{ok:false,reason:'Nobody is free to go'};
 beginSettlementJourney(g,u,site);u.envoy={team:other,kind:'peace',treaty:'peace',terms:{...q},phase:'outbound',talk:0};u.order='move';u.stationOnArrival=false;u.searchJob=undefined;u.node=null;u.job=null;u.target=null;u.pillage=-1;u.attackDestination=null;u.tx=site.x;u.tz=site.z;u.workReason=q.sale?'Carrying an offer for a town':'Carrying an offer of peace';
 const w=accountOf(g,by,other);if(w)w.asked=g.state.time;return{ok:true,reason:'An envoy carries your terms'};
}
/** The envoy stands in the hall: do they sign? The player answers himself unless his council rules. */
export const wouldSign=(g:Game,team:number,q:PeaceTerms)=>(q.sale?saleLeaning(g,team,q):leaning(g,team,q))>0;
export type PeaceTalk={/** at peace: only land is talked about */land:boolean;standing:number;tale:string[];options:PeaceOption[];sent:boolean;/** their envoy waiting in our hall */waiting?:{unitId:number;words:string}};
/** Everything the one screen shows. */
export function peaceTalk(g:Game,other:number):PeaceTalk|null{
 if(!g.tribe(other)?.alive||g.tribe(other).id===3)return null;const e=envoyHere(g,other),land=!g.isFoe(0,other);
 return{land,standing:standing(g,0,other),tale:warTale(g,0,other),options:land?landOptions(g,other):peaceOptions(g,0,other),sent:g.state.units.some(u=>u.team===0&&u.hp>0&&u.envoy?.kind==='peace'&&u.envoy.team===other),...(e?{waiting:{unitId:e.id,words:termsWords(g,e.envoy!.terms!,0)}}:{})};
}
export const envoyHere=(g:Game,other?:number):Unit|undefined=>g.state.units.find(u=>u.team!==0&&(other===undefined||u.team===other)&&u.hp>0&&u.envoy?.team===0&&!!u.envoy.terms&&u.envoy.phase==='outbound'&&u.envoy.talk>=20);
const at=new WeakMap<Game,number>();
registerTickHook('war:terms',g=>{
 const now=g.state.time,due=at.get(g)??0;if(now<due&&due-now<=P.ask)return;at.set(g,now+P.ask);const year=yearSecondsOf(g.state);
 for(const w of [...((g.state as {warAccounts?:import('./account').WarAccount[]}).warAccounts??[])]){
  if(!g.tribe(w.a)?.alive||!g.tribe(w.b)?.alive||!g.isFoe(w.a,w.b)){closeAccount(g,w.a,w.b);continue;}
  const hosts=g.state.rivalInvasion?.campaigns.some(c=>(c.team===w.a&&c.target===w.b||c.team===w.b&&c.target===w.a)&&(c.phase==='marching'||c.phase==='siege'));
  if(!hosts&&w.a!==0&&now-w.lastAt>year*P.stale){concludePeace(g,{from:w.a,to:w.b});continue;}
  if(w.asked!==undefined&&now>=w.asked&&now-w.asked<P.again)continue;
  // whoever has had enough sends word first; a victor names his price once his blood has cooled
  for(const [me,you] of [[w.a,w.b],[w.b,w.a]]){if(!governsItself(g.state,me))continue;const s=standing(g,me,you),tired=weariness(g,me,you);if(s>-.12&&tired<.45&&!(s>.3&&!hosts))continue;const q=wisestOffer(g,me,you);if(q&&sendPeace(g,q,me).ok)break;}
 }
});
