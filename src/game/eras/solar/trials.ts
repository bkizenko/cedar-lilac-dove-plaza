/** WHAT EACH WORLD DOES TO THOSE WHO LIVE THERE. Every kind has troubles of its own, taken from worlds that are known (docs/eras/solar.md, "Troubles of each world"). A trouble grows by itself, says so before it
 *  hurts, and has ways out that cost real goods or real hours; none is forced on the ruler and none ends the town by a throw of dice. Everything is worked out from the seed, the place and the clock. */
import type {Game} from '../../sim';
import type {GameState,Unit} from '../../types';
import {registerProductionPracticeHook,registerStateSanitizer} from '../../extensions';
import {markFatal} from '../../losses';
import {isDependent} from '../../settlement';
import {buildingHousingPlaces} from '../../buildingFabric';
import {gridOf} from '../../ladder/power';
import {registerCardNote} from '../hooks';
import {registerChoices} from '../choices';
import {itemsOf,standing,stock} from '../future';
import {throughStorm,stormNow,STORMS} from './ground';
import type {WorldKind} from './system';

export type TrialId='rays'|'dust'|'poison'|'heat'|'cold'|'quakes'|'acid'|'weight'|'bones';
export type Hard={/** by person: radiation taken, 1 = sick */dose:Record<string,number>;/** 0 clean to 1 buried */dust:number;/** how far heat, cold, weight or bones have worn the town, 0..1 */worn:number;/** what has been done about it */done:Partial<Record<TrialId,true>>;/** told already */told?:Partial<Record<TrialId|'flare',number>>;/** everyone was called in until then */inside?:number};
type Cost={stone?:number;iron?:number;steel?:number;water?:number};
type Way={label:string;cost:(g:Game)=>Cost;/** it must be done again and again */again?:true};
export const TRIALS:Readonly<Record<TrialId,{name:string;/** said once, when it begins to bite */warn:string;way:Way}>>={
 rays:{name:'Radiation',warn:'Those who work outside are taking too much radiation',way:{label:'Bury the homes under rock',cost:g=>({stone:16+10*standing(g,0,'dome').length})}},
 dust:{name:'Dust on the panels',warn:'Dust lies thick on the panels and dims them',way:{label:'Sweep the panels',cost:()=>({water:20,steel:1}),again:true}},
 poison:{name:'Poison in the soil',warn:'Salts in this soil poison half of what is grown',way:{label:'Wash the soil',cost:()=>({water:120})}},
 heat:{name:'Heat of the day',warn:'The day outside burns those who work in it',way:{label:'Build shade over the paths',cost:g=>({iron:12,steel:2+standing(g,0,'dome').length})}},
 cold:{name:'Bitter cold',warn:'The homes are freezing: they need more current than there is',way:{label:'Line the homes',cost:g=>({stone:14*Math.max(1,standing(g,0,'dome').length),steel:2})}},
 quakes:{name:'Quakes',warn:'The ground here cracks and shakes',way:{label:'Stand the houses on legs',cost:g=>({iron:6+2*g.state.buildings.filter(b=>b.team===0&&b.hp>0).length,steel:3})}},
 acid:{name:'Acid clouds',warn:'Acid eats the metal: spare parts go three times as fast',way:{label:'Coat all metal',cost:()=>({stone:20,steel:4})}},
 weight:{name:'Crushing weight',warn:'Everything is heavy here, and hearts wear out',way:{label:'Lay rails and lifts',cost:()=>({iron:24,steel:4})}},
 bones:{name:'Too little weight',warn:'With so little weight, bones and muscles waste away',way:{label:'Set the sleeping hall spinning',cost:()=>({iron:20,steel:5})}},
};
/** Radiation outside, 1 = the worst known. A thick air stops it; the belts of a giant are deadly. */
export const RAYS:Readonly<Record<WorldKind,number>>={dustMoon:.3,iceMoon:.75,fireMoon:1,redDesert:.18,furnace:.45,greenhouse:0,saltWorld:.15,dwarf:.3,frozenSea:.9,hazeMoon:0,geyserMoon:.3,gasGiant:.25,iceGiant:.1,dawnWorld:.2};
export const OF_KIND:Readonly<Record<WorldKind,readonly TrialId[]>>={
 dustMoon:['rays','dust'],iceMoon:['rays','cold','quakes'],fireMoon:['rays','quakes'],redDesert:['dust','poison','rays'],furnace:['heat','rays'],greenhouse:['acid'],saltWorld:['poison','dust'],
 dwarf:['bones','rays','cold'],frozenSea:['rays','quakes','cold'],hazeMoon:['cold'],geyserMoon:['quakes','bones','cold'],gasGiant:['weight','rays'],iceGiant:['cold','weight'],dawnWorld:['heat','cold','dust'],
};
export const TRIAL={/** dose a second outside at 1 */outside:.0022,/** what the body mends a second indoors */mends:.0007,buried:.3,sick:1,/** a dose at which people keep in of themselves, and at which they go out again */tooMuch:.6,back:.25,/** share of full health lost in a look by the sick */hurts:.03,
 /** a storm on the Sun */flareEvery:1100,flareLasts:70,flareWarn:45,flareSome:.45,flare:9,/** dust in a look, and in a storm */dust:.006,dustStorm:.05,/** daylight that full dust takes */dims:.75,
 /** kW a home needs to stay warm, unlined and lined */warm:.6,lined:.2,wears:.012,heals:.03,/** quakes */quakeEvery:900,quakeSome:.5,breaks:.35,/** seconds of a moon's day for one of ours */longDay:5} as const;
const T=TRIAL,RESTS='Resting from radiation';
const hash=(a:number,b:number,c:number)=>{let h=Math.imul(a^0x51ed270b,0x85ebca6b)^Math.imul(b+0x3c6ef372,0xc2b2ae35)^Math.imul(c+0x27220a95,0x27d4eb2f);h=Math.imul(h^(h>>>15),0x2c1b3c6d);h=Math.imul(h^(h>>>13),0x297a2d39);return((h^(h>>>16))>>>0)/4294967296;};
type Where=Pick<GameState,'away'|'seed'|'time'>;
export const hardOf=(s:Pick<GameState,'away'>):Hard=>s.away!.hard??={dose:{},dust:0,worn:0,done:{}};
export const trialsOf=(s:Pick<GameState,'away'>):readonly TrialId[]=>s.away?.kind?OF_KIND[s.away.kind]??[]:[];
const has=(s:Pick<GameState,'away'>,t:TrialId)=>trialsOf(s).includes(t),done=(s:Pick<GameState,'away'>,t:TrialId)=>!!s.away?.hard?.done[t];
/** Seconds until a storm on the Sun strikes (negative while it lasts), or null when none is near. No air, no shelter from it. */
export function flareNow(s:Where):number|null{
 if(!s.away?.kind||RAYS[s.away.kind]<.1)return null;const n=Math.floor(s.time/T.flareEvery);if(n<1||hash(s.seed|0,n,31)>T.flareSome)return null;
 const from=n*T.flareEvery+T.flareWarn+hash(s.seed|0,n,32)*(T.flareEvery-T.flareLasts-T.flareWarn),left=from-s.time;return left>T.flareWarn||left<-T.flareLasts?null:left;
}
/** What a panel gives here against home, on a clear noon: daylight falls with the square of the distance. Heat spoils the gain close in. */
export const sunStrength=(s:Pick<GameState,'away'>)=>{const a=s.away?.sky?.a;return a?Math.min(1.8,1/(a*a)):1;};
/** Everything that stands between the Sun and the panels: distance, storm and dust. */
export const sunHere=(s:Where)=>s.away?throughStorm(s)*sunStrength(s)*(1-T.dims*(s.away.hard?.dust??0)):1;
/** The day of a slow moon is long, and so is its night. */
export const dayStretch=(s:Pick<GameState,'away'>)=>s.away?.kind==='dustMoon'?T.longDay:1;
/** Beds under a sealed roof, against people who need one. Whoever has none sleeps outside in a suit. */
export const bedless=(g:Game)=>Math.max(0,g.state.units.filter(u=>u.team===0&&u.hp>0).length-g.state.buildings.reduce((n,b)=>n+(b.team===0&&b.hp>0&&g.finished(b)?buildingHousingPlaces(b):0),0));
/** Out in the open: walking, digging, carrying, building. Whoever works at a bench or rests is under a roof. */
export const outside=(u:Unit)=>u.hp>0&&u.shelterId===undefined&&!((u.order==='hold'||u.order==='idle')&&!/No shelter room/.test(u.workReason??''));
const payable=(g:Game,c:Cost)=>{const t=g.tribe(0);return (t.stone||0)>=(c.stone??0)&&(t.iron||0)>=(c.iron??0)&&stock(g,0,'steel')>=(c.steel??0)&&(t.survival?.waterLiters??0)>=(c.water??0)+((c.water??0)?30:0);};
const words=(c:Cost)=>[c.stone&&`${c.stone} stone`,c.iron&&`${c.iron} iron`,c.steel&&`${c.steel} parts`,c.water&&`${c.water} water`].filter(Boolean).join(', ');
/** What can be done now about this world's troubles. */
export function waysOut(g:Game):{id:TrialId;label:string;blocked:string|null}[]{
 if(!g.state.away)return [];const h=hardOf(g.state);
 return trialsOf(g.state).filter(t=>TRIALS[t].way.again?h.dust>.15:!h.done[t]).map(id=>{const w=TRIALS[id].way,c=w.cost(g);return{id,label:`${w.label} (${words(c)})`,blocked:payable(g,c)?null:`Needs ${words(c)}`};});
}
export function takeWay(g:Game,id:TrialId):{ok:boolean;reason:string}{
 const row=waysOut(g).find(w=>w.id===id);if(!row)return{ok:false,reason:'There is no need for that now'};if(row.blocked)return{ok:false,reason:row.blocked};
 const c=TRIALS[id].way.cost(g),t=g.tribe(0),h=hardOf(g.state),it=itemsOf(g,0);t.stone-=c.stone??0;t.iron-=c.iron??0;it.steel=stock(g,0,'steel')-(c.steel??0);if(t.survival&&c.water)t.survival.waterLiters-=c.water;
 if(TRIALS[id].way.again)h.dust=0;else h.done[id]=true;return{ok:true,reason:TRIALS[id].way.label};
}
const say=(g:Game,h:Hard,id:TrialId|'flare',text:string,again=600)=>{const l=h.told??={};if(g.state.time-(l[id]??-1e9)<again)return;l[id]=g.state.time;g.banner(text,7);};
function hurt(g:Game,u:Unit,share:number){u.hp-=u.maxHp*share;if(u.hp<=0){u.hp=0;markFatal(u,'other');}}
/** One look at the town, `dt` seconds after the last (called from world.ts). */
export function trialsLook(g:Game,dt:number){
 const s=g.state,a=s.away;if(!a?.kind)return;const h=hardOf(s),list=trialsOf(s),mine=s.units.filter(u=>u.team===0&&u.hp>0),said=(t:TrialId)=>say(g,h,t,TRIALS[t].warn,1500);
 // --- radiation, and storms on the Sun
 const rays=RAYS[a.kind],flare=flareNow(s);if(flare!==null&&flare>0)say(g,h,'flare','A storm on the Sun is coming. Call everyone inside',300);
 if(h.inside!==undefined&&s.time>h.inside)delete h.inside;
 if(rays>0){const ids=new Set<string>();for(const u of mine){const k=String(u.id),out=outside(u);ids.add(k);let d=h.dose[k]??0;
   if(out)d+=dt*T.outside*rays*(flare!==null&&flare<=0?T.flare:1);else d-=dt*T.mends*(h.done.rays?1.6:1);if(!out&&!h.done.rays)d+=dt*T.outside*rays*T.buried;
   d=Math.max(0,Math.min(2,d));if(d>0)h.dose[k]=Math.round(d*1e4)/1e4;else delete h.dose[k];if(d>=T.sick)hurt(g,u,T.hurts*(d-T.sick+.3));}
  // Nobody goes on walking about in it: whoever has had too much rests under a roof until the body has mended.
  for(const u of mine){const d=h.dose[String(u.id)]??0,in_=u.order==='hold'&&u.workReason===RESTS;if(in_&&d<T.back){u.order='idle';u.workReason='';}else if(!in_&&d>T.tooMuch&&outside(u)&&!u.carry&&u.productionProjectId===undefined&&!u.selected){g.interruptMission(u);u.order='hold';u.node=null;u.workReason=RESTS;g.invalidateRoute(u);}}
  for(const k of Object.keys(h.dose))if(!ids.has(k))delete h.dose[k];if(list.includes('rays')&&Object.values(h.dose).filter(d=>d>.6).length>=Math.max(1,mine.length/5))said('rays');}
 // --- dust
 if(list.includes('dust')){h.dust=Math.min(1,h.dust+(STORMS[a.kind]&&stormNow(s)>.3?T.dustStorm:T.dust)*dt/20);if(h.dust>.45)said('dust');}
 // --- heat, cold, weight, bones: they wear the town down until something is done, and it mends after
 const by:TrialId[]=[];if(list.includes('heat')&&!h.done.heat&&!g.isNight()&&mine.some(outside))by.push('heat');
 if(list.includes('cold')){const grid=gridOf(g,0),need=standing(g,0,'dome').length*(h.done.cold?T.lined:T.warm);if(grid.supply-grid.demand<need)by.push('cold');}
 if(list.includes('weight')&&!h.done.weight)by.push('weight');if(list.includes('bones')&&!h.done.bones)by.push('bones');
 h.worn=Math.max(0,Math.min(1,h.worn+(by.length?T.wears*by.reduce((n,t)=>n+(t==='weight'||t==='bones'?.25:1),0):-T.heals)*dt/20));
 if(h.worn>.35)for(const t of by)said(t);if(h.worn>.7)for(const u of mine)if(by.includes('heat')&&by.length===1?outside(u):true)hurt(g,u,.02*(h.worn-.5));
 // --- acid
 if(list.includes('acid')&&!h.done.acid){const it=itemsOf(g,0);it.steel=Math.max(0,(it.steel??0)-dt/20*.012*(mine.length+4*standing(g,0,'dome').length));said('acid');}
 // --- quakes
 if(list.includes('quakes')){const n=Math.floor(s.time/T.quakeEvery),before=Math.floor((s.time-dt)/T.quakeEvery);if(n>before&&n>0&&hash(s.seed|0,n,41)<T.quakeSome){
   const own=s.buildings.filter(b=>b.team===0&&b.hp>0&&b.type!=='townhall'&&g.finished(b)),hit=own[Math.floor(hash(s.seed|0,n,42)*own.length)],share=T.breaks*(h.done.quakes?.25:1);
   if(hit){hit.hp=Math.max(1,hit.hp-hit.maxHp*share);if(hit.type==='dome'&&!h.done.quakes)a.town.air*=.85;g.banner(h.done.quakes?'The ground shook. The houses swayed and held':`The ground cracked under the ${hit.type==='dome'?'homes':'works'}. It needs mending`,6);}}}
 if(h.inside!==undefined)keepIn(g);
 // Under Auto the people see to what ails them as soon as they can spare the goods, the worst first.
 if(s.autoWorkEnabled){if(flare!==null&&flare>0&&h.inside===undefined)callIn(g);const homes=bedless(g)>0,spare=(id:TrialId)=>{const c=TRIALS[id].way.cost(g),t=g.tribe(0);return !homes||(t.stone||0)-(c.stone??0)>=30&&(t.iron||0)-(c.iron??0)>=10;};const next=waysOut(g).find(w=>!w.blocked&&spare(w.id)&&(!TRIALS[w.id].way.again||h.dust>.35));if(next){takeWay(g,next.id);g.banner(TRIALS[next.id].way.label,4);}}
}
/** Everyone who has no bench under a roof waits indoors. */
function keepIn(g:Game){for(const u of g.state.units)if(u.team===0&&u.hp>0&&outside(u)&&!isDependent(g,u)&&u.productionProjectId===undefined&&!u.carry){g.interruptMission(u);u.order='hold';u.node=null;u.workReason='Keeping in from the storm on the Sun';g.invalidateRoute(u);}}
export const callIn=(g:Game)=>{const h=hardOf(g.state);h.inside=g.state.time+T.flareWarn+T.flareLasts+20;keepIn(g);};
/** Words for the hall's card: what ails this place and how far it has gone. */
export function trialLine(g:Game):string|null{
 const s=g.state;if(!s.away?.kind)return null;const h=hardOf(s),worst=Math.max(0,...Object.values(h.dose)),out:string[]=[];
 for(const t of trialsOf(s)){const n=TRIALS[t].name;if(t==='dust'){if(h.dust>.15)out.push(`${n}: ${Math.round(h.dust*T.dims*100)}% less current`);}else if(t==='rays'){if(worst>.3)out.push(`${n}: the worst has ${Math.round(Math.min(1.5,worst)*100)}% of a sick dose`);}else if(!h.done[t])out.push(n);}
 const k=sunStrength(s);if(bedless(g)>0)out.unshift(`${bedless(g)} sleep outside: build a dome`);if(k<.6)out.push(`Daylight is ${k<.1?'almost nothing':`${Math.round(k*100)}% of home`}: a reactor must carry the town`);if(dayStretch(s)>1)out.push('Nights here are long: keep batteries or a reactor');return out.join(' · ')||null;
}
registerCardNote('away:trials',(g,b)=>b.team===0&&b.type==='townhall'&&g.state.away?trialLine(g):null);
registerChoices('trials',{list:(g,b)=>b.type==='townhall'&&g.state.away?[...(flareNow(g.state)!==null&&g.state.away.hard?.inside===undefined?[{answer:'inside',label:'Call everyone inside'}]:[]),...waysOut(g).map(w=>({answer:w.id,label:w.label,blocked:w.blocked}))]:[],
 run:(g,_b,answer)=>{if(!g.state.away)return{ok:false,reason:'Only on another world'};if(answer==='inside'){callIn(g);return{ok:true,reason:'Everyone is called inside'};}return answer in TRIALS?takeWay(g,answer as TrialId):{ok:false,reason:'Not possible'};}});
/** Food grown in unwashed soil: half is thrown away. */
registerProductionPracticeHook('trials:poison',(g,ev)=>{if(ev.recipe!=='growGreens'||!ev.success||ev.team!==0||!g.state.away||!has(g.state,'poison')||done(g.state,'poison'))return;const t=g.tribe(0),n=Math.min(18,t.food||0),l=t.foodLots as Record<string,number>|undefined;if(l){const from=Math.min(n,l.tubers??0);l.tubers=(l.tubers??0)-from;t.food-=from;}say(g,hardOf(g.state),'poison',TRIALS.poison.warn,1500);});
registerStateSanitizer('away:trials',s=>{
 const h=s.away?.hard as Hard|undefined;if(h===undefined)return;const ok=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 if(!h||typeof h!=='object'||!ok(h.dust)||!ok(h.worn)||!h.dose||typeof h.dose!=='object'||!h.done||typeof h.done!=='object'){delete s.away!.hard;return;}
 h.dust=Math.min(1,h.dust);h.worn=Math.min(1,h.worn);for(const[k,v]of Object.entries(h.dose))if(!/^\d+$/.test(k)||!ok(v))delete h.dose[k];for(const k of Object.keys(h.done))if(!(k in TRIALS))delete (h.done as Record<string,unknown>)[k];if(h.inside!==undefined&&!ok(h.inside))delete h.inside;
});
