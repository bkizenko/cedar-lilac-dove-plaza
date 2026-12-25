/** Land bought and sold in peace. A people that wants a town sends an envoy with an offer; the owner weighs it against what the town is worth to it, how badly it needs the wood,
 *  how far off the town lies and how the two get on. The town goes over with its houses and people, and the price is carried by real people. Rivals among themselves, the player by hand, his council. */
import type {Game} from '../sim';
import type {Building} from '../types';
import {registerTickHook} from '../extensions';
import {nudgeSocietyRelation,societyRelation} from '../societyRelations';
import {knownSettlementSite} from '../barter';
import {reserveSeconds} from '../settlement';
import {remember} from '../societyRuntime';
import {rulerOf} from '../rulersRuntime';
import {governsItself} from '../warLead';
import {yearSecondsOf} from '../calendarPacing';
import {handTown,placeOf,sendPeace,PEACE,type PeaceOption,type PeaceTerms} from './terms';
export const LAND={look:45,/** loads of 20 logs: ground, each house, each person */ground:4,house:.4,person:.5,most:30,/** share of the price that must lie in the store */ready:.6,/** years before the same two talk of land again */again:.75,near:900} as const;
const L=LAND,dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z),clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const halls=(g:Game,t:number)=>g.state.buildings.filter(b=>b.team===t&&b.type==='townhall'&&b.hp>0&&g.finished(b)),trait=(g:Game,t:number,k:'pride'|'boldness')=>(rulerOf(g,t)?.ruler?.traits?.[k]??50)/100;
/** What the town is worth to anybody, in loads. */
export function townWorth(g:Game,h:Building):number{const own=halls(g,h.team),here=(b:{x:number;z:number})=>dist(b,h)<=75&&own.every(o=>dist(o,b)>=dist(h,b)-.1);
 return Math.round(clamp(L.ground+L.house*g.state.buildings.filter(b=>b.team===h.team&&b.hp>0&&b.id!==h.id&&here(b)).length+L.person*g.state.units.filter(u=>u.team===h.team&&u.hp>0&&!u.prisoner&&(u.homeHall===undefined?here(u):u.homeHall===h.id)).length,L.ground,L.most));}
/** The share of its worth the owner would part with it for. */
export function askingShare(g:Game,h:Building,buyer:number):number{const seat=g.campOf(h.team),r=societyRelation(g,h.team,buyer);
 return 1.15+.5*trait(g,h.team,'pride')+.8*r.grievance-.3*r.trust-.35*Math.min(1,dist(h,seat)/L.near)-(reserveSeconds(g,h.team)<150?.35:0)-(g.tribe(h.team).wood<60?.2:0)-(h.pastTeams?.includes(buyer)?.15:0);}
/** The share of its worth the buyer would pay: more for a town at its door or one that was its own. */
export function bidShare(g:Game,h:Building,buyer:number):number{const mine=Math.min(...halls(g,buyer).map(o=>dist(o,h)),1e9),theirs=dist(h,g.campOf(h.team));return .85+.35*trait(g,buyer,'boldness')+.35*clamp(1-mine/L.near,0,1)+(mine<theirs?.2:0)+(h.pastTeams?.includes(buyer)?.4:0);}
export function saleIssue(g:Game,q:PeaceTerms):string|null{
 const seller=q.townFrom,buyer=q.from,h=g.state.buildings.find(b=>b.id===q.town&&b.hp>0&&b.type==='townhall');if(seller!==q.to||!q.pay)return 'A town is sold for goods';if(g.isFoe(buyer,seller))return 'We are at war';
 if(!h||h.team!==seller)return 'That town has changed hands';if(halls(g,seller).length<2)return 'Nobody sells their last town';if(h.id===seatOf(g,seller)?.id)return 'Nobody sells their seat';
 if(g.tribe(buyer).tribute)return 'The buyer still owes somebody';if(g.tribe(buyer).wood<q.pay*PEACE.log*L.ready)return 'Not enough logs in the store';
 if(g.state.rivalInvasion?.campaigns.some(c=>c.hallId===h.id&&(c.phase==='marching'||c.phase==='siege')))return 'That town is under attack';return null;
}
const seatOf=(g:Game,t:number)=>{const c=g.campOf(t);return halls(g,t).sort((a,b)=>dist(a,c)-dist(b,c))[0];};
/** Above 0: they would sign. */
export function saleLeaning(g:Game,team:number,q:PeaceTerms):number{const h=g.state.buildings.find(b=>b.id===q.town);if(!h)return -1;const share=q.pay!/townWorth(g,h);return team===q.townFrom?share-askingShare(g,h,q.from):bidShare(g,h,q.from)-share;}
/** The town of `seller` that `buyer` would most like and could most likely have. */
function bestTown(g:Game,buyer:number,seller:number):Building|undefined{const seat=seatOf(g,seller);return halls(g,seller).filter(h=>h!==seat).map(h=>({h,v:bidShare(g,h,buyer)-askingShare(g,h,buyer)})).sort((a,b)=>b.v-a.v||a.h.id-b.h.id)[0]?.h;}
const terms=(h:Building,buyer:number,pay:number):PeaceTerms=>({from:buyer,to:h.team,pay:clamp(Math.ceil(pay),1,L.most),town:h.id,townFrom:h.team,sale:true});
/** What the player may put before a neighbour he is at peace with. */
export function landOptions(g:Game,other:number):PeaceOption[]{
 const out:PeaceOption[]=[],they=g.tribe(other)?.name??'They',add=(id:string,q:PeaceTerms,label:string,line:string)=>{if(saleIssue(g,q))return;const l=saleLeaning(g,other,q);out.push({id,terms:q,label,line,mood:l>.08?'yes':l>-.12?'perhaps':'no'});};
 const want=bestTown(g,0,other),ours=bestTown(g,other,0);
 if(want){const w=townWorth(g,want),a=terms(want,0,w),b=terms(want,0,w*1.6);for(const [id,q,label] of [['land',a,'Buy a town'],['land-more',b,'Buy it, pay well']] as const)if(q.pay!==a.pay||id==='land')add(id,q,label,`The town ${placeOf(g,want)}, for ${q.pay!*PEACE.log} logs.`);}
 if(ours){const q=terms(ours,other,townWorth(g,ours));add('land-sell',q,'Sell a town',`${they} gets our town ${placeOf(g,ours)} and its people, and pays ${q.pay!*PEACE.log} logs.`);}
 return out;
}
/** The bargain is struck: the town goes over, the logs follow on people's backs. */
export function concludeSale(g:Game,q:PeaceTerms):{ok:boolean;reason:string}{
 const why=saleIssue(g,q);if(why)return{ok:false,reason:why};const {from:buyer,to:seller}=q,h=g.state.buildings.find(b=>b.id===q.town)!,where=placeOf(g,h);
 if(!handTown(g,h.id,buyer))return{ok:false,reason:'The town could not be handed over now'};g.tribe(buyer).tribute={amount:PEACE.log,remaining:q.pay!,next:g.state.time,owed:0,paid:0,to:seller,every:20};
 for(const [a,b] of [[buyer,seller],[seller,buyer]])nudgeSocietyRelation(g,a,b,{trust:.1});for(const t of [buyer,seller])remember(g,t,'peace',`${t===buyer?'We bought':'We sold'} the town ${where} for ${q.pay!*PEACE.log} logs.`,t===buyer?seller:buyer);
 const n=(t:number)=>g.tribe(t).name;if(buyer===0||seller===0)g.banner(buyer===0?`The town ${where} is ours. We owe ${n(seller)} ${q.pay!*PEACE.log} logs.`:`${n(buyer)} has our town ${where} and will bring ${q.pay!*PEACE.log} logs.`,9);
 else if(societyRelation(g,0,buyer).known||societyRelation(g,0,seller).known)g.banner(`${n(buyer)} buys a town from ${n(seller)}.`,7);return{ok:true,reason:'Sold'};
}
/** What a ruler would offer for a neighbour's town: as little as the owner may take, if it is worth that to him. */
export function wisestBid(g:Game,buyer:number,seller:number):PeaceTerms|null{const h=bestTown(g,buyer,seller);if(!h)return null;const ask=askingShare(g,h,buyer)+.05;if(ask>bidShare(g,h,buyer))return null;const q=terms(h,buyer,townWorth(g,h)*Math.max(.5,ask));return saleIssue(g,q)||saleLeaning(g,buyer,q)<-.05?null:q;}
const at=new WeakMap<Game,number>(),spoke=new WeakMap<Game,Map<string,number>>();
registerTickHook('peace:land',g=>{
 const now=g.state.time,due=at.get(g)??0;if(now<due&&due-now<=L.look)return;at.set(g,now+L.look);const n=g.state.tribes.length,turn=Math.floor(now/L.look)%n;let m=spoke.get(g);if(!m)spoke.set(g,m=new Map());
 if(!g.tribe(turn)?.alive||!governsItself(g.state,turn)||g.tribe(turn).wood<L.ground*PEACE.log*L.ready||g.state.rivalInvasion?.campaigns.some(c=>(c.team===turn||c.target===turn)&&(c.phase==='marching'||c.phase==='siege')))return;
 for(let s=0;s<n;s++){if(s===turn||s===3||!g.tribe(s)?.alive||g.isFoe(turn,s)||now-(m.get(turn+':'+s)??-1e9)<yearSecondsOf(g.state)*L.again||!knownSettlementSite(g,s,turn))continue;const q=wisestBid(g,turn,s);if(q&&sendPeace(g,q,turn).ok){m.set(turn+':'+s,now);return;}}
});
