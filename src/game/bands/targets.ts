/** What a band wants, weighed the same way for every town of every people. A raider can carry only so much, so a small town with one spear is worth
 * as much to them as a rich one with thirty; what decides is who stands in the way, how far it is, what happened there before, and who has paid. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {isDependent} from '../settlement';
import {seaRaidStrength} from '../raiders';
import {difficulty} from '../difficulty';
import {yearSecondsOf} from '../calendarPacing';
import {roadsOf} from './road';
import {knowsTown} from './finding';
import {bandsOf,dealingWith,jobOf,luck,paidOff,type BandAim,type RaiderBand} from './state';

export type Town={hall:Building;team:number;adults:number;armed:number;power:number;food:number;goods:number;beasts:number;people:number};
export const TARGET_RULES={/** people belong to the nearest town of theirs this near */near:130,/** fewer grown people than this are left alone */least:5,/** and a whole people smaller than this */leastPeople:12,load:7,captive:14,beast:8,/** what a dead comrade weighs, in loads */life:9,perMetre:.02,/** years until a robbed town is worth a visit again */refill:.8} as const;
const R=TARGET_RULES;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const armedUnit=(u:Unit)=>!!u.militia||!['worker','leader'].includes(u.type);

/** Every town on the map with those who live there and its share of the common stores. One pass over people. */
const read=new WeakMap<Game,{at:number;towns:Town[]}>();
export function townsOf(g:Game):Town[]{
 const old=read.get(g);if(old&&old.at===g.state.time)return old.towns;
 const halls=g.state.buildings.filter(b=>b.team!==3&&b.type==='townhall'&&g.finished(b)&&b.hp>0&&g.tribe(b.team)?.alive!==false),by=new Map<number,Town[]>(),towns:Town[]=[];
 const add=(hall:Building)=>{const t:Town={hall,team:hall.team,adults:0,armed:0,power:0,food:0,goods:0,beasts:0,people:0};towns.push(t);const l=by.get(hall.team);if(l)l.push(t);else by.set(hall.team,[t]);};
 for(const h of halls)add(h);
 // A people without a hall lives round its store.
 for(const b of g.state.buildings)if(b.team!==3&&b.type==='warehouse'&&!by.has(b.team)&&g.finished(b)&&b.hp>0&&g.tribe(b.team)?.alive!==false)add(b);
 const nearest=(team:number,p:{x:number;z:number})=>{let best:Town|undefined,low:number=R.near;for(const t of by.get(team)??[]){const d=dist(t.hall,p);if(d<low){low=d;best=t;}}return best;};
 for(const u of g.state.units){if(u.hp<=0||u.prisoner||u.team===3)continue;const t=nearest(u.team,u);if(!t)continue;t.people++;if(isDependent(g,u))continue;t.adults++;const arms=armedUnit(u);if(arms)t.armed++;t.power+=(arms?1:.35)*Math.min(1,u.hp/Math.max(1,u.maxHp));}
 for(const b of g.state.buildings){if(b.hp<=0||b.team===3||!['watchtower','keep'].includes(b.type)||!g.finished(b))continue;const t=nearest(b.team,b);if(t)t.power+=1.5;}
 for(const a of g.state.livestock??[]){if(a.hp<=0||a.pen===undefined)continue;const pen=g.state.buildings.find(b=>b.id===a.pen);const t=pen&&nearest(pen.team,pen);if(t)t.beasts++;}
 for(const [team,list] of by){const s=g.tribe(team),all=list.reduce((n,t)=>n+t.people,0)||1;for(const t of list){const share=t.people/all;t.food=(s.food||0)*share;t.goods=((s.wood||0)*.3+(s.stone||0)*.3+(s.copper||0)+(s.iron||0)+(s.items?.coins??0))*share;}}
 read.set(g,{at:g.state.time,towns});return towns;
}
export const townAt=(g:Game,hall:number)=>townsOf(g).find(t=>t.hall.id===hall);

/** Who hit this town last, by any band: a stripped town is thin pickings and awake. */
const lastHit=(g:Game,hall:number)=>bandsOf(g).reduce((n,b)=>Math.max(n,b.raid?.hall===hall&&b.raid.aim!=='talk'?g.state.time:0,...b.known.filter(k=>k.hall===hall&&k.got+k.lost>0).map(k=>k.at)),-Infinity);
/** A road just robbed is walked with guards or not at all for a while. */
const roadsTried=(g:Game,b:RaiderBand,team:number)=>b.roads?.[team]!==undefined&&g.state.time-b.roads[team]<yearSecondsOf(g.state)*.6?1:0;
export type Choice={town:Town;aim:BandAim;count:number;score:number;guard:number;by?:number;why:string;/** not at the town but here, on its road */at?:{x:number;z:number}};
/** The fair size of a party against a town of this size, in this land and difficulty. */
export function partyCap(g:Game,t:Town,b:RaiderBand):number{
 const d=difficulty(g),dangerous=g.state.conflict==='dangerous',tries=b.known.find(k=>k.hall===t.hall.id)?.tries??0;
 return seaRaidStrength(Math.max(t.adults,Math.min(24,t.people)),g.tribe(t.team).age,g.raidThreat(t.team),2+tries+b.wins,.5,dangerous,Math.max(4,Math.min(36,Math.ceil(t.power*(dangerous?.95:.75)))),Math.min(.5,(b.losses/Math.max(1,b.wins+b.losses))*.5),d.band).count;
}
/** What the band expects to find there: its own eyes if it has been there within two years, else what is told, which may be far off. */
export function expectedGuard(g:Game,b:RaiderBand,t:Town):number{
 const seen=b.known.find(k=>k.hall===t.hall.id),year=yearSecondsOf(g.state);if(seen&&g.state.time-seen.at<year*2)return Math.max(1,seen.guard);
 return Math.max(1,t.power*(.55+.8*luck(g,b.id,t.hall.id,Math.floor(g.state.time/year))));
}
/** Every town with what it is worth to them now, best first. `from` is where they set out. */
export function bandTargets(g:Game,b:RaiderBand,from:{x:number;z:number},people:number):Choice[]{
 const year=yearSecondsOf(g.state),job=jobOf(g,b),out:Choice[]=[],size=new Map<number,number>(),hungry=b.food<people*.036*year*.12;
 for(const t of townsOf(g))size.set(t.team,(size.get(t.team)??0)+t.adults);
 for(const t of townsOf(g)){
  const hired=job?.against===t.team;
  if(!knowsTown(g,b,t.hall,from))continue;
  if(t.adults<R.least||(size.get(t.team)??0)<R.leastPeople||!hired&&bandsOf(g).some(o=>o!==b&&o.raid?.hall===t.hall.id&&o.raid.aim!=='talk'))continue; // another band's work does not free them from what they were paid for
  const paid=paidOff(g,b,t.team),deal=dealingWith(b,t.team);
  // A faithless chief weighs a fat town against his word; one who keeps it does not look that way at all.
  if(paid&&(b.chief.faith>.3||hired&&b.chief.faith>.2))continue;
  const cap=partyCap(g,t,b),able=Math.floor(people*.8),guard=expectedGuard(g,b,t),memory=b.known.find(k=>k.hall===t.hall.id),since=(g.state.time-lastHit(g,t.hall.id))/year;
  const count=Math.min(able,cap,Math.max(3,Math.ceil(guard*1.1)+1));if(count<3)continue;
  const slavers=b.chief.greed>.55&&luck(g,b.id,t.hall.id,b.wins+b.losses,9)<.3+.4*b.chief.greed,takers=slavers?Math.min(count/3,t.adults/4):0,stores=Math.min(t.food+t.goods,(count-takers)*R.load),folk=takers*R.captive,herd=Math.min(2,t.beasts)*R.beast,full=Math.min(1,Math.max(0,since)/R.refill);
  const odds=guard/Math.max(1,count),danger=count*Math.min(1.2,odds*odds*.35)*R.life*(1.2-b.chief.bold*.7)*(hungry?.6:1);
  let score=(stores*(.2+.8*full)+folk+herd)-danger-dist(from,t.hall)*R.perMetre;
  if(memory){score*=memory.lost>memory.got/R.load?.55:1.15;}
  if(deal?.paid&&!paid)score+=stores*.25;// they are known to pay
  if(deal?.slight)score+=25;
  if(paid)score-=60*b.chief.faith+15;
  if(hired)score+=40+job!.price*.4;
  if(g.state.time-(memory?.at??-1e9)<year*.35)score-=30;
  if(score<=0&&!hired)continue;
  // Why they come decides what they do when they get there.
  const revenge=!!memory&&memory.lost>=3&&b.chief.bold>.6,strong=count>=8&&count>=guard*.9,fierce=strong&&(t.adults>=30||b.wins%3===2);
  const aim:BandAim=hired?(strong||job!.price>=60?'burn':'food'):b.cause==='broken'&&fierce&&b.chief.bold>.5?'rule':revenge&&strong?'burn':!memory&&!hungry&&count>=5&&luck(g,b.id,t.hall.id,3)>.45?'look':fierce&&b.chief.bold>.7&&luck(g,b.id,b.wins+b.losses)>.5?'burn':slavers?'people':'food';
  out.push({town:t,aim,count:aim==='look'?Math.min(3,count):count,score,guard,...(hired?{by:job!.by}:{}),why:hired?`paid by ${g.tribe(job!.by)?.name}`:hungry?'their children are hungry':revenge?'to avenge their dead':aim==='people'?'to carry off people':aim==='look'?'to see what is there':aim==='rule'?'to take a home':'for the stores'});
 }
 // Carriers on the road are few and far from help.
 for(const r of roadsOf(g).slice(0,6)){
  const t=townsOf(g).find(x=>x.team===r.from);if(!t||paidOff(g,b,r.from)&&b.chief.faith>.3||paidOff(g,b,r.to)&&b.chief.faith>.6||bandsOf(g).some(o=>o.raid?.aim==='road'&&o.raid.team===r.from))continue;
  const count=Math.min(Math.floor(people*.6),Math.max(4,r.guards+3),8);if(count<3)continue;const tried=roadsTried(g,b,r.from);
  const score=Math.min(count,r.carriers+1)*R.load*Math.min(1.4,.7+r.trips*.15)-r.guards*3-dist(from,r.at)*R.perMetre*.6-tried*25;if(score>0)out.push({town:t,at:r.at,aim:'road',count,score,guard:r.guards,why:'for what the carriers bring'});
 }
 // Whoever took pay goes there first; the rest of the world can wait.
 return out.sort((a,c)=>Number(c.by!==undefined)-Number(a.by!==undefined)||c.score-a.score||a.town.hall.id-c.town.hall.id);
}
