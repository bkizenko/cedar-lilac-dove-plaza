/** A town on another world, for every people by the same rules. It starts near the beginning of the game again: a few people, a few loads, and everything that home gave for nothing
 *  must be made or brought. Air, water and nitrogen are what is scarce.
 *  Which worlds there are is made anew for every game (system.ts).
 *  What is used is not lost if it goes round: breath through plants, water through stills, waste through soil. People learn that by living it. The day all three loops close, they need
 *  nobody, and they know it. Until then a broken part is a broken lung.
 * Sources: NASA (Mars radio delay; 98% water recovery; MOXIE), Earth Magazine on Biosphere 2 (docs/eras/solar.md). Amounts are game units. */
import type {Game} from '../../sim';
import type {Building,Unit} from '../../types';
import {registerStateSanitizer,registerTickHook} from '../../extensions';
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
import {liftOff} from '../strikes';
import {KINDS,whereIs,worldOf,type OtherWorld} from './system';
import {OF_KIND,TRIALS,type TrialId} from './trials';

export type World=WorldId;
/** Towns of older saves, from before each game had worlds of its own. */
const PLAIN={moon:{air:.14,water:.12,nitrogen:0},mars:{air:.24,water:.2,nitrogen:.02}} as const;
const worldIn=(g:Game,id:string)=>worldOf(g.state.seed,id);
export const COLONY={look:20,crew:8,firstCrew:4,/** loads one ship carries */load:{airTank:6,food:120,steel:12,solarPanel:4,microchip:2} as Readonly<Record<string,number>>,supply:{airTank:6,food:80,steel:10,microchip:1} as Readonly<Record<string,number>>,
 perHome:8,/** how fast people learn to keep a thing going round, and what living sealed in at home was worth */learn:.0016,taught:.06,ceiling:.99,closed:.96,/** nitrogen each home and each person's soil holds, and what leaks */hold:1,leak:.012,wear:.006,
 /** air and water, and food, one person uses in a look */use:.2,food:.15,/** food a colonist's plants give a look when soil and light are whole */grow:.2,born:.0022,dies:.12,leakChance:.03,airLost:.35,/** spare parts a self-keeping town of this size makes itself */makers:16,
 squeeze:.0018,ore:.12,shipOut:60,waitYears:.4} as const;
const R=COLONY;
const FIRST=['Landing','Camp','Harbour','Foot','Shade','Ridge','Haven','Shore','Morning','Rim'];
export const coloniesOf=(g:Game,team:number)=>(g.state.future?.colonies??[]).filter(c=>c.team===team);
export const closed=(c:Colony)=>Math.min(c.loops.air,c.loops.water,c.loops.soil)>=R.closed;
/** Far worlds want a stepping stone: 'any' a living town on another world, 'near' one beyond our own moons, 'far' one on the way out. */
export function stepIssue(g:Game,team:number,W:OtherWorld):string|null{
 if(!W.after)return null;const live=coloniesOf(g,team).filter(c=>c.people>=1).map(c=>worldOf(g.state.seed,c.world));
 return W.after==='any'?live.length?null:'First a living town on another world':W.after==='near'?live.some(w=>w.of!=='home')?null:'First a living town beyond our own moons':live.some(w=>w.a>2.4||w.of!=='home'&&w.of!=='the Sun')?null:'First a living town far from the Sun';
}
/** The same troubles as on the ground (trials.ts), for towns that are kept by numbers: what each takes until it is dealt with. Dealing with it costs spare parts, and never the last of them. */
export const TOLL={/** share of the current */dust:.35,cold:.2,heat:.15,/** share of the food */poison:.4,/** times the wear */acid:1.2,/** share of the births */rays:.7,weight:.4,bones:.5,/** chance in a look, and what it breaks */quake:.01,breaks:2,air:.2,/** parts it costs, and for each home; parts always kept back; chance in a look that they get to it */cost:4,home:1,keep:8,gets:.12} as const;
export const troublesOf=(c:Colony):readonly TrialId[]=>c.kind?(OF_KIND[c.kind]??[]).filter(t=>!c.beat?.[t]):[];
const takes=(c:Colony,...l:(keyof typeof TOLL&TrialId)[])=>{const now=troublesOf(c);return l.reduce((n,t)=>n*(now.includes(t)?1-TOLL[t]:1),1);};
export const people=(c:Colony)=>Math.floor(c.people);

/* ---------- going ---------- */
const goers=(g:Game,team:number,port:Building,n:number):Unit[]=>g.state.units.filter(u=>u.team===team&&u.hp>u.maxHp*.5&&u.type==='worker'&&!u.militia&&!u.prisoner&&!u.jobLock&&!u.carry&&!u.boat&&u.pregnantUntil===undefined&&!isDependent(g,u)&&!hasTaskCommitment(u)&&!Object.values(u.itemCargo??{}).some(v=>(v??0)>0)).sort((a,b)=>Math.hypot(a.x-port.x,a.z-port.z)-Math.hypot(b.x-port.x,b.z-port.z)||a.id-b.id).slice(0,n);
export const crewSize=(g:Game,team:number)=>R.crew+(team===0&&ageHas(g.state,9,'econ')?R.firstCrew:0);
const goodsOf=(load:Readonly<Record<string,number>>)=>{const{food,...items}=load;return{food,items};};
function short(g:Game,team:number,load:Readonly<Record<string,number>>):string|null{const{food,items}=goodsOf(load);for(const[k,n]of Object.entries(items))if(stock(g,team,k)<n)return `Needs ${n} ${({duskglass:'duskglass from the world of dawn',airTank:'nitrogen tanks',steel:'steel',solarPanel:'solar panels',microchip:'chips',fuelRod:'fuel rods'} as Record<string,string>)[k]??k}`;return(g.tribe(team).food||0)<food+200?`Needs ${food} food to spare`:null;}
export function settleIssue(g:Game,team:number,world:World):string|null{
 if(!running(g,team,'spaceport').length)return 'The spaceport has no current';if(stock(g,team,'starship')<1)return 'Needs a colony ship';if((g.state.future?.voyages??[]).some(v=>v.team===team&&!v.home))return 'A ship is already on its way';
 const W=worldIn(g,world),need=stepIssue(g,team,W);if(need)return need;
 if(coloniesOf(g,team).some(c=>c.world===world&&!c.free))return `We already have people on ${W.name}`;const why=short(g,team,{...R.load,...W.also});if(why)return why;
 const port=running(g,team,'spaceport')[0];return goers(g,team,port,crewSize(g,team)).length<crewSize(g,team)||g.popNow(team)<crewSize(g,team)*4?'Too few people can be spared':null;
}
function loadUp(g:Game,team:number,load:Readonly<Record<string,number>>):boolean{const{food,items}=goodsOf(load),lots=planFoodWithdrawal(g,team,food);return !!lots&&pay(g,team,items)&&!!commitFoodWithdrawal(g,team,lots);}
/** Real people walk aboard and are gone from this world, with real loads out of the stores. */
export function settle(g:Game,team:number,world:World):Voyage|null{
 if(settleIssue(g,team,world))return null;const n=crewSize(g,team),port=running(g,team,'spaceport')[0],crew=goers(g,team,port,n);if(!loadUp(g,team,{...R.load,...worldIn(g,world).also})||!pay(g,team,{starship:1}))return null;
 const gone=new Set(crew.map(u=>u.id));for(const u of crew){g.interruptMission(u);g.invalidateRoute(u);}g.state.units=g.state.units.filter(u=>!gone.has(u.id));liftOff(g,port);
 const f=futureState(g.state),v=put(f.voyages,{id:nextId(f),team,colony:0,world,people:n,goods:{...R.load},at:g.state.time,arrives:g.state.time+worldIn(g,world).trip*yearSecondsOf(g.state)},FUTURE_CAPS.voyages);
 lifeEvent(g,0,team===0?`${n} of us have left for ${whereIs(worldIn(g,world))}`:`${nameOf(g,team)} has sent people to ${whereIs(worldIn(g,world))}`,port.x,port.z);if(team===0)g.banner(`${n} of us have left for ${whereIs(worldIn(g,world))}`,7);return v;
}
/** A rocket with goods for those who are there. No people, no colony ship. */
export function supplyIssue(g:Game,team:number,c:Colony):string|null{if(!running(g,team,'spaceport').length)return 'The spaceport has no current';if(stock(g,team,'rocket')<1||stock(g,team,'motorFuel')<4)return 'Needs a rocket and 4 motor fuel';if((g.state.future?.voyages??[]).some(v=>v.colony===c.id&&!v.home))return 'Supplies are on their way';return short(g,team,R.supply);}
export function supply(g:Game,team:number,c:Colony):Voyage|null{
 if(supplyIssue(g,team,c)||!loadUp(g,team,R.supply)||!pay(g,team,{rocket:1,motorFuel:4}))return null;liftOff(g,running(g,team,'spaceport')[0],.75);const f=futureState(g.state);
 return put(f.voyages,{id:nextId(f),team,colony:c.id,world:c.world,people:0,goods:{...R.supply},at:g.state.time,arrives:g.state.time+worldIn(g,c.world).trip*yearSecondsOf(g.state)},FUTURE_CAPS.voyages);
}
function unload(c:Colony,goods:Readonly<Record<string,number>>){c.nitrogen+=(goods.airTank??0)*4;c.food+=goods.food??0;c.parts+=(goods.steel??0)+(goods.microchip??0)*4;c.panels+=goods.solarPanel??0;}
export function found(g:Game,team:number,world:World,people:number,goods:Readonly<Record<string,number>>,taught:number):Colony{
 const f=futureState(g.state),n=f.colonies.filter(c=>c.world===world).length,W=worldIn(g,world),start=Math.min(.35,R.taught*taught),c:Colony={id:nextId(f),kind:W.kind,beat:{},team,world,name:`${W.name} ${FIRST[((g.state.seed>>>0)+n*3+world.length+W.name.charCodeAt(1))%FIRST.length]}`,ways:{air:W.air,water:W.water,nitrogen:W.nitrogen},people,air:people*4,water:people*4,nitrogen:0,food:0,parts:0,panels:0,homes:1,loops:{air:.2+start,water:.35+start,soil:.05+start},mood:.7,at:g.state.time,taught,asked:0,mail:[]};
 unload(c,goods);return put(f.colonies,c,FUTURE_CAPS.colonies);
}

/* ---------- the stars ---------- */
/** The last thing a people can do: send a town, not a crew. Nobody aboard will arrive; their children's children will. Only those who have learned to live from nothing on several worlds can build it. */
/** Duskglass by numbers: people it takes, hands at most, a hand's yield in a look, one shipload, and the most a town keeps. */
export const GLASS={crew:6,hands:24,each:.004,load:4,most:60} as const;
export const STARS={worlds:4,closed:2,crew:24,spare:3,load:{fuelRod:12,airTank:12,microchip:24,steel:40,duskglass:12,food:200} as Readonly<Record<string,number>>,ships:4,names:['Long Dawn','Seed of Home','Far Hearth','First Fire']} as const;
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
 const gone=new Set(crew.map(u=>u.id));for(const u of crew){g.interruptMission(u);g.invalidateRoute(u);}g.state.units=g.state.units.filter(u=>!gone.has(u.id));liftOff(g,port,1.4);
 const f=futureState(g.state),name=STARS.names[((g.state.seed>>>0)+team)%STARS.names.length];(f.stars??=[]).push({team,at:g.state.time,people:crew.length,name});
 const text=team===0?`The ${name} has left for another star with ${crew.length} of us. Their children's children will arrive`:`${nameOf(g,team)} has sent the ${name} to another star`;lifeEvent(g,0,text,port.x,port.z);g.banner(text,9);return true;
}

/* ---------- living there ---------- */
/** Say something home. It is old by the time it is heard. */
function write(g:Game,c:Colony,text:string,ask?:true){c.mail.push({at:g.state.time+worldIn(g,c.world).word,text,...(ask?{ask}:{})});if(c.mail.length>12)c.mail.shift();}
export type Short='air'|'water'|'nitrogen'|'food'|'parts';
/** What will run out first at this rate, and in how many looks (Infinity = nothing will). */
export function runsOut(c:Colony):{what:Short|null;looks:number}{const d=daily(c);let what:Short|null=null,looks=Infinity;for(const k of ['air','water','nitrogen','food','parts'] as const)if(d[k]<-1e-6){const n=c[k]/-d[k];if(n<looks){looks=n;what=k;}}return{what,looks};}
/** Everything that comes and goes in one look. Current is shared between air and water; plants need nitrogen for their soil. */
export function daily(c:Colony):Record<Short,number>&{fed:number}{
 const W=c.ways??PLAIN[c.world==='moon'?'moon':'mars'],n=c.people,acid=troublesOf(c).includes('acid')?1+TOLL.acid:1,working=c.panels*Math.min(1,.25+c.parts/Math.max(1,n+c.homes))*takes(c,'dust','cold','heat'),needAir=n*R.use*(1-c.loops.air),needWater=n*R.use*(1-c.loops.water),share=needAir+needWater>0?needAir/W.air/(needAir/W.air+needWater/W.water):.5;
 const soil=Math.min(1,c.nitrogen/Math.max(1,R.hold*(n+4*c.homes))),grown=n*R.grow*c.loops.soil*soil*takes(c,'poison');
 return{air:Math.min(needAir*1.4+.05,working*share*W.air)-needAir,water:Math.min(needWater*1.4+.05,working*(1-share)*W.water)-needWater,nitrogen:working*W.nitrogen-R.leak*(n+4*c.homes)*(1-c.loops.soil),food:grown-n*R.food,parts:(n>=R.makers&&closed(c)?R.wear*(n+4*c.homes)*1.2:0)-R.wear*(n+4*c.homes)*acid,fed:grown/Math.max(1,n)};
}
const rnd=(g:Game,c:Colony,k:number)=>{let h=(g.state.seed^Math.imul(c.id*97+k,0x9e3779b1)^Math.imul(Math.floor(g.state.time/R.look),0x85ebca6b))>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;return((h^(h>>>13))>>>0)/4294967296;};
export function live(g:Game,c:Colony){
 if(c.people<1)return;const d=daily(c),n=c.people,before=people(c);
 for(const k of ['air','water','nitrogen','food','parts'] as const)c[k]=Math.max(0,c[k]+d[k]);
 // they learn by living it, faster while parts last and many hands share it
 const pace=R.learn*(.6+Math.min(1,n/40))*(c.parts>1?1:.25)*(1+.5*Math.min(1,c.taught/4));for(const k of ['air','water','soil'] as const)c.loops[k]=Math.min(R.ceiling,c.loops[k]+pace*(k==='soil'?.8:1)*(1.05-c.loops[k])*4*(k==='soil'&&c.nitrogen<1?.1:1));
 // the troubles of their world, and what they do about them
 const hard=troublesOf(c);if(hard.includes('quakes')&&rnd(g,c,2)<TOLL.quake){c.parts=Math.max(0,c.parts-TOLL.breaks);c.air*=1-TOLL.air;write(g,c,`The ground shook at ${c.name}, and a wall cracked`);}
 if(hard.length){const cost=TOLL.cost+TOLL.home*c.homes;if(c.parts>cost+TOLL.keep&&rnd(g,c,3)<TOLL.gets){c.parts-=cost;(c.beat??={})[hard[0]]=true;write(g,c,`${c.name}: ${TRIALS[hard[0]].way.label.replace(/^./,x=>x.toLowerCase())}. It is done`);}}
 // the harvest of the dawn, shared among all who are there
 if(c.kind==='dawnWorld'&&c.people>=GLASS.crew)c.glass=Math.min(GLASS.most,(c.glass??0)+Math.min(c.people,GLASS.hands)*GLASS.each/Math.max(1,(g.state.future?.colonies??[]).filter(o=>o.kind==='dawnWorld'&&o.people>=GLASS.crew).length));
 // a seal goes where no part is left to mend it
 if(c.parts<1&&rnd(g,c,1)<R.leakChance){c.air*=1-R.airLost;c.nitrogen*=1-R.airLost;write(g,c,`A seal broke at ${c.name} and air was lost. We have no part to mend it`);}
 const bad=(['air','water','food'] as const).filter(k=>c[k]<=0&&d[k]<0);if(bad.length){c.people=Math.max(0,c.people-Math.max(.4,c.people*R.dies*(bad.includes('air')?1:.35)));c.mood=Math.max(0,c.mood-.08);}
 else{c.mood=Math.max(0,Math.min(1,c.mood+.004-R.squeeze*c.asked*4));if(c.food>n&&c.air>n*.5&&c.water>n*.5)c.people+=c.people*R.born*takes(c,'rays','weight','bones')*(c.people<c.homes*R.perHome?1:.1);if(c.people>c.homes*R.perHome*.9&&c.parts>14){c.parts-=8;c.homes++;}if(c.parts>20&&c.panels<c.people*.7&&closed(c)){c.parts-=6;c.panels+=1;}}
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
 put(f.voyages,{id:nextId(f),team:c.team,colony:c.id,world:c.world,people:0,goods:{silver:n,uraniumOre:n},at:g.state.time,arrives:g.state.time+worldIn(g,c.world).trip*yearSecondsOf(g.state),home:true},FUTURE_CAPS.voyages);
}
/** Duskglass goes home as soon as there is a load of it. A town that broke away keeps its own; one that is free and kin sells half. */
function shipGlass(g:Game,c:Colony){
 const n=Math.floor(c.glass??0);if(n<GLASS.load||c.free==='broke'||(g.state.future?.voyages??[]).some(v=>v.colony===c.id&&v.home&&v.goods.duskglass))return;const f=futureState(g.state);c.glass=(c.glass??0)-n;
 put(f.voyages,{id:nextId(f),team:c.team,colony:c.id,world:c.world,people:0,goods:{duskglass:c.free==='kin'?Math.floor(n/2):n},at:g.state.time,arrives:g.state.time+worldIn(g,c.world).trip*yearSecondsOf(g.state),home:true},FUTURE_CAPS.voyages);write(g,c,`${c.name} sends ${n} duskglass`);
}
const at=new WeakMap<Game,{look:number;year:number}>();
registerTickHook('solar:colonies',g=>{
 const f=g.state.future;if(!f||!f.colonies.length&&!f.voyages.length)return;const now=g.state.time,year=yearSecondsOf(g.state);let k=at.get(g);if(!k||now+year<k.year)at.set(g,k={look:now+R.look,year:now+year*.5});
 for(const v of [...f.voyages]){if(now<v.arrives)continue;f.voyages=f.voyages.filter(x=>x!==v);
  if(v.home){if(g.tribe(v.team)?.alive)for(const[id,n]of Object.entries(v.goods))gain(g,v.team,id,n);continue;}
  const there=f.colonies.find(c=>c.id===v.colony);if(there){unload(there,v.goods);there.mood=Math.min(1,there.mood+.1);write(g,there,`The supplies have come to ${there.name}`);}
  else if(v.people>0){const c=found(g,v.team,v.world,v.people,v.goods,Math.min(6,(g.tribe(v.team).productionPractice as Record<string,{batches:number}>|undefined)?.liveSealed?.batches??0));write(g,c,`We have landed on ${whereIs(worldIn(g,c.world))}: ${KINDS[worldIn(g,c.world).kind].what}. We call it ${c.name}. There is ${worldIn(g,c.world).ice}, and nothing to breathe`);}}
 for(const c of f.colonies)while(c.mail.length&&c.mail[0].at<=now){const m=c.mail.shift()!;if(c.team!==0){if(m.ask){const t=rulerOf(g,c.team)?.ruler?.traits;answerFreedom(g,c,(t?.generosity??50)+(t?.honor??50)>=(t?.pride??50)+35);}continue;}
  if(m.ask)fileReport(g,{scope:{kind:'realm'},severity:'decision',cause:`freedom ${c.id}`,text:m.text,jump:g.campOf(0),options:[{id:choiceId('world',0,`yes-${c.id}`),label:'Let them go and stay kin'},{id:choiceId('world',0,`no-${c.id}`),label:'Refuse'}]});
  else{fileReport(g,{scope:{kind:'realm'},severity:'notice',cause:`colony ${c.id}`,text:m.text,jump:g.campOf(0)});lifeEvent(g,0,m.text);}}
 if(now>=k.look){k.look=now+R.look;for(const c of f.colonies)live(g,c);f.colonies=f.colonies.filter(c=>c.people>=1||c.mail.length>0);}
 for(const c of f.colonies)shipGlass(g,c);
 if(now>=k.year){k.year=now+year*.5;for(const c of f.colonies)sendHome(g,c);}
});
/** Kin on other worlds are remembered by those who sent them, and by the rest. */
export const worldsPrestige=(g:Game,team:number)=>coloniesOf(g,team).reduce((n,c)=>n+(c.free==='broke'?8:20)+Math.min(20,Math.floor(c.people/4)),0);
registerStateSanitizer('solar:beat',s=>{for(const c of [...(s.future?.colonies??[]),...(s.away?.town?[s.away.town]:[])]){if(c.kind!==undefined&&!KINDS[c.kind]){delete c.kind;delete c.beat;}if(c.beat!==undefined){const b=c.beat as unknown;c.beat=b&&typeof b==='object'?Object.fromEntries(Object.keys(b).filter(k=>k in TRIALS).map(k=>[k,true])):{};}}});
