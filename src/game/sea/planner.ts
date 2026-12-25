/** Which part of the harbour is worth building next? One answer for the player's button, for Auto and for every other people.
 * Everything is set in one measure: seconds of people's work saved in a year, against the work and materials the part takes.
 * A harbour nobody trades or fishes from is therefore left alone, and a busy one keeps growing. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {PORT_WORK_SPECS,type PortWork} from '../navalClasses';
import {beginPortWork,navalBuilderAvailable,navalState,portRecord,portWorkIssue,resumePortWork,type NavalOutcome} from '../navalPorts';
import {supplyDrops} from '../campAnchor';
import {loadOf} from '../shipHold';
import {boatClass} from '../boatClasses';
import {yearSecondsOf} from '../calendarPacing';
import {UNITS} from '../constants';
import {autoOn,perPeople} from '../autoScope';
import {lend,settled,spares} from '../autoWorth';
import {berthsOf,docksOf,harbourOf,siteOf,HARBOUR_RULES,type Harbour} from './harbour';
import {wantedShip} from './shipChoice';

export const HARBOUR_PLAN={reviewSeconds:45,/** years of present use in which a part must repay its work */payback:2.5,woodKept:40,stoneKept:12,/** work a unit of each good stands for */wood:2,stone:2.5,cordage:6} as const;
const P=HARBOUR_PLAN,dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export type HarbourUse={/** person-loads over this quay in the last year */loads:number;voyages:number;/** seconds of crew time at sea */seaWork:number;/** seconds to walk to the nearest store and back */walk:number;fishers:number;waiting:number};
export function useOf(g:Game,d:Building):HarbourUse{
 const now=g.state.time,year=yearSecondsOf(g.state),u:HarbourUse={loads:0,voyages:0,seaWork:0,walk:0,fishers:0,waiting:0};
 const mine=new Set((g.state.boats??[]).filter(b=>b.dock===d.id).map(b=>b.id));
 for(const o of g.state.tradeNeeds?.offers??[]){const w=o.water;if(!w||now-o.createdAt>year)continue;
  if(o.phase==='proposed'){if(o.from===d.team&&now>o.answerAt)u.waiting++;continue;}if(o.phase==='declined')continue;
  const here=o.from===d.team&&(mine.has(w.boatId)||dist(w.homeSea,d)<=HARBOUR_RULES.nearMetres)||o.to===d.team&&dist(w.farSea,d)<=HARBOUR_RULES.nearMetres;if(!here)continue;
  const loads=(o.quoted?.giveAmount??0)/loadOf(o.give.kind)+(o.quoted?.getAmount??0)/loadOf(o.get.kind);u.loads+=loads;if(o.from===d.team){const v=(w.voyage??0)+1;u.voyages+=v;u.seaWork+=v*w.seconds*2*3;}}
 const span=Math.max(.25,Math.min(1,now/year));u.loads/=span;u.voyages/=span;u.seaWork/=span;
 const drops=supplyDrops(g,d.team).filter(s=>s.kind==='camp'||s.id!==d.id),near=drops.length?Math.min(...drops.map(s=>dist(s,d))):dist(g.campOf(d.team),d);
 u.walk=2*near*1.25/(UNITS.worker.speed*.85);u.fishers=g.state.units.filter(x=>x.hp>0&&x.team===d.team&&x.node===d&&x.order==='gather').length;return u;
}
export type HarbourStep={work:PortWork;/** seconds of work saved a year */gain:number;cost:number;why:string};
export const workCost=(w:PortWork)=>{const s=PORT_WORK_SPECS[w];return s.wood*P.wood+s.stone*P.stone+s.cordage*P.cordage+s.workSeconds;};
/** Every part that could come next, best return first. */
export function harbourSteps(g:Game,d:Building,h:Harbour=harbourOf(g,d)):HarbourStep[]{
 const u=useOf(g,d),year=yearSecondsOf(g.state),have=portRecord(g,d.id)?.works??{},out:HarbourStep[]=[],perLoad=u.walk/h.handling,add=(work:PortWork,gain:number,why:string)=>out.push({work,gain,cost:workCost(work),why});
 const age=g.tribe(d.team).age??0,ship=wantedShip(g,d.team,d),worthOfShip=ship?u.seaWork*(1-ship.from/ship.loads)+u.loads*2:0,site=siteOf(g,d);
 const deeper=(reach:'jetty'|'deepQuay',extra=0)=>ship&&ship.draft>h.draft+.01&&site.depth[reach]+extra-HARBOUR_RULES.clearance>=ship.draft-.05?worthOfShip:0;
 if(!have.jetty)add('jetty',u.loads*perLoad*(1-1/HARBOUR_RULES.handling.jetty)+Math.max(deeper('jetty'),deeper('deepQuay')*.5)+(h.lying>=h.berths?600:0),'Goods go straight aboard');
 else{
  if(!have.warehouse){const trip=u.walk+70;add('warehouse',u.loads*perLoad*Math.max(0,1-8/Math.max(8,u.walk))+u.fishers*year*.55*u.walk/trip,'Cargo and catch are kept at the water');}
  if(!have.crane&&age>=(PORT_WORK_SPECS.crane.age??0))add('crane',u.loads*(have.warehouse?Math.min(perLoad,8/h.handling):perLoad)*.5+u.loads*1.5,'Ships load twice as fast');
  if(h.lying+u.waiting>=h.berths-1)add('berths',(u.waiting+1)*500,'No place left for another boat');
  if(have.breakwater&&!have.deepQuay&&age>=(PORT_WORK_SPECS.deepQuay.age??0))add('deepQuay',deeper('deepQuay')+u.loads*perLoad*.2,ship?`Deep enough for a ${ship.name.toLowerCase()}`:'Bigger ships can lie alongside');
  if(h.silt>=.15||deeper(have.deepQuay?'deepQuay':'jetty',HARBOUR_RULES.dredged)>0&&!have.dredge)add('dredge',Math.max(deeper(have.deepQuay?'deepQuay':'jetty',HARBOUR_RULES.dredged),h.silt>=.15&&(g.state.boats??[]).some(b=>b.team===d.team&&b.hp>0&&(boatClass(b).draftM??.3)>h.draft)?u.loads*perLoad*1.5+300:0),h.silt>=.15?'Mud is filling the harbour':'Room for deeper ships');
 }
 if(!have.breakwater){const afloat=(g.state.boats??[]).filter(b=>b.team===d.team&&b.hp>0&&b.dock===d.id).reduce((n,b)=>n+boatClass(b).wood*P.wood+boatClass(b).seconds,0);
  add('breakwater',afloat*.35*(1-site.shelter)+(have.jetty&&age>=3?deeper('deepQuay')*.5:0)+(h.lying>=h.berths?500:0),'Shelter from storms and room for more boats');}
 if(!have.slipway&&ship?.slip)add('slipway',worthOfShip,`A ${ship.name.toLowerCase()} can be built here`);
 return out.sort((a,b)=>b.gain/b.cost-a.gain/a.cost||a.cost-b.cost);
}
/** Best next part for somebody who has decided to improve this harbour, even before there is trade to show for it. */
const ORDER:PortWork[]=['jetty','warehouse','breakwater','berths','crane','slipway','deepQuay','dredge'];
export function nextPart(g:Game,d:Building):HarbourStep|null{
 const h=harbourOf(g,d),steps=harbourSteps(g,d,h),useful=steps.find(s=>s.gain*P.payback>s.cost);if(useful)return useful;
 const have=portRecord(g,d.id)?.works??{},age=g.tribe(d.team).age??0,w=ORDER.find(w=>!have[w]&&(PORT_WORK_SPECS[w].age??0)<=age&&PORT_WORK_SPECS[w].requires.every(r=>have[r])&&(w!=='dredge'||h.silt>=.15))??((have.berths?.n??0)<(PORT_WORK_SPECS.berths.repeat??0)&&have.jetty?'berths':undefined);
 return w?steps.find(s=>s.work===w)??{work:w,gain:0,cost:workCost(w),why:PORT_WORK_SPECS[w].note}:null;
}
const hands=(g:Game,d:Building)=>g.state.units.filter(u=>navalBuilderAvailable(g,u,d.team)&&u.type==='worker'&&!u.militia).sort((a,b)=>Number(a.job==='food')-Number(b.job==='food')||dist(a,d)-dist(b,d)||a.id-b.id);
/** One button: whatever is half done goes on, else the best next part is begun; if it cannot be, one plain reason. */
export function improveHarbour(g:Game,dockId:number,team=0,want?:PortWork):NavalOutcome{
 const d=docksOf(g,team).find(d=>d.id===dockId);if(!d)return{accepted:false,reason:'Finish the dock first'};
 const going=navalState(g)?.projects.find(p=>p.dockId===dockId);if(going?.phase==='building')return{accepted:false,reason:`${PORT_WORK_SPECS[going.work].name} is being built`};
 const u:Unit|undefined=hands(g,d)[0];if(!u)return{accepted:false,reason:'Nobody is free to build it'};
 if(going)return resumePortWork(g,going.id,u.id,team);
 const work=want??nextPart(g,d)?.work;if(!work)return{accepted:false,reason:'Nothing more can be built here yet'};
 return beginPortWork(g,dockId,work,u.id,team);
}
const clock=perPeople();
export function planHarbours(g:Game){
 for(const t of g.state.tribes){if(t.id===3||!t.alive||!autoOn(g,t.id))continue;if(!clock.due(g.state,t.id,P.reviewSeconds))continue;
  const docks=docksOf(g,t.id);if(!docks.length)continue;const projects=navalState(g)?.projects??[];
  const half=projects.find(p=>p.team===t.id&&p.phase==='paused'&&docks.some(d=>d.id===p.dockId));
  if(half){if(spares(g,t.id,1,60)&&improveHarbour(g,half.dockId,t.id).accepted)lend(g,t.id,1);continue;}
  if(projects.some(p=>p.team===t.id))continue;if(!settled(g,t.id,300)||!spares(g,t.id,1,120))continue;
  let best:{d:Building;s:HarbourStep}|undefined;
  for(const d of docks)for(const s of harbourSteps(g,d)){if(s.gain*P.payback<=s.cost)break;const c=PORT_WORK_SPECS[s.work];if(t.wood-c.wood<P.woodKept||t.stone-c.stone<P.stoneKept||(t.items?.cordage??0)<c.cordage)continue;if(!best||s.gain/s.cost>best.s.gain/best.s.cost)best={d,s};break;}
  if(best){const u=hands(g,best.d)[0];if(u&&!portWorkIssue(g,best.d.id,best.s.work,u.id,t.id)&&beginPortWork(g,best.d.id,best.s.work,u.id,t.id).accepted)lend(g,t.id,1);}
 }
}
export const harbourBerthsFree=(g:Game,team:number)=>docksOf(g,team).reduce((n,d)=>n+berthsOf(g,d),0)-(g.state.boats??[]).filter(b=>b.team===team&&b.hp>0).length;
