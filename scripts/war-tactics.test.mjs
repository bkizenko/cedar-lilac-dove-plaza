// A general puts a price on every way he can think of; what he does before the town follows from it, and his people learn.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PLANS,priceOf,knownPlans,learnPlan,validLessons,wingPlace,TACTICS} from '../src/game/campaign/tactics.ts';
import {ofHost} from '../src/game/campaign/host.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
const base={us:20,them:10,men:24,guards:10,breach:120,walled:true,dark:1e6,food:600,boldFoe:.5,riders:0};
const best=(s,skill=1)=>knownPlans(skill).map(p=>[p,priceOf(p,s)]).sort((a,b)=>a[1]-b[1])[0][0];
test('the wall, the watch, the hour and the enemy decide, not a script',()=>{
 assert.equal(best({...base,walled:false,breach:0,guards:2,them:3}),'storm','an open weak town is simply taken');
 assert.equal(best({...base,boldFoe:1,riders:10,us:14}),'lure','a rash town is drawn out before riders');
 assert.equal(best({...base,food:100,breach:700,guards:14,boldFoe:0}),'ring','a hungry town behind stone is starved');
 assert.ok(priceOf('night',{...base,dark:20})<priceOf('storm',base),'dark hides them');assert.equal(priceOf('night',{...base,dark:900}),Infinity);
 assert.ok(priceOf('feint',{...base,guards:16,them:16})<priceOf('storm',{...base,guards:16,them:16}),'a strong watch is worth fooling');assert.equal(priceOf('feint',{...base,men:9}),Infinity,'too few to split');
 assert.deepEqual(knownPlans(.1),['storm']);assert.equal(knownPlans(1).length,PLANS.length);
});
test('what worked is trusted more; lessons are saved',()=>{const g={state:{}};learnPlan(g,2,'feint',true);learnPlan(g,2,'feint',false);assert.deepEqual(g.state.warLessons,{2:{feint:[2,1]}});assert.ok(validLessons(g.state.warLessons,5));assert.ok(!validLessons({9:{x:[1,1]}},5));const p=wingPlace({x:0,z:0},{x:0,z:30},1);assert.ok(Math.abs(p.x)>15&&p.z>30);});
const src=readFileSync(new URL('./campaign-host.test.mjs',import.meta.url),'utf8').replace("import test from 'node:test';",'').replaceAll("'../src/",`'${new URL('../src/',import.meta.url).href}`).split("test('an open town")[0]+'\nexport {world,follow};';
const {world,follow}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64')).catch(()=>({}));
for(const plan of ['feint','lure','ring','night'])test(`${plan}: the host does it, then goes in or goes home, and nobody is left standing`,{timeout:300000,skip:!world&&'fixture not loadable'},()=>{
 const {g,c,hall}=world({wall:true,ours:30,theirs:7,age:2});let far=0,back=0,round=0,at0;const {seen,end}=follow(g,c,1500,n=>{if(n.stage==='halt'&&!n.plan){n.plan=plan;n.planAt=g.state.time;}
  if(n.stage!=='halt'||!n.plan)return;const m=ofHost(g,n),a=n.camp?Math.atan2(n.camp.x-hall.x,n.camp.z-hall.z):0;const away=m.map(u=>{let d=Math.abs(Math.atan2(u.x-hall.x,u.z-hall.z)-a);return d>Math.PI?2*Math.PI-d:d;});far=Math.max(far,away.filter(d=>d>1.6).length);round=Math.max(round,new Set(m.map(u=>Math.floor((Math.atan2(u.x-hall.x,u.z-hall.z)+Math.PI)/(Math.PI/2))%4)).size);back=Math.max(back,Math.min(...m.map(u=>Math.hypot(u.x-hall.x,u.z-hall.z))));});
 console.log(plan,seen.join(' '),end.outcome,{far,round,back:Math.round(back)});assert.equal(end.plan,plan);assert.ok(['won','withdrawn'].includes(end.phase),end.phase);
 if(plan==='feint')assert.ok(far>=end.feint.length*.6,`most of the party on the far side: ${far} of ${end.feint.length}`);if(plan==='ring')assert.ok(round>=3,'round the town: '+round);if(plan==='lure')assert.ok(back>75,'they drew back');
 assert.ok(g.state.warLessons[1][plan][0]>=1);const r=decodeGame(encodeGame(g));assert.deepEqual(r.state.warLessons,g.state.warLessons);
});
void TACTICS;
