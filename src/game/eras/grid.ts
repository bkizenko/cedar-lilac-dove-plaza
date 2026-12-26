/** Current in the ages after steam. ladder/power.ts counts what is made and drawn; here is what those ages add, for every people alike:
 *  sources that burn nothing (uranium, wind, daylight), switch houses that carry the wire farther and fall with everything behind them,
 *  batteries that keep the day for the night, and engine sets that let one building run alone while its fuel lasts. */
import {throughStorm} from './solar/ground';
import type {Game} from '../sim';
import type {Building} from '../types';
import {ELECTRIC_RULES as E} from '../ladder/electric';
import {gridOf,onCurrent,powerAt,registerMoreGrid} from '../ladder/power';
import {registerCurrent} from '../ages/serving';
import {registerRecipeIssue,registerTickHook} from '../extensions';
import {ageHas} from '../ageBenefits';
import {windNow} from '../wind';
import {serviceOn} from '../ages/serving';
import {futureState,itemsOf,openFuture,peoples,standing,stock} from './future';
import {standingWonders} from '../wonderEffects';
import {FUTURE_KW} from './ages';

export const GRID={reactorKw:20,/** a great dam, and what is left of it in a drought */damKw:16,dryKw:6,reactorGain:1.25,windKw:5,panelKw:1.2,panelsPerField:4,cloud:.35,/** kW-seconds a battery keeps, and the kW it can give */batteryHolds:600,batteryGives:1.2,batteriesPerHouse:8,
 /** seconds one load of motor fuel keeps an engine set going */ownFuel:60,/** what keeps running first when each has only its own engine */vital:['reactor','waterworks','coldStore','radarStation','hotline','sewageWorks','radioStation','rocketBase'] as readonly string[],
 /** a service needs at least this share of its current to count */enough:.4,look:5} as const;
/** How strong the daylight is now, 0 to 1: nothing at night, little under cloud. */
export function daylightNow(g:Game):number{
 const hour=g.dayPhase()*24,sun=g.daylight();if(hour<=sun.sunrise||hour>=sun.sunset)return 0;
 const up=Math.sin(Math.PI*(hour-sun.sunrise)/(sun.sunset-sun.sunrise)),w=g.state.weather;return Math.max(0,up)*(w==='rain'||w==='storm'||w==='flood'?GRID.cloud:1);
}
/** Wind the turbines feel: none when still, full in a fresh breeze, stopped for safety in a gale. */
export const windShare=(g:Game)=>{const w=windNow(g.state);return w.gale?.2:w.strength<.3?0:Math.min(1,w.strength/1.05);};
registerMoreGrid((g,team,stations)=>{
 const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b)),of=(t:string)=>own.filter(b=>b.type===t).sort((a,b)=>a.id-b.id),sources:{id:number;kw:number;mode:'atom'|'wind'|'sun'|'water'}[]=[],f=g.state.future;
 const gain=team===0&&ageHas(g.state,7,'econ')?GRID.reactorGain:1;
 for(const b of of('reactor'))if((b.service?.until??0)>g.state.time&&(f?.cores[b.id]??0)<1)sources.push({id:b.id,kw:GRID.reactorKw*gain,mode:'atom'});
 const wind=of('windFarm');if(wind.length){const kw=+(GRID.windKw*windShare(g)).toFixed(2);if(kw>0)for(const b of wind)sources.push({id:b.id,kw,mode:'wind'});}
 const fields=of('solarField');if(fields.length){const sun=daylightNow(g)*throughStorm(g.state);let panels=Math.floor(stock(g,team,'solarPanel'));for(const b of fields){const n=Math.min(GRID.panelsPerField,panels);panels-=n;if(n>0)sources.push({id:b.id,kw:+(n*GRID.panelKw*sun).toFixed(2),mode:'sun'});}}
 const dams=standingWonders(g.state,team).filter(w=>w.family==='greatDam');for(const w of dams)sources.push({id:w.id,kw:g.state.weather==='drought'?GRID.dryKw:GRID.damKw,mode:'water'});
 // a wire starts at a source and goes on from every switch house it reaches; one that falls takes all behind it with it
 const live:{x:number;z:number}[]=[...stations,...own.filter(b=>sources.some(s=>s.id===b.id)),...dams],rest=of('substation');let hubLines=0,wire=Math.floor(stock(g,team,'copperWire')/E.wirePerLine);
 for(let grew=true;grew&&rest.length&&live.length;){grew=false;for(let i=0;i<rest.length;i++)if(wire>0&&live.some(h=>Math.hypot(h.x-rest[i].x,h.z-rest[i].z)<=E.gridMetres)){live.push(rest[i]);rest.splice(i--,1);hubLines++;wire--;grew=true;}}
 const cells=Math.min(Math.floor(stock(g,team,'battery')),of('batteryHouse').length*GRID.batteriesPerHouse),sets=Math.floor(stock(g,team,'engineSet')),fuel=stock(g,team,'motorFuel');
 return{hubs:live,hubLines,sources,draw:t=>FUTURE_KW[t]??0,oil:fuel>=1,key:'',
  store:short=>cells>0&&(f?.charge[team]??0)>1?Math.min(short,cells*GRID.batteryGives):0,
  own:dark=>new Set(sets>0&&fuel>=1?dark.filter(b=>GRID.vital.includes(b.type)).sort((a,b)=>GRID.vital.indexOf(a.type)-GRID.vital.indexOf(b.type)||a.id-b.id).slice(0,sets).map(b=>b.id):[])};
});
registerCurrent((g,b)=>!onCurrent(g,b.type)||powerAt(g,b)>=GRID.enough);
export const lit=(g:Game,b:Building)=>!onCurrent(g,b.type)||powerAt(g,b)>=GRID.enough;
/** Finished buildings of a type that have their current now. */
export const running=(g:Game,team:number,type:string)=>standing(g,team,type).filter(b=>lit(g,b));
/** Fuel for engines of one's own, and what goes into and out of the batteries. */
const at=new WeakMap<Game,number>();
registerTickHook('future:grid',g=>{
 if(g.state.ladderG!==1)return;const now=g.state.time,last=at.get(g)??now;if(!at.has(g)||now<last){at.set(g,now);return;}const dt=now-last;if(dt<GRID.look)return;at.set(g,now);
 for(const t of peoples(g)){
  if(t.age<7)continue;const grid=gridOf(g,t.id);if(grid.own.size){const it=itemsOf(g,t.id);it.motorFuel=Math.max(0,(it.motorFuel??0)-grid.own.size*dt/GRID.ownFuel);futureState(g.state).burnt+=grid.own.size*dt/GRID.ownFuel;}
  const cells=Math.min(Math.floor(stock(g,t.id,'battery')),standing(g,t.id,'batteryHouse').length*GRID.batteriesPerHouse),f=g.state.future,had=f?.charge[t.id]??0;if(!cells&&!had)continue;
  const clean=grid.stations.filter(s=>s.mode==='sun'||s.mode==='wind'||s.mode==='atom'||s.mode==='water').reduce((n,s)=>n+s.kw,0),next=Math.max(0,Math.min(cells*GRID.batteryHolds,had+dt*(Math.max(0,Math.min(clean,grid.supply-grid.demand))-grid.stored)));
  futureState(g.state).charge[t.id]=Math.round(next);
 }
});
/** A world made before these ages existed finds the road open once somebody in it lives by electric power. */
const opened=new WeakMap<Game,number>();
registerTickHook('future:open',g=>{
 if(g.state.ladderG===1||g.state.ladderF!==1||!g.state.methods)return;const n=opened.get(g)??0;if(g.state.time<n&&n-g.state.time<=60)return;opened.set(g,g.state.time+60);if(g.state.tribes.some(t=>t.alive&&t.age>=7))openFuture(g);
});
/** A batch that a flicker would spoil waits for steady current. */
export const steady=(g:Game,b:Building,least=.95)=>powerAt(g,b)>=least?null:'Needs full, steady current';
registerRecipeIssue('enrichFuel',(g,_t,b)=>steady(g,b,.8));registerRecipeIssue('enrichCore',(g,_t,b)=>steady(g,b));registerRecipeIssue('drawChips',(g,_t,b)=>steady(g,b));
