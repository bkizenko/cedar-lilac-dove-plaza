/**
 * Site quests (Q2). A world holds a few dozen sites: a hermit with a craft, a ruin that is only a bear's den, a lost traveller, a hamlet
 * with a failed harvest, two hamlets at odds, herders who did not come down. They are placed once, from the world seed, by province and
 * by age; the player finds them by exploring (a site is known only on explored ground; a rumour gives a bearing and nothing more) and
 * answers them by sending real people. Who goes, what they can do, how brave they are and what they carry decide the odds; the answer
 * branches (good, fair, bad) into goods, standing with the society concerned, crafts copied (insight only: it still has to be tried and
 * proved) and people who come home. Every rival society, civs included, is both the giver of the sites near it and an actor that takes
 * sites on from its own goals with the same rules (design rule 1).
 *
 * Inert unless state.quests exists. Deterministic: hash32 of the seed, ids and the clock; no Math.random. Hard caps on every list.
 * Lives in the Journeys dock (Journal tab); no new top-level control.
 */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {registerTickHook} from '../extensions';
import {hash32} from '../rulerCore';
import {isRivalTeam} from '../factions';
import {societyRelation,nudgeSocietyRelation} from '../societyRelations';
import {lifeEvent} from '../communities';
import {award} from '../glory';
import {ITEM_KINDS} from '../production';
import {isDependent} from '../settlement';
import {provinceAt} from '../ecologicalProvinces';
import {habitatKindAt} from '../ecology';
import {courageOf,armed as isArmed} from '../megafauna';
import {methodsOn,methodWorking,methodAdjacent,methodInWorld,grantMethodInsight,personMastery} from '../methods/state';
import {LEARNED_METHODS} from '../methods/defs';
import {takeGoods,giveGoods} from '../neighbours/requests';
import {SITE_RULES as R,emptySiteState,type Site,type SiteParty,type SiteState,type Grade} from './siteSchema';
import {siteTemplate,SITE_TEMPLATES,type Approach,type Biome,type Fx,type Template} from './siteDefs';

const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const u01=(n:number)=>n/4294967296;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const COMPASS=['north','north-east','east','south-east','south','south-west','west','north-west'];
const compass=(from:{x:number;z:number},to:{x:number;z:number})=>COMPASS[((Math.round(Math.atan2(to.x-from.x,-(to.z-from.z))/(Math.PI/4))%8)+8)%8];
const nameOf=(g:Game,team:number)=>g.tribe(team)?.name??`society ${team}`;

export const siteState=(g:Game):SiteState|undefined=>g.state.quests?.sites;
/** Where a society sits: its first finished hall, or its camp. */
export function seatOf(g:Game,team:number):{x:number;z:number}{
 const h=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));return h?{x:h.x,z:h.z}:g.campOf(team);
}
/** The province a point lies in, or a plain habitat stand-in when the world keeps no provinces. */
export function biomeOf(g:Game,x:number,z:number):Biome{
 const e=g.world.ecology;if(e)return provinceAt(e,x,z).kind;
 const h=habitatKindAt(g,x,z);return h==='forest'?'mixed-woodland':h==='hills'?'alpine':'meadow';
}
const treesNear=(g:Game,x:number,z:number)=>{let n=0;for(const t of g.world.trees)if(Math.abs(t.x-x)<14&&Math.abs(t.z-z)<14)n++;return n;};
const words=(g:Game,s:Site,text:string)=>text.replace(/\{actor\}/g,s.actor?nameOf(g,s.actor):'the people there').replace(/\{other\}/g,s.other?nameOf(g,s.other):'their neighbours');

// ------------------------------------------------------------------------------------------------------------- placement
/** Pure: where the sites lie. Hashed from the world seed; nothing touches the map's own random stream. */
export function planSites(g:Game):Omit<Site,'id'|'status'>[]{
 const seed=g.state.seed,half=g.world.size/2-R.edgePad,camp=g.campOf(0),out:Omit<Site,'id'|'status'>[]=[];
 const want=Math.min(R.maxSites,Math.round(R.perWorld*clamp(g.world.size/1560,.6,2)));
 const seats=g.state.tribes.filter(t=>isRivalTeam(t.id)&&t.alive!==false).map(t=>({id:t.id,...seatOf(g,t.id)})).sort((a,b)=>a.id-b.id);
 const camps=[...(g.state.campSites??[]),...g.world.camps],halls=g.state.buildings.filter(b=>b.type==='townhall');
 const counts=new Map<string,number>();
 for(let i=0;i<want;i++){
  const near=i<R.nearStart;
  for(let k=0;k<R.tries;k++){
   const h=(n:string)=>u01(hash32('site-'+n,seed,i,k));
   const a=h('a')*Math.PI*2,r=R.nearMin+h('r')*(R.nearMax-R.nearMin);
   const x=Math.round((near?camp.x+Math.cos(a)*r:(h('x')*2-1)*half)*10)/10,z=Math.round((near?camp.z+Math.sin(a)*r:(h('z')*2-1)*half)*10)/10;
   if(Math.abs(x)>half||Math.abs(z)>half||g.height(x,z)-g.waterAt(x,z)<1.2||!g.walkable(x,z))continue;
   if(out.some(o=>dist(o,{x,z})<R.spacing)||camps.some(c=>dist(c,{x,z})<R.fromCamp)||halls.some(b=>dist(b,{x,z})<R.fromHall))continue;
   const biome=biomeOf(g,x,z),ranked=seats.map(s=>({s,d:dist(s,{x,z})})).sort((p,q)=>p.d-q.d||p.s.id-q.s.id);
   const ok=SITE_TEMPLATES.filter(t=>t.biomes.includes(biome)&&(counts.get(t.id)??0)<R.perTemplate&&(!near||t.minAge===0)&&
    (t.actor==='none'||(t.actor==='one'?ranked.length>=1&&ranked[0].d<=520:ranked.length>=2&&ranked[1].d<=760)));
   if(!ok.length)continue;
   const total=ok.reduce((s,t)=>s+t.weight,0);let pick=h('t')*total,t=ok[0];for(const c of ok){pick-=c.weight;if(pick<0){t=c;break;}}
   if(t.trees&&treesNear(g,x,z)<t.trees)continue;
   counts.set(t.id,(counts.get(t.id)??0)+1);
   out.push({tmpl:t.id,x,z,actor:t.actor==='none'?0:ranked[0].s.id,...(t.actor==='two'?{other:ranked[1].s.id}:{}),seed:hash32('site-seed',seed,i,k)});break;
  }
 }
 return out;
}
export function placeSites(g:Game,st:SiteState){
 if(st.placed)return;st.placed=true;
 for(const s of planSites(g)){if(st.sites.length>=R.maxSites)break;st.sites.push({...s,id:st.nextId++,status:'open'});}
}
export function ensureSites(g:Game):SiteState|undefined{const q=g.state.quests;if(!q)return undefined;return q.sites??=emptySiteState();}
const addLog=(st:SiteState,g:Game,text:string,s?:Site)=>{st.log.push({at:g.state.time,text,...(s?{siteId:s.id,x:s.x,z:s.z}:{})});while(st.log.length>R.maxLog)st.log.shift();};

// ------------------------------------------------------------------------------------------------------------- discovery
const age0=(g:Game)=>g.tribe(0)?.age??0;
/** Sites the player may know of: old enough for their age, on explored ground (seen) or heard of as a rumour (bearing only). */
function rumourable(g:Game,s:Site):boolean{
 if(s.actor&&societyRelation(g,0,s.actor).known)return true;
 return g.state.units.some(u=>u.team===0&&u.hp>0&&dist(u,s)<R.rumourMeters)||g.state.buildings.some(b=>b.team===0&&b.hp>0&&dist(b,s)<R.rumourMeters);
}
function reviewDiscovery(g:Game,st:SiteState){
 const age=age0(g);
 for(const s of st.sites){
  if(s.status!=='open'&&s.status!=='party')continue;const t=siteTemplate(s.tmpl);if(!t||age<t.minAge)continue;
  if(!s.seen&&g.exploredAt(s.x,s.z)){s.seen=true;s.seenAt=g.state.time;addLog(st,g,`Found: ${t.title}`,s);lifeEvent(g,0,`You come upon something: ${t.title}`,s.x,s.z);}
  else if(!s.seen&&!s.heard&&rumourable(g,s)){s.heard=true;addLog(st,g,`Rumour: ${words(g,s,t.rumour)}`);}
 }
}
/** A site whose people are gone has nothing left to answer. */
function reviewActors(g:Game,st:SiteState){
 for(const s of st.sites){
  if(s.status!=='open')continue;
  for(const team of [s.actor,s.other??0])if(team&&g.tribe(team)?.alive===false){s.status='passed';s.closedAt=g.state.time;s.outcome='The people it concerned are gone.';if(s.seen)addLog(st,g,`${siteTemplate(s.tmpl)?.title??'A site'}: the people it concerned are gone`,s);break;}
 }
}

// ------------------------------------------------------------------------------------------------------------- the party's odds
export type Fit={score:number;word:'Good'|'Fair'|'Poor';odds:{good:number;fair:number;bad:number};weakest:string;parts:{skill:number;courage:number;armed:number;size:number}};
const bestSkill=(g:Game,ms:Unit[],skill:Parameters<typeof personMastery>[2])=>ms.reduce((m,u)=>Math.max(m,personMastery(g,u,skill)),0);
/** How well these people suit this answer: the best skill in the party for each skill asked, their courage, arms and numbers. Pure. */
export function fitOf(g:Game,ms:Unit[],a:Approach):Fit{
 const n=ms.length,need=a.need;let ws=0,sk=0;
 for(const [skill,w] of need.skills){sk+=w*clamp(bestSkill(g,ms,skill),0,1);ws+=w;}
 const skill=ws?sk/ws:1,avgCourage=n?ms.reduce((s,u)=>s+courageOf(g,u,n),0)/n:0,armedN=ms.filter(isArmed).length;
 const courage=need.courage?clamp(avgCourage/need.courage,0,1):1,armed=need.armed?clamp(armedN/need.armed,0,1):1,size=clamp(n/Math.max(1,need.min??1),0,1);
 const w={s:.5,c:need.courage?.3:0,a:need.armed?.15:0,z:.1},tw=w.s+w.c+w.a+w.z;
 const score=clamp((w.s*skill+w.c*courage+w.a*armed+w.z*size)/tw,0,1);
 const pGood=clamp(Math.pow(score,1.5)*.85,.03,.85),pBad=clamp((1-score)*(a.risk?.6:.4),.02,.6),pFair=Math.max(0,1-pGood-pBad);
 const parts={skill,courage,armed,size},low=Object.entries({skill:need.skills.length?skill:2,courage:need.courage?courage:2,armed:need.armed?armed:2,size}).sort((p,q)=>p[1]-q[1])[0];
 const top=need.skills.slice().sort((p,q)=>q[1]-p[1])[0];
 const weakest=low[1]>=.999?'':low[0]==='skill'?`Skill: the best ${top?.[0]??'hand'} in the party is ${bestSkill(g,ms,top?.[0]??'leading').toFixed(2)}; a practised hand is 0.6 or more.`:
  low[0]==='courage'?`Courage: the party averages ${avgCourage.toFixed(2)}; this wants ${need.courage}.`:
  low[0]==='armed'?`Arms: ${armedN} armed, this wants ${need.armed}.`:`Numbers: ${n} going, this wants ${need.min}.`;
 return{score,word:score>=.7?'Good':score>=.45?'Fair':'Poor',odds:{good:pGood,fair:pFair,bad:pBad},weakest,parts};
}
/** The branch an answer takes. Fixed by the site and the answer, so choosing again gets nothing new; a better party shifts the thresholds. */
export function gradeOf(s:Site,a:Approach,fit:Fit):Grade{
 const r=u01(hash32(s.seed,'roll',a.id));return r<fit.odds.good?'good':r<fit.odds.good+fit.odds.fair?'fair':'bad';
}
const stockOf=(g:Game,team:number,res:'food'|'wood'|'stone'):number=>Math.floor(Math.max(0,g.tribe(team)[res]));
const itemStock=(g:Game,team:number,k:string)=>Math.floor((((g.tribe(team).items??{}) as Record<string,number>)[k])||0);
/** Why this answer cannot be given by these people now, or null. Hard needs only: numbers, arms, goods. */
export function approachIssue(g:Game,team:number,a:Approach,ms:Unit[]):string|null{
 const n=ms.length,need=a.need;
 if(n<(need.min??1))return `Send at least ${need.min??1} ${(need.min??1)>1?'people':'person'}.`;
 if(n>R.maxMembers)return `Send at most ${R.maxMembers} people.`;
 if(need.armed&&ms.filter(isArmed).length<need.armed)return `Needs ${need.armed} armed people; you are sending ${ms.filter(isArmed).length}.`;
 for(const k of ['food','wood','stone'] as const){const w=need[k];if(w&&stockOf(g,team,k)<w)return `Needs ${w} ${k==='wood'?'timber':k}; you hold ${stockOf(g,team,k)}.`;}
 if(need.item&&itemStock(g,team,need.item[0])<need.item[1])return `Needs ${need.item[1]} ${need.item[0]}; you hold ${itemStock(g,team,need.item[0])}.`;
 return null;
}
const goodsText=(a:Approach)=>{const n=a.need,o:string[]=[];if(n.food)o.push(`${n.food} food`);if(n.wood)o.push(`${n.wood} timber`);if(n.stone)o.push(`${n.stone} stone`);if(n.item)o.push(`${n.item[1]} ${n.item[0]}`);return o;};
export const approachNeeds=(a:Approach)=>{const n=a.need,o=goodsText(a);if(n.min&&n.min>1)o.push(`${n.min}+ people`);if(n.armed)o.push(`${n.armed}+ armed`);if(n.courage)o.push(`courage ${n.courage}`);
 const sk=n.skills.slice().sort((p,q)=>q[1]-p[1]).slice(0,2).map(s=>s[0]);if(sk.length)o.push(sk.join(' / '));return o;};

// ------------------------------------------------------------------------------------------------------------- people who can go
export type Candidate={id:number;name:string;armed:boolean;courage:number;issue:string|null};
const inParty=(st:SiteState|undefined)=>new Set((st?.parties??[]).flatMap(p=>p.members));
export function partyCandidates(g:Game):Candidate[]{
 const busy=inParty(siteState(g));
 return g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.boat&&(u.type==='worker'||isArmed(u))).slice(0,80).map(u=>({id:u.id,name:u.name||`Resident ${u.id}`,armed:isArmed(u),courage:Math.round(courageOf(g,u,1)*100)/100,
  issue:isDependent(g,u)?'Too young':u.prisoner?'A prisoner':busy.has(u.id)?'Already on a quest':u.expedition||u.envoy||u.scout||u.visit||u.foundingJourney||u.shelterId?'Already away':u.carry>0?'Unload carried goods first':u.hp<u.maxHp*.5?'Too hurt':null}));
}

// ------------------------------------------------------------------------------------------------------------- sending
export type Where={x:number;z:number;meters:number;compass:string};
function fromPlayer(g:Game){return g.state.units.find(u=>u.team===0&&u.hp>0&&u.type==='leader')??g.campOf(0);}
export function siteWhere(g:Game,s:{x:number;z:number}):Where{const f=fromPlayer(g);return{x:s.x,z:s.z,meters:Math.round(dist(f,s)),compass:compass(f,s)};}
/** Everything that stops the player sending this party on this answer (null = go). */
export function sendIssue(g:Game,siteId:number,approachId:string,memberIds:number[]):string|null{
 const st=siteState(g);if(!st)return 'Site quests are off in this game.';
 const s=st.sites.find(x=>x.id===siteId);if(!s||s.status!=='open'||!s.seen)return 'That is not something you can answer now.';
 const t=siteTemplate(s.tmpl),a=t?.approaches.find(x=>x.id===approachId);if(!t||!a)return 'Not an answer to this.';
 if(age0(g)<t.minAge)return 'Not yet.';
 if(st.parties.length>=R.maxParties)return `${R.maxParties} parties are already out.`;
 const ids=[...new Set(memberIds)],cand=partyCandidates(g),ms:Unit[]=[];
 for(const id of ids){const c=cand.find(c=>c.id===id);if(!c)return 'Someone chosen cannot go.';if(c.issue)return `${c.name}: ${c.issue}.`;ms.push(g.state.units.find(u=>u.id===id)!);}
 if(!ms.length)return 'Choose who goes.';
 return approachIssue(g,0,a,ms);
}
function takeApproachGoods(g:Game,team:number,a:Approach):SiteParty['goods']{
 const out:NonNullable<SiteParty['goods']>={},n=a.need;
 for(const k of ['food','wood','stone'] as const){const w=n[k];if(w&&takeGoods(g,team,k,w))out[k]=w;}
 if(n.item){const it=(g.tribe(team).items??={}) as Record<string,number>;if((it[n.item[0]]||0)>=n.item[1]){it[n.item[0]]-=n.item[1];out.item=n.item[0];out.itemN=n.item[1];}}
 return out;
}
function refund(g:Game,p:SiteParty){const gd=p.goods;if(!gd)return;for(const k of ['food','wood','stone'] as const)if(gd[k])giveGoods(g,0,k,gd[k]!);
 if(gd.item&&gd.itemN){const it=(g.tribe(0).items??={}) as Record<string,number>;it[gd.item]=(it[gd.item]||0)+gd.itemN;}}
const spotAround=(s:Site,i:number,n:number)=>{const a=(i/Math.max(1,n))*Math.PI*2;return{x:s.x+Math.cos(a)*3,z:s.z+Math.sin(a)*3};};
function orderTo(g:Game,u:Unit,p:{x:number;z:number},why:string){g.interruptMission(u);u.order='move';u.tx=p.x;u.tz=p.z;u.target=null;u.node=null;u.workReason=why;g.invalidateRoute(u);}
/** The player sends named people to answer a site. Goods leave the stores now; the people walk there and spend the time it takes. */
export function sendParty(g:Game,siteId:number,approachId:string,memberIds:number[]):{ok:boolean;reason:string;id?:number}{
 const issue=sendIssue(g,siteId,approachId,memberIds);if(issue)return{ok:false,reason:issue};
 const st=siteState(g)!,s=st.sites.find(x=>x.id===siteId)!,t=siteTemplate(s.tmpl)!,a=t.approaches.find(x=>x.id===approachId)!;
 const ids=[...new Set(memberIds)],ms=ids.map(id=>g.state.units.find(u=>u.id===id)!);
 const goods=takeApproachGoods(g,0,a),p:SiteParty={id:st.nextPartyId++,siteId:s.id,approach:a.id,members:ids,startedAt:g.state.time,phase:'out',...(Object.keys(goods??{}).length?{goods}:{})};
 st.parties.push(p);s.status='party';s.partyId=p.id;s.approach=a.id;
 ms.forEach((u,i)=>orderTo(g,u,spotAround(s,i,ms.length),`On a quest: ${t.title}`));
 addLog(st,g,`${ms.length} set out: ${t.title} (${words(g,s,a.label)})`,s);
 return{ok:true,reason:`${ms.length} ${ms.length>1?'people set':'person sets'} out.`,id:p.id};
}
export function recallParty(g:Game,partyId:number):boolean{
 const st=siteState(g);const p=st?.parties.find(x=>x.id===partyId);if(!st||!p)return false;
 const s=st.sites.find(x=>x.id===p.siteId);if(p.phase==='work')return false;
 endParty(g,st,p,s,true);return true;
}
function endParty(g:Game,st:SiteState,p:SiteParty,s:Site|undefined,undone:boolean){
 const hall=seatOf(g,0);
 for(const id of p.members){const u=g.state.units.find(x=>x.id===id&&x.hp>0);if(u)orderTo(g,u,{x:hall.x+4,z:hall.z+4},'Coming home');}
 if(undone){refund(g,p);if(s&&s.status==='party'){s.status='open';delete s.partyId;addLog(st,g,`The party came home without answering: ${siteTemplate(s.tmpl)?.title??'a site'}`,s);}}
 st.parties=st.parties.filter(x=>x!==p);
}

// ------------------------------------------------------------------------------------------------------------- outcomes
function pickCraft(g:Game,team:number,fam:readonly string[],seed:number):string|undefined{
 if(!methodsOn(g))return undefined;
 const pool=LEARNED_METHODS.filter(m=>methodInWorld(g,m.id)&&!methodWorking(g,team,m.id)&&(fam.includes('*')||fam.includes(m.family))).sort((a,b)=>a.id<b.id?-1:1);
 const adj=pool.filter(m=>methodAdjacent(g,team,m.id)),from=adj.length?adj:pool;
 return from.length?from[hash32(seed,'craft')%from.length].id:undefined;
}
const addItem=(g:Game,team:number,kind:string,n:number)=>{if(!(ITEM_KINDS as readonly string[]).includes(kind)||!(n>0))return false;const it=(g.tribe(team).items??={}) as Record<string,number>;it[kind]=(it[kind]||0)+n;return true;};
/** What an outcome does, for any society. Returns plain words for what was gained or lost. */
function applyFx(g:Game,st:SiteState,team:number,s:Site,fx:Fx,ms:Unit[]):string[]{
 const notes:string[]=[],t=g.tribe(team);
 for(const [k,n] of Object.entries(fx.res??{})){if(n>0){giveGoods(g,team,k as 'food',n);notes.push(`+${n} ${k==='wood'?'timber':k}`);}}
 if(fx.item&&addItem(g,team,fx.item[0],fx.item[1]))notes.push(`+${fx.item[1]} ${fx.item[0]}`);
 if(fx.seeds){t.seeds=(t.seeds||0)+fx.seeds;notes.push(`+${fx.seeds} seed samples`);}
 const stand=(who:number|undefined,tr?:number,gr?:number)=>{if(who&&who!==team&&(tr||gr)&&nudgeSocietyRelation(g,team,who,{trust:tr,grievance:gr}))notes.push(`${nameOf(g,who)} ${(tr??0)-(gr??0)>=0?'think better':'think less'} of ${team===0?'you':nameOf(g,team)}`);};
 stand(s.actor,fx.trust,fx.grievance);stand(s.other,fx.otrust,fx.ogrievance);
 if(fx.method){const id=pickCraft(g,team,fx.method.fam,s.seed),got=id?grantMethodInsight(g,team,id,fx.method.n,fx.method.ch,{summary:`Copied at ${siteTemplate(s.tmpl)?.title??'a site'}`}):0;
  if(got>0){st.stats.copied++;notes.push('a craft copied (it still has to be tried and proved)');}else notes.push(id?'nothing more to take from it':'no craft here to take into this game');}
 if(fx.people){const seat=seatOf(g,team);let n=0;for(let i=0;i<fx.people&&g.popNow(team)<g.popCap(team);i++){const u=g.spawnUnit('worker',s.x,s.z,team);u.order='move';u.tx=seat.x+4;u.tz=seat.z+4;u.recalled=true;u.workReason=`Walking in from ${siteTemplate(s.tmpl)?.title??'afar'}`;if(team===0){const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(hall)u.homeHall=hall.id;}n++;}
  if(n){g.workBoard.reset();notes.push(`${n} come to live with ${team===0?'you':nameOf(g,team)}`);}}
 if(fx.hurt)for(const u of ms)u.hp=Math.max(1,u.hp-u.maxHp*fx.hurt);
 if(fx.hurt&&ms.length)notes.push('some are hurt');
 if(fx.lose&&ms.length){const v=ms.slice().sort((a,b)=>a.hp-b.hp||a.id-b.id)[0];v.hp=0;notes.push(`${v.name||'One of them'} does not come home`);}
 if(fx.glory&&team===0&&g.state.quests)g.state.quests.ledger=award(g.state.quests.ledger,fx.glory[0],fx.glory[1]);
 return notes;
}
function settle(g:Game,st:SiteState,team:number,s:Site,t:Template,a:Approach,ms:Unit[]){
 const fit=fitOf(g,ms,a),grade=gradeOf(s,a,fit),out=a[grade],notes=applyFx(g,st,team,s,out.fx,ms);
 const text=words(g,s,out.text);
 s.status=grade==='bad'?'failed':'done';s.closedAt=g.state.time;s.by=team;s.grade=grade;s.approach=a.id;s.outcome=text;delete s.partyId;
 if(team===0){if(grade==='bad')st.stats.failed++;else st.stats.solved++;}else st.stats.rival++;
 return{grade,text,notes};
}

// ------------------------------------------------------------------------------------------------------------- parties on the ground
function tickParties(g:Game,st:SiteState){
 const now=g.state.time;
 for(const p of [...st.parties]){
  const s=st.sites.find(x=>x.id===p.siteId);if(!s){st.parties=st.parties.filter(x=>x!==p);continue;}
  const t=siteTemplate(s.tmpl),a=t?.approaches.find(x=>x.id===p.approach);if(!t||!a){endParty(g,st,p,s,true);continue;}
  const alive=p.members.map(id=>g.state.units.find(u=>u.id===id&&u.hp>0&&u.team===0)).filter((u):u is Unit=>!!u);
  if(alive.length!==p.members.length)p.members=alive.map(u=>u.id);
  if(!alive.length){refund(g,p);s.status='open';delete s.partyId;st.parties=st.parties.filter(x=>x!==p);addLog(st,g,`Nobody came back from ${t.title}`,s);lifeEvent(g,0,`Nobody came back from ${t.title}`,s.x,s.z);continue;}
  const here=alive.filter(u=>dist(u,s)<=R.arriveMeters);
  if(p.phase==='out'){
   if(here.length&&p.arrivedAt===undefined)p.arrivedAt=now;
   if(here.length===alive.length||(p.arrivedAt!==undefined&&now-p.arrivedAt>=R.waitSeconds)){p.phase='work';p.doneAt=now+a.seconds;for(const u of here){u.order='hold';u.workReason=`On a quest: ${t.title}`;}continue;}
   if(now-p.startedAt>R.timeoutSeconds){endParty(g,st,p,s,true);continue;}
   alive.forEach((u,i)=>{if(dist(u,s)>R.arriveMeters&&u.order!=='move'){orderTo(g,u,spotAround(s,i,alive.length),`On a quest: ${t.title}`);}});
   continue;
  }
  if(p.phase==='work'&&now>=(p.doneAt??now)){
   const r=settle(g,st,0,s,t,a,here.length?here:alive);
   addLog(st,g,`${t.title}: ${r.text}${r.notes.length?` (${r.notes.join('; ')})`:''}`,s);lifeEvent(g,0,`${t.title}: ${r.text}`,s.x,s.z);
   endParty(g,st,p,s,false);
  }
 }
}

// ------------------------------------------------------------------------------------------------------------- every society, from its own goals
/** What a society lacks, 0..1 each, read from its stores and people. The planner takes the answer that closes the most. */
function gaps(g:Game,team:number){
 const t=g.tribe(team),pop=Math.max(1,g.popNow(team));
 return{food:clamp(1-t.food/(pop*4),0,1),wood:clamp(1-t.wood/(pop*2),0,1),stone:clamp(1-t.stone/(pop*1.5),0,1),copper:clamp(1-t.copper/(pop*.5),0,1),iron:clamp(1-t.iron/(pop*.4),0,1),
  people:g.popNow(team)<g.popCap(team)?.6:0,craft:methodsOn(g)?.5:0};
}
function worth(g:Game,team:number,s:Site,fx:Fx):number{
 const gp=gaps(g,team);let v=0;
 for(const [k,n] of Object.entries(fx.res??{}))v+=(n/10)*gp[k as keyof typeof gp];
 if(fx.item)v+=.3;if(fx.seeds)v+=.1*fx.seeds;if(fx.people)v+=fx.people*gp.people;if(fx.method)v+=fx.method.n*4*gp.craft;
 const rel=s.actor&&s.actor!==team?societyRelation(g,team,s.actor):undefined;
 if(rel)v+=((fx.trust??0)*(1+rel.grievance))*3-(fx.grievance??0)*(rel.trust<.3?0:1);
 return v-(fx.hurt??0)*.5-(fx.lose?.6:0);
}
/** One rival society's turn: the nearest site it can reach, answered the way that closes its largest gap given who it can send. */
function aiTurn(g:Game,st:SiteState,team:number){
 const t=g.tribe(team),seat=seatOf(g,team),age=t.age??0;
 const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner&&!u.militia);
 if(adults.length<R.aiAdults)return false;
 const armedMen=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type!=='leader'&&isArmed(u)).slice(0,4);
 const cands=st.sites.filter(s=>s.status==='open'&&dist(s,seat)<=R.aiReach&&(siteTemplate(s.tmpl)?.minAge??9)<=age&&s.actor!==team&&s.other!==team).sort((a,b)=>dist(a,seat)-dist(b,seat)||a.id-b.id);
 let best:{s:Site;t:Template;a:Approach;ms:Unit[];v:number}|undefined;
 for(const s of cands.slice(0,6)){
  const tp=siteTemplate(s.tmpl)!;
  for(const a of tp.approaches){
   const sk=adults.slice().sort((p,q)=>a.need.skills.reduce((z,[k,w])=>z+w*personMastery(g,q,k),0)-a.need.skills.reduce((z,[k,w])=>z+w*personMastery(g,p,k),0)||p.id-q.id);
   const ms=[...armedMen.slice(0,a.need.armed??0),...sk.filter(u=>!armedMen.includes(u))].slice(0,Math.max(a.need.min??1,2,a.need.armed??0)+1);
   if(approachIssue(g,team,a,ms))continue;
   const fit=fitOf(g,ms,a),expect=fit.odds.good*worth(g,team,s,a.good.fx)+fit.odds.fair*worth(g,team,s,a.fair.fx)+fit.odds.bad*worth(g,team,s,a.bad.fx);
   if(!best||expect>best.v+1e-9)best={s,t:tp,a,ms,v:expect};
  }
 }
 if(!best||best.v<=0)return false;
 takeApproachGoods(g,team,best.a);
 const r=settle(g,st,team,best.s,best.t,best.a,best.ms);
 if(g.exploredAt(best.s.x,best.s.z))addLog(st,g,`${nameOf(g,team)} dealt with ${best.t.title}: ${r.text}`,best.s);
 return true;
}
function reviewRivals(g:Game,st:SiteState){
 const now=g.state.time;
 for(const tr of g.state.tribes.filter(t=>isRivalTeam(t.id)&&t.alive!==false).sort((a,b)=>a.id-b.id)){
  const last=st.lastAi[String(tr.id)];
  if(last===undefined){st.lastAi[String(tr.id)]=now-R.aiGapSeconds*u01(hash32('site-ai',g.state.seed,tr.id));continue;} // stagger the first turn per society
  if(now<last||now-last<R.aiGapSeconds)continue;
  st.lastAi[String(tr.id)]=now;aiTurn(g,st,tr.id);
 }
}

// ------------------------------------------------------------------------------------------------------------- the review
export function reviewSites(g:Game,force=false){
 const q=g.state.quests;if(!q||g.state.away)return;
 const st=ensureSites(g)!,now=g.state.time;
 if(!force&&now>=st.lastReviewAt&&now-st.lastReviewAt<R.reviewSeconds)return;
 st.lastReviewAt=now;
 if(!st.placed){if(now<1&&!force)return;placeSites(g,st);}
 reviewDiscovery(g,st);reviewActors(g,st);tickParties(g,st);
 if(!g.state.tutorial?.active&&now>=300)reviewRivals(g,st); // no rival takes a site before the world has settled
}
registerTickHook('quests:sites',g=>reviewSites(g));
