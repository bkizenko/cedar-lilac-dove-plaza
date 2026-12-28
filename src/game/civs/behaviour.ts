/**
 * Arrival behaviours and the player's options (design section 4.4, arrival table). Package C2.
 * Each kind fixes who lands (real workers and fighters), what they carry (real stores, nothing taken from anyone),
 * the stance they start with, and the decision put to the player. Answers act only through systems that exist:
 * the tribe's stance flags, society relations, real people changing society, real goods moving between stores.
 * No unseeded randomness; nothing runs unless state.civs exists.
 */
import type {Game} from '../sim';
import type {ResKind,Unit} from '../types';
import type {ArrivalKind,CivRecord} from './schema';
import {ARRIVAL_DEFS} from './arrivals';
import {nudgeSocietyRelation} from '../societyRelations';
import {foodInventory,takeFoodLot,receiveFood} from '../pantry';
import {FOOD_KINDS} from '../pantry';
import {noteArrivals,noteDepartures} from '../societyCivicRuntime';
import {notifySocietyEvent} from '../extensions';
import {lifeEvent} from '../communities';
import {reserveSeconds} from '../settlement';
import {fileReport} from '../realm/reports';

export type ArrivalOption={id:string;label:string};
export type ArrivalBehaviour={kind:ArrivalKind;workers:number;fighters:number;
 /** what the party carries ashore: the new society's whole stores */stores:{food:number;wood:number;stone:number;copper:number};
 hostile:boolean;aggro:number;trust:number;
 /** plants a watchtower beside its hall */fort:boolean;
 /** where it looks for ground */site:'open'|'harbour'|'nearPlayer'|'frontier';
 options:readonly ArrivalOption[]};
export const BEHAVIOUR_RULES={version:1,
 /** the player has this long to answer before the offer lapses (no change) */offerSeconds:450,
 /** paying raiders off: from the player's stores to theirs */payOff:{food:40,wood:20},hire:{food:60,wood:30},
 /** a traders' post that is taxed hands this much of its trade good over each season, while it has it */taxPerSeason:6,
 /** refused land seekers turn hostile when their food lasts less than this */starvingSeconds:300} as const;

export const ARRIVAL_BEHAVIOURS:Readonly<Record<ArrivalKind,ArrivalBehaviour>>={
 landSeekers:{kind:'landSeekers',workers:6,fighters:1,stores:{food:90,wood:40,stone:6,copper:0},hostile:false,aggro:.2,trust:.45,fort:false,site:'open',
  options:[{id:'grant',label:'Grant them land'},{id:'host',label:'Host them in your village'},{id:'refuse',label:'Refuse them'}]},
 tradersPost:{kind:'tradersPost',workers:3,fighters:1,stores:{food:50,wood:30,stone:4,copper:8},hostile:false,aggro:.1,trust:.55,fort:false,site:'harbour',
  options:[{id:'grant',label:'Grant a quarter beside your hall'},{id:'tax',label:'Tax their trade'},{id:'refuse',label:'Refuse them'}]},
 exiles:{kind:'exiles',workers:4,fighters:2,stores:{food:40,wood:20,stone:0,copper:2},hostile:false,aggro:.3,trust:.5,fort:false,site:'open',
  options:[{id:'shelter',label:'Shelter them'},{id:'sendOn',label:'Send them on'}]},
 seaRaiders:{kind:'seaRaiders',workers:2,fighters:6,stores:{food:30,wood:10,stone:0,copper:4},hostile:true,aggro:.95,trust:.05,fort:false,site:'nearPlayer',
  options:[{id:'fight',label:'Fight them'},{id:'payOff',label:`Pay them off (${BEHAVIOUR_RULES.payOff.food} food, ${BEHAVIOUR_RULES.payOff.wood} wood)`},{id:'hire',label:`Hire their warriors (${BEHAVIOUR_RULES.hire.food} food, ${BEHAVIOUR_RULES.hire.wood} wood)`}]},
 veteransColony:{kind:'veteransColony',workers:3,fighters:5,stores:{food:60,wood:50,stone:20,copper:4},hostile:false,aggro:.5,trust:.3,fort:true,site:'frontier',
  options:[{id:'dispute',label:'Dispute their claim'},{id:'accept',label:'Accept their hall'}]},
};

const recOf=(g:Game,team:number)=>g.state.civs?.records.find(r=>r.team===team);
const hallOf=(g:Game,team:number)=>g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
const busy=(u:Unit)=>!!(u.expedition||u.scout||u.visit||u.envoy||u.foundingJourney||u.prisoner||u.trade||u.tributeJourney||u.refugee);

/** Moves food lot by lot from one society's store to another's. Conserved: returns what moved. */
export function moveFood(g:Game,from:number,to:number,amount:number):number{
 const lots=foodInventory(g.tribe(from)),have=FOOD_KINDS.reduce((n,k)=>n+lots[k],0),want=Math.min(Math.max(0,amount),have);if(want<=0)return 0;
 let moved=0;for(const k of FOOD_KINDS){const n=lots[k]*want/have;if(n<=0)continue;if(takeFoodLot(g,from,k,n)){receiveFood(g,to,n,k);moved+=n;}}
 return moved;
}
/** Moves a plain resource. Conserved: returns what moved. */
export function moveRes(g:Game,from:number,to:number,res:Exclude<ResKind,'food'>,amount:number):number{
 const a=g.tribe(from),b=g.tribe(to);if(!a||!b)return 0;const n=Math.max(0,Math.min(amount,(a as unknown as Record<string,number>)[res]||0));
 (a as unknown as Record<string,number>)[res]-=n;(b as unknown as Record<string,number>)[res]=((b as unknown as Record<string,number>)[res]||0)+n;return n;
}
function canPay(g:Game,cost:{food:number;wood:number}){const p=g.tribe(0);return !!p&&p.food>=cost.food&&p.wood>=cost.wood;}
function pay(g:Game,to:number,cost:{food:number;wood:number}){moveFood(g,0,to,cost.food);moveRes(g,0,to,'wood',cost.wood);}

/** Real people change society to the player (as hunger refugees do), with their own kin and skills. Returns who moved. */
export function joinPlayer(g:Game,team:number,people:Unit[],via:'migrant'|'refugee'='migrant'):Unit[]{
 const hall=hallOf(g,0);if(!hall||!people.length)return [];
 for(const u of people){g.interruptMission(u);u.team=0;u.order='move';u.job=null;u.node=null;u.target=null;u.tx=hall.x+4;u.tz=hall.z+4;u.homeHall=hall.id;u.workReason='Newly taken in';}
 noteArrivals(g,0,people.length,via==='refugee');noteDepartures(g,team,people.length);
 for(const u of people)notifySocietyEvent(g,{kind:'joined',team:0,from:team,unitId:u.id,via});
 const L=g.state.languages,lang=L?.byTeam[String(team)];
 if(L&&lang!==undefined)for(const u of people)if(L.speakers.length<64&&!L.speakers.some(s=>s.unitId===u.id&&s.lang===lang))L.speakers.push({unitId:u.id,lang,skill:1});
 return people;
}

/** The decision put to the player when a people lands: a realm report with options when state.realm exists, otherwise a banner. */
const DRIVEN={hunger:'Hunger drove them from home',war:'They lost a war at home',crowding:'Their land was full',riches:'They have heard this land is rich'} as const;
export function announceArrival(g:Game,team:number,kind:ArrivalKind,why?:keyof typeof DRIVEN,ruin?:string){
 const t=g.tribe(team),b=ARRIVAL_BEHAVIOURS[kind],def=ARRIVAL_DEFS[kind],hall=hallOf(g,team)??g.campOf(team);
 const text=`${t.name} have landed: ${def.label.toLowerCase()}, ${def.behaviour}.${why?` ${DRIVEN[why]}.`:''}${ruin?` They build beside the ruins of ${ruin}.`:''} You may ${def.options}.`;
 const row=fileReport(g,{scope:{kind:'realm'},severity:'decision',cause:`civs:arrival:${team}`,text,jump:{x:hall.x,z:hall.z},options:b.options.map(o=>({id:o.id,label:o.label})),expiresAt:g.state.time+BEHAVIOUR_RULES.offerSeconds});
 g.banner(t.name+" have founded a new civilization",9);
 lifeEvent(g,0,text,hall.x,hall.z);
}

export type AnswerResult={ok:boolean;reason:string};
/** The answers of an arrival as the one decision command takes them. Reports keep the bare word (saves of before hold those too), so the words are made whole where they are shown. */
export const arrivalOptionId=(team:number,option:string)=>`civs:${team}:${option}`;
export function wholeOptionId(cause:string,id:string):string{const m=/^civs:arrival:(\d+)$/.exec(cause);return m&&!id.includes(':')?arrivalOptionId(Number(m[1]),id):id;}
export function answerArrivalOption(g:Game,id:string):AnswerResult|undefined{const m=/^civs:(\d+):([a-zA-Z]+)$/.exec(id);return m?answerArrival(g,Number(m[1]),m[2]):undefined;}
/**
 * The player's answer to an arrival (the options of its report). Once only, while the offer stands.
 * Returns ok:false with a stated reason when the option does not apply or cannot be paid.
 */
export function answerArrival(g:Game,team:number,option:string):AnswerResult{
 const rec=recOf(g,team),t=g.tribe(team);
 if(!rec?.kind||!rec.offer||!t?.alive)return {ok:false,reason:'No newcomers wait on an answer from you'};
 if(rec.offer.answer!==undefined)return {ok:false,reason:'You have already answered them'};
 if(g.state.time>rec.offer.until)return {ok:false,reason:'They waited for an answer and went their own way'};
 const b=ARRIVAL_BEHAVIOURS[rec.kind];if(!b.options.some(o=>o.id===option))return {ok:false,reason:'That is not an answer they asked for'};
 const r=applyAnswer(g,rec,option);if(r.ok){rec.offer.answer=option;const rows=g.state.realm?.reports;if(rows){const i=rows.findIndex(x=>x.cause===`civs:arrival:${team}`);if(i>=0)rows.splice(i,1);}}
 return r;
}
function applyAnswer(g:Game,rec:CivRecord,option:string):AnswerResult{
 const team=rec.team,t=g.tribe(team),home=hallOf(g,team)??g.campOf(team),note=(s:string)=>lifeEvent(g,0,s,home.x,home.z);
 const warm=(d:number)=>{nudgeSocietyRelation(g,team,0,{trust:d});nudgeSocietyRelation(g,0,team,{trust:d});t.trust=Math.max(0,Math.min(1,(t.trust??.5)+d));};
 switch(`${rec.kind}:${option}`){
  case 'landSeekers:grant':t.hostile=false;warm(.3);note(`You grant ${t.name} land; they settle as a neighbour who owes you their start`);return {ok:true,reason:'They settle as a trusting neighbour'};
  case 'landSeekers:host':{
   const people=g.state.units.filter(u=>u.team===team&&u.hp>0&&!busy(u)),room=g.popCap(0)-g.popNow(0);
   if(!hallOf(g,0))return {ok:false,reason:'You have no hall to receive them'};
   if(room<people.length)return {ok:false,reason:`Your village has room for ${Math.max(0,room)}, not ${people.length}`};
   moveFood(g,team,0,t.food);for(const k of ['wood','stone','copper','iron'] as const)moveRes(g,team,0,k,t[k]||0);
   joinPlayer(g,team,people);note(`${people.length} of ${t.name} join your village with what they carried, and their speech`);
   return {ok:true,reason:`${people.length} people join you`};}
  case 'landSeekers:refuse':{
   const starving=reserveSeconds(g,team)<BEHAVIOUR_RULES.starvingSeconds;
   if(starving){t.hostile=true;t.aggro=Math.max(t.aggro,.8);note(`Refused and starving, ${t.name} turn hostile`);}else{warm(-.15);note(`Refused, ${t.name} settle where they landed and keep their distance`);}
   return {ok:true,reason:starving?'They are starving and turn hostile':'They settle elsewhere, cooler toward you'};}
  case 'tradersPost:grant':warm(.3);note(`You grant ${t.name} a quarter; their traders and their tongue come to your hall`);return {ok:true,reason:'A trading quarter is granted'};
  case 'tradersPost:tax':warm(-.05);note(`You tax ${t.name}'s trade: ${BEHAVIOUR_RULES.taxPerSeason} of their goods each season`);return {ok:true,reason:'Their post pays a share each season'};
  case 'tradersPost:refuse':warm(-.2);note(`You refuse ${t.name} a place to trade`);return {ok:true,reason:'They keep to their own post'};
  case 'exiles:shelter':{
   const claim=rec.offer?.claim;if(claim!==undefined&&g.tribe(claim)?.alive)nudgeSocietyRelation(g,claim,0,{grievance:.25,trust:-.1});
   const one=g.state.units.find(u=>u.team===team&&u.hp>0&&!busy(u)&&u.type==='worker');
   if(one&&g.popNow(0)<g.popCap(0))joinPlayer(g,team,[one]);
   warm(.3);note(`You shelter ${t.name}${claim!==undefined&&g.tribe(claim)?` against the anger of ${g.tribe(claim).name}`:''}; one of them stays at your hall to speak for them`);
   return {ok:true,reason:'They are sheltered; their enemy resents it'};}
  case 'exiles:sendOn':warm(-.05);note(`You send ${t.name} on`);return {ok:true,reason:'They move on and settle where they can'};
  case 'seaRaiders:fight':note(`You will fight ${t.name}`);return {ok:true,reason:'They stay hostile'};
  case 'seaRaiders:payOff':
   if(!canPay(g,BEHAVIOUR_RULES.payOff))return {ok:false,reason:`You need ${BEHAVIOUR_RULES.payOff.food} food and ${BEHAVIOUR_RULES.payOff.wood} wood`};
   pay(g,team,BEHAVIOUR_RULES.payOff);t.hostile=false;t.aggro=Math.min(t.aggro,.3);t.tension=0;t.recoveryUntil=Math.max(t.recoveryUntil||0,g.state.time+900);
   note(`You pay ${t.name} off; they put up their spears`);return {ok:true,reason:'They are paid and stand down'};
  case 'seaRaiders:hire':
   if(!canPay(g,BEHAVIOUR_RULES.hire))return {ok:false,reason:`You need ${BEHAVIOUR_RULES.hire.food} food and ${BEHAVIOUR_RULES.hire.wood} wood`};
   pay(g,team,BEHAVIOUR_RULES.hire);t.hostile=false;t.ally=true;t.aggro=Math.min(t.aggro,.4);t.tension=0;warm(.3);
   note(`You hire ${t.name}'s warriors; they fight beside you`);return {ok:true,reason:'Their warriors are hired as allies'};
  case 'veteransColony:dispute':nudgeSocietyRelation(g,team,0,{grievance:.15});nudgeSocietyRelation(g,0,team,{grievance:.15});t.tension=Math.min(1,(t.tension||0)+.3);
   note(`You dispute ${t.name}'s claim to the frontier`);return {ok:true,reason:'The frontier is disputed'};
  case 'veteransColony:accept':warm(.2);note(`You accept ${t.name}'s hall on the frontier`);return {ok:true,reason:'Their hall is accepted'};
 }
 return {ok:false,reason:'That answer does nothing here'};
}

/** Once per season: lapsed offers are closed unanswered (no change), and taxed posts pay their share. */
export function seasonBehaviours(g:Game){
 const c=g.state.civs;if(!c)return;
 for(const rec of c.records){
  if(!rec.offer||!g.tribe(rec.team)?.alive)continue;
  if(rec.offer.answer===undefined&&g.state.time>rec.offer.until){rec.offer.answer='none';continue;}
  if(rec.kind==='tradersPost'&&rec.offer.answer==='tax'){
   const t=g.tribe(rec.team),good=(t.spec==='food'||!t.spec?'copper':t.spec) as Exclude<ResKind,'food'>;
   const n=moveRes(g,rec.team,0,good,BEHAVIOUR_RULES.taxPerSeason);if(n<BEHAVIOUR_RULES.taxPerSeason)moveFood(g,rec.team,0,BEHAVIOUR_RULES.taxPerSeason-n);
  }
 }
}
