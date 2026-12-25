/** What our people know of the raider bands and what could be agreed with each, for the Council and the camp card. */
import type {Game} from '../sim';
import {yearSecondsOf} from '../calendarPacing';
import {knownSettlement} from '../barter';
import {bandOfCamp,bandStrength,bandsOf,campOfBand,dealingWith,type RaiderBand} from './state';
import {askingPrice,heardOf} from './deals';
export type Ask={price:number}|{no:string};
export type BandCard={id:number;name:string;chief:string;nature:string;about:number;place:string;camp?:number;news:string;/** share of a year the peace still holds */peace?:number;busy?:string;demand?:{price:number;pay:'food'|'coins'};held:number;
 stay:Ask;land:Ask;ransom?:Ask;hire:{team:number;name:string;ask:Ask}[];rivals:{id:number;name:string;ask:Ask}[]};
const temper=(b:RaiderBand)=>[b.chief.greed>.7?'greedy':b.chief.greed<.4?'asks little':'',b.chief.bold>.7?'fierce':b.chief.bold<.3?'careful':'',b.chief.faith>.6?'keeps a bargain':b.chief.faith<.3?'not to be trusted':''].filter(Boolean).join(', ')||'hard to read';
export function bandCard(g:Game,b:RaiderBand):BandCard{
 const d=dealingWith(b,0),year=yearSecondsOf(g.state),n=bandStrength(g,b),camp=campOfBand(g,b),last=b.known.filter(k=>k.team===0).sort((x,y)=>y.at-x.at)[0],other=b.known.filter(k=>k.team!==0&&knownSettlement(g,k.team)).sort((x,y)=>y.at-x.at)[0],o=b.raid?.offer;
 const paid=(d?.until??0)>g.state.time,held=(b.captives??[]).filter(c=>c.team===0).length,job=b.jobs.find(j=>j.by===0&&!j.done&&j.until>g.state.time);
 return{id:b.id,name:b.name,chief:b.chief.name,nature:temper(b),about:Math.max(5,Math.round(n/5)*5),place:camp?'camped near here':'from beyond the map',...(camp?{camp:camp.id}:{}),
  news:d?.broke!==undefined&&g.state.time-d.broke<year*2?'Took our pay and came all the same':paid?'Paid to stay away':job?`Hired against ${job.foe!==undefined?bandsOf(g).find(x=>x.id===job.foe)?.name??'another band':g.tribe(job.against)?.name}`:last?last.lost>=3?'We beat them off':last.got>0?'They robbed us':'They have looked at us':other?`They raid ${g.tribe(other.team)?.name}`:'We know of them',
  ...(paid?{peace:Math.min(1,(d!.until-g.state.time)/year)}:{}),...(b.raid?{busy:o&&b.raid.team===0?o.done?'Their people are on the way home':'Their people are on the way to us':'Out on the road'}:{}),
  ...(o?.demand&&b.raid!.team===0&&o.answer===undefined&&!o.done&&(o.waited??0)>0?{demand:{price:o.price,pay:o.pay}}:{}),held,
  stay:askingPrice(g,b,0,'stay'),land:askingPrice(g,b,0,'land'),...(held?{ransom:askingPrice(g,b,0,'ransom')}:{}),
  hire:g.state.tribes.filter(t=>t?.alive&&t.id!==0&&t.id!==3&&!t.ally&&knownSettlement(g,t.id)).map(t=>({team:t.id,name:t.name,ask:askingPrice(g,b,0,'hire',t.id)})),
  rivals:bandsOf(g).filter(f=>f!==b&&heardOf(g,f,0)).map(f=>({id:f.id,name:f.name,ask:askingPrice(g,b,0,'rival',undefined,f.id)})).filter(x=>'price' in x.ask)};
}
export type BandsModel={food:number;coins:number;bands:BandCard[]};
export function bandsModel(g:Game,q:{campId?:number;unitId?:number}={}):BandsModel{
 const u=q.unitId===undefined?undefined:g.state.units.find(x=>x.id===q.unitId),only=q.campId!==undefined?bandOfCamp(g,q.campId):u?bandsOf(g).find(b=>b.id===u.raiderBand):undefined;
 const list=q.campId!==undefined||q.unitId!==undefined?only?[only]:[]:bandsOf(g).filter(b=>heardOf(g,b,0));
 return{food:Math.floor(g.tribe(0).food),coins:Math.floor(g.tribe(0).items?.coins??0),bands:list.map(b=>bandCard(g,b)).sort((a,b)=>Number(!!b.demand)-Number(!!a.demand)||b.about-a.about)};
}
