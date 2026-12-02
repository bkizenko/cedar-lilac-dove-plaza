/**
 * Landing of a new people from beyond the edge (design section 4.4, "How"). Package C2.
 * A new society takes a free slot (appended below the cap, or a dead slot after resetSocietySlot proves it clean),
 * with a new name, its own outland language (outlandGenome, when state.languages exists), a generated civ, and the
 * real people and stores its party carries (ARRIVAL_BEHAVIOURS). By sea it comes ashore on its rumour's side using
 * the same placement pieces as the old sea landing (findDryFoundation, placementValid); on a pangaea map it walks
 * in from the map edge on that side. Seeded: every choice is hash32/makeRng over (seed, arrival id).
 */
import type {Game} from '../sim';
import type {ResKind,Tribe} from '../types';
import type {ArrivalKind,Rumour,RumourSide} from './schema';
import {ARRIVAL_BEHAVIOURS,announceArrival,BEHAVIOUR_RULES} from './behaviour';
import {ensureRecord} from './phase';
import {ARRIVAL_RULES} from './arrivals';
import {calendar,foodDemand} from '../settlement';
import {secondsToSpring} from '../foodPlan';
import {hash32,makeRng,pick} from '../rulerCore';
import {generateCiv} from '../civGenerator';
import {foundDynasty} from '../dynasty';
import {emptyLedger} from '../glory';
import {rulersEnabled,ensureRulers} from '../rulersRuntime';
import {ensureSkins} from '../skinState';
import {skinFromCiv} from '../../scene/civSkin';
import {outlandGenome} from '../languages/genome';
import {LANG_CAP} from '../languages/schema';
import {notifySocietyEvent} from '../extensions';
import {CITY_LEADERS,BUILDINGS} from '../constants';
import {resetSocietySlot,slotBlocker} from './slotReset';

export const LANDING_RULES={version:1,cap:ARRIVAL_RULES.slotCap,
 /** a new hall stands at least this far from every other hall */hallClear:110,
 /** search radius around each anchor */searchMetres:150,
 /** on foot the party starts this far from its hall, toward the edge it came from */walkInMetres:30} as const;
const COLORS=['#8a5a2b','#2f6f8f','#7f3f6f','#4f7f4f','#9f7f2f','#5a4f8f','#8f4f3f','#3f7f7f'] as const;
const DIRS:Record<RumourSide,{x:number;z:number}>={n:{x:0,z:-1},s:{x:0,z:1},e:{x:1,z:0},w:{x:-1,z:0}};

export type LandingResult={team:number;reused:boolean;kind:ArrivalKind;name:string;site:{x:number;z:number};byFoot:boolean;
 people:number[];carried:{food:number;wood:number;stone:number;copper:number};lang?:number};

const living=(g:Game,team:number)=>g.state.units.some(u=>u.team===team&&u.hp>0);
const halls=(g:Game)=>g.state.buildings.filter(b=>b.type==='townhall'&&b.hp>0);

/** Slots a dead society holds that may be reused now: dead, past grace, nobody left, not annexed, not marked unsafe. */
export function reusableSlots(g:Game):number[]{
 const c=g.state.civs,out:number[]=[];if(!c)return out;
 for(const t of g.state.tribes){
  if(t.id===0||t.id===3||t.alive||c.noReuse?.includes(t.id))continue;
  if(g.state.time-(t.fallenT||0)<ARRIVAL_RULES.graceSeconds||slotBlocker(g,t.id))continue;
  out.push(t.id);
 }
 return out;
}
/** Free slots for the arrival check: room below the cap plus reusable dead slots. */
export const openSlots=(g:Game)=>Math.max(0,LANDING_RULES.cap-g.state.tribes.length)+reusableSlots(g).length;

/** Map facts the landing needs: pangaea (arrive on foot) and how far inland a party settles. */
export function landingFrame(g:Game){
 const size=g.state.worldOptions?.size||1040,half=size/2,pangaea=g.state.worldOptions?.layout==='pangaea';
 const reach=pangaea?half*.72:Math.min(half*.8,(g.world.islandR||160)*.62);
 return {size,half,pangaea,reach};
}
function anchors(g:Game,side:RumourSide,kind:ArrivalKind,seed:number):{x:number;z:number}[]{
 const f=landingFrame(g),d=DIRS[side],r=makeRng(hash32(seed,'civs:anchor'));
 const base={x:d.x*f.reach,z:d.z*f.reach},out:{x:number;z:number}[]=[];
 const player=halls(g).find(b=>b.team===0);
 const site=ARRIVAL_BEHAVIOURS[kind].site;
 if(site==='harbour'){const docks=[...(g.world.dockSites??[])].sort((a,b)=>Math.hypot(a.x-base.x,a.z-base.z)-Math.hypot(b.x-base.x,b.z-base.z));out.push(...docks.slice(0,3));}
 if(site==='nearPlayer'&&player)out.push({x:player.x+d.x*160,z:player.z+d.z*160});
 if(site==='frontier'&&player){
  const rival=halls(g).filter(b=>b.team!==0&&b.team!==3).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0];
  if(rival)out.push({x:(player.x+rival.x)/2,z:(player.z+rival.z)/2});
 }
 out.push(base);
 // the side's two shoulders, then the other sides: an arrival always tries its own side first
 const turn=(a:number)=>({x:Math.cos(a)*f.reach,z:Math.sin(a)*f.reach}),ang=Math.atan2(d.z,d.x),j=(r()-.5)*.3;
 out.push(turn(ang+.45+j),turn(ang-.45+j),turn(ang+Math.PI/2),turn(ang-Math.PI/2),{x:base.x*.5,z:base.z*.5});
 return out;
}
/** A hall site: placement test passes for the team, clear of every hall, with wood near. */
export function findArrivalSite(g:Game,team:number,side:RumourSide,kind:ArrivalKind,seed:number):{x:number;z:number}|null{
 const L=LANDING_RULES,f=landingFrame(g),hs=halls(g);
 const ok=(x:number,z:number)=>Math.abs(x)<f.half-30&&Math.abs(z)<f.half-30&&hs.every(h=>Math.hypot(h.x-x,h.z-z)>=L.hallClear)&&g.placementValid('townhall',x,z,team)&&
  g.state.trees.filter(n=>n.amount>0&&Math.abs(n.x-x)<65&&Math.abs(n.z-z)<65).length>=2;
 for(const a of anchors(g,side,kind,seed)){const s=g.findDryFoundation('townhall',a.x,a.z,L.searchMetres,ok);if(s)return s;}
 return null;
}
function freshTribe(g:Game,id:number,name:string,seed:number,kind:ArrivalKind,prior?:Tribe):Tribe{
 const r=makeRng(hash32(seed,'civs:tribe')),b=ARRIVAL_BEHAVIOURS[kind],specs:ResKind[]=['food','wood','stone','copper'];
 const spec=pick(r,specs),lead=pick(r,CITY_LEADERS[spec]||CITY_LEADERS.wood),age=Math.max(0,(g.tribe(0)?.age??0)-1);
 const t:Tribe={id,name,short:name,color:COLORS[hash32(seed,'civs:color')%COLORS.length],food:0,wood:0,stone:0,copper:0,iron:0,age,
  aggro:b.aggro,expand:.6+r()*.5,tech:.45+r()*.35,lastRaid:g.state.time,thinkT:2+id*.4,alive:true,hostile:b.hostile,ally:false,spec,tradeCd:0,
  leader:lead.name,leaderTitle:lead.title,csType:lead.csType,tension:b.hostile?.6:0,tensionBand:0,spears:Math.min(4,b.fighters),bows:kind==='seaRaiders'?2:0,blades:0,fallenT:0,
  trust:b.trust,recoveryUntil:0,compactUntil:0,lastSettlement:g.state.time,seeds:0,animalProcessingVersion:1};
 // world-level version flags the other rivals carry (none of their stores or knowledge)
 const like=prior??g.state.tribes.find(x=>x.id!==0&&x.id!==3);
 if(like)for(const k of Object.keys(like))if(/Version$/.test(k)&&k!=='copperMetallurgyVersion')(t as unknown as Record<string,unknown>)[k]=(like as unknown as Record<string,unknown>)[k];
 if(like?.survival){const s=structuredClone(like.survival);if(typeof s.waterLiters==='number')s.waterLiters=0;t.survival=s;}
 return t;
}
function uniqueName(g:Game,base:string,seed:number){
 let n=base;for(let i=1;g.state.tribes.some(t=>t.alive&&t.name===n)&&i<8;i++)n=base+['ar','en','ok','ul','is','an','or'][(hash32(seed,'civs:name',i))%7];return n;
}

/**
 * Lands the people a rumour announced. Returns null (nothing changed) when no slot is free or no site passes.
 * A dead slot is reset first; if the reset cannot prove the slot clean it is marked noReuse and this landing
 * tries the next free slot (decision D5 fallback b).
 */
export function landArrival(g:Game,rumour:Rumour):LandingResult|null{
 const c=g.state.civs;if(!c)return null;
 const kind=rumour.kind,seed=hash32(g.state.seed,'civs:landing',rumour.id),b=ARRIVAL_BEHAVIOURS[kind];
 const civ=generateCiv(hash32(g.state.seed,'civs:outland',rumour.id),rumour.id,hash32(seed,'mode')%2?'generated':'free');
 const name=uniqueName(g,civ.name,seed);
 // a slot: room below the cap first (no reset needed), else a dead slot that resets clean
 let team=-1,reused=false,prior:Tribe|undefined;
 if(g.state.tribes.length<LANDING_RULES.cap){team=g.state.tribes.length;}
 else for(const slot of reusableSlots(g)){
  const r=resetSocietySlot(g,slot);
  if(r.ok){team=slot;reused=true;prior=g.state.tribes[slot];break;}
  (c.noReuse??=[]).includes(slot)||c.noReuse.push(slot);
 }
 if(team<0)return null;
 const t=freshTribe(g,team,name,seed,kind,prior);
 if(reused)g.state.tribes[team]=t;else g.state.tribes.push(t);
 const site=findArrivalSite(g,team,rumour.side,kind,seed);
 if(!site){
  if(reused){g.state.tribes[team]={...t,alive:false,fallenT:g.state.time-ARRIVAL_RULES.graceSeconds};}else g.state.tribes.pop();
  return null;
 }
 const f=landingFrame(g),d=DIRS[rumour.side];
 // stores: exactly what the party carries
 t.food=b.stores.food;t.foodLots={provisions:b.stores.food};t.wood=b.stores.wood;t.stone=b.stores.stone;t.copper=b.stores.copper;
 // skin: the new people's own look
 const sk=ensureSkins(g.state);const look=skinFromCiv(civ);if(!Object.entries(sk.slots).some(([k,s])=>k!==String(team)&&s.id===look.id))sk.slots[String(team)]=look;
 const camp=g.world.camps.find(x=>x.team===team);if(camp){camp.x=site.x;camp.z=site.z;}
 const hall=g.makeBld('townhall',site.x,site.z,team);g.state.buildings.push(hall);
 const hutAt=g.findDryFoundation('hut',site.x+9,site.z+5,32,(x,z)=>g.placementValid('hut',x,z,team),[{x:site.x,z:site.z,w:BUILDINGS.townhall.w,d:BUILDINGS.townhall.d}]);
 if(hutAt)g.state.buildings.push(g.makeBld('hut',hutAt.x,hutAt.z,team));
 if(b.fort){const tw=g.findDryFoundation('watchtower' as never,site.x-10,site.z-8,30,(x,z)=>g.placementValid('watchtower' as never,x,z,team));if(tw)g.state.buildings.push(g.makeBld('watchtower' as never,tw.x,tw.z,team));}
 g.state.walkDirty=true;
 const byFoot=f.pangaea,people:number[]=[];
 const from=byFoot?{x:site.x+d.x*LANDING_RULES.walkInMetres,z:site.z+d.z*LANDING_RULES.walkInMetres}:site;
 const start=byFoot&&g.walkable(from.x,from.z)?from:site;
 for(let i=0;i<b.workers+b.fighters;i++){
  const a=i*2.399,u=g.spawnUnit(i<b.workers?'worker':'spearman',start.x+Math.cos(a)*(3+i*.6),start.z+Math.sin(a)*(3+i*.6),team);
  u.homeHall=hall.id;if(start!==site){u.order='move';u.tx=site.x+Math.cos(a)*5;u.tz=site.z+Math.sin(a)*5;u.workReason='Walking in from beyond the edge';}else u.order='idle';
  people.push(u.id);
 }
 // FOOD2: a party that lands in autumn or winter has sailed with provisions for the winter (the all-societies rule: a landing in winter starved in seed 1,
 // 90 food for six people with no forage until spring). Never in spring or summer, when land and fields are theirs to work; never less than the base stores.
 {const ph=calendar(g).phase;if(ph>=2){const need=Math.ceil(foodDemand(g,team,3)*secondsToSpring(g)*1.3);if(need>t.food){t.food=need;t.foodLots={provisions:need};}}}
 // rulers: a society record of their own, from their generated civ (never a copy of a dead people's)
 if(rulersEnabled(g)){const R=ensureRulers(g);if(R){R.societies[String(team)]={civ,dynasty:foundDynasty(civ.ruler.seed,String(team)),ledger:emptyLedger(),greatEmerged:0};}}
 // language: an outland stock, far from every map language
 let lang:number|undefined;const L=g.state.languages;
 if(L&&L.langs.length<LANG_CAP){lang=L.nextId++;L.langs.push(outlandGenome(g.state.seed,lang,rumour.id,f.size,name));L.byTeam[String(team)]=lang;}
 // civ record: an outland people, arriving, with its kind, motive and the player's offer
 const prev=c.records.findIndex(r=>r.team===team);if(prev>=0)c.records.splice(prev,1);
 const rec=ensureRecord(c,team,g.state.time,'outland',rumour.id);rec.kind=kind;
 rec.motive=(kind==='landSeekers'?'land':kind==='tradersPost'?'port':kind==='exiles'?'exile':kind==='seaRaiders'?'prestige':'defence');
 rec.offer={until:g.state.time+BEHAVIOUR_RULES.offerSeconds};
 if(kind==='exiles'){const known=g.state.tribes.filter(x=>x.alive&&x.id!==0&&x.id!==3&&x.id!==team&&(g.state.contacts??[]).includes(x.id)).map(x=>x.id);if(known.length)rec.offer.claim=known[hash32(seed,'claim')%known.length];}
 notifySocietyEvent(g,{kind:'hallFounded',team,hallId:hall.id,via:'landed'});
 announceArrival(g,team,kind);
 return {team,reused,kind,name,site,byFoot,people,carried:{...b.stores,food:t.food},...(lang!==undefined?{lang}:{})};
}
