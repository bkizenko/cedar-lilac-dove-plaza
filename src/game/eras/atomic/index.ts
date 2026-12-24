/** The Atomic Age as linked troubles. A little uranium gives the current of five coal stations, and leaves something nobody can throw away.
 *  Heat:   a reactor must be cooled as long as it runs. When its water, its wire or its walls fail, only engine sets and fuel stand between it and a burst: the new power leans on the old.
 *  Waste:  spent fuel piles up beside it. Past what the pond holds, it leaks. A vault under rock and lead ends that, for as long as somebody keeps the vault.
 *  Bomb:   the works that makes rods makes the heart of a bomb. Who has it cannot be marched on, so two who both have it fight through a third (proxies), and wait for a screen to lie (rockets.ts).
 * Sources and what is a guess: docs/eras/atomic.md. All amounts are game units, not engineering. */
import type {Game} from '../../sim';
import type {Building} from '../../types';
import {registerProductionPracticeHook,registerRecipeIssue,registerTickHook} from '../../extensions';
import {gridOf} from '../../ladder/power';
import {isBurning} from '../../forces/fire';
import {lifeEvent} from '../../communities';
import {yearSecondsOf} from '../../calendarPacing';
import {knownSettlementSite} from '../../barter';
import {societyRelation} from '../../societyRelations';
import {alliesOf} from '../../alliances';
import {unitEraIssue} from '../../methodGates';
import {registerCardNote,registerIllness} from '../hooks';
import {registerChoices} from '../choices';
import {futureState,itemsOf,nameOf,peoples,standing,stock} from '../future';
import {running} from '../grid';
import {inAir,sendPlanes,sortieIssue} from '../flights';
import {poison,wreck,burst} from '../strikes';
import {feared} from './rockets';

export const ATOMIC={/** seconds an uncooled core takes to burst */melt:150,cools:300,water:30,damaged:.6,/** spent fuel one reactor's pond holds */pond:4,leakEvery:120,leakR:24,leakYears:.5,meltR:75,meltYears:3,vaultR:55,vaultYears:6,mineIll:1.35,
 look:5,/** arms one plane carries to a friend */crate:4,proxyEvery:120,cold:.25} as const;
/** Is this running core being cooled? Water in store, current on the wire, walls whole; or, failing one of them, an engine set of its own with fuel. */
export function cooling(g:Game,b:Building):'grid'|'engine'|null{
 const grid=gridOf(g,b.team),ok=(g.tribe(b.team).survival?.waterLiters??0)>=ATOMIC.water&&b.hp>=b.maxHp*ATOMIC.damaged&&!isBurning(g,b.id)&&(grid.demand<=0||grid.share>=.5)&&(b.maintenance?.condition??1)>.3;
 return ok?'grid':stock(g,b.team,'engineSet')>=1&&stock(g,b.team,'motorFuel')>=.5?'engine':null;
}
const at=new WeakMap<Game,{look:number;leak:number}>();
registerTickHook('atomic:cores',g=>{
 if(g.state.ladderG!==1)return;const now=g.state.time;let c=at.get(g);if(!c||now+400<c.leak)at.set(g,c={look:now,leak:now+ATOMIC.leakEvery});if(now<c.look)return;const dt=Math.min(20,now-c.look+ATOMIC.look);c.look=now+ATOMIC.look;
 const year=yearSecondsOf(g.state);
 for(const b of [...g.state.buildings]){if(b.type!=='reactor'||b.hp<=0||!g.finished(b))continue;
  const on=(b.service?.until??0)>now,f=on?futureState(g.state):g.state.future;if(!f)continue;const how=on?cooling(g,b):'grid',was=f.cores[b.id]??0;
  if(how==='engine'){const it=itemsOf(g,b.team);it.motorFuel=Math.max(0,it.motorFuel-dt/60);}
  const next=how?Math.max(0,was-dt/ATOMIC.cools):Math.min(1,was+dt/ATOMIC.melt);if(next>0)f.cores[b.id]=next;else delete f.cores[b.id];
  if(b.team===0&&!how&&was===0)g.banner('A reactor is not being cooled. Give it water, current or an engine set with fuel',8);
  if(next>=1){const{x,z}=b;delete f.cores[b.id];if(b.service)b.service.until=now;wreck(g,b,b.hp+1,'its core melted through');burst(g,x,z,18,160,'a reactor burst beside it');poison(g,x,z,ATOMIC.meltR,ATOMIC.meltYears*year);
   lifeEvent(g,0,b.team===0?'Our reactor melted through. The ground around it is poisoned for years':`A reactor of ${nameOf(g,b.team)} melted through`,x,z);}
 }
 if(now<c.leak)return;c.leak=now+ATOMIC.leakEvery;
 for(const t of peoples(g)){
  const spent=stock(g,t.id,'spentFuel'),homes=standing(g,t.id,'reactor');if(spent<=ATOMIC.pond*Math.max(1,homes.length))continue;
  const by=homes[0]??g.state.buildings.find(b=>b.team===t.id&&b.type==='warehouse'&&b.hp>0)??g.state.buildings.find(b=>b.team===t.id&&b.hp>0);if(!by||(g.state.future?.fallout??[]).some(p=>p.until>now+60&&Math.hypot(p.x-by.x,p.z-by.z)<4))continue;
  poison(g,by.x,by.z,ATOMIC.leakR,ATOMIC.leakYears*year);if(t.id===0)lifeEvent(g,0,'Spent fuel is leaking beside the reactor. It needs a waste vault',by.x,by.z);
 }
 // a vault outlives its keepers, and then nobody mends it
 for(const b of g.state.buildings)if(b.type==='wasteVault'&&b.hp>0&&g.finished(b)&&!g.tribe(b.team)?.alive&&(g.tribe(b.team)?.productionPractice as Record<string,{batches:number}>|undefined)?.sealWaste?.batches&&!(g.state.future?.fallout??[]).some(p=>p.until>now&&Math.hypot(p.x-b.x,p.z-b.z)<4))poison(g,b.x,b.z,ATOMIC.vaultR,ATOMIC.vaultYears*year);
});
registerIllness('atomic:dust',(g,team)=>g.state.ladderG===1&&running(g,team,'uraniumMine').length?ATOMIC.mineIll:1);
registerCardNote('atomic:core',(g,b)=>{
 if(b.type==='reactor'){const heat=g.state.future?.cores[b.id]??0,on=(b.service?.until??0)>g.state.time;return !on?null:heat>0&&!cooling(g,b)?`Not cooled: ${Math.max(0,Math.round((1-heat)*ATOMIC.melt))}s until it bursts`:cooling(g,b)==='engine'?'Cooled by its own engine while fuel lasts':heat>0?'Cooling down':null;}
 if(b.type==='wasteVault')return `${Math.floor(stock(g,b.team,'spentFuel'))} spent fuel waits outside`;return null;
});
registerCardNote('atomic:waste',(g,b)=>{if(b.type!=='reactor')return null;const n=Math.floor(stock(g,b.team,'spentFuel')),room=ATOMIC.pond*Math.max(1,standing(g,b.team,'reactor').length);return n>room*.6?`Spent fuel ${n} of ${room} the pond can hold`:null;});
// a second bundle of rods is not put in while the first still burns
registerRecipeIssue('tendReactor',(g,_t,b)=>(b.service?.until??0)>g.state.time+120?'The rods in it still burn':(g.state.future?.cores[b.id]??0)>.2?'The core is too hot':null);
registerProductionPracticeHook('atomic:first',(g,ev)=>{if(ev.success&&ev.recipe==='buildWarhead'&&(g.tribe(ev.team).productionPractice as Record<string,{batches:number}>|undefined)?.buildWarhead?.batches===1)lifeEvent(g,0,ev.team===0?'We have a weapon that can end a people':`${nameOf(g,ev.team)} has tried a weapon that lit up the sky`);});

/* ---------- a war fought by others ---------- */
/** What can be given that they can use: rifles where they know the drill, blades where they do not. */
export function crateFor(g:Game,from:number,to:number,n:number):Record<string,number>|null{
 if(stock(g,from,'rifle')>=n&&stock(g,from,'gunpowder')>=2*n&&!unitEraIssue(g,'rifleman',to))return{rifle:n,gunpowder:2*n};for(const k of ['steelBlade','ironBlade'])if(stock(g,from,k)>=n)return{[k]:n};return null;
}
/** Peoples at war with this one, or with its friend, that we could arm: near enough, known, and not sworn to our enemy. */
export function proxiesAgainst(g:Game,team:number,rival:number):number[]{
 const camp=new Set([rival,...alliesOf(g,rival)]);return peoples(g).filter(t=>t.id!==team&&!camp.has(t.id)&&!g.isFoe(team,t.id)&&!!knownSettlementSite(g,t.id,team)&&[...camp].some(r=>r!==team&&g.isFoe(t.id,r))).map(t=>t.id);
}
const next=new WeakMap<Game,number>();
registerTickHook('atomic:proxies',g=>{
 if(g.state.ladderG!==1)return;const now=g.state.time,n=next.get(g)??0;if(now<n&&n-now<=ATOMIC.proxyEvery)return;next.set(g,now+ATOMIC.proxyEvery);
 for(const t of peoples(g)){
  if(t.id===0||t.age<8||!feared(g,t.id)||inAir(g,t.id,'bring').length)continue;const base=running(g,t.id,'airfield')[0];if(!base)continue;
  // only against one who cannot be fought: who can answer in kind
  const rival=peoples(g).filter(r=>r.id!==t.id&&feared(g,r.id)&&(g.isFoe(t.id,r.id)||societyRelation(g,t.id,r.id).grievance>ATOMIC.cold)).sort((a,b)=>societyRelation(g,t.id,b.id).grievance-societyRelation(g,t.id,a.id).grievance)[0];if(!rival)continue;
  for(const id of proxiesAgainst(g,t.id,rival.id)){const goods=crateFor(g,t.id,id,ATOMIC.crate),site=knownSettlementSite(g,id,t.id);if(goods&&site&&!sortieIssue(g,base,'bring',site,1)&&sendPlanes(g,base,'bring',id,site,1,goods))break;}
 }
});
registerChoices('arms',{
 list:(g,b)=>b.type!=='airfield'?[]:peoples(g).filter(t=>t.id!==0&&!g.isFoe(0,t.id)&&peoples(g).some(r=>r.id!==0&&r.id!==t.id&&g.isFoe(t.id,r.id))).slice(0,4).flatMap(t=>{const site=knownSettlementSite(g,t.id,0);if(!site)return [];const foe=peoples(g).find(r=>r.id!==0&&r.id!==t.id&&g.isFoe(t.id,r.id))!;
  return[{answer:`send-${t.id}`,label:`Fly arms to ${t.name} against ${foe.name}`,blocked:crateFor(g,0,t.id,ATOMIC.crate)?sortieIssue(g,b,'bring',site,1):`Needs ${ATOMIC.crate} rifles and powder, or blades`}];}),
 run:(g,b,a)=>{const id=Number(a.split('-')[1]),site=knownSettlementSite(g,id,0),goods=crateFor(g,0,id,ATOMIC.crate);return b&&site&&goods&&sendPlanes(g,b,'bring',id,site,1,goods)?{ok:true,reason:`Arms are on their way to ${nameOf(g,id)}. What they do with them later is up to them`}:{ok:false,reason:'The plane could not leave'};}});
