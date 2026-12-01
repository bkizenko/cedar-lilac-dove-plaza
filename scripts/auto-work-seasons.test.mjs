// New villages start with Auto work OFF (unbuilt-origin / auto-work-live assert that); this test switches it on explicitly. Through autumn and winter with no player input, idle adults always
// show a stated reason, winter does not leave most hands idle, and ripe fields get harvesters in autumn.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {planFieldArea,placeFieldArea} from '../src/game/fieldArea.ts';
import {testAction} from '../src/game/testing.ts';
import {idleWhy} from '../src/ui/idleWhy.ts';
import {measureVillageWorkload} from '../src/game/villageWorkload.ts';

test('new village with Auto work switched on: no unexplained idling through autumn and winter, harvest assigned',{timeout:400000},()=>{
 const realRandom=Math.random;let s=12345;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
 try{
  const g=new Game();g.reset(20261115,undefined,{size:1040,layout:'continents'});g.enterIsland();g.state.paused=false;
  /* this fixture is a legacy generation-1 world; the OFF default for current generations is asserted in unbuilt-origin and auto-work-live */g.setAutoWork(true);assert.equal(g.state.autoWorkEnabled,true);
  assert.ok(!g.state.units.some(u=>u.team===0&&u.order==='hold'),'nobody opens on hold');
  const run=to=>{while(g.state.time<to&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);}};
  run(60);const home=g.campOf(0);for(let x=-200;x<=200;x+=10)for(let z=-200;z<=200;z+=10)g.exploreAt?.(x+home.x,z+home.z,14);
  g.testMode=true;testAction(g,'cultivation');g.tribe(0).seeds=500;let placed=0;
  for(let r=18;r<160&&!placed;r+=6)for(let k=0;k<12&&!placed;k++){const a={x:home.x+Math.cos(k/12*6.283)*r,z:home.z+Math.sin(k/12*6.283)*r};const plan=planFieldArea(g,a,{x:a.x+12,z:a.z+12});if(plan.valid>0)placed+=placeFieldArea(g,plan).length;}
  g.testMode=false;assert.ok(placed>0,'a field was placed');
  const Y=g.state.yearLength||1800;
  let unexplained=[],winterAdultSamples=0,winterIdleSamples=0,autumnFieldWork=0,autumnSamples=0,maxFreeNow=0;
  for(let t=120;t<=Y-10;t+=10){run(t);
   const adults=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.maturesAt&&!u.prisoner&&!u.militia);
   const idle=adults.filter(u=>['idle','hold'].includes(u.order)&&!(u.productionProjectId!==undefined&&!idleWhy(g.state,u)));/* a cook holding at a hearth on a live batch is working (idleWhy: busy) */
   for(const u of idle){const why=idleWhy(g.state,u);if(!why||/^No job open$/.test(why))unexplained.push(`${Math.round(t)}s #${u.id} ${u.order} ${u.workReason||''}`);}
   const phase=Math.floor((g.state.time%Y)/(Y/4));
   if(phase===3){winterAdultSamples+=adults.length;winterIdleSamples+=idle.length;}
   if(phase===2){autumnSamples++;if(adults.some(u=>u.node&&u.node.type==='farm'&&['gather','build'].includes(u.order)))autumnFieldWork++;}
   if(t%100===0)maxFreeNow=Math.max(maxFreeNow,measureVillageWorkload(g,0).freeNow??0);
  }
  assert.deepEqual(g.simulationErrors||[],[]);
  assert.equal(unexplained.length,0,`idle adults without a stated reason: ${unexplained.slice(0,5).join(' | ')}`);
  assert.ok(winterAdultSamples>0);
  assert.ok(winterIdleSamples/winterAdultSamples<=.35,`winter idle share ${(winterIdleSamples/winterAdultSamples).toFixed(2)}`);
  const fields=g.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.crop);
  assert.ok(autumnFieldWork>=1,`autumn: fields got harvesters (${autumnFieldWork}/${autumnSamples} samples)`);
  assert.ok(fields.length>0&&fields.every(b=>!(b.crop.remaining>0)),'every ripe field was harvested before winter ended');
  assert.ok(g.state.units.filter(u=>u.team===0&&u.hp>0).length>=10,'population survives');
 }finally{Math.random=realRandom;}
});
