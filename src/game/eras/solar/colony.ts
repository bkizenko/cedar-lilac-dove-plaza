/** A town on another world, for every people by the same rules. It starts near the beginning of the game again: a few people, a few loads, and everything that home gave for nothing
 *  must be made or brought. Air, water and nitrogen are what is scarce.
 *   Moon: hours away and nothing to breathe or drink but what is baked out of rock and dug as ice in the cold; no nitrogen at all, so every tank comes from home.
 *   Mars: the air is nearly all carbon dioxide, so oxygen can be made with current; ice lies under the ground; nitrogen is a thin trace, slow to gather. Word takes minutes, a ship far longer.
 *  What is used is not lost if it goes round: breath through plants, water through stills, waste through soil. People learn that by living it. The day all three loops close, they need
 *  nobody, and they know it. Until then a broken part is a broken lung.
 * Sources: NASA (Mars radio delay; 98% water recovery; MOXIE), Earth Magazine on Biosphere 2 (docs/eras/solar.md). Amounts are game units. */
import type {Game} from '../../sim';
import type {Building,Unit} from '../../types';
import {registerTickHook} from '../../extensions';
import {yearSecondsOf} from '../../calendarPacing';
import {hasTaskCommitment} from '../../workCommitments';
import {isDependent} from '../../settlement';
import {fileReport} from '../../realm/reports';
import {lifeEvent} from '../../communities';
import {rulerOf} from '../../rulersRuntime';
import {ageHas} from '../../ageBenefits';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../../tradeFood';
import {choiceId} from '../choices';
import {FUTURE_CAPS,futureState,type WorldId,gain,nameOf,nextId,pay,put,stock,type Colony,type Voyage} from '../future';
import {running} from '../grid';

export type World=WorldId;
/** Trips are in years. Beyond Mars they are the least-fuel half orbit between two circles round the Sun: half of ((1 + a) / 2) to the power 1.5, with a the distance from the Sun next to ours.
 * Word: light time, shortened to fit play. Far from the Sun daylight is too thin, so those ships carry a reactor (fuel rods) and one panel here stands for that much current. */
export const WORLDS:Record<World,{name:string;/** years a ship takes */trip:number;/** seconds a word takes: too far to tell anybody there what to do in time */word:number;/** air, water and nitrogen one panel can make in a look */air:number;water:number;nitrogen:number;ice:string;/** a living town must stand on one of these first */after?:readonly World[];/** loads on top of the usual ones */also?:Readonly<Record<string,number>>;/** nobody can stand on the ground there */afloat?:true}>={
 moon:{name:'the Moon',trip:.08,word:2,air:.14,water:.12,nitrogen:0,ice:'ice in the dark craters'},
 mars:{name:'Mars',trip:.58,word:45,air:.24,water:.2,nitrogen:.02,ice:'ice under the ground'},
 venus:{name:'the clouds of Venus',trip:.4,word:30,air:.24,water:.07,nitrogen:.08,ice:'acid mist to wring water from',after:['moon','mars'],afloat:true},
 mercury:{name:'Mercury',trip:.29,word:35,air:.14,water:.12,nitrogen:0,ice:'ice in the shadow at the poles',after:['moon','mars']},
 ceres:{name:'Ceres',trip:1.29,word:70,air:.16,water:.26,nitrogen:.02,ice:'ice wherever one digs',after:['mars'],also:{fuelRod:2}},
 callisto:{name:'Callisto, moon of Jupiter',trip:2.73,word:95,air:.16,water:.26,nitrogen:.01,ice:'ice as hard as rock',after:['mars','ceres'],also:{fuelRod:3}},
 titan:{name:'Titan, moon of Saturn',trip:6.08,word:130,air:.18,water:.24,nitrogen:.5,ice:'ice for ground and a thick air of nitrogen',after:['mars','ceres','callisto'],also:{fuelRod:4}}};
export const COLONY={look:20,crew:8,firstCrew:4,/** loads one ship carries */load:{airTank:6,food:120,steel:12,solarPanel:4,microchip:2} as Readonly<Record<string,number>>,supply:{airTank:6,food:80,steel:10,microchip:1} as Readonly<Record<string,number>>,
 perHome:8,/** how fast people learn to keep a thing going round, and what living sealed in at home was worth */learn:.0016,taught:.06,ceiling:.99,closed:.96,/** nitrogen each home and each person's soil holds, and what leaks */hold:1,leak:.012,wear:.006,
 /** air and water, and food, one person uses in a look */use:.2,food:.15,/** food a colonist's plants give a look when soil and light are whole */grow:.2,born:.0022,dies:.12,leakChance:.03,airLost:.35,/** spare parts a self-keeping town of this size makes itself */makers:16,
 squeeze:.0018,ore:.12,shipOut:60,waitYears:.4} as const;
const R=COLONY;
const FIRST:Record<World,readonly string[]>={moon:['Tranquil Landing','Ridge Camp','Shackleton Rim','Dust Harbour'],mars:['Red Landing','Valles','Olympus Foot','Long Morning'],venus:['High Haven','Cloudhold'],mercury:['Polar Shade','Quicklight'],ceres:['Occator','Little World'],callisto:['Valhalla','Far Harbour'],titan:['Kraken Shore','Amber Sky']};
export const coloniesOf=(g:Game,team:number)=>(g.state.future?.colonies??[]).filter(c=>c.team===team);
export const closed=(c:Colony)=>Math.min(c.loops.air,c.loops.water,c.loops.soil)>=R.closed;
export const people=(c:Colony)=>Math.floor(c.people);

/* ---------- going ---------- */
const goers=(g:Game,team:number,port:Building,n:number):Unit[]=>g.state.units.filter(u=>u.team===team&&u.hp>u.maxHp*.5&&u.type==='worker'&&!u.militia&&!u.prisoner&&!u.jobLock&&!u.carry&&!u.boat&&u.pregnantUntil===undefined&&!isDependent(g,u)&&!hasTaskCommitment(u)&&!Object.values(u.itemCargo??{}).some(v=>(v??0)>0)).sort((a,b)=>Math.hypot(a.x-port.x,a.z-port.z)-Math.hypot(b.x-port.x,b.z-port.z)||a.id-b.id).slice(0,n);
export const crewSize=(g:Game,team:number)=>R.crew+(team===0&&ageHas(g.state,9,'econ')?R.firstCrew:0);
const goodsOf=(load:Readonly<Record<string,number>>)=>{const{food,...items}=load;return{food,items};};
function short(g:Game,team:number,load:Readonly<Record<string,number>>):string|null{const{food,items}=goodsOf(load);for(const[k,n]of Object.entries(items))if(stock(g,team,k)<n)return `Needs ${n} ${({airTank:'nitrogen tanks',steel:'steel',solarPanel:'solar panels',microchip:'chips',fuelRod:'fuel rods'} as Record<string,string>)[k]??k}`;return(g.tribe(team).food||0)<food+200?`Needs ${food} food to spare`:null;}
export function settleIssue(g:Game,team:number,world:World):string|null{
 if(!running(g,team,'spaceport').length)return 'The spaceport has no current';if(stock(g,team,'starship')<1)return 'Needs a colony ship';if((g.state.future?.voyages??[]).some(v=>v.team===team&&!v.home))return 'A ship is already on its way';
 const W=WORLDS[world];if(W.after&&!coloniesOf(g,team).some(c=>c.people>=1&&W.after!.includes(c.world)))return `First a living town on ${W.after.map(w=>WORLDS[w].name).join(' or ')}`;
 if(coloniesOf(g,team).some(c=>c.world===world&&!c.free))return `We already have people on ${WORLDS[world].name}`;const why=short(g,team,{...R.load,...W.also});if(why)return why;
 const port=running(g,team,'spaceport')[0];return goers(g,team,port,crewSize(g,team)).length<crewSize(g,team)||g.popNow(team)<crewSize(g,team)*4?'Too few people can be spared':null;
}
function loadUp(g:Game,team:number,load:Readonly<Record<string,number>>):boolean{const{food,items}=goodsOf(load),lots=planFoodWithdrawal(g,team,food);return !!lots&&pay(g,team,items)&&!!commitFoodWithdrawal(g,team,lots);}
/** Real people walk aboard and are gone from this world, with real loads out of the stores. */
export function settle(g:Game,team:number,world:World):Voyage|null{
 if(settleIssue(g,team,world))return null;const n=crewSize(g,team),port=running(g,team,'spaceport')[0],crew=goers(g,team,port,n);if(!loadUp(g,team,{...R.load,...WORLDS[world].also})||!pay(g,team,{starship:1}))return null;
 const gone=new Set(crew.map(u=>u.id));for(const u of crew){g.interruptMission(u);g.invalidateRoute(u);}g.state.units=g.state.units.filter(u=>!gone.has(u.id));
 const f=futureState(g.state),v=put(f.voyages,{id:nextId(f),team,colony:0,world,people:n,goods:{...R.load},at:g.state.time,arrives:g.state.time+WORLDS[world].trip*yearSecondsOf(g.state)},FUTURE_CAPS.voyages);
 lifeEvent(g,0,team===0?`${n} of us have left for ${WORLDS[world].name}`:`${nameOf(g,team)} has sent people to ${WORLDS[world].name}`,port.x,port.z);if(team===0)g.banner(`${n} of us have left for ${WORLDS[world].name}`,7);return v;
}
/** A rocket with goods for those who are there. No people, no colony ship. */
export function supplyIssue(g:Game,team:number,c:Colony):string|null{if(!running(g,team,'spaceport').length)return 'The spaceport has no current';if(stock(g,team,'rocket')<1||stock(g,team,'motorFuel')<4)return 'Needs a rocket and 4 motor fuel';if((g.state.future?.voyages??[]).some(v=>v.colony===c.id&&!v.home))return 'Supplies are on their way';return short(g,team,R.supply);}
export function supply(g:Game,team:number,c:Colony):Voyage|null{
 if(supplyIssue(g,team,c)||!loadUp(g,team,R.supply)||!pay(g,team,{rocket:1,motorFuel:4}))return null;const f=futureState(g.state);
 return put(f.voyages,{id:nextId(f),team,colony:c.id,world:c.world,people:0,goods:{...R.supply},at:g.state.time,arrives:g.state.time+WORLDS[c.world].trip*yearSecondsOf(g.state)},FUTURE_CAPS.voyages);
}
function unload(c:Colony,goods:Readonly<Record<string,number>>){c.nitrogen+=(goods.airTank??0)*4;c.food+=goods.food??0;c.parts+=(goods.steel??0)+(goods.microchip??0)*4;c.panels+=goods.solarPanel??0;}
export function found(g:Game,team:number,world:World,people:number,goods:Readonly<Record<string,number>>,taught:number):Colony{
 const f=futureState(g.state),n=f.colonies.filter(c=>c.world===world).length,start=Math.min(.35,R.taught*taught),c:Colony={id:nextId(f),team,world,name:FIRST[world][n%FIRST[world].length],people,air:people*4,water:people*4,nitrogen:0,food:0,parts:0,panels:0,homes:1,loops:{air:.2+start,water:.35+start,soil:.05+start},mood:.7,at:g.state.time,taught,asked:0,mail:[]};
 unload(c,goods);return put(f.colonies,c,FUTURE_CAPS.colonies);
}

/* ---------- the stars ---------- */
/** The last thing a people can do: send a town, not a crew. Nobody aboard will arrive; their children's children will. Only those who have learned to live from nothing on several worlds can build it. */
export const STARS={worlds:4,closed:2,crew:24,spare:3,load:{fuelRod:12,airTank:12,microchip:24,steel:40,food:400} as Readonly<Record<string,number>>,ships:4,names:['Long Dawn','Seed of Home','Far Hearth','First Fire']} as const;
export const starShipOf=(g:Game,team:number)=>g.state.future?.stars?.find(s=>s.team===team);
export function starsProgress(g:Game,team:number){const live=coloniesOf(g,team).filter(c=>c.people>=1);return{worlds:new Set(live.map(c=>c.world)).size,closed:live.filter(closed).length};}
export function starsIssue(g:Game,team:number):string|null{
 if(starShipOf(g,team))return 'They are on their way';if(!running(g,team,'spaceport').length)return 'The spaceport has no current';const p=starsProgress(g,team);
 if(p.worlds<STARS.worlds)return `Needs living towns on ${STARS.worlds} worlds (${p.worlds} now)`;if(p.closed<STARS.closed)return `Needs ${STARS.closed} towns that live from their own air, water and soil (${p.closed} now)`;
 if(stock(g,team,'starship')<STARS.ships)return `Needs ${STARS.ships} colony ships to join into one`;const why=short(g,team,STARS.load);if(why)return why;
 return goers(g,team,running(g,team,'spaceport')[0],STARS.crew).length<STARS.crew||g.popNow(team)<STARS.crew*STARS.spare?'Too few people can be spared':null;
}
export function sailForStars(g:Game,team:number):boolean{
 if(starsIssue(g,team))return false;const port=running(g,team,'spaceport')[0],crew=goers(g,team,port,STARS.crew);if(!loadUp(g,team,STARS.load)||!pay(g,team,{starship:STARS.ships}))return false;
 const gone=new Set(crew.map(u=>u.id));for(const u of crew){g.interruptMission(u);g.invalidateRoute(u);}g.state.units=g.state.units.filter(u=>!gone.has(u.id));
 const f=futureState(g.state),name=STARS.names[((g.state.seed>>>0)+team)%STARS.names.length];(f.stars??=[]).push({team,at:g.state.time,people:crew.length,name});
 const text=team===0?`The ${name} has left for another star with ${crew.length} of us. Their children's children will arrive`:`${nameOf(g,team)} has sent the ${name} to another star`;lifeEvent(g,0,text,port.x,port.z);g.banner(text,9);return true;
}

/* ---------- living there ---------- */
/** Say something home. It is old by the time it is heard. */
function write(g:Game,c:Colony,text:string,ask?:true){c.mail.push({at:g.state.time+WORLDS[c.world].word,text,...(ask?{ask}:{})});if(c.mail.length>12)c.mail.shift();}
export type Short='air'|'water'|'nitrogen'|'food'|'parts';
/** What will run out first at this rate, and in how many looks (Infinity = nothing will). */
export function runsOut(c:Colony):{what:Short|null;looks:number}{const d=daily(c);let what:Short|null=null,looks=Infinity;for(const k of ['air','water','nitrogen','food','parts'] as const)if(d[k]<-1e-6){const n=c[k]/-d[k];if(n<looks){looks=n;what=k;}}return{what,looks};}
/** Everything that comes and goes in one look. Current is shared between air and water; plants need nitrogen for their soil. */
export function daily(c:Colony):Record<Short,number>&{fed:number}{
 const W=WORLDS[c.world],n=c.people,working=c.panels*Math.min(1,.25+c.parts/Math.max(1,n+c.homes)),needAir=n*R.use*(1-c.loops.air),needWater=n*R.use*(1-c.loops.water),share=needAir+needWater>0?needAir/W.air/(needAir/W.air+needWater/W.water):.5;
 const soil=Math.min(1,c.nitrogen/Math.max(1,R.hold*(n+4*c.homes))),grown=n*R.grow*c.loops.soil*soil;
 return{air:Math.min(needAir*1.4+.05,working*share*W.air)-needAir,water:Math.min(needWater*1.4+.05,working*(1-share)*W.water)-needWater,nitrogen:working*W.nitrogen-R.leak*(n+4*c.homes)*(1-c.loops.soil),food:grown-n*R.food,parts:(n>=R.makers&&closed(c)?R.wear*(n+4*c.homes)*1.2:0)-R.wear*(n+4*c.homes),fed:grown/Math.max(1,n)};
}
const rnd=(g:Game,c:Colony,k:number)=>{let h=(g.state.seed^Math.imul(c.id*97+k,0x9e3779b1)^Math.imul(Math.floor(g.state.time/R.look),0x85ebca6b))>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;return((h^(h>>>13))>>>0)/4294967296;};
export function live(g:Game,c:Colony){
 if(c.people<1)return;const d=daily(c),n=c.people,before=people(c);
 for(const k of ['air','water','nitrogen','food','parts'] as const)c[k]=Math.max(0,c[k]+d[k]);
 // they learn by living it, faster while parts last and many hands share it
 const pace=R.learn*(.6+Math.min(1,n/40))*(c.parts>1?1:.25)*(1+.5*Math.min(1,c.taught/4));for(const k of ['air','water','soil'] as const)c.loops[k]=Math.min(R.ceiling,c.loops[k]+pace*(k==='soil'?.8:1)*(1.05-c.loops[k])*4*(k==='soil'&&c.nitrogen<1?.1:1));
 // a seal goes where no part is left to mend it
 if(c.parts<1&&rnd(g,c,1)<R.leakChance){c.air*=1-R.airLost;c.nitrogen*=1-R.airLost;write(g,c,`A seal broke at ${c.name} and air was lost. We have no part to mend it`);}
 const bad=(['air','water','food'] as const).filter(k=>c[k]<=0&&d[k]<0);if(bad.length){c.people=Math.max(0,c.people-Math.max(.4,c.people*R.dies*(bad.includes('air')?1:.35)));c.mood=Math.max(0,c.mood-.08);}
 else{c.mood=Math.max(0,Math.min(1,c.mood+.004-R.squeeze*c.asked*4));if(c.food>n&&c.air>n*.5&&c.water>n*.5)c.people+=c.people*R.born*(c.people<c.homes*R.perHome?1:.1);if(c.people>c.homes*R.perHome*.9&&c.parts>14){c.parts-=8;c.homes++;}if(c.parts>20&&c.panels<c.people*.7&&closed(c)){c.parts-=6;c.panels+=1;}}
 if(people(c)<before){if(people(c)<1)write(g,c,`Nobody answers from ${c.name} any more`);else if(bad.length)write(g,c,`${before-people(c)} died at ${c.name}: there is no ${bad.join(' and no ')} left`);}
 else{const r=runsOut(c);if(r.looks<12&&r.what&&!c.mail.length&&!(g.state.future?.voyages??[]).some(v=>v.colony===c.id))write(g,c,`${c.name} is running out of ${r.what==='parts'?'spare parts':r.what}`);}
 if(!c.free&&closed(c)&&c.people>=R.makers){c.free='asked';c.at=g.state.time;write(g,c,`${c.name} breathes its own air, drinks its own water and eats its own bread. They ask to govern themselves`,true);}
}
/** Let them go and stay kin, or say no: they are far away, they need nothing, and they go anyway. */
export function answerFreedom(g:Game,c:Colony,yes:boolean){
 if(c.free!=='asked')return false;c.free=yes?'kin':'broke';c.asked=0;c.mood=yes?1:.4;
 lifeEvent(g,0,yes?`${c.name} governs itself now, and still calls ${c.team===0?'us':nameOf(g,c.team)} home`:`${c.name} stopped answering orders. Nobody can make them`);return true;
}
/** Metal and ore they send home while they are ours; a town that is free and kin sends a little of its own accord, one that broke away nothing. */
function sendHome(g:Game,c:Colony){
 const spare=c.free==='kin'?.25:c.free?0:c.asked;if(spare<=0||c.people<4||c.mood<.2)return;const f=futureState(g.state),n=Math.round(c.people*R.ore*spare*10)/10;if(n<.5)return;
 put(f.voyages,{id:nextId(f),team:c.team,colony:c.id,world:c.world,people:0,goods:{silver:n,uraniumOre:n},at:g.state.time,arrives:g.state.time+WORLDS[c.world].trip*yearSecondsOf(g.state),home:true},FUTURE_CAPS.voyages);
}
const at=new WeakMap<Game,{look:number;year:number}>();
registerTickHook('solar:colonies',g=>{
 const f=g.state.future;if(!f||!f.colonies.length&&!f.voyages.length)return;const now=g.state.time,year=yearSecondsOf(g.state);let k=at.get(g);if(!k||now+year<k.year)at.set(g,k={look:now+R.look,year:now+year*.5});
 for(const v of [...f.voyages]){if(now<v.arrives)continue;f.voyages=f.voyages.filter(x=>x!==v);
  if(v.home){if(g.tribe(v.team)?.alive)for(const[id,n]of Object.entries(v.goods))gain(g,v.team,id,n);continue;}
  const there=f.colonies.find(c=>c.id===v.colony);if(there){unload(there,v.goods);there.mood=Math.min(1,there.mood+.1);write(g,there,`The supplies have come to ${there.name}`);}
  else if(v.people>0){const c=found(g,v.team,v.world,v.people,v.goods,Math.min(6,(g.tribe(v.team).productionPractice as Record<string,{batches:number}>|undefined)?.liveSealed?.batches??0));write(g,c,`We have landed on ${WORLDS[c.world].name}. We call it ${c.name}. There is ${WORLDS[c.world].ice}, and nothing to breathe`);}}
 for(const c of f.colonies)while(c.mail.length&&c.mail[0].at<=now){const m=c.mail.shift()!;if(c.team!==0){if(m.ask){const t=rulerOf(g,c.team)?.ruler?.traits;answerFreedom(g,c,(t?.generosity??50)+(t?.honor??50)>=(t?.pride??50)+35);}continue;}
  if(m.ask)fileReport(g,{scope:{kind:'realm'},severity:'decision',cause:`freedom ${c.id}`,text:m.text,jump:g.campOf(0),options:[{id:choiceId('world',0,`yes-${c.id}`),label:'Let them go and stay kin'},{id:choiceId('world',0,`no-${c.id}`),label:'Refuse'}]});
  else{fileReport(g,{scope:{kind:'realm'},severity:'notice',cause:`colony ${c.id}`,text:m.text,jump:g.campOf(0)});lifeEvent(g,0,m.text);}}
 if(now>=k.look){k.look=now+R.look;for(const c of f.colonies)live(g,c);f.colonies=f.colonies.filter(c=>c.people>=1||c.mail.length>0);}
 if(now>=k.year){k.year=now+year*.5;for(const c of f.colonies)sendHome(g,c);}
});
/** Kin on other worlds are remembered by those who sent them, and by the rest. */
export const worldsPrestige=(g:Game,team:number)=>coloniesOf(g,team).reduce((n,c)=>n+(c.free==='broke'?8:20)+Math.min(20,Math.floor(c.people/4)),0);
