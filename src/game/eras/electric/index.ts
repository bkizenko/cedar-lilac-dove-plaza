/** The Electric Age as linked troubles. Current must be made the moment it is used, and one wire feeds the pumps, the cold store and the works.
 *  Oil:   a few seeps, in few hands. It moves tanks, planes and every engine that must run when the grid fails. Whoever holds it can shut the tap, and a people whose tanks are
 *         running dry looks at who else has a seep. Fuel can be made from coal: dear, slow, and free of anybody's tap.
 *  Bread: the nitrogen works makes fertiliser out of air, so tired fields give half as much again. The same works, coal and current make powder. Fed fields wear out, and
 *         what runs off them fouls the water. Sludge from the sewage works gives some of it back.
 *  Dark:  pumps, cold stores and radios stop with the current. Engine sets keep the most needed going while fuel lasts.
 *  War:   planes carry it home: one blow on a power station, a switch house or a store of shells does more than an army at the wall.
 * Sources and what is a guess: docs/eras/electric.md. All amounts are game units. */
import {rememberSettlement,witnessOf} from '../../settlementKnowledge';
import {heardOf} from '../../societyRelations';
import type {Game} from '../../sim';
import type {Building} from '../../types';
import {registerCropYearHook,registerFarmWorkHook,registerFarmYieldModifier,registerProductionPracticeHook,registerRecipeIssue,registerStorageLossModifier,registerTickHook} from '../../extensions';
import {serviceOn,serviceSites} from '../../ages/serving';
import {registerInvasionModifier} from '../../invasionModifiers';
import {recordedGrievance,nudgeSocietyRelation,societyRelation} from '../../societyRelations';
import {alliesOf} from '../../alliances';
import {activeCampaign} from '../../rivalInvasion';
import {lifeEvent} from '../../communities';
import {UNITS} from '../../constants';
import {drawGround} from '../../ladder/ground';
import {FUTURE_SEAMS,SEAM_METRES} from '../ages';
import {registerCardNote,registerFame,registerIllness,registerPeace} from '../hooks';
import {registerChoices} from '../choices';
import {FUTURE_CAPS,futureState,itemsOf,nameOf,peoples,pay,standing,stock} from '../future';
import {lit,running} from '../grid';
import {futureReserve} from '../goods';
import {holdsTap,isShut,otherTaps,setTap,TAP_GOODS} from './tap';

export const ELECTRIC={/** fertiliser one field takes, by its size in ordinary fields */feed:2,fieldArea:144,fed:.5,/** what a fed year takes out of the soil, what a rest gives back, and how much worn soil costs at worst */wears:.09,rests:.05,worst:.5,runoff:.35,
 pumpLitres:3,pumpRoom:900,pumpIll:.67,sewageIll:.5,cold:.2,thaw:1.6,radioCalm:3,foreign:2,golfCalm:2,
 look:5,/** motor fuel a tank burns in a hundred seconds on the move */tankFuel:1,stalled:.12,
 tapEvery:90,tapGrudge:.45,tapOpen:.22,tapHurt:.2,/** how much a dry tank makes war on the one who holds the oil worth it */thirst:.6,elsewhere:.3} as const;

/* ---------- what lies in the ground ---------- */
/** The best worked place of the seam this building stands on. */
export const seamAt=(g:Game,b:Building)=>{const kind=FUTURE_SEAMS[b.type];return kind&&(g.state.lodes??[]).filter(n=>n.kind===kind&&n.amount>0&&Math.hypot(n.x-b.x,n.z-b.z)<=SEAM_METRES+2).sort((a,c)=>c.amount-a.amount)[0];};
const dry=(what:string)=>(g:Game,_t:number,b:Building)=>seamAt(g,b)?null:`The ${what} here has run dry`;
registerRecipeIssue('pumpOil',dry('seep'));registerRecipeIssue('digUranium',dry('vein'));
registerProductionPracticeHook('electric:seams',(g,ev)=>{
 if(!ev.success||ev.recipe!=='pumpOil'&&ev.recipe!=='digUranium')return;const b=g.state.buildings.find(b=>b.id===ev.project.workplace),n=b&&seamAt(g,b);if(n)n.amount=Math.max(0,n.amount-(ev.recipe==='pumpOil'?12:8));else drawGround(g,ev.team,ev.recipe==='pumpOil'?'oil':'uranium',8);
});
registerCardNote('electric:seam',(g,b)=>{if(!FUTURE_SEAMS[b.type])return null;const n=(g.state.lodes??[]).filter(n=>n.kind===FUTURE_SEAMS[b.type]&&Math.hypot(n.x-b.x,n.z-b.z)<=SEAM_METRES+2).reduce((s,n)=>s+n.amount,0);return n>0?`${Math.floor(n)} still in the ground`:'Nothing left in the ground here';});

/* ---------- bread from air ---------- */
const need=(b:Building)=>Math.max(1,Math.round(ELECTRIC.feed*b.w*b.d/ELECTRIC.fieldArea));
export const isFed=(g:Game,b:Building)=>g.state.future?.fed[b.id]===1;
export const wornOf=(g:Game,b:Building)=>g.state.future?.worn[b.id]??0;
// spread by whoever sows, from the stores, once a year and field
registerFarmWorkHook('electric:feed',(g,u,b,phase,dt,sowing)=>{
 if(g.state.ladderG!==1||!sowing&&phase>1||!(dt>0)||isFed(g,b)||stock(g,u.team,'fertiliser')<need(b))return;const f=futureState(g.state);if(Object.keys(f.fed).length>=FUTURE_CAPS.farms||!pay(g,u.team,{fertiliser:need(b)}))return;f.fed[b.id]=1;
});
registerFarmYieldModifier('electric:feed',(g,b)=>(isFed(g,b)?1+ELECTRIC.fed:1)*(1-ELECTRIC.worst*wornOf(g,b)));
registerCropYearHook('electric:soil',(g,b)=>{
 const f=g.state.future;if(!f||!(b.id in f.fed)&&!(b.id in f.worn))return;const now=f.worn[b.id]??0,next=Math.max(0,Math.min(1,now+(f.fed[b.id]?ELECTRIC.wears:-ELECTRIC.rests)));delete f.fed[b.id];
 if(next>0&&(b.id in f.worn||Object.keys(f.worn).length<FUTURE_CAPS.farms))f.worn[b.id]=next;else delete f.worn[b.id];
});
export function fedShare(g:Game,team:number){let n=0,all=0;for(const b of g.state.buildings)if(b.team===team&&b.type==='farm'&&b.hp>0){all++;if(isFed(g,b))n++;}return all?n/all:0;}
registerIllness('electric:runoff',(g,team)=>g.state.future&&!serviceOn(g,team,'runPumps')?1+ELECTRIC.runoff*fedShare(g,team):1);
registerCardNote('electric:field',(g,b)=>{if(b.type!=='farm'||!g.state.future)return null;const w=wornOf(g,b),out=[isFed(g,b)?`Fed from the nitrogen works: half as much again`:null,w>.1?`Worn soil: ${Math.round(ELECTRIC.worst*w*100)}% less`:null].filter(Boolean);return out.join(' · ')||null;});

/* ---------- a town on one wire ---------- */
registerIllness('electric:pumps',(g,team)=>serviceOn(g,team,'runPumps')?ELECTRIC.pumpIll:1);
registerIllness('electric:sewage',(g,team)=>serviceOn(g,team,'cleanSewage')?ELECTRIC.sewageIll:1);
registerStorageLossModifier('electric:cold',(g,team)=>{
 if(g.state.ladderG!==1)return 1;const all=standing(g,team,'coldStore');if(!all.length)return 1;const on=all.filter(b=>lit(g,b)).length,room=Math.min(1,500*all.length/Math.max(1,g.tribe(team).food));
 return 1+room*((on*ELECTRIC.cold+(all.length-on)*ELECTRIC.thaw)/all.length-1);
});
registerCardNote('electric:cold',(g,b)=>b.type==='coldStore'?(lit(g,b)?'Cold. Food here hardly spoils':'Thawing: no current, food spoils faster than in a common store'):null);
registerPeace('electric:radio',(g,team)=>{
 if(g.state.ladderG!==1)return null;if(serviceOn(g,team,'broadcast'))return{calm:ELECTRIC.radioCalm,why:'A calm voice on the radio'};
 const foe=peoples(g).find(t=>t.id!==team&&g.isFoe(team,t.id)&&serviceOn(g,t.id,'broadcast'));return foe?{calm:-ELECTRIC.foreign,why:`People listen to the radio of ${nameOf(g,foe.id)}`}:null;
});
export const radioOn=(g:Game,team:number)=>serviceOn(g,team,'broadcast');
registerPeace('electric:golf',(g,team)=>serviceOn(g,team,'keepGreens')?{calm:ELECTRIC.golfCalm,why:'The rich have their golf course'}:null);

/* ---------- engines on the move ---------- */
const at=new WeakMap<Game,number>();
registerTickHook('electric:engines',g=>{
 if(g.state.ladderG!==1)return;const now=g.state.time,last=at.get(g)??now;if(!at.has(g)||now<last){at.set(g,now);return;}const dt=now-last;if(dt<ELECTRIC.look)return;at.set(g,now);
 for(const u of g.state.units){if(u.type!=='tank'||u.hp<=0)continue;const full=UNITS.tank.speed,has=stock(g,u.team,'motorFuel')>.2;u.speed=has?full:full*ELECTRIC.stalled;
  if(has&&(u.order==='move'||u.order==='attack'||Math.hypot(u.tx-u.x,u.tz-u.z)>4)){const it=itemsOf(g,u.team),n=ELECTRIC.tankFuel*dt/100;it.motorFuel=Math.max(0,it.motorFuel-n);futureState(g.state).burnt+=n;}}
 for(const t of peoples(g)){const s=t.survival;if(!s||t.age<7)continue;const n=serviceSites(g,t.id,'runPumps').length;if(n&&s.waterLiters<ELECTRIC.pumpRoom*n){const l=ELECTRIC.pumpLitres*n*dt;s.waterLiters+=l;s.waterDeliveredLiters+=l;}}
 wireless(g);
});
const listened=new WeakMap<Game['state'],number>();
/** A people that speaks on the wireless says where it lives: everybody with current in the house learns of its chief town, whoever they are. */
export function wireless(g:Game){
 const now=g.state.time;if(now<(listened.get(g.state)??0))return;listened.set(g.state,now+45);
 for(const a of peoples(g)){if(!radioOn(g,a.id))continue;const hall=g.state.buildings.find(b=>b.team===a.id&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(!hall)continue;
  for(const b of peoples(g)){if(b.id===a.id||b.age<7||!g.state.buildings.some(q=>q.team===b.id&&q.hp>0&&(q.type==='powerStation'||q.type==='radioStation')&&g.finished(q)))continue;const witnessId=witnessOf(g.state,b.id);if(witnessId===undefined)continue;
   rememberSettlement(g.state,{version:1,observer:b.id,owner:a.id,siteId:hall.id,x:hall.x,z:hall.z,observedAt:now,witnessId,active:true});heardOf(g,a.id,b.id);}}
}

/* ---------- the tap ---------- */
/** How far short of motor fuel this people is, 0 to 1, and only where it has engines that need it. */
export function thirst(g:Game,team:number):number{
 const want=team===0?6*g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='tank').length+4*stock(g,0,'aeroplane')+4*stock(g,0,'engineSet')+4*stock(g,0,'tractor'):futureReserve(g,team,'motorFuel');
 if(want<=0)return 0;return Math.max(0,Math.min(1,1-(stock(g,team,'motorFuel')+stock(g,team,'crudeOil')*.7)/want));
}
const ownOil=(g:Game,team:number)=>standing(g,team,'oilWell').some(b=>seamAt(g,b));
registerInvasionModifier((g,from,to)=>{
 if(g.state.ladderG!==1||g.tribe(from).age<7||ownOil(g,from))return 0;const dryness=thirst(g,from);if(dryness<.25||!standing(g,to,'oilWell').length&&stock(g,to,'motorFuel')+stock(g,to,'crudeOil')<8)return 0;
 return dryness*(isShut(g,to,from)?ELECTRIC.thirst:otherTaps(g,from)?0:ELECTRIC.elsewhere);
});
export function shutTap(g:Game,seller:number,buyer:number,shut:boolean){
 if(!setTap(g,seller,buyer,shut))return false;
 if(shut){nudgeSocietyRelation(g,buyer,seller,{grievance:ELECTRIC.tapHurt*(otherTaps(g,buyer)?.5:1),trust:-.2});for(const o of g.state.tradeNeeds?.offers??[])if(o.phase==='proposed'&&(o.from===seller&&o.to===buyer&&TAP_GOODS.includes(o.give.kind)||o.from===buyer&&o.to===seller&&TAP_GOODS.includes(o.get.kind)))o.answerAt=Math.min(o.answerAt,g.state.time);}
 else nudgeSocietyRelation(g,buyer,seller,{grievance:-.06,trust:.05});
 if(seller===0||buyer===0)lifeEvent(g,0,shut?`${seller===0?'We sell':`${nameOf(g,seller)} sells`} no more oil, uranium or chips to ${buyer===0?'us':nameOf(g,buyer)}`:`Oil, uranium and chips may pass again between us and ${nameOf(g,seller===0?buyer:seller)}`);
 return true;
}
/** A ruler shuts the tap on whoever it holds a grudge against, or who is marching on a friend; and opens it when that has passed. */
export function reviewTap(g:Game,team:number){
 if(team===0||!holdsTap(g,team))return;
 for(const t of peoples(g)){if(t.id===team||!societyRelation(g,team,t.id).known)continue;const shut=isShut(g,team,t.id),grudge=recordedGrievance(g,team,t.id),war=activeCampaign(g,t.id),friend=war&&war.target!==team&&(alliesOf(g,team).includes(war.target)||societyRelation(g,team,war.target).trust>.55);
  if(!shut&&(grudge>=ELECTRIC.tapGrudge||friend))shutTap(g,team,t.id,true);else if(shut&&grudge<ELECTRIC.tapOpen&&!friend)shutTap(g,team,t.id,false);}
}
const taps=new WeakMap<Game,number>();
registerTickHook('electric:taps',g=>{
 if(g.state.ladderG!==1||g.state.time<(taps.get(g)??0)&&(taps.get(g)??0)-g.state.time<=ELECTRIC.tapEvery)return;taps.set(g,g.state.time+ELECTRIC.tapEvery);for(const t of peoples(g))if(t.age>=7)reviewTap(g,t.id);
});
registerChoices('tap',{list:(g,b)=>!['oilWell','refinery','uraniumMine','enrichmentWorks','chipWorks'].includes(b.type)?[]:peoples(g).filter(t=>t.id!==0&&societyRelation(g,0,t.id).known).slice(0,6).map(t=>({answer:`${isShut(g,0,t.id)?'open':'shut'}-${t.id}`,label:isShut(g,0,t.id)?`Sell oil, uranium and chips to ${t.name} again`:`Sell no oil, uranium or chips to ${t.name}`})),
 run:(g,_b,a)=>{const[what,id]=a.split('-'),ok=shutTap(g,0,Number(id),what==='shut');return{ok,reason:ok?(what==='shut'?`Nothing of that kind goes to ${nameOf(g,Number(id))} now`:`${nameOf(g,Number(id))} may buy again`):'Nothing changed'};}});
registerFame('electric:civic',(g,team)=>{
 if(g.state.ladderG!==1)return null;const p=(serviceOn(g,team,'keepGreens')?14:0)+(serviceOn(g,team,'lendBooks')?12:0)+(serviceOn(g,team,'watchSky')?12:0);return p?{id:'later:civic',points:p}:null;
});
