/**
 * Neighbour requests (SHP-16). A rival society the player has met asks for something real; the player answers, and the answer moves
 * the trust and grievance the rest of the game already reads (societyRelations.ts), moves real goods between stores, and is logged
 * in the ambition ledger when state.quests exists. Offers are read from the live world:
 *  food     a hungry neighbour (winter first) asks for food
 *  raiders  a raider camp near their hall: help break it
 *  passage  their party wants to cross our land: allow it, take a toll, or refuse
 *  tribute  a stronger neighbour asks for goods
 *  marriage kin ties (Fluent only, trust high)
 *  trade    a favour: they want one resource and give a better rate of another
 * Language: each answer that needs words is gated by tier (languages/gates.ts); with state.languages absent nothing is locked, and
 * a locked answer states what it needs and why (nothing is hidden or misread).
 */
import type {Game} from '../sim';
import type {ResKind} from '../types';
import {registerTickHook} from '../extensions';
import {hash32} from '../rulerCore';
import {isRivalTeam} from '../factions';
import {societyRelation,nudgeSocietyRelation} from '../societyRelations';
import {lifeEvent} from '../communities';
import {TEAM_NAMES} from '../constants';
import {yearSecondsOf} from '../calendarPacing';
import {calendar} from '../settlement';
import {foodInventory,takeFoodLot,receiveFood,FOOD_KINDS} from '../pantry';
import {languageGate} from '../languages/gates';
import {noteMarriage} from '../societyRuntime';
import {award} from '../glory';
import {NB_RULES as R,type NbRequest,type NeighboursState,type RequestKind} from './schema';

const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const nameOf=(team:number)=>(TEAM_NAMES as readonly string[])[team]??`society ${team}`;
const hallOf=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)).sort((a,b)=>a.id-b.id)[0];
const stockOf=(g:Game,res:ResKind):number=>{const t=g.tribe(0);return Math.max(0,Math.floor(res==='food'?t.food:t[res]));};
/** Takes real goods from the player's stores. Food leaves in the lots that hold the most first. */
export function takeGoods(g:Game,team:number,res:ResKind,amount:number):boolean{
 const t=g.tribe(team);if(!(amount>=0)||(res==='food'?t.food:t[res])<amount)return false;
 if(res!=='food'){t[res]-=amount;return true;}
 let left=amount;const lots=foodInventory(t);
 for(const k of [...FOOD_KINDS].sort((a,b)=>lots[b]-lots[a])){const n=Math.min(left,Math.floor(lots[k]));if(n>0&&takeFoodLot(g,team,k,n))left-=n;if(left<=0)break;}
 if(left>0){t.food=Math.max(0,t.food-left);}return true;
}
export function giveGoods(g:Game,team:number,res:ResKind,amount:number){const t=g.tribe(team);if(res==='food'){if(team===0)receiveFood(g,0,amount);else t.food+=amount;}else t[res]+=amount;}

export type RequestOption={id:string;label:string;/** why it cannot be chosen now: words not shared, or goods missing */blocked?:string;note:string};
/** Language gate id for an option, or '' when none. */
const GATE:Record<RequestKind,string>={food:'request:food',raiders:'request:raiders',passage:'request:passage',tribute:'request:tribute',marriage:'request:marriage',trade:'request:trade'};
const SHORT:Record<ResKind,string>={food:'food',wood:'timber',stone:'stone',copper:'copper',iron:'iron'};
const goods=(r:ResKind,n:number)=>`${n} ${SHORT[r]}`;
/** The answers the player may give, each with its stated cost and any block. Pure. */
export function requestOptions(g:Game,q:NbRequest):RequestOption[]{
 const words=languageGate(g,q.team,GATE[q.kind],{x:q.x,z:q.z})??undefined;
 const lack=(res:ResKind,n:number)=>stockOf(g,res)<n?`You hold ${stockOf(g,res)} ${SHORT[res]}, they ask ${n}.`:undefined;
 const say=(o:Omit<RequestOption,'blocked'>,extra?:string):RequestOption=>({...o,blocked:words??extra});
 const refuse:RequestOption={id:'refuse',label:'Refuse',note:q.kind==='tribute'?'They will take it as an insult.':'They will remember it.'};
 switch(q.kind){
  case 'food':return[say({id:'give',label:`Send ${goods('food',q.amount)}`,note:'Real food leaves your stores. Trust rises.'},lack('food',q.amount)),
   say({id:'half',label:`Send ${goods('food',Math.ceil(q.amount/2))}`,note:'Half the ask. A small rise in trust.'},lack('food',Math.ceil(q.amount/2))),refuse];
  case 'raiders':return[say({id:'promise',label:'Promise to break the camp',note:'Burn the camp and trust rises a great deal. Leave it and they remember.'}),refuse];
  case 'passage':return[say({id:'allow',label:'Let them pass',note:'Free passage. Trust rises a little.'}),
   say({id:'toll',label:`Take a toll of ${goods(q.get!.res,q.get!.amount)}`,note:'They pay from their own store. A little grievance.'},(g.tribe(q.team)[q.get!.res]??0)<q.get!.amount?'They cannot pay that.':undefined),refuse];
  case 'tribute':return[say({id:'pay',label:`Pay ${goods(q.res,q.amount)}`,note:'Goods leave your stores. The quarrel cools.'},lack(q.res,q.amount)),refuse];
  case 'marriage':return[say({id:'wed',label:'Join the houses',note:'Kin ties: trust rises a great deal and the houses are recorded as wed.'}),refuse];
  case 'trade':return[say({id:'trade',label:`Give ${goods(q.res,q.amount)}, take ${goods(q.get!.res,q.get!.amount)}`,note:'A fair favour, better than the market. Trust rises a little.'},lack(q.res,q.amount)??((g.tribe(q.team)[q.get!.res]??0)<q.get!.amount?'They no longer have it to give.':undefined)),refuse];
 }
}

function closeReq(st:NeighboursState,q:NbRequest,status:'done'|'refused'|'lapsed',now:number,choice?:string){
 const i=st.requests.indexOf(q);if(i>=0)st.requests.splice(i,1);
 q.status=status;q.closedAt=now;if(choice)q.choice=choice;st.closed.push(q);while(st.closed.length>R.maxClosed)st.closed.shift();
}
function credit(g:Game,event:string,mult=1){const l=g.state.quests;if(l)l.ledger=award(l.ledger,event,mult);}
/** The player answers an open request. Returns what happened in plain words; a block returns its cause and changes nothing. */
export function answerRequest(g:Game,id:number,choice:string):{ok:boolean;reason:string}{
 const st=g.state.neighbours;if(!st)return{ok:false,reason:'Neighbour requests are off in this game.'};
 const q=st.requests.find(x=>x.id===id&&x.status==='open');if(!q)return{ok:false,reason:'That request is closed.'};
 const opt=requestOptions(g,q).find(o=>o.id===choice);if(!opt)return{ok:false,reason:'Not an answer to this request.'};
 if(opt.blocked)return{ok:false,reason:opt.blocked};
 const t=q.team,now=g.state.time,who=nameOf(t),push=(trust:number,grievance=0)=>{nudgeSocietyRelation(g,0,t,{trust,grievance});};
 if(choice==='refuse'){push(-.05,q.kind==='tribute'?.15:.03);st.stats.broken++;closeReq(st,q,'refused',now,choice);lifeEvent(g,0,`You turned ${who} down: ${q.title}`,q.x,q.z);return{ok:true,reason:`${who} will remember it.`};}
 switch(q.kind){
  case 'food':{const n=choice==='half'?Math.ceil(q.amount/2):q.amount;if(!takeGoods(g,0,'food',n))return{ok:false,reason:'The stores cannot spare it.'};giveGoods(g,t,'food',n);
   push(choice==='half'?.07:.15,-.05);st.stats.kept++;credit(g,'surplusMilestone',.5);closeReq(st,q,'done',now,choice);lifeEvent(g,0,`${n} food sent to ${who}`,q.x,q.z);return{ok:true,reason:`${who} receives ${n} food.`};}
  case 'raiders':q.status='accepted';q.choice=choice;lifeEvent(g,0,`You promised ${who} to break the raider camp`,q.x,q.z);return{ok:true,reason:`${who} is counting on you.`};
  case 'passage':{if(choice==='toll'){const g2=q.get!;if(g.tribe(t)[g2.res]<g2.amount)return{ok:false,reason:'They cannot pay that.'};g.tribe(t)[g2.res]-=g2.amount;giveGoods(g,0,g2.res,g2.amount);push(.02,.03);}else push(.08);
   st.stats.kept++;closeReq(st,q,'done',now,choice);lifeEvent(g,0,`${who} passes through your land`,q.x,q.z);return{ok:true,reason:choice==='toll'?'They pay and go on.':'They go on their way, grateful.'};}
  case 'tribute':{if(!takeGoods(g,0,q.res,q.amount))return{ok:false,reason:'The stores cannot spare it.'};giveGoods(g,t,q.res,q.amount);push(.04,-.12);st.stats.kept++;closeReq(st,q,'done',now,choice);return{ok:true,reason:`${who} takes it and is quiet for now.`};}
  case 'marriage':{push(.25,-.1);noteMarriage(g,0,t);credit(g,'marriageAlliance');st.stats.kept++;closeReq(st,q,'done',now,choice);lifeEvent(g,0,`A marriage joins your house to ${who}`,q.x,q.z);return{ok:true,reason:`The houses are joined.`};}
  case 'trade':{const g2=q.get!;if(g.tribe(t)[g2.res]<g2.amount||!takeGoods(g,0,q.res,q.amount))return{ok:false,reason:'The goods are not there.'};g.tribe(t)[g2.res]-=g2.amount;giveGoods(g,t,q.res,q.amount);giveGoods(g,0,g2.res,g2.amount);push(.06);st.stats.kept++;credit(g,'newTradeRoute',.5);closeReq(st,q,'done',now,choice);return{ok:true,reason:`${who} is pleased.`};}
 }
}

/** True once someone of ours has met the society (the relation records contact) and it is not at war with us. */
const metAndCivil=(g:Game,t:number)=>{const r=societyRelation(g,0,t);return r.known&&!r.hostile;};
const popOf=(g:Game,team:number)=>g.popNow(team);
type Offer=Omit<NbRequest,'id'|'status'|'offeredAt'|'expiresAt'>;
/** The next request worth making, for one society, or null. Pure in the world and the seed. */
export function offerFor(g:Game,st:NeighboursState,team:number):Offer|null{
 const t=g.tribe(team),hall=hallOf(g,team),mine=hallOf(g,0);if(!t||!t.alive||!hall||!mine||!metAndCivil(g,team))return null;
 const phase=calendar(g).phase,pop=popOf(g,team),me=popOf(g,0),who=nameOf(team),w=Math.floor(g.state.time/R.offerGapSeconds);
 const has=(k:RequestKind)=>st.requests.some(q=>q.team===team&&q.kind===k);
 const base={team,x:hall.x,z:hall.z};
 const camp=g.state.buildings.filter(b=>b.team===3&&b.raiderCamp&&b.hp>0&&g.finished(b)&&dist(b,hall)<R.raiderReach).sort((a,b)=>dist(a,hall)-dist(b,hall))[0];
 const hungry=t.food<pop*(phase===3?R.hungryWinter:R.hungryOther);
 const menu:Offer[]=[];
 if(hungry&&!has('food')){const n=Math.max(8,Math.min(40,Math.round(pop*1.2)));menu.push({...base,kind:'food',res:'food',amount:n,title:`${who} are hungry`,text:`${who} have little left${phase===3?' and the winter is hard':''}. They ask for ${n} food and will not forget who answered.`});}
 if(camp&&!has('raiders'))menu.push({...base,kind:'raiders',res:'food',amount:0,target:camp.id,x:camp.x,z:camp.z,title:`${who} ask help against raiders`,text:`A raider camp sits close to ${who}'s hall and takes what they carry. They ask you to break it.`});
 if(!has('passage')){const give=['wood','stone','copper','iron'] as const,pick=give.find(r=>t[r]>=8)??'wood';menu.push({...base,kind:'passage',res:'food',amount:0,get:{res:pick,amount:6},x:mine.x,z:mine.z,title:`${who} ask passage`,text:`A party from ${who} must cross your land to reach the far shore. They ask to pass, and will pay a toll if you want one.`});}
 if(pop>me*1.2&&me>0&&!has('tribute')&&societyRelation(g,0,team).trust<.5){const res=(['food','wood','stone'] as const)[hash32(g.state.seed,'nb-trib',w,team)%3],n=Math.max(10,Math.min(40,Math.round(me*.8)));menu.push({...base,kind:'tribute',res,amount:n,title:`${who} ask for tribute`,text:`${who} are many and you are few. Their envoy names a price in ${SHORT[res]}: ${n}. They call it friendship.`});}
 if(societyRelation(g,0,team).trust>=.5&&!has('marriage'))menu.push({...base,kind:'marriage',res:'food',amount:0,title:`${who} offer kin ties`,text:`${who} propose to join their house to yours. A marriage would bind your halls and your names.`});
 if(!has('trade')){const wants=(['wood','stone','copper','iron'] as const).filter(r=>stockOf(g,r)>=12),gives=(['wood','stone','copper','iron'] as const).filter(r=>t[r]>=12);
  const a=wants[hash32(g.state.seed,'nb-tw',w,team)%Math.max(1,wants.length)],b=gives.filter(r=>r!==a)[hash32(g.state.seed,'nb-tg',w,team)%Math.max(1,gives.filter(r=>r!==a).length)];
  if(a&&b)menu.push({...base,kind:'trade',res:a,amount:10,get:{res:b,amount:15},title:`${who} ask a trading favour`,text:`${who} are short of ${SHORT[a]} and offer ${SHORT[b]} at a better rate than the market: 10 for 15.`});}
 if(!menu.length)return null;
 // hunger and raiders come first (they are urgent); the rest are picked by the seed
 const urgent=menu.find(m=>m.kind==='food')??menu.find(m=>m.kind==='raiders');
 return urgent??menu[hash32(g.state.seed,'nb-pick',w,team)%menu.length];
}

/** Closes requests that lapsed or were fulfilled, then offers at most one new request. Cheap; callers may call it at any time. */
export function reviewRequests(g:Game,force=false){
 const st=g.state.neighbours;if(!st)return;const now=g.state.time;
 if(!force&&now>=st.lastCheckAt&&now-st.lastCheckAt<R.checkSeconds)return;st.lastCheckAt=now;
 for(const q of [...st.requests]){
  if(q.status==='accepted'&&q.kind==='raiders'){
   const c=g.state.buildings.find(b=>b.id===q.target);
   if(!c||c.hp<=0||!c.raiderCamp||c.team!==3){nudgeSocietyRelation(g,0,q.team,{trust:.3,grievance:-.1});if(hallOf(g,q.team))giveGoods(g,0,'food',Math.max(6,Math.round(popOf(g,q.team)*.5)));st.stats.kept++;credit(g,'battleWon',.5);closeReq(st,q,'done',now);lifeEvent(g,0,`${nameOf(q.team)} thank you for breaking the camp`,q.x,q.z);continue;}
  }
  if(now>=q.expiresAt){
   if(q.status==='accepted'){nudgeSocietyRelation(g,0,q.team,{trust:-.15,grievance:.08});st.stats.broken++;}
   else{nudgeSocietyRelation(g,0,q.team,{trust:-.05,grievance:.03});}
   closeReq(st,q,'lapsed',now);lifeEvent(g,0,`${nameOf(q.team)}'s request went unanswered`,q.x,q.z);
  }
 }
 if(g.state.tutorial?.active||now<R.firstOfferSeconds||st.requests.filter(q=>q.status==='open').length>=R.maxOpen||(now>=st.lastOfferAt&&now-st.lastOfferAt<R.offerGapSeconds))return;
 const Y=yearSecondsOf(g.state);
 for(const t of g.state.tribes.filter(t=>isRivalTeam(t.id)&&t.alive).sort((a,b)=>a.id-b.id)){
  const last=st.lastTeamOffer[String(t.id)];if(last!==undefined&&now>=last&&now-last<Y*R.teamGapYears)continue;
  const o=offerFor(g,st,t.id);if(!o)continue;
  const q:NbRequest={...o,id:st.nextId++,status:'open',offeredAt:now,expiresAt:now+Y*R.expireYears};
  st.requests.push(q);st.lastOfferAt=now;st.lastTeamOffer[String(t.id)]=now;lifeEvent(g,0,`${q.title}`,q.x,q.z);return;
 }
}
export const tickRequests=(g:Game)=>{if(g.state.neighbours)reviewRequests(g);};
