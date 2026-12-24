/** What flies: planes that look or bomb and come home, and rockets that do not. A flight is real goods in the air between two places. It takes time, so it can be seen coming,
 *  met, or be too late to stop. Every people sends, meets and suffers flights by these rules. */
import type {Game} from '../sim';
import type {Building} from '../types';
import {registerTickHook} from '../extensions';
import {serviceOn} from '../ages/serving';
import {ageHas} from '../ageBenefits';
import {isDependent} from '../settlement';
import {recordStructureSightings} from '../structureKnowledge';
import {lifeEvent} from '../communities';
import {rememberGift} from '../societyRelations';
import {FUTURE_CAPS,futureState,gain,nameOf,nextId,pay,put,standing,stock,type Flight,type FlightKind} from './future';
import {running} from './grid';
import {burst,struck,wreck} from './strikes';
import {rocketLands} from './atomic/rockets';

export const FLIGHTS={planePace:22,rocketPace:12,/** metres to look round where a plane passes */sees:70,range:900,fuel:2,shells:2,/** harm one plane does to what it finds */harm:240,fire:true,
 /** share of raiders one waiting plane brings down when warned, and when not */met:.5,surprised:.15,/** what a field gun near the target does */gun:.12,gunReach:60,perBase:8,sortie:4,waitSeconds:90} as const;
/** What one blow would hurt most: where the current, the fuel and the shells come from, then what makes the war, then stores. */
export const HUBS:readonly string[]=['powerStation','reactor','refinery','substation','oilWell','arsenal','airfield','rocketBase','nitrogenWorks','armourWorks','enrichmentWorks','chipWorks','dataHall','ironworks','bloomery','forge','barracks','warehouse','townhall'];
const adults=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&u.type!=='leader'&&!isDependent(g,u)).length;
export const inAir=(g:Game,team:number,kind?:FlightKind)=>(g.state.future?.flights??[]).filter(f=>f.team===team&&(!kind||f.kind===kind));
/** Is anybody watching the sky with working eyes? */
export const watched=(g:Game,team:number)=>serviceOn(g,team,'manRadar');
/** What this people knows of another's buildings, the most telling first. */
export function targetsOf(g:Game,team:number,foe:number):Building[]{
 const seen=(b:Building)=>team===0?g.exploredAt(b.x,b.z):(g.state.structureReports??[]).some(r=>r.observer===team&&r.active&&r.site.id===b.id)||(g.state.observedSettlements??[]).some(o=>o.observer===team&&o.owner===foe&&Math.hypot(o.x-b.x,o.z-b.z)<60);
 return g.state.buildings.filter(b=>b.team===foe&&b.hp>0&&g.finished(b)&&HUBS.includes(b.type)&&seen(b)).sort((a,b)=>HUBS.indexOf(a.type)-HUBS.indexOf(b.type)||a.id-b.id);
}
/** Why this base cannot send n planes that far now, or null. */
export function sortieIssue(g:Game,base:Building,kind:'look'|'bomb'|'bring',to:{x:number;z:number},n:number):string|null{
 const t=base.team;if(!running(g,t,'airfield').some(b=>b.id===base.id))return 'The base has no current';
 if(stock(g,t,'aeroplane')<n)return n>1?`Needs ${n} planes`:'Needs a plane';if(stock(g,t,'motorFuel')<n*FLIGHTS.fuel)return `Needs ${n*FLIGHTS.fuel} motor fuel`;
 if(kind==='bomb'&&stock(g,t,'shell')<n*FLIGHTS.shells)return `Needs ${n*FLIGHTS.shells} shells`;if(adults(g,t)<n+4)return 'Too few grown people to fly';
 if(Math.hypot(to.x-base.x,to.z-base.z)>FLIGHTS.range)return 'Too far to come back';if(g.state.weather==='storm')return 'Not in this storm';return null;
}
export function sendPlanes(g:Game,base:Building,kind:'look'|'bomb'|'bring',foe:number,to:{id:number;x:number;z:number},n:number,goods?:Record<string,number>):Flight|null{
 if(sortieIssue(g,base,kind,to,n)||!pay(g,base.team,{aeroplane:n,motorFuel:n*FLIGHTS.fuel,...(kind==='bomb'?{shell:n*FLIGHTS.shells}:{}),...goods}))return null;
 const f=futureState(g.state),way=Math.hypot(to.x-base.x,to.z-base.z)/FLIGHTS.planePace,now=g.state.time;
 return put(f.flights,{id:nextId(f),team:base.team,foe,kind,x:base.x,z:base.z,tx:to.x,tz:to.z,target:to.id,n,at:now,hit:now+way,back:now+2*way,...(goods?{goods:{...goods}}:{})},FUTURE_CAPS.flights);
}
/** Where a flight is now (rockets and planes alike go straight). */
export function flightAt(f:Flight,now:number):{x:number;z:number;home:boolean}{const home=now>f.hit&&f.kind!=='rocket',k=Math.max(0,Math.min(1,home?1-(now-f.hit)/Math.max(.01,f.back-f.hit):(now-f.at)/Math.max(.01,f.hit-f.at)));return{x:f.x+(f.tx-f.x)*k,z:f.z+(f.tz-f.z)*k,home};}
/** What the player's planes see on their way. */
export const eyesAloft=(g:Game)=>(g.state.future?.flights??[]).filter(f=>f.team===0&&f.kind!=='rocket').map(f=>({...flightAt(f,g.state.time),r:FLIGHTS.sees*.7}));
const roll=(g:Game,f:Flight,k:number)=>{let h=(g.state.seed^Math.imul(f.id*31+k,0x9e3779b1))>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;h^=h>>>13;return(h>>>0)/4294967296;};
/** The defender's planes and guns take their share. Returns how many get through. */
function met(g:Game,f:Flight):number{
 const base=running(g,f.foe,'airfield').length>0&&stock(g,f.foe,'motorFuel')>=1,mine=base?Math.min(8,Math.floor(stock(g,f.foe,'aeroplane'))):0,warned=watched(g,f.foe),guard=f.foe===0&&ageHas(g.state,9,'army')?1.4:1;
 const guns=g.state.units.filter(u=>u.team===f.foe&&u.hp>0&&u.type==='fieldGun'&&Math.hypot(u.x-f.tx,u.z-f.tz)<=FLIGHTS.gunReach).length;let left=f.n,lost=0;
 for(let i=0;i<mine&&left>0;i++){if(roll(g,f,i)<(warned?FLIGHTS.met:FLIGHTS.surprised)*guard)left--;if(roll(g,f,i+40)<.2*f.n/(f.n+mine))lost++;}
 for(let i=0;i<guns&&left>0;i++)if(roll(g,f,i+80)<FLIGHTS.gun*guard)left--;
 if(mine){gain(g,f.foe,'motorFuel',-Math.min(stock(g,f.foe,'motorFuel'),mine));if(lost)gain(g,f.foe,'aeroplane',-lost);}
 return left;
}
function arrive(g:Game,f:Flight){
 f.struck=true;if(f.kind==='rocket'){rocketLands(g,f);return;}
 if(f.kind==='bring'){if(g.tribe(f.foe)?.alive){for(const[k,n]of Object.entries(f.goods??{}))gain(g,f.foe,k,n);rememberGift(g,f.foe,f.team);if(f.foe===0||f.team===0)lifeEvent(g,0,f.foe===0?`Planes of ${nameOf(g,f.team)} brought us arms`:`Our planes set down the arms at ${nameOf(g,f.foe)}`,f.tx,f.tz);}else f.back=f.hit+(f.hit-f.at);return;}
 const through=f.kind==='bomb'||g.isFoe(f.team,f.foe)?met(g,f):f.n;
 if(f.n>through&&(f.team===0||f.foe===0))lifeEvent(g,0,f.team===0?`${f.n-through} of our planes did not come back from ${nameOf(g,f.foe)}`:`We brought down ${f.n-through} planes of ${nameOf(g,f.team)}`,f.tx,f.tz);
 f.n=through;if(!through)return;
 recordStructureSightings(g,f.team,f.tx,f.tz,FLIGHTS.sees);
 if(f.kind!=='bomb')return;struck(g,f.team,f.foe,.12);let hit=0;
 for(let i=0;i<through;i++){
  const near=g.state.buildings.filter(b=>b.team===f.foe&&b.hp>0&&Math.hypot(b.x-f.tx,b.z-f.tz)<34).sort((a,b)=>(a.id===f.target?-1:0)-(b.id===f.target?-1:0)||Math.hypot(a.x-f.tx,a.z-f.tz)-Math.hypot(b.x-f.tx,b.z-f.tz));
  const b=near[roll(g,f,i+120)<.6?0:Math.floor(roll(g,f,i+160)*near.length)];if(!b)break;hit++;const{x,z}=b;wreck(g,b,FLIGHTS.harm,'bombed from the air',FLIGHTS.fire);burst(g,x,z,7,60,'bombed from the air');
 }
 if(f.foe===0&&hit)g.banner(`Planes of ${nameOf(g,f.team)} are bombing us`,6);
}
registerTickHook('future:flights',g=>{
 const f=g.state.future;if(!f?.flights.length)return;const now=g.state.time;
 for(const x of [...f.flights]){
  if(!x.struck&&now>=x.hit)arrive(g,x);
  if(x.struck&&(x.kind==='rocket'||x.n<=0||now>=x.back)){f.flights=f.flights.filter(y=>y!==x);if(x.n>0&&x.kind!=='rocket'&&g.tribe(x.team)?.alive&&standing(g,x.team,'airfield').length)gain(g,x.team,'aeroplane',x.n);}
 }
});
