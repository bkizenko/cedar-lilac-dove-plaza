/** The Information Age as linked troubles. Copying costs nothing, so every craft crosses the cable by itself, both ways, and nobody can keep one in. So does every lie.
 *  Chips:   what everything needs is the one thing hard to copy. The first batches fail; a people that has made many spoils few. So one place ends up making them for all, on sand
 *           that also makes windows, and whoever holds that place holds a tap.
 *  Machines: computers plan the shops, robots work in them. The goods are cheap and the hands are idle. Share what the machines make, hold them back, or live with the anger.
 *  Lies:    a story about you runs faster than the truth. Answer it, leave it, or tell one back; whoever is caught telling one is trusted less by all.
 *  Heat:    all the coal and oil ever burnt, by anybody, dries everybody's fields. Fed fields are worn as well. Wind, daylight, uranium and living soil are the ways out, each with its price.
 * Sources and what is a guess: docs/eras/information.md. All amounts are game units. */
import type {Game} from '../../sim';
import type {Building} from '../../types';
import {registerFarmYieldModifier,registerProductionPracticeHook,registerTickHook} from '../../extensions';
import {registerPace,serviceOn} from '../../ages/serving';
import {registerInvasionModifier} from '../../invasionModifiers';
import {recordedGrievance,nudgeSocietyRelation,societyRelation} from '../../societyRelations';
import {grantMethodInsight,methodAdjacent,methodRecord,methodsOn,stageWorks,teamTracked} from '../../methods/state';
import {rulerOf} from '../../rulersRuntime';
import {fileReport} from '../../realm/reports';
import {lifeEvent} from '../../communities';
import {fieldTerrain} from '../../fieldTerrain';
import {PRODUCTION_RECIPES} from '../../production';
import {ageHas} from '../../ageBenefits';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../../tradeFood';
import {registerCardNote,registerPeace} from '../hooks';
import {choiceId,registerChoices} from '../choices';
import {FUTURE_CAPS,futureState,gain,itemsOf,nameOf,nextId,peoples,put,standing,stock,type Rumour} from '../future';
import {running} from '../grid';

export const INFO={/** share of a first batch that works, the best ever reached, and the batches it takes to get half way there */first:.12,best:.95,half:9,computers:1.15,/** what one robot adds to every shop, the most they can, and shops' hands each replaces */robot:.05,robotsMost:.5,robotWear:900,
 idle:.7,idleMost:8,share:.6,held:.5,/** food a day shared for each robot */dole:.5,
 look:20,/** belief gained in one look over a cable: the lie, and the truth (about six to one) */lie:.12,truth:.02,radio:.35,mouth:.12,fade:.008,answer:3,signals:1.5,/** ill will a believed story does in one look */spite:.006,caught:.22,lieEvery:240,
 copy:.1,/** half the harm is done when this much was burnt for each people */warm:220,dry:.3,cools:.9993,mend:.2} as const;

/* ---------- chips ---------- */
export const chipYield=(made:number)=>INFO.first+(INFO.best-INFO.first)*made/(made+INFO.half);
registerProductionPracticeHook('information:chips',(g,ev)=>{
 if(!ev.success||ev.recipe!=='drawChips')return;const f=futureState(g.state),n=f.made[ev.team]??0;f.made[ev.team]=n+1;const all=PRODUCTION_RECIPES.drawChips.outputs.microchip??0,spoil=(1-chipYield(n))*(ev.team===0&&ageHas(g.state,8,'econ')?.67:1);gain(g,ev.team,'microchip',-Math.min(stock(g,ev.team,'microchip'),Math.round(all*spoil)));
});
/** The one people whose chip works are far ahead, if there is one. */
export function chipMaster(g:Game):number|undefined{const made=g.state.future?.made??{},top=peoples(g).filter(t=>standing(g,t.id,'chipWorks').length).sort((a,b)=>(made[b.id]??0)-(made[a.id]??0));return top.length&&(made[top[0].id]??0)>=6&&(made[top[0].id]??0)>=2*(made[top[1]?.id]??0)?top[0].id:undefined;}
registerCardNote('information:chips',(g,b)=>b.type==='chipWorks'?`${Math.round(chipYield(g.state.future?.made[b.team]??0)*100)} chips in 100 work`:null);
// a shield and a prize: nobody wants to see the works burn, and somebody will want to own them
registerInvasionModifier((g,from,to)=>{if(g.state.ladderG!==1||g.tribe(from).age<9)return 0;const m=chipMaster(g);if(m!==to||m===from)return 0;return stock(g,from,'microchip')>=4?-.35:g.state.future?.shut.some(s=>s.from===to&&s.to===from)?.4:0;});

/* ---------- machines that work ---------- */
export type RobotRule='share'|'hold';
export const robotRule=(g:Game,team:number):RobotRule|undefined=>g.state.future?.rule?.[team];
export const robotsAtWork=(g:Game,team:number)=>running(g,team,'dataHall').length?Math.floor(stock(g,team,'robot'))*(robotRule(g,team)==='hold'?INFO.held:1):0;
registerPace('information:computers',(g,team)=>g.state.ladderG===1&&serviceOn(g,team,'runMachines')?INFO.computers:1);
registerPace('information:robots',(g,team)=>g.state.ladderG!==1?1:1+Math.min(INFO.robotsMost,INFO.robot*robotsAtWork(g,team)));
registerPeace('information:idle',(g,team)=>{const n=g.state.ladderG===1?robotsAtWork(g,team):0;if(n<2)return null;const anger=Math.min(INFO.idleMost,INFO.idle*n)*(robotRule(g,team)==='share'?1-INFO.share:1);return{calm:-Math.round(anger),why:robotRule(g,team)==='share'?'Robots do the work, and share the gains':'Robots took the work and nobody got the gain'};});

/* ---------- the cable ---------- */
export const onCable=(g:Game,team:number)=>serviceOn(g,team,'tendCable')&&!g.state.future?.cut[team];
/** One craft each way across every pair of joined peoples: read, not taught, so it gets them most of the way and their own hands do the rest. */
export function copyCrafts(g:Game):number{
 if(!methodsOn(g))return 0;const on=peoples(g).filter(t=>onCable(g,t.id)&&teamTracked(g,t.id)).map(t=>t.id);let n=0;
 for(const from of on)for(const to of on){if(from===to)continue;const theirs=g.state.methods!.teams[String(from)]??{};
  const id=Object.keys(theirs).find(id=>{if(!stageWorks(theirs[id].stage))return false;const mine=methodRecord(g,to,id);return!(mine&&(stageWorks(mine.stage)||mine.insight>=.8))&&methodAdjacent(g,to,id);});
  if(id&&grantMethodInsight(g,to,id,INFO.copy,'record',{summary:`Read over the cable from ${g.tribe(from).name}`,sourceTeam:from,sourceName:g.tribe(from).name,method:id})>0)n++;}
 return n;
}
export function setCable(g:Game,team:number,cut:boolean){const f=futureState(g.state);if(cut)f.cut[team]=1;else delete f.cut[team];}

/* ---------- what is said ---------- */
const TALES=['poisons the wells of its neighbours','starves its own children','is about to march on everyone','burns its dead in the bread ovens','sold its friends for oil','hides a sickness'];
export function tell(g:Game,by:number,about:number,lie=true,what?:string):Rumour{const f=futureState(g.state),id=nextId(f);return put(f.rumours,{id,about,by,at:g.state.time,lie,what:what??TALES[(id*7+about)%TALES.length],heard:{}},FUTURE_CAPS.rumours);}
export const believers=(r:Rumour)=>Object.entries(r.heard).filter(([,v])=>v>=.5).map(([k])=>Number(k));
/** How strongly the world believes ill of a people (0 to 1, the most convinced listener). */
export const illFame=(g:Game,about:number,by:number)=>Math.max(0,...(g.state.future?.rumours??[]).filter(r=>r.about===about&&r.lie).map(r=>r.heard[by]??0));
export function spread(g:Game){
 const f=g.state.future;if(!f?.rumours.length)return;const all=peoples(g);
 for(const r of f.rumours){const answered=serviceOn(g,r.about,'checkNews')?INFO.answer:1,quick=r.about===0&&ageHas(g.state,8,'army')?INFO.signals:1;
  for(const t of all){if(t.id===r.about)continue;const had=r.heard[t.id]??0;if(t.id===r.by){r.heard[t.id]=0;continue;}
   const way=onCable(g,t.id)?1:serviceOn(g,t.id,'broadcast')?INFO.radio:INFO.mouth,fresh=Math.max(0,1-(g.state.time-r.at)/900),now=Math.max(0,Math.min(1,had+(1-had)*(r.lie?INFO.lie:INFO.truth)*way*fresh/answered-INFO.fade*answered*quick));r.heard[t.id]=now;
   if(now>.2)nudgeSocietyRelation(g,t.id,r.about,{grievance:INFO.spite*now,trust:-INFO.spite*now});}
  // who said it comes out sooner or later, sooner where somebody checks
  if(r.lie&&!r.out&&g.state.time-r.at>(answered>1?150:600)){r.out=true;nudgeSocietyRelation(g,r.about,r.by,{grievance:INFO.caught,trust:-.3});for(const t of all)if(t.id!==r.by&&t.id!==r.about&&answered>1)nudgeSocietyRelation(g,t.id,r.by,{trust:-.12});
   if(r.about===0||r.by===0)lifeEvent(g,0,r.by===0?`It came out that we lied about ${nameOf(g,r.about)}`:`The lie about us came from ${nameOf(g,r.by)}`);}
  if(r.about===0&&r.lie&&!r.told){const who=believers(r)[0];if(who!==undefined){r.told=true;fileReport(g,{scope:{kind:'realm'},severity:'decision',cause:`rumour ${r.id}`,text:`${nameOf(g,who)} believes that our people ${r.what.replace(/^(\w+?)s /,'$1 ')}. It is a lie`,jump:g.campOf(0),expiresAt:g.state.time+600,options:[{id:choiceId('rumour',0,`answer-${r.id}`),label:'Answer it'},{id:choiceId('rumour',0,`leave-${r.id}`),label:'Leave it'},...(r.out?[{id:choiceId('rumour',0,`back-${r.id}`),label:`Say worse of ${nameOf(g,r.by)}`}]:[])]});}}
 }
 f.rumours=f.rumours.filter(r=>g.state.time-r.at<300||Object.values(r.heard).some(v=>v>.05));
}
registerInvasionModifier((g,from,to)=>g.state.future?.rumours.length?.25*illFame(g,to,from):0);
registerChoices('rumour',{
 list:(g,b)=>b.type!=='newsroom'?[]:[...(g.state.future?.rumours??[]).filter(r=>r.about===0&&r.lie).slice(0,3).map(r=>({answer:`answer-${r.id}`,label:`Answer the lie that our people ${r.what.replace(/^(\w+?)s /,'$1 ')}`,blocked:stock(g,0,'paper')<2?'Needs 2 paper':null})),
  ...peoples(g).filter(t=>t.id!==0&&societyRelation(g,0,t.id).known&&!(g.state.future?.rumours??[]).some(r=>r.by===0&&r.about===t.id)).slice(0,5).map(t=>({answer:`lie-${t.id}`,label:`Spread a lie about ${t.name}`,blocked:running(g,0,'newsroom').length?null:'The newsroom has no current'}))],
 run:(g,_b,a)=>{const[what,id]=a.split('-'),n=Number(id),r=g.state.future?.rumours.find(r=>r.id===n);
  if(what==='lie'){tell(g,0,n);return{ok:true,reason:`They will hear it before the truth has its boots on. If it comes out, ${nameOf(g,n)} will not forget`};}
  if(!r)return{ok:false,reason:'Nobody speaks of it any more'};
  if(what==='answer'){if(stock(g,0,'paper')<2)return{ok:false,reason:'Needs 2 paper'};gain(g,0,'paper',-2);for(const k of Object.keys(r.heard))r.heard[k]*=.45;r.at-=300;return{ok:true,reason:'We told it as it was. Some believe us'};}
  if(what==='back'){tell(g,0,r.by);return{ok:true,reason:'Now they have something to answer'};}return{ok:true,reason:'We leave it to fade'};}});
registerChoices('cable',{list:(g,b)=>b.type!=='cableHouse'?[]:[g.state.future?.cut[0]?{answer:'join',label:'Join the cable again'}:{answer:'cut',label:'Cut the cable: no crafts out, none in, and fewer lies'}],run:(g,_b,a)=>{setCable(g,0,a==='cut');return{ok:true,reason:a==='cut'?'The cable is cut':'We are joined again'};}});
registerChoices('robots',{list:(g,b)=>b.type!=='robotWorks'?[]:([['share','Share what the robots make with everyone'],['hold','Hold the robots back so that hands keep their work'],['free','Let every shop do as it likes']] as const).filter(([k])=>(robotRule(g,0)??'free')!==k).map(([answer,label])=>({answer,label})),
 run:(g,_b,a)=>{setRobotRule(g,0,a==='free'?undefined:a as RobotRule);return{ok:true,reason:a==='share'?'Everyone gets a part. It comes out of the stores':a==='hold'?'Half the robots stand still':'The shops decide'};}});
export function setRobotRule(g:Game,team:number,rule?:RobotRule){const f=futureState(g.state);f.rule??={};if(rule)f.rule[team]=rule;else delete f.rule[team];}
registerCardNote('information:cable',(g,b)=>{if(b.type!=='cableHouse')return null;if(g.state.future?.cut[b.team])return 'The cable is cut';const n=peoples(g).filter(t=>t.id!==b.team&&onCable(g,t.id)).length;return n?`Joined to ${n} ${n===1?'people':'peoples'}`:'Nobody at the other end yet';});

/* ---------- heat and worn land ---------- */
/** How much warmer and drier the world has grown, 0 to 1. The same for everyone, whoever burnt it. */
export const heatOf=(g:Game)=>{const b=g.state.future?.burnt??0;return b<=0?0:b/(b+INFO.warm*Math.max(2,peoples(g).length));};
registerProductionPracticeHook('information:smoke',(g,ev)=>{if(g.state.ladderG!==1)return;const i=(PRODUCTION_RECIPES[ev.recipe]?.inputs??{}) as Record<string,number|undefined>,n=((i.coal??0)+(i.coke??0)+(i.motorFuel??0))/8;if(n>0)futureState(g.state).burnt+=n;});
registerFarmYieldModifier('information:heat',(g,b)=>{const h=heatOf(g);if(h<.05)return 1;const wet=Math.max(0,Math.min(1,fieldTerrain(g,b).droughtWater));return 1-INFO.dry*h*(1-.7*wet)*(serviceOn(g,b.team,'mendFields')?.5:1);});
registerProductionPracticeHook('information:soil',(g,ev)=>{const f=g.state.future;if(!ev.success||ev.recipe!=='mendFields'||!f)return;for(const b of g.state.buildings)if(b.team===ev.team&&b.type==='farm'&&f.worn[b.id]){f.worn[b.id]=Math.max(0,f.worn[b.id]-INFO.mend);if(!f.worn[b.id])delete f.worn[b.id];}});
registerCardNote('information:heat',(g,b:Building)=>b.type==='farm'&&heatOf(g)>.1?`The world has grown hot: about ${Math.round(INFO.dry*heatOf(g)*(1-.7*Math.max(0,Math.min(1,fieldTerrain(g,b).droughtWater)))*100)}% less`:null);

/* ---------- time passing ---------- */
const at=new WeakMap<Game,{look:number;lie:number;day:number}>();
registerTickHook('information:day',g=>{
 if(g.state.ladderG!==1)return;const now=g.state.time;let c=at.get(g);if(!c||now+INFO.lieEvery*2<c.lie)at.set(g,c={look:now+INFO.look,lie:now+INFO.lieEvery,day:now+60});if(now<c.look)return;c.look=now+INFO.look;
 spread(g);if(g.state.future)g.state.future.burnt*=INFO.cools;
 if(now>=c.day){c.day=now+60;copyCrafts(g);
  for(const t of peoples(g)){const n=robotsAtWork(g,t.id);if(!n)continue;
   if(robotRule(g,t.id)==='share'){const lots=planFoodWithdrawal(g,t.id,Math.ceil(n*INFO.dole));if(lots)commitFoodWithdrawal(g,t.id,lots);}
   // a robot is a machine: one part a year, or it stops for good
   const it=itemsOf(g,t.id),wear=n*60/INFO.robotWear;if((it.microchip??0)>=wear)it.microchip-=wear;else it.robot=Math.max(0,(it.robot??0)-wear);}
 }
 if(now<c.lie)return;c.lie=now+INFO.lieEvery;
 for(const t of peoples(g)){if(t.id===0||t.age<9)continue;const tr=rulerOf(g,t.id)?.ruler?.traits;
  if(robotRule(g,t.id)===undefined&&stock(g,t.id,'robot')>=2)setRobotRule(g,t.id,(tr?.generosity??50)>=50?'share':(tr?.tradition??50)>=60?'hold':undefined);
  if(!running(g,t.id,'newsroom').length||(tr?.honor??50)>60||(g.state.future?.rumours??[]).some(r=>r.by===t.id))continue;
  const foe=peoples(g).filter(o=>o.id!==t.id&&recordedGrievance(g,t.id,o.id)>.4).sort((a,b)=>recordedGrievance(g,t.id,b.id)-recordedGrievance(g,t.id,a.id))[0];if(foe)tell(g,t.id,foe.id);}
});
