import type {Game} from '../sim';
import type {Unit} from '../types';
import type {FormationGroup} from '../combatDoctrine';
import {commanderOf} from '../commanders';
import {isRouted} from '../battleState';
import {eachNear} from '../strike';
import {keeps} from '../heldRanks';
import {byHand} from '../fighterHands';
import {dauntless,breakAndRun,fighter,holdsTheField,nerveOf} from '../battle';

/** A company gives way in steps, and as one body: steady, wavering (it will not charge), giving ground with its face to the enemy, running.
 * It is lost long before it is half dead. The same for every people. Read afresh after a load: nothing here is saved.
 * Sources for the shares and the steps: docs/TACTICS.md. */
export const BREAK={/** fewer than this are only some people */least:8,/** share struck down at which raw people give way, and what practice adds */raw:.1,tried:.13,/** once broken they break sooner the next time */again:.7,
 wavers:.55,yields:.8,/** how much must mend before they take heart again */mend:.12,/** weight of those who run, of low spirits, of a dead leader, and of one who is near */ran:.7,low:.5,headless:.25,led:.1,/** a company breaking beside them, for so long, this near */beside:.22,besideSeconds:15,besideMeters:26,
 /** giving ground this long without taking heart ends in flight */yieldSeconds:9,/** a quiet spell this long and the losses are borne */quietSeconds:40} as const;
export type Stage='steady'|'wavering'|'yielding'|'running';
type Cohort={units:Unit[];start:number;stage:Stage;since:number;strain:number;led:boolean;headlessAt:number;shaken:number;hotAt:number;broken:number};
const cohorts=new WeakMap<Unit,Cohort>();
const gone=(u:Unit)=>u.hp<=0||!!u.prisoner||!!u.rout&&u.hp<u.maxHp*.35;
/** How the company of this one stands. */
export const stageOf=(u:Unit):Stage=>cohorts.get(u)?.stage??'steady';
export const strainOf=(u:Unit)=>cohorts.get(u)?.strain??0;
export function tickBreaking(g:Game){
 const now=g.state.time,by=new Map(g.state.units.map(u=>[u.id,u])),live=new Set<Cohort>();
 for(const gr of (g.state as {formations?:FormationGroup[]}).formations??[]){
  if(gr.team===3||gr.memberIds.length<BREAK.least)continue;const men=gr.memberIds.map(id=>by.get(id)).filter((u):u is Unit=>!!u&&fighter(u)&&u.range<200);
  // The same people under a new order are still the company that has lost so many.
  const free=men.filter(u=>!cohorts.has(u)),count=new Map<Cohort,number>();for(const u of men){const c=cohorts.get(u);if(c)count.set(c,(count.get(c)??0)+1);}
  if(free.length){const old=[...count].sort((a,b)=>b[1]-a[1])[0]?.[0],c:Cohort=old??{units:[],start:0,stage:'steady',since:now,strain:0,led:false,headlessAt:-1e9,shaken:-1e9,hotAt:-1e9,broken:0};c.units.push(...free);c.start+=free.length;for(const u of free)cohorts.set(u,c);count.set(c,1);}
  for(const c of count.keys())live.add(c);
 }
 for(const c of live)judge(g,c,now);
}
function judge(g:Game,c:Cohort,now:number){
 const up=c.units.filter(u=>!gone(u)&&g.state.units.includes(u));if(!up.length)return;
 const firm=up.filter(u=>!isRouted(u)),ran=1-firm.length/up.length;let keep=0,low=0;for(const u of firm){keep+=keeps(u);low+=1-nerveOf(u);if(nerveOf(u)<1)c.hotAt=now;}const n=Math.max(1,firm.length);keep/=n;low/=n;
 // Told to fall back they go in order, and are not judged by going.
 if(firm.filter(u=>u.withdraw?.by==='order').length*2>firm.length){c.stage='steady';c.since=now;return;}
 const led=up.some(u=>commanderOf(g,u.id)?.kind==='army');if(c.led&&!led)c.headlessAt=now;c.led=led;
 if(now-c.hotAt>BREAK.quietSeconds&&!ran){c.units=up;c.start=up.length;c.broken=0;}
 const limit=(BREAK.raw+BREAK.tried*keep)*(c.broken?BREAK.again:1),lost=1-up.length/Math.max(1,c.start);
 c.strain=lost/limit*.75+ran*BREAK.ran+low*BREAK.low+(!led&&now-c.headlessAt<30?BREAK.headless:0)-(led?BREAK.led:0)+(now-c.shaken<BREAK.besideSeconds?BREAK.beside:0);
 // a company fights on until it is truly beaten, on the battle page and in the world alike; longest of all those sent to take a town, and those before their own hall
 const home=!g.fieldOnly&&g.state.buildings.some(b=>b.team===up[0].team&&b.type==='townhall'&&b.hp>0&&Math.hypot(b.x-up[0].x,b.z-up[0].z)<60);
 c.strain*=home||up.filter(u=>u.host!==undefined).length*2>up.length?.3:.55;
 // Whoever plainly has the upper hand does not run from it.
 const some=firm.filter((_,i)=>i%Math.max(1,Math.floor(n/5))===0).slice(0,5),winning=some.length>0&&lost<limit*(g.fieldOnly?1.5:3)&&some.filter(u=>holdsTheField(g,u)).length*2>some.length;
 const was=c.stage,over=(v:number,s:Stage)=>c.strain>=v-(was===s?BREAK.mend:0);let next:Stage='steady';
 if(was==='running'&&ran>.5)next='running';
 else if(!winning&&firm.length&&(over(1,'running')&&was!=='running'||was==='yielding'&&now-c.since>BREAK.yieldSeconds&&c.strain>=BREAK.yields))next='running';
 else if(!winning&&over(BREAK.yields,'yielding'))next='yielding';
 else if(over(BREAK.wavers,'wavering'))next='wavering';
 if(next===was)return;c.stage=next;c.since=now;
 if(next!=='running'||was==='running')return;
 // It breaks as it stood: together. The sight of it shakes those beside them.
 const why=lost/limit>.6?'Too many fell':!led&&now-c.headlessAt<30?'Their leader fell':ran>.3?'Others ran':'The company broke';
 const mid={x:firm.reduce((s,u)=>s+u.x,0)/n,z:firm.reduce((s,u)=>s+u.z,0)/n},seen=new Set<Cohort>();
 eachNear(g,mid.x,mid.z,BREAK.besideMeters,o=>{const k=o.team===firm[0].team?cohorts.get(o):undefined;if(k&&k!==c&&!seen.has(k)){seen.add(k);k.shaken=now;}});
 for(const u of firm)if(!byHand(g,u)&&!dauntless(u)&&(nerveOf(u)<.7||u.id%3===0))breakAndRun(g,u,why); // the shaken go and the firm stand on
 c.broken++;c.units=up;c.start=up.length;
}
