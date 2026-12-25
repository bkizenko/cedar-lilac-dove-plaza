/** Bargains with raider bands, the same for every people: pay them to stay away, hire them against somebody, buy back people they took, give them
 * land, or set them on another band. A few of theirs come to the hall for it; goods and word change hands there. The chief's nature decides the
 * price and whether the word is worth anything. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {UNITS} from '../constants';
import {yearSecondsOf} from '../calendarPacing';
import {lifeEvent} from '../communities';
import {reserveSeconds} from '../settlement';
import {seasonSafe} from '../autoWorth';
import {societiesAreFoes,societyRelation,nudgeSocietyRelation} from '../societyRelations';
import {governsItself} from '../warLead';
import {alliesOf} from '../alliances';
import {knownSettlement} from '../barter';
import {setCarriedFood} from '../tradeFood';
import {landParty} from '../frontierRaids';
import {BAND_CAPS,bandById,bandState,bandStrength,bandsOf,campOfBand,campPeople,dealingWith,luck,meet,paidOff,type Offer,type OfferKind,type RaiderBand} from './state';
import {expectedGuard,townsOf} from './targets';
import {passageTo} from './passage';

export const DEAL_RULES={/** what one coin is worth to them in food */coin:4,/** years a payment holds */stayYears:1,hireYears:1.2,loadEach:20,/** they wait this long at the hall for an answer */waitSeconds:100,settlers:14,ransomEach:24,reviewSeconds:30,
 /** share of the cost a victim learns who paid, and more for every raider left behind */told:.25,toldPerLost:.12} as const;
const R=DEAL_RULES;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const nameOf=(g:Game,t:number)=>g.tribe(t)?.name??'a people';
/** Word of a band travels: whoever it has met, and whoever knows a people it has robbed. */
export function heardOf(g:Game,b:RaiderBand,team:number):boolean{
 if(dealingWith(b,team)||b.known.some(k=>k.team===team))return true;if(b.camp!==undefined){const c=campOfBand(g,b);if(c&&team===0)return g.exploredAt(c.x,c.z);}
 return b.wins+b.losses>0&&b.known.some(k=>team===0?knownSettlement(g,k.team):societyRelation(g,team,k.team).known);
}
/** What the chief asks, in food's worth. Null with the reason when there is no bargain to be had. */
export function askingPrice(g:Game,b:RaiderBand,team:number,kind:OfferKind,against?:number,foe?:number):{price:number}|{no:string}{
 const n=bandStrength(g,b),d=dealingWith(b,team),greed=.7+b.chief.greed*.7;if(n<3)return{no:'There are too few of them left to matter.'};
 if(kind==='stay'){
  if(paidOff(g,b,team))return{no:'They are paid already.'};const job=b.jobs.find(j=>!j.done&&j.against===team&&j.until>g.state.time);if(job&&b.chief.faith>.6)return{no:`${b.chief.name} has given their word to somebody else.`};
  return{price:Math.round(Math.min(30,n*.7)*3*greed*(1+.25*(d?.paid??0))*(job?1.6:1)/5)*5};
 }
 if(kind==='hire'){
  if(against===undefined||against===team||against===3||!g.tribe(against)?.alive)return{no:'Say against whom.'};if(b.jobs.some(j=>!j.done&&j.until>g.state.time))return{no:'They already have work.'};
  const held=paidOff(g,b,against);if(held&&b.chief.faith>.45)return{no:`${nameOf(g,against)} pays them, and ${b.chief.name} keeps a bargain.`};
  const guard=Math.min(...townsOf(g).filter(t=>t.team===against).map(t=>expectedGuard(g,b,t)),40);
  return{price:Math.round((25+Math.min(24,n*.7)*2.4+guard*2.5)*greed*(1.25-b.chief.bold*.4)*(held?1.8:1)/5)*5};
 }
 if(kind==='ransom'){const c=(b.captives??[]).filter(x=>x.team===team).length;return c?{price:Math.round(c*R.ransomEach*greed/5)*5}:{no:'They hold none of ours.'};}
 if(kind==='rival'){const f=bandById(g,foe);if(!f||f===b||f.camp!==undefined||b.camp!==undefined)return{no:'They cannot get at that band.'};return{price:Math.round((20+Math.min(30,bandStrength(g,f))*3)*greed/5)*5};}
 if(n>R.settlers)return{no:'They are too many to settle on one piece of land.'};
 if(!(b.cause==='broken'||b.losses>b.wins||b.food<n*8||b.chief.bold<.35))return{no:`${b.chief.name} likes the road better than the plough.`};
 return g.popNow(team)+n>g.popCap(team)?{no:`We need beds for ${n} more people.`}:{price:0};
}
const inHand=(g:Game,team:number,pay:'food'|'coins')=>pay==='food'?g.tribe(team).food:g.tribe(team).items?.coins??0;
export const inGoods=(price:number,pay:'food'|'coins')=>pay==='food'?price:Math.ceil(price/R.coin);
function take(g:Game,team:number,pay:'food'|'coins',n:number):boolean{if(n<=0)return true;if(inHand(g,team,pay)<n)return false;if(pay==='food'){g.spend(team,{food:n});return true;}const i=g.tribe(team).items!;i.coins=(i.coins??0)-n;return true;}

/** Some of theirs set out for our hall. */
function sendTalkers(g:Game,b:RaiderBand,team:number,offer:Offer,count:number):boolean{
 const towns=townsOf(g).filter(t=>t.team===team),camp=campOfBand(g,b);if(!towns.length)return false;const hall=towns.sort((a,c)=>c.people-a.people)[0].hall;let ids:Unit[]=[];
 if(camp){
  const folk=campPeople(g,camp.id).filter(u=>u.homeCamp===camp.id&&u.type==='spearman'&&!u.target&&!u.carry&&!u.campReport&&dist(u,camp)<30);if(folk.length<3||!g.workBoard.connected(g,folk[0].x,folk[0].z,hall.x+hall.w/2+2,hall.z)&&!g.interactionSpot(folk[0],hall))return false;
  ids=folk.slice(0,Math.min(count,folk.length-1));
  for(const u of ids){const at={x:u.x,z:u.z};u.homeCamp=undefined;u.raiderBand=b.id;u.order='move';u.frontierArrival={origin:at,landing:at,sea:false,phase:'raid',clan:4,name:b.name,errand:'talk'};u.seaRaid={x:at.x,z:at.z,goalX:hall.x,goalZ:hall.z,team,phase:'raid',thinkAt:g.state.time,departAt:g.state.time+900};}
 }else{
  const way=passageTo(g,hall,b.bearing,count);if(!way||b.people<count)return false;b.people-=count;
  ids=landParty(g,{clan:4,count,team,objective:{x:hall.x,z:hall.z},landing:way.landing,origin:way.origin,route:way.route,sea:way.sea,mounted:false,full:false,adults:0,band:b.id,name:b.name,errand:offer.kind==='land'?'land':'talk'});
 }
 b.raid={id:g.state.nextId-1,hall:hall.id,team,sent:ids.length,at:g.state.time,aim:offer.kind==='land'?'land':'talk',offer,home:0,got:0,took:0};return true;
}
/** Word is sent to the band. The price is what the chief asks now; the goods are handed over when their people stand at the hall. */
export function sendWord(g:Game,team:number,bandId:number,kind:OfferKind,pay:'food'|'coins'='food',against?:number,foe?:number):{accepted:boolean;reason:string}{
 const b=bandById(g,bandId);if(!b||!heardOf(g,b,team))return{accepted:false,reason:'Nobody knows how to find them.'};
 if(b.raid)return{accepted:false,reason:b.raid.offer?'Their people are already on the way.':'They are away on a raid.'};
 const ask=askingPrice(g,b,team,kind,against,foe);if('no' in ask)return{accepted:false,reason:ask.no};
 const price=inGoods(ask.price,pay);if(inHand(g,team,pay)<price)return{accepted:false,reason:`They want ${price} ${pay}.`};
 meet(g,b,team);const n=kind==='land'?b.people:Math.max(2,Math.min(6,Math.ceil((pay==='food'?price:0)/R.loadEach)));
 if(!sendTalkers(g,b,team,{kind,pay,price,...(against!==undefined?{against}:{}),...(foe!==undefined?{foe}:{})},n))return{accepted:false,reason:'They cannot reach us.'};
 return{accepted:true,reason:kind==='land'?`${b.name} are coming to settle.`:price?`${b.name} are sending for ${price} ${pay}.`:`${b.name} are on their way.`};
}
/** They come by themselves and name a sum. */
export function demandPay(g:Game,b:RaiderBand,team:number):boolean{
 const ask=askingPrice(g,b,team,'stay');if('no' in ask)return false;meet(g,b,team);
 return sendTalkers(g,b,team,{kind:'stay',pay:'food',price:ask.price,demand:true},Math.max(3,Math.min(6,Math.ceil(ask.price/R.loadEach))));
}
export const standingDemand=(g:Game,team:number)=>bandsOf(g).filter(b=>b.raid?.offer?.demand&&b.raid.team===team&&b.raid.offer.answer===undefined&&!b.raid.offer.done);
export function answerDemand(g:Game,team:number,bandId:number,yes:boolean):{accepted:boolean;reason:string}{
 const b=standingDemand(g,team).find(x=>x.id===bandId);if(!b)return{accepted:false,reason:'They have gone.'};const o=b.raid!.offer!;
 if(yes&&inHand(g,team,o.pay)<o.price)return{accepted:false,reason:`We do not have ${o.price} ${o.pay}.`};o.answer=yes;
 return{accepted:true,reason:yes?`${b.name} will take ${o.price} ${o.pay} and leave.`:`${b.name} are sent away with nothing.`};
}
/** The people of the band at the hall: talk, take, go. False when there is nothing more for them to do here. */
export function errandAI(g:Game,u:Unit,dt:number):boolean{
 const b=bandById(g,u.raiderBand),r=b?.raid,o=r?.offer;if(!b||!r||!o||o.done||u.hp<u.maxHp*.6||g.state.time>u.seaRaid!.departAt)return false;
 const hall=g.state.buildings.find(x=>x.id===r.hall&&x.hp>0&&x.team===r.team);if(!hall)return false;
 if(!r.seen&&r.team===0&&g.visibleAt(u.x,u.z)){r.seen=true;const t=o.kind==='land'?`${b.name} are coming to settle`:o.demand?`${b.chief.name} of the ${b.name} is coming to name a price`:`${b.name} are coming for their pay`;lifeEvent(g,0,t,u.x,u.z);g.banner(t,8);}
 const near=dist(u,hall)<Math.max(hall.w,hall.d)/2+7;
 if(!near){const spot=g.interactionSpot(u,hall);if(!spot)return false;u.target=null;u.order='move';u.tx=spot.x;u.tz=spot.z;u.workReason=o.kind==='land'?'Coming to settle':'Coming to talk';if(u.stuckT>12)return false;g.steer(u,dt);return true;}
 u.order='hold';u.target=null;u.workReason=o.demand&&o.answer===undefined?'Waiting for an answer':'At the hall to talk';
 const first=g.state.units.find(v=>v.raiderBand===b.id&&v.hp>0&&!v.prisoner&&v.frontierArrival?.errand&&dist(v,hall)<Math.max(hall.w,hall.d)/2+8);if(first!==u)return true;
 if(o.demand&&o.answer===undefined){
  o.waited=(o.waited??0)+dt;if(o.waited<=dt&&r.team===0){g.banner(`${b.name} want ${o.price} ${o.pay} to leave us alone. Answer in the Council, under Neighbours.`,14);lifeEvent(g,0,`${b.name} want ${o.price} ${o.pay} to leave us alone`,hall.x,hall.z);}
  if(r.team!==0||governsItself(g.state,r.team)){if(o.waited>4)o.answer=worthPaying(g,b,r.team,o.price,o.pay);}else if(o.waited>R.waitSeconds)o.answer=false;
  return true;
 }
 strike(g,b,r.team,o);return !o.done;
}
/** The bargain is made, or falls through. */
function strike(g:Game,b:RaiderBand,team:number,o:Offer){
 o.done=true;const d=meet(g,b,team),year=yearSecondsOf(g.state),who=nameOf(g,team),here=g.state.units.filter(v=>v.raiderBand===b.id&&v.hp>0&&!v.prisoner&&v.frontierArrival?.errand),tell=(s:string)=>{lifeEvent(g,team,s);if(team===0)g.banner(s,7);};
 if(o.demand&&!o.answer){tell(`${b.name} leave with nothing and are angry`);b.thinkAt=0;d.until=0;d.slight=true;return;}
 if(!take(g,team,o.pay,o.price)){tell(`We could not pay the ${b.name}`);return;}
 if(o.pay==='food'){let left=o.price;for(const u of here){const n=Math.min(left,Math.ceil(o.price/here.length));if(n>0){setCarriedFood(u,{provisions:n});left-=n;}}b.food+=Math.max(0,left);}else b.food+=o.price*R.coin;
 if(o.kind==='stay'){d.paid++;delete d.slight;d.until=g.state.time+year*R.stayYears;delete d.broke;for(const j of b.jobs)if(j.against===team)j.done=true;tell(`${b.name} are paid ${o.price} ${o.pay} to stay away for a year`);}
 else if(o.kind==='hire'){b.jobs.push({by:team,against:o.against!,until:g.state.time+year*R.hireYears,price:o.price*(o.pay==='coins'?R.coin:1)});if(b.jobs.length>BAND_CAPS.jobs)b.jobs.shift();d.until=Math.max(d.until,g.state.time+year*.5);b.thinkAt=0;tell(`${b.name} take ${o.price} ${o.pay} to raid ${nameOf(g,o.against!)}`);}
 else if(o.kind==='rival'){b.jobs.push({by:team,against:team,foe:o.foe,until:g.state.time+year,price:o.price});tell(`${b.name} take ${o.price} ${o.pay} to fall on the ${bandById(g,o.foe)?.name??'other band'}`);}
 else if(o.kind==='ransom'){let n=0;for(const c of (b.captives??[]).filter(x=>x.team===team)){const at=here[0];if(!at||g.state.units.some(u=>u.id===c.id))continue;const u={...c.unit,team,homeHall:b.raid!.hall,x:at.x+1+n%3,z:at.z+1+Math.floor(n/3),y:at.y,vx:0,vz:0,order:'idle',node:null,target:null,selected:false,workReason:'Back among our own'} as Unit;delete u.prisoner;g.state.units.push(u);n++;}b.captives=(b.captives??[]).filter(x=>x.team!==team);if(!b.captives.length)delete b.captives;g.workBoard.reset();tell(`${n} of ours are home again from the ${b.name}`);}
 else{
  const hall=g.state.buildings.find(x=>x.id===b.raid!.hall)!;let n=0;const w=UNITS.worker;
  for(const u of here){if(g.popNow(team)>=g.popCap(team))break;g.interruptMission(u);delete u.frontierArrival;delete u.seaRaid;delete u.raiderBand;delete u.conflictIntent;delete u.haulage;Object.assign(u,{team,type:'worker',militia:false,homeHall:hall.id,homeCamp:undefined,range:w.range,dmg:w.dmg,rof:w.rof,speed:w.speed,r:w.r,order:'idle',job:null,jobLock:false,node:null,target:null,recalled:false,workReason:'Settling down'});u.maxHp=w.hp;u.hp=Math.min(u.hp,u.maxHp);n++;b.raid!.sent--;}
  g.tribe(team).spears+=n;g.workBoard.reset();b.people=0;tell(`${n} of the ${b.name} lay down their spears and settle with ${team===0?'us':who}`);
 }
}
/** Would a sensible ruler pay? When they cannot be beaten off cheaply and the larder bears it. */
export function worthPaying(g:Game,b:RaiderBand,team:number,price:number,pay:'food'|'coins'):boolean{
 const need=inGoods(price,pay);if(inHand(g,team,pay)<need*(pay==='food'?3:1.2)||pay==='food'&&!seasonSafe(g,team,yearSecondsOf(g.state)*.25))return false;
 const weakest=Math.min(...townsOf(g).filter(t=>t.team===team).map(t=>t.power),1e6),theirs=Math.min(30,bandStrength(g,b)*.8),memory=b.known.filter(k=>k.team===team),pride=luck(g,team,b.id,55),broke=(dealingWith(b,team)?.broke??-1e9)>g.state.time-yearSecondsOf(g.state)*3;
 return !broke&&weakest<theirs*(1.3-pride*.6+(memory.some(k=>k.got>0&&k.lost<2)?.3:0));
}
/** Who paid is found out sooner or later: from a captive, a drunk, or goods that were seen before. */
export function mayBeTold(g:Game,b:RaiderBand,victim:number,by:number,lost:number){
 const j=b.jobs.find(x=>x.by===by&&x.against===victim&&!x.known);if(!j||luck(g,b.id,by,victim,Math.floor(g.state.time))>=Math.min(.85,R.told+R.toldPerLost*lost))return;
 j.known=true;nudgeSocietyRelation(g,victim,by,{grievance:.35,trust:-.3});
 if(victim===0){g.banner(`${nameOf(g,by)} paid the ${b.name} to raid us`,10);lifeEvent(g,0,`${nameOf(g,by)} paid the ${b.name} to raid us`);}
 else{lifeEvent(g,victim,`${nameOf(g,by)} paid the ${b.name} to raid us`);if(by===0)g.banner(`${nameOf(g,victim)} knows that we paid the ${b.name}`,10);}
}
const reviews=new WeakMap<Game,Map<number,number>>();
/** Rulers think of raiders like of any other neighbour: buy them off, send them at an enemy, take the beaten ones in, or buy back their people. */
export function reviewDealings(g:Game){
 if(!bandState(g)?.bands.length)return;const year=yearSecondsOf(g.state),seen=reviews.get(g)??new Map<number,number>();reviews.set(g,seen);
 for(const t of g.state.tribes){
  if(!t?.alive||t.id===3||!governsItself(g.state,t.id)||g.state.time<1200)continue;const slot=Math.floor(g.state.time/R.reviewSeconds+t.id*.37);if(seen.get(t.id)===slot)continue;const start=!seen.has(t.id);seen.set(t.id,slot);if(start)continue;
  if(bandsOf(g).some(b=>b.raid?.offer&&b.raid.team===t.id))continue;
  const mine=bandsOf(g).filter(b=>!b.raid&&heardOf(g,b,t.id)&&bandStrength(g,b)>=3);if(!mine.length)continue;
  const pays=(price:number):'food'|'coins'|null=>inHand(g,t.id,'coins')>=inGoods(price,'coins')*1.3?'coins':t.food>=price*3&&seasonSafe(g,t.id,year*.3)?'food':null;
  const held=mine.find(b=>b.captives?.some(c=>c.team===t.id));if(held){const a=askingPrice(g,held,t.id,'ransom'),p='price' in a&&pays(a.price);if(p&&sendWord(g,t.id,held.id,'ransom',p).accepted)continue;}
  const threat=mine.filter(b=>!paidOff(g,b,t.id)&&b.known.some(k=>k.team===t.id&&g.state.time-k.at<year*1.5)).sort((a,b)=>bandStrength(g,b)-bandStrength(g,a))[0];
  if(threat){const a=askingPrice(g,threat,t.id,'stay');if('price' in a){const p=pays(a.price);if(p&&worthPaying(g,threat,t.id,a.price,p)&&sendWord(g,t.id,threat.id,'stay',p).accepted)continue;}}
  // An enemy one would rather not face oneself, or not openly.
  const enemy=g.state.tribes.filter(o=>o?.alive&&o.id!==t.id&&o.id!==3&&!alliesOf(g,t.id).includes(o.id)&&societyRelation(g,t.id,o.id).peaceUntil<=g.state.time&&(societiesAreFoes(g,t.id,o.id)||societyRelation(g,t.id,o.id).grievance>.45)).map(o=>({id:o.id,w:(societiesAreFoes(g,t.id,o.id)?1:0)+societyRelation(g,t.id,o.id).grievance})).sort((a,b)=>b.w-a.w)[0];
  const sly=luck(g,t.id,Math.floor(g.state.time/year),61)<.35+.3*(t.aggro??0);
  if(enemy&&sly&&!bandsOf(g).some(b=>b.jobs.some(j=>j.by===t.id&&g.state.time<j.until))){
   const best=mine.map(b=>({b,a:askingPrice(g,b,t.id,'hire',enemy.id)})).filter((x):x is {b:RaiderBand;a:{price:number}}=>'price' in x.a).sort((x,y)=>x.a.price-y.a.price)[0],p=best&&pays(best.a.price);
   if(p&&sendWord(g,t.id,best.b.id,'hire',p,enemy.id).accepted)continue;
  }
  const poor=mine.find(b=>b.camp===undefined&&(b.cause==='broken'||b.losses>b.wins)&&'price' in askingPrice(g,b,t.id,'land'));if(poor&&reserveSeconds(g,t.id)>year*.5&&luck(g,t.id,poor.id,Math.floor(g.state.time/year),62)<.4)sendWord(g,t.id,poor.id,'land');
 }
 // Band against band, beyond the edge of the map.
 for(const b of [...bandsOf(g)]){const j=b.jobs.find(x=>x.foe!==undefined&&!x.done);if(!j||b.raid)continue;const f=bandById(g,j.foe);if(!f){j.done=true;continue;}if(f.raid)continue;j.done=true;
  const a=b.people*(.6+.8*luck(g,b.id,f.id,71)),c=f.people*(.6+.8*luck(g,f.id,b.id,72)),won=a>=c;b.people-=Math.floor(b.people*(won?.2:.5));f.people-=Math.floor(f.people*(won?.6:.15));if(won){b.food+=f.food*.7;f.food*=.3;b.wins++;f.losses++;}else{b.losses++;f.wins++;}
  const s=won?`${b.name} fell on the ${f.name} and broke them`:`${b.name} fell on the ${f.name} and were beaten`;lifeEvent(g,j.by,s);if(j.by===0)g.banner(s,8);}
}
