/** Saved facts of the ages after steam: what is worn, poisoned, flying, believed and living on other worlds. One optional field, made on first use,
 *  repaired on load, never a reason to reject a save. Every list is capped, and the oldest goes first. */
import {isWorldId} from './solar/system';
import type {Game} from '../sim';
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
import {placeSeams} from '../mapgen/ladderNodes';
export type Shut={from:number;to:number;since:number};
export type Fallout={x:number;z:number;r:number;until:number};
export type FlightKind='look'|'bomb'|'bring'|'rocket';
/** Planes or rockets in the air. `at` is when they left; they strike at `hit` and planes are home at `back`. */
export type Flight={id:number;team:number;foe:number;kind:FlightKind;x:number;z:number;tx:number;tz:number;target:number;n:number;at:number;hit:number;back:number;struck?:true;/** what cargo planes bring */goods?:Record<string,number>};
/** What a radar says. `flight` is the rocket behind it, or 0 when there is nothing there. */
export type Alarm={id:number;team:number;foe:number;at:number;until:number;flight:number;said?:'wait'|'fire'};
/** Something said about a people. `heard` = the peoples that believe it, and how firmly. */
export type Rumour={id:number;about:number;by:number;at:number;lie:boolean;what:string;heard:Record<string,number>;/** who said it is known */out?:boolean;/** the player was asked about it */told?:boolean};
/** People living on another world, kept by the same rules for every people (solar/colony.ts). */
/** A world of this game's own solar system (solar/system.ts). */
export type WorldId=string;
/** The ship that left for another star, with everybody aboard. It never comes back. */
export type StarShip={team:number;at:number;people:number;name:string};
export type Colony={/** duskglass gathered and not yet sent home (solar/dawn.ts) */glass?:number;/** what kind of world it stands on, and which of its troubles have been overcome (colony.ts) */kind?:import('./solar/system').WorldKind;beat?:Partial<Record<import('./solar/trials').TrialId,true>>;id:number;team:number;world:WorldId;/** what one panel makes there in a look */ways?:{air:number;water:number;nitrogen:number};name:string;people:number;air:number;water:number;nitrogen:number;food:number;parts:number;panels:number;homes:number;loops:{air:number;water:number;soil:number};mood:number;at:number;/** seasons of life sealed in that its first people had seen at home */taught:number;/** what is sent home, as a share of what they could spare */asked:number;/** it keeps itself: asked to be let go, let go, or went */free?:'asked'|'kin'|'broke';/** words on their way home, with the time they arrive */mail:{at:number;text:string;ask?:true}[];/** the saved map of this town, once the player has been there */map?:string};
export type Voyage={id:number;team:number;colony:number;world:WorldId;people:number;goods:Record<string,number>;at:number;arrives:number;home?:true};
export type FutureState={v:1;next:number;fed:Record<string,1>;worn:Record<string,number>;shut:Shut[];fallout:Fallout[];/** all the coal, oil and wood gas ever burnt for power and engines, in loads */burnt:number;
 charge:Record<string,number>;/** building id -> how hot a reactor's core is, 0 to 1 */cores:Record<string,number>;flights:Flight[];alarms:Alarm[];rumours:Rumour[];/** peoples that cut their cable */cut:Record<string,1>;/** batches of chips ever made, by people */made:Record<string,number>;/** what a people does with its robots */rule?:Record<string,'share'|'hold'>;colonies:Colony[];voyages:Voyage[];stars?:StarShip[];/** worlds a satellite of the player's has gone round: since when */mapped?:Record<string,number>};
export const FUTURE_CAPS={farms:512,shut:64,fallout:24,flights:48,alarms:16,rumours:32,colonies:24,voyages:24} as const;
export const emptyFuture=():FutureState=>({v:1,next:1,fed:{},worn:{},shut:[],fallout:[],burnt:0,charge:{},cores:{},flights:[],alarms:[],rumours:[],cut:{},made:{},colonies:[],voyages:[]});
export const futureState=(s:GameState):FutureState=>s.future??=emptyFuture();
export const nextId=(f:FutureState)=>f.next++;
/** Add to a capped list; the oldest makes room. */
export function put<T>(list:T[],row:T,cap:number){list.push(row);if(list.length>cap)list.splice(0,list.length-cap);return row;}
export const itemsOf=(g:Game,team:number)=>(g.tribe(team).items??={}) as Record<string,number>;
export const stock=(g:Game,team:number,k:string)=>((g.tribe(team)?.items??{}) as Record<string,number|undefined>)[k]??0;
/** Take goods from the stores, all or nothing. */
export function pay(g:Game,team:number,cost:Readonly<Record<string,number>>):boolean{
 for(const[k,n]of Object.entries(cost))if(stock(g,team,k)<n)return false;const it=itemsOf(g,team);for(const[k,n]of Object.entries(cost))it[k]=(it[k]??0)-n;return true;
}
export const gain=(g:Game,team:number,k:string,n:number)=>{const it=itemsOf(g,team);it[k]=(it[k]??0)+n;};
/** Peoples that count: alive, and not the raiders. */
export const peoples=(g:Game)=>g.state.tribes.filter(t=>t.alive&&t.id!==3);
export const nameOf=(g:Game,team:number)=>team===0?'you':g.tribe(team)?.name??'another people';
export const standing=(g:Game,team:number,type:string)=>g.state.buildings.filter(b=>b.team===team&&b.type===type&&b.hp>0&&g.finished(b));

/** The ages go on: the flag, and what lies in the ground for them. Safe to call once on an old world that has come as far as Electric. */
export function openFuture(g:Game){
 if(g.state.ladderG===1||g.state.ladderF!==1)return false;g.state.ladderG=1;if((g.state.lodes??[]).some(n=>n.kind==='oil'))return true;
 const s=g.state,p=placeSeams({seed:s.seed,size:g.world.size,waterY:g.world.waterY,height:g.lodeGround(),camps:g.world.camps,
  taken:[...s.stones,...s.copper,...s.iron,...s.forage,...(s.lodes??[]),...s.buildings.filter(b=>b.hp>0)],firstId:s.nextId});
 s.lodes=[...(s.lodes??[]),...p.nodes];s.nextId=p.nextId;return true;
}

const fin=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const rows=<T,>(raw:unknown,cap:number,keys:readonly string[],ok:(r:Record<string,unknown>)=>boolean):T[]=>Array.isArray(raw)?raw.filter(r=>obj(r)&&keys.every(k=>fin(r[k]))&&ok(r)).slice(-cap) as T[]:[];
const nums=(raw:unknown,cap:number,ok:(k:string)=>boolean,lo:number,hi:number)=>Object.fromEntries(Object.entries(obj(raw)?raw:{}).filter(([k,v])=>ok(k)&&fin(v)).slice(0,cap).map(([k,v])=>[k,Math.max(lo,Math.min(hi,v as number))])) as Record<string,number>;
registerStateSanitizer('eras:future',s=>{
 const raw=(s as {future?:unknown}).future;if(raw===undefined)return;if(!obj(raw)||raw.v!==1){delete s.future;return;}
 const n=(s.tribes??[]).length,team=(t:unknown)=>Number.isSafeInteger(t)&&(t as number)>=0&&(t as number)<n,isTeam=(k:string)=>team(Number(k)),pair=(r:Record<string,unknown>)=>team(r.team)&&team(r.foe);
 const farms=new Set((s.buildings??[]).filter(b=>b?.type==='farm').map(b=>String(b.id))),cores=new Set((s.buildings??[]).filter(b=>b?.type==='reactor').map(b=>String(b.id))),C=FUTURE_CAPS;
 const out:FutureState={v:1,next:fin(raw.next)?Math.max(1,Math.floor(raw.next)):1,fed:nums(raw.fed,C.farms,k=>farms.has(k),1,1) as Record<string,1>,worn:nums(raw.worn,C.farms,k=>farms.has(k),0,1),
  shut:rows<Shut>(raw.shut,C.shut,['from','to','since'],r=>team(r.from)&&team(r.to)),fallout:rows<Fallout>(raw.fallout,C.fallout,['x','z','r','until'],r=>(r.r as number)>0&&(r.r as number)<400),
  burnt:fin(raw.burnt)?Math.max(0,raw.burnt):0,charge:nums(raw.charge,64,isTeam,0,1e6),cores:nums(raw.cores,64,k=>cores.has(k),0,1),
  flights:rows<Flight>(raw.flights,C.flights,['id','team','foe','x','z','tx','tz','target','n','at','hit','back'],r=>pair(r)&&['look','bomb','bring','rocket'].includes(r.kind as string)&&(r.n as number)>0).map(r=>r.goods===undefined?r:{...r,goods:nums(r.goods,8,k=>/^[a-zA-Z]{2,20}$/.test(k),0,1e4)}),
  alarms:rows<Alarm>(raw.alarms,C.alarms,['id','team','foe','at','until','flight'],r=>pair(r)&&(r.said===undefined||r.said==='wait'||r.said==='fire')),
  rumours:rows<Rumour>(raw.rumours,C.rumours,['id','about','by','at'],r=>team(r.about)&&team(r.by)&&typeof r.lie==='boolean'&&typeof r.what==='string'&&(r.what as string).length<200&&obj(r.heard)).map(r=>({...r,heard:nums(r.heard,64,isTeam,0,1)})),
  cut:nums(raw.cut,64,isTeam,1,1) as Record<string,1>,made:nums(raw.made,64,isTeam,0,1e6),
  ...(obj(raw.rule)?{rule:Object.fromEntries(Object.entries(raw.rule).filter(([k,v])=>isTeam(k)&&(v==='share'||v==='hold'))) as Record<string,'share'|'hold'>}:{}),
  colonies:rows<Colony>(raw.colonies,C.colonies,['id','team','people','air','water','nitrogen','food','parts','panels','homes','mood','at','taught','asked'],r=>team(r.team)&&isWorldId(r.world)&&typeof r.name==='string'&&(r.name as string).length<60&&obj(r.loops)&&['air','water','soil'].every(k=>fin((r.loops as Record<string,unknown>)[k]))&&(r.free===undefined||['asked','kin','broke'].includes(r.free as string))).map(r=>({...r,mail:rows<Colony['mail'][number]>(r.mail,12,['at'],m=>typeof m.text==='string'&&(m.text as string).length<300)})),
  voyages:rows<Voyage>(raw.voyages,C.voyages,['id','team','colony','people','at','arrives'],r=>team(r.team)&&isWorldId(r.world)&&obj(r.goods)).map(r=>({...r,goods:nums(r.goods,24,k=>/^[a-zA-Z]{2,20}$/.test(k),0,1e5)})),
  ...(Array.isArray(raw.stars)?{stars:rows<StarShip>(raw.stars,64,['team','at','people'],r=>team(r.team)&&typeof r.name==='string'&&(r.name as string).length<60)}:{})};
 if(obj(raw.mapped))out.mapped=nums(raw.mapped,32,k=>isWorldId(k),0,1e9);
 s.future=out;
});
