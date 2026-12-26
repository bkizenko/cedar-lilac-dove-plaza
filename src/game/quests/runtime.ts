/**
 * Quest runtime (package Q1). Registered hooks, all returning at once when state.quests is absent:
 *  - tick 'quests:review': at most once per QUEST_RULES.checkSeconds of game time, closes quests whose goal came true, then offers at most one new quest.
 *  - society event 'quests:halls': a finished player hall is credited to the ambition ledger and the quests are reviewed at once.
 * Quests are offers, never orders: the player may turn one down (declineQuest) and play on. Nothing here is scripted into
 * the economy: goals are read from the live world (raider camps, rival halls, the player's own halls), so the same quest
 * reads the same from the top-down view and the first-person view. No quest is offered while the tutorial is active.
 * Religion stays parked (request 15): the only cults are violent ones that raiders or a rival people keep, and the quest is to put one down.
 */
import type {Game} from '../sim';
import type {Building} from '../types';
import {registerTickHook,registerSocietyEventHook,registerStateSanitizer} from '../extensions';
import {hash32} from '../rulerCore';
import {award} from '../glory';
import {isRivalTeam} from '../factions';
import {societyRelation} from '../societyRelations';
import {lifeEvent} from '../communities';
import {suggestSite} from '../settlements/volunteers';
import {nextGoal,goalOutcome} from './ageGoals';
import {QUEST_RULES,sanitizeQuestsState,type Quest,type QuestKind,type QuestsState} from './schema';

const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const R=QUEST_RULES;

/** Cult names and the rite each keeps. Picked by a seeded hash of the camp or hall, so a world always has the same cults. */
export const CULT_NAMES=['the Ash Choir','the Hollow Tooth','the Red Vigil','the Drowned Court','the Black Antler','the Night Kin'] as const;
export const CULT_RITES=['burns captives at the dark of the moon','takes a child from each village it raids','drowns strangers at the river mouth','hangs the unlucky from its standing stones','calls for blood before every raid'] as const;
export const cultName=(seed:number,id:number)=>CULT_NAMES[hash32(seed,'cult-name',id)%CULT_NAMES.length];
export const cultRite=(seed:number,id:number)=>CULT_RITES[hash32(seed,'cult-rite',id)%CULT_RITES.length];
/** True when this raider camp (or rival hall) keeps a violent cult. Deterministic in the world seed. */
export const keepsCult=(seed:number,id:number)=>hash32(seed,'cult',id)%R.cultOneIn===0;

export const playerHalls=(g:Game):Building[]=>g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));
const liveCamps=(g:Game)=>g.state.buildings.filter(b=>b.team===3&&b.raiderCamp&&b.hp>0&&g.finished(b));
const society=(g:Game,team:number)=>g.tribe(team)?.name??`society ${team}`;
const key=(kind:QuestKind,target:number)=>`${kind}:${target}`;
/** Someone of ours has stood near the place, or it has been seen. */
function known(g:Game,p:{x:number;z:number}){
 if(g.exploredAt(p.x,p.z))return true;
 return g.state.units.some(u=>u.team===0&&u.hp>0&&dist(u,p)<R.knownMeters)||g.state.buildings.some(b=>b.team===0&&b.hp>0&&dist(b,p)<R.knownMeters);
}
function compass(from:{x:number;z:number},to:{x:number;z:number}){
 const a=Math.atan2(to.x-from.x,-(to.z-from.z)),names=['north','north-east','east','south-east','south','south-west','west','north-west'];
 return names[((Math.round(a/(Math.PI/4))%8)+8)%8];
}
/** Where a quest sits relative to the player's leader (or first hall), for first-person and top-down readouts alike. */
export function questWhere(g:Game,q:Pick<Quest,'x'|'z'>&{kind?:QuestKind}){
 const from=g.state.units.find(u=>u.team===0&&u.hp>0&&u.type==='leader')??playerHalls(g)[0]??g.campOf(0);
 const m=Math.round(dist(from,q));return{x:q.x,z:q.z,meters:m,compass:compass(from,q)};
}
/** BT3-7: a found-a-hall quest with no suggested site (or an old save's offer) sits on an existing hall: it has no place to look. */
export function questHasPlace(g:Game,q:Pick<Quest,'x'|'z'|'kind'>){
 return q.kind!=='ageGoal'&&(q.kind!=='foundHall'||!playerHalls(g).some(h=>dist(h,q)<R.noPlaceMeters));
}

function open(g:Game,st:QuestsState,q:Omit<Quest,'id'|'status'|'offeredAt'>){
 const quest:Quest={...q,id:st.nextId++,status:'open',offeredAt:g.state.time};
 st.open.push(quest);st.lastOfferAt=g.state.time;
 lifeEvent(g,0,`New quest: ${quest.title}`,quest.x,quest.z);return quest;
}
function close(g:Game,st:QuestsState,q:Quest,status:'done'|'lapsed',why?:string){
 const i=st.open.indexOf(q);if(i>=0)st.open.splice(i,1);
 q.status=status;q.closedAt=g.state.time;st.closed.push(q);while(st.closed.length>R.maxClosed)st.closed.shift();
 if(status==='done'){st.ledger=award(st.ledger,q.glory,q.gloryMult);lifeEvent(g,0,`Quest done: ${q.title}${why?` (${why})`:''}`,q.x,q.z);}
}

/** True when the quest's goal has come true (done), its goal can no longer be met (lapsed), or neither (undefined). */
export function questOutcome(g:Game,q:Quest):'done'|'lapsed'|undefined{
 const b=(id:number)=>g.state.buildings.find(x=>x.id===id);
 switch(q.kind){
  case 'putDownCamp':case 'putDownCult':{
   if(q.team===3){const c=b(q.target);return !c||c.hp<=0||!c.raiderCamp||c.team!==3?'done':undefined;}
   const tr=g.state.tribes.find(t=>t.id===q.team),h=b(q.target);
   return !tr||!tr.alive||!h||h.hp<=0||h.team!==q.team?'done':undefined;
  }
  case 'ageGoal':return goalOutcome(g,q);
  case 'foundHall':return playerHalls(g).length>=q.target?'done':undefined;
  case 'foundNearRival':{
   const site=b(q.target);if(!site||site.hp<=0||site.team!==q.team)return 'lapsed';
   return playerHalls(g).some(h=>h.id>(q.afterId??0)&&dist(h,q)<R.nearRivalMeters)?'done':undefined;
  }
 }
}

type Offer=Omit<Quest,'id'|'status'|'offeredAt'>;
/** The next quest worth offering, or null. Order: a settlement goal, a raider camp, a site beside a rival, a rival's violent cult. */
export function nextOffer(g:Game,st:QuestsState):Offer|null{
 const s=g.state,halls=playerHalls(g),skip=(k:QuestKind,t:number)=>st.declined.includes(key(k,t))||st.open.some(q=>q.kind===k&&q.target===t);
 const people=s.units.filter(u=>u.team===0&&u.hp>0).length,violent=s.conflict!=='quiet';
 const nHalls=halls.length;
 if(nHalls>=1&&nHalls<R.maxHalls&&people>=8*nHalls&&!st.open.some(q=>q.kind==='foundHall')&&!skip('foundHall',nHalls+1)){
  const at=halls[halls.length-1];
  // BT3-7: point at a suggested site (the settlements' suggestSite ring), not at the existing hall ('0 m south'); with no open
  // ground known the quest has no place (questsView reports where=null for a foundHall still sitting on a hall).
  let site:{x:number;z:number;why:string}|undefined;try{site=suggestSite(g,at);}catch{site=undefined;}
  const hint=site?` Suggested ground: ${Math.round(dist(site,at))} m ${compass(at,site)} of your hall (${site.why}).`:' No open ground is known yet: explore around your hall, then choose a site.';
  return{kind:'foundHall',title:nHalls===1?'Found a second settlement':`Found settlement number ${nHalls+1}`,
   text:(nHalls===1?'Your people have grown beyond one hearth. Plant a new hall on good ground a walk away: more land, more hands, more standing among your neighbours.':
    `You hold ${nHalls} halls and have the people for another. Choose the ground with care: a far hall may drift from you.`)+hint,
   x:site?.x??at.x,z:site?.z??at.z,target:nHalls+1,team:0,glory:'settleCity',gloryMult:1};
 }
 if(violent){
  for(const c of liveCamps(g).sort((a,b)=>a.id-b.id)){
   if(!known(g,c))continue;const cult=keepsCult(s.seed,c.id);const k:QuestKind=cult?'putDownCult':'putDownCamp';if(skip(k,c.id))continue;
   if(!cult)return{kind:k,title:'Break the raider camp',text:'A band is camped within reach of your paths and steals what it can carry. Burn the camp and the survivors scatter.',x:c.x,z:c.z,target:c.id,team:3,glory:'battleWon',gloryMult:1};
   const name=cultName(s.seed,c.id);
   return{kind:k,title:`Put down ${name}`,text:`The raiders at this camp follow ${name}, which ${cultRite(s.seed,c.id)}. No bargain will hold with them. Destroy the camp.`,x:c.x,z:c.z,target:c.id,team:3,cult:name,glory:'battleWon',gloryMult:2};
  }
 }
 if(nHalls>=1&&!st.open.some(q=>q.kind==='foundNearRival')){
  for(const o of (s.observedSettlements??[]).filter(o=>o.observer===0&&o.active&&isRivalTeam(o.owner)).sort((a,b)=>a.siteId-b.siteId)){
   const site=s.buildings.find(b=>b.id===o.siteId&&b.type==='townhall'&&b.team===o.owner&&b.hp>0);if(!site||skip('foundNearRival',site.id))continue;
   const d=Math.min(...halls.map(h=>dist(h,site)));if(d<R.nearRivalMeters*.8||d>R.nearRivalMeters*3)continue;
   if(!known(g,site)||halls.some(h=>dist(h,site)<R.nearRivalMeters))continue;
   const maxId=s.buildings.reduce((m,b)=>Math.max(m,b.id),0);
   return{kind:'foundNearRival',title:`Claim land beside ${society(g,o.owner)}`,text:`Open ground lies near ${society(g,o.owner)}'s hall. A hall of yours there would hold it before they do, and ${society(g,o.owner)} will notice.`,
    x:site.x,z:site.z,target:site.id,team:o.owner,afterId:maxId,glory:'claimLand',gloryMult:1.5};
  }
 }
 if(violent){
  for(const t of s.tribes.filter(t=>isRivalTeam(t.id)&&t.alive).sort((a,b)=>a.id-b.id)){
   const rel=societyRelation(g,0,t.id);if(!rel.hostile&&rel.grievance<.3)continue;
   const hall=s.buildings.filter(b=>b.team===t.id&&b.type==='townhall'&&b.hp>0&&g.finished(b)).sort((a,b)=>a.id-b.id)[0];
   if(!hall||!known(g,hall)||!keepsCult(s.seed,hall.id)||skip('putDownCult',hall.id))continue;
   const name=cultName(s.seed,hall.id);
   return{kind:'putDownCult',title:`Put down ${name}`,text:`A cult in ${society(g,t.id)}, ${name}, ${cultRite(s.seed,hall.id)}. Break its hold: take or raze its hall, or see the people scattered.`,
    x:hall.x,z:hall.z,target:hall.id,team:t.id,cult:name,glory:'battleWon',gloryMult:3};
  }
 }
 return null;
}

/** Closes finished quests, then offers at most one new one. Cheap; callers may call it at any time. Returns the quests closed and offered. */
export function reviewQuests(g:Game,force=false){
 const st=g.state.quests;const out:{closed:Quest[];offered:Quest[]}={closed:[],offered:[]};if(!st)return out;
 const now=g.state.time;
 if(!force&&now>=st.lastCheckAt&&now-st.lastCheckAt<R.checkSeconds)return out;st.lastCheckAt=now;
 for(const q of [...st.open]){const o=questOutcome(g,q);if(o){close(g,st,q,o);out.closed.push(q);}}
 creditHalls(g,st);
 if(g.state.tutorial?.active||now<R.firstOfferSeconds)return out;
 const goal=offerGoal(g,st,now);if(goal)out.offered.push(goal);
 if(st.open.filter(q=>q.kind!=='ageGoal').length>=R.maxOpen||(now>=st.lastOfferAt&&now-st.lastOfferAt<R.offerGapSeconds))return out;
 const o=nextOffer(g,st);if(o)out.offered.push(open(g,st,o));
 return out;
}
/** The goal of the age has a place of its own beside the other quests: one at a time, with a breath between. */
function offerGoal(g:Game,st:QuestsState,now:number):Quest|undefined{
 if(!playerHalls(g).length||st.open.some(q=>q.kind==='ageGoal')||st.closed.some(q=>q.kind==='ageGoal'&&now>=(q.closedAt??0)&&now-(q.closedAt??0)<R.goalGapSeconds))return;
 const a=nextGoal(g,id=>st.declined.includes(key('ageGoal',id)));if(!a)return;const h=playerHalls(g)[0],at=st.lastOfferAt;
 const q=open(g,st,{kind:'ageGoal',title:a.title,text:a.text,x:h.x,z:h.z,target:a.id,team:0,glory:a.glory,gloryMult:a.mult});st.lastOfferAt=at;return q;
}
/** Each finished player hall earns the ledger's land stream once. Halls that stood when the feature was first reviewed are adopted without credit. */
function creditHalls(g:Game,st:QuestsState){
 const first=st.credited.length===0&&st.closed.length===0&&st.open.length===0&&st.lastOfferAt<0;
 for(const h of playerHalls(g)){if(st.credited.includes(h.id))continue;st.credited.push(h.id);if(!first)st.ledger=award(st.ledger,'claimLand');}
 while(st.credited.length>R.maxCredited)st.credited.shift();
}

/** The player turns an open quest down. It closes as lapsed and the same offer is not made again. */
export function declineQuest(g:Game,id:number){
 const st=g.state.quests;if(!st)return false;const q=st.open.find(x=>x.id===id);if(!q)return false;
 st.declined.push(key(q.kind,q.target));while(st.declined.length>R.maxDeclined)st.declined.shift();
 const i=st.open.indexOf(q);st.open.splice(i,1);q.status='lapsed';q.closedAt=g.state.time;st.closed.push(q);while(st.closed.length>R.maxClosed)st.closed.shift();
 return true;
}

export function tickQuests(g:Game){if(g.state.quests)reviewQuests(g);}
registerTickHook('quests:review',g=>tickQuests(g));
registerSocietyEventHook('quests:halls',(g,ev)=>{if(ev.kind==='hallFounded'&&ev.team===0&&g.state.quests)reviewQuests(g,true);});
registerStateSanitizer('quests:schema',sanitizeQuestsState);
