/** Saved record of households and what they hold. Optional: absent in classic and seeded test worlds. Leaf module. */
import type {Custom} from './rules';
import {cleanHoard,TREASURE_KINDS,type Hoard,type Treasure} from './treasures';
export const FINE_CLOTHS=['purpleCloth','broadcloth','blueCloth'] as const;
export type FineCloth=typeof FINE_CLOTHS[number];
/** Dyed cloth a person really wears: one bolt taken from the store. */
export type FineDress={cloth:FineCloth;at:number};
export type House={id:number;team:number;name:string;since:number;/** the house it left */from?:number;
 /** grain and coin it may draw from the common store: always covered by what is really there */grain:number;coin:number;
 /** its part of each field it has a hold on: building id and share */land:[number,number][];/** head of the people's animals that are its own */herd:number;/** fine things it has bought and keeps */fine?:Hoard;
 owes?:{to:number;n:number};/** grain it has given away */given:number};
export type WealthTeam={custom?:Custom;/** 0 commune .. 1 every house for itself */keep:number;gini:number;/** what a stranger can see */show:number;/** share of houses in debt */debt:number;
 /** houses that would buy each dyed cloth if there were any */want:Partial<Record<FineCloth|Treasure,number>>;/** last thing that happened, for the card */news?:string;newsAt?:number;hungry?:true};
export type TownLean={family:string;/** 0..1, grown by years of the same work */grown:number;at:number};
export type WealthState={v:1;next:number;houses:House[];teams:Record<string,WealthTeam>;towns:Record<string,TownLean>};
type S={wealth?:WealthState};
export const freshTeam=():WealthTeam=>({keep:0,gini:0,show:0,debt:0,want:{}});
export const wealthOf=(s:object):WealthState|undefined=>(s as S).wealth;
export const ensureWealth=(s:object):WealthState=>(s as S).wealth??={v:1,next:1,houses:[],teams:{},towns:{}};
export const wealthTeam=(s:object,team:number):WealthTeam|undefined=>wealthOf(s)?.teams[String(team)];
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const id=(x:unknown):x is number=>Number.isSafeInteger(x)&&(x as number)>=0;
/** Repairs in place, never rejects a save. A world with every other part of the full game gets this one too. */
export function sanitizeWealth(s:object){
 const w=s as S&{mind?:unknown;settlements?:unknown;colours?:unknown;units?:unknown};
 if(Array.isArray(w.units))for(const u of w.units as {house?:unknown;fine?:FineDress}[]){if(!u||typeof u!=='object')continue;if(u.house!==undefined&&!id(u.house))delete u.house;if(u.fine!==undefined&&!(u.fine&&FINE_CLOTHS.includes(u.fine.cloth)&&fin(u.fine.at)))delete u.fine;}
 if(w.wealth===undefined){if(w.mind&&w.settlements&&w.colours===1)ensureWealth(s);return;}
 const r=w.wealth as WealthState|null;if(!r||r.v!==1||!Array.isArray(r.houses)){delete w.wealth;ensureWealth(s);return;}
 const seen=new Set<number>(),houses:House[]=[];
 for(const h of r.houses.slice(0,2000)){
  if(!h||!id(h.id)||!id(h.team)||seen.has(h.id))continue;seen.add(h.id);
  houses.push({id:h.id,team:h.team,name:String(h.name??'').slice(0,60),since:fin(h.since)?h.since:0,...(id(h.from)?{from:h.from}:{}),grain:fin(h.grain)?h.grain:0,coin:fin(h.coin)?h.coin:0,land:Array.isArray(h.land)?h.land.filter(x=>Array.isArray(x)&&id(x[0])&&fin(x[1])&&x[1]>0).slice(0,200).map(x=>[x[0],Math.min(1,x[1])] as [number,number]):[],herd:fin(h.herd)?Math.floor(h.herd):0,...(cleanHoard(h.fine)?{fine:cleanHoard(h.fine)}:{}),given:fin(h.given)?h.given:0,...(h.owes&&id(h.owes.to)&&fin(h.owes.n)?{owes:{to:h.owes.to,n:h.owes.n}}:{})});
 }
 const teams:WealthState['teams']={},towns:WealthState['towns']={};
 for(const [k,t] of Object.entries(r.teams??{}).slice(0,64)){if(!/^\d{1,4}$/.test(k)||!t||typeof t!=='object')continue;
  const want:WealthTeam['want']={};for(const c of [...FINE_CLOTHS,...TREASURE_KINDS])if(fin(t.want?.[c]))want[c]=t.want[c];
  teams[k]={...(t.custom==='common'||t.custom==='families'?{custom:t.custom}:{}),keep:fin(t.keep)?Math.min(1,t.keep):0,gini:fin(t.gini)?Math.min(1,t.gini):0,show:fin(t.show)?t.show:0,debt:fin(t.debt)?Math.min(1,t.debt):0,want,...(typeof t.news==='string'?{news:t.news.slice(0,240),newsAt:fin(t.newsAt)?t.newsAt:0}:{}),...(t.hungry?{hungry:true as const}:{})};}
 for(const [k,t] of Object.entries(r.towns??{}).slice(0,256))if(/^\d+$/.test(k)&&t&&typeof t.family==='string'&&fin(t.grown)&&fin(t.at))towns[k]={family:t.family.slice(0,20),grown:Math.min(1,t.grown),at:t.at};
 w.wealth={v:1,next:Math.max(id(r.next)?r.next:1,1,...houses.map(h=>h.id+1)),houses,teams,towns};
}
/** Anger of the many who owe at the few who own, in tax-burden points (unrest.ts). Riches alone anger little; debt angers much. */
export const resentment=(s:object,team:number)=>{const t=wealthTeam(s,team);return t?Math.round(60*t.debt+40*Math.max(0,t.gini-.5)):0;};
