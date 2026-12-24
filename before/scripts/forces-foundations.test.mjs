// F2 foundations and bearing (claude/DESIGN-forces-layer.md section 7, Phase 2): game-level halves of foundation-bearing,
// foundation-settle, foundation-retrofit, foundation-old-site-record. Pure table cells are in slope-tiers.test.mjs. Layer on with forcesVersion 1.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {tickBuildingMaintenance} from '../src/game/buildingMaintenance.ts';
import {bearingBill,retrofitBill,BEARING_RULES} from '../src/game/slopeTiers.ts';
import {withBearing,footprintBearing,setFootingSkip,foundationStress,foundationWearMultiplier,forcesFoundationsTick,retrofitQuote,retrofitIssue,queueFootingRetrofit} from '../src/game/forces/index.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {BUILDINGS} from '../src/game/constants.ts';
const WH=[BUILDINGS.warehouse.w,BUILDINGS.warehouse.d];

function fresh(seed,req={}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
/** A finished workshop by the camp with a given bearing record (the rest of the site record is a plain levelled pad). */
function standing(g,bearing,dx=0){
 const h=g.campOf(0),b=g.makeBld('workshop',h.x+14+dx,h.z+14,0);b.build=1;b.hp=b.maxHp;
 b.site={v:1,tier:'moderate',foundation:'pad',slope:6,fall:.6,extraWork:3,wood:1,stone:2,...(bearing?{bearing}:{})};g.state.buildings.push(b);return b;
}
function age(g,b,seconds){b.maintenance??={version:1,condition:1,graceRemaining:0,wearSeconds:0,totalWear:0,lastRate:0,wearEnabled:true,repairedHp:0,repairWork:0,repairsCompleted:0,materialsPaid:{wood:0,stone:0}};
 b.maintenance.graceRemaining=0;}

test('foundation-bearing (game): the bearing rule reaches the placement assessment only with state.forces; default games unchanged',()=>{
 assert.ok(registeredExtensions().ticks.includes('forces:foundations'));
 const on=fresh(4242,{forcesVersion:1}),off=fresh(4242),h=on.campOf(0);
 let checked=0;
 for(let r=16;r<120&&checked<6;r+=7)for(let i=0;i<8&&checked<6;i++){
  const x=h.x+Math.cos(i*Math.PI/4)*r,z=h.z+Math.sin(i*Math.PI/4)*r;
  for(const type of ['townhall','workshop','hut']){
   const a=off.siteAssessment(type,x,z,8,8),b=on.siteAssessment(type,x,z,8,8);
   assert.equal(a.bearing,undefined,'legacy game: no bearing');
   assert.equal(withBearing(off,a,type,x,z,8,8),a,'identity without state.forces');
   if(!a.ok)continue;checked++;
   assert.ok(b.bearing,'forces game: bearing quoted');assert.equal(b.bearing.c,footprintBearing(on,x,z,8,8));
   if(b.ok&&b.bearing.laid&&!b.bearing.byFoundation&&(b.bearing.need==='footing'||b.bearing.need==='piles')){
    const bill=bearingBill(b.bearing.need,8,8);assert.equal(b.extraStone-a.extraStone,bill.stone);assert.equal(b.extraWood-a.extraWood,bill.wood);
   }
  }
 }
 assert.ok(checked>0,'found buildable sites');
});

test('foundation-bearing (game): placing a building where the ground calls for a footing charges it and stores the bearing record',()=>{
 const g=fresh(4242,{forcesVersion:1}),h=g.campOf(0),t=g.tribe(0);t.wood=9999;t.stone=9999;t.age=Math.max(t.age,3);
 let placed=null;
 for(let r=20;r<160&&!placed;r+=6)for(let i=0;i<12&&!placed;i++){
  const x=h.x+Math.cos(i*Math.PI/6)*r,z=h.z+Math.sin(i*Math.PI/6)*r,sa=g.siteAssessment('warehouse',x,z,...WH);
  if(!sa.ok||!sa.bearing||sa.bearing.need==='none'||sa.bearing.byFoundation)continue;
  const before={w:t.wood,s:t.stone},n=g.state.buildings.length;
  if(!g.placeBuilding('warehouse',x,z))continue;
  const b=g.state.buildings[n];if(!b||!b.site?.bearing)continue;
  placed={b,sa,before};
 }
 if(!placed){console.log('# no soft/wet warehouse site near camp on this seed; placement half skipped');return;}
 const {b,sa}=placed;assert.equal(b.site.bearing.need,sa.bearing.need);assert.equal(b.site.bearing.laid,true);
 assert.ok(b.site.extraWork>=sa.bearing.work-1e-9,'footing labour is in the build need');assert.equal(foundationStress(b),null);
});

test('foundation-settle: a skipped footing leaves the building Strained and wearing twice as fast; a laid one wears normally',()=>{
 const g=fresh(91,{forcesVersion:1});
 const skipped=standing(g,{c:'soft',need:'footing',laid:false}),laid=standing(g,{c:'soft',need:'footing',laid:true},12),plain=standing(g,undefined,24);
 for(const b of [skipped,laid,plain])age(g,b);
 assert.deepEqual(foundationStress(skipped),{state:'strained',cause:'Soft ground: no stone footing, settling'});
 assert.equal(foundationStress(laid),null);assert.equal(foundationStress(plain),null);
 assert.equal(foundationWearMultiplier(skipped),2);assert.equal(foundationWearMultiplier(laid),1);
 for(let i=0;i<50;i++){tickBuildingMaintenance(g,200);forcesFoundationsTick(g,200);}
 const lost=b=>1-b.maintenance.condition;
 assert.ok(lost(laid)>0,'normal wear happens');assert.ok(Math.abs(lost(laid)-lost(plain))<1e-12,'a laid footing changes nothing');
 assert.ok(Math.abs(lost(skipped)/lost(laid)-BEARING_RULES.settleWear)<1e-6,`skipped wears x${BEARING_RULES.settleWear} (${lost(skipped)} vs ${lost(laid)})`);
 assert.ok(skipped.hp<laid.hp,'hp follows condition');
 // the extra wear respects the maintenance floor
 for(let i=0;i<200;i++){tickBuildingMaintenance(g,1e5);forcesFoundationsTick(g,1e5);}
 assert.ok(skipped.maintenance.condition>=0.7-1e-12);
 // without the layer the hook does nothing
 const o=fresh(91),ob=standing(o,{c:'soft',need:'footing',laid:false});age(o,ob);forcesFoundationsTick(o,1e4);assert.equal(ob.maintenance.condition,1);
});

test('foundation-settle (placement): the footing switch builds Strained on purpose and charges no footing',()=>{
 const g=fresh(4242,{forcesVersion:1}),h=g.campOf(0);
 for(let r=16;r<140;r+=5)for(let i=0;i<12;i++){
  const x=h.x+Math.cos(i*Math.PI/6)*r,z=h.z+Math.sin(i*Math.PI/6)*r,a=g.siteAssessment('warehouse',x,z,...WH);
  if(!a.ok||!a.bearing||a.bearing.need==='none'||a.bearing.byFoundation)continue;
  setFootingSkip(g,true);const s=g.siteAssessment('warehouse',x,z,...WH);setFootingSkip(g,false);
  assert.equal(s.bearing.laid,false);assert.match(s.label,/^Strained/);
  assert.equal(a.extraStone-s.extraStone,a.bearing.stone);assert.equal(a.extraWood-s.extraWood,a.bearing.wood);
  assert.deepEqual(g.siteAssessment('warehouse',x,z,...WH),a,'switch off again: back to laying it');
  return;
 }
 console.log('# no footing-requiring warehouse site near camp on this seed; placement half skipped');
});

test('foundation-retrofit: a paid repair job lays the skipped footing at a premium, then settling stops',()=>{
 const g=fresh(91,{forcesVersion:1}),t=g.tribe(0);t.wood=500;t.stone=500;
 const b=standing(g,{c:'soft',need:'footing',laid:false});age(g,b);b.maintenance.condition=.85;b.hp=b.maxHp*.85;
 const q=retrofitQuote(b),bill=retrofitBill('footing',b.w,b.d);
 assert.ok(q.materials.stone>=bill.stone&&bill.stone>bearingBill('footing',b.w,b.d).stone,'premium over the placement bill');
 assert.ok(q.conditionBudget>0&&q.hpBudget>0,'settling damage is made good too');
 assert.equal(retrofitIssue(g,b.id),null);
 const stone=t.stone,r=queueFootingRetrofit(g,b.id);assert.ok(r.accepted,r.reason);
 assert.equal(t.stone,stone-q.materials.stone,'goods leave the stores');assert.ok(b.repair&&b.repair.duration>=q.work);
 assert.equal(b.site.bearing.retro,true);assert.equal(b.site.bearing.laid,false);assert.match(retrofitIssue(g,b.id),/under way/);
 // the record round-trips mid-retrofit
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.deepEqual(back.state.buildings.find(x=>x.id===b.id).site.bearing,{c:'soft',need:'footing',laid:false,retro:true});
 forcesFoundationsTick(g,1);assert.equal(b.site.bearing.laid,false,'still pending while the job stands');
 delete b.repair; // the repair flow deletes the job on completion (buildingMaintenance buildingRepairAI)
 forcesFoundationsTick(g,1);assert.deepEqual(b.site.bearing,{c:'soft',need:'footing',laid:true});
 assert.equal(foundationStress(b),null);assert.match(retrofitIssue(g,b.id),/already laid/);
 assert.match(retrofitIssue(fresh(91),1),/not part of this world/);
});

test('foundation-old-site-record: saves round trip with and without bearing; legacy saves load unchanged',()=>{
 const g=fresh(91,{forcesVersion:1});standing(g,{c:'wet',need:'piles',laid:true});
 const lvl=standing(g,undefined,12);lvl.site={v:1,tier:'level',foundation:'none',slope:1,fall:.1,extraWork:9,wood:0,stone:8,bearing:{c:'firm',need:'footing',laid:false}};
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 assert.deepEqual(back.state.buildings.find(b=>b.id===lvl.id).site,lvl.site);
 const old=fresh(91),ob=standing(old,undefined);const ob2=decodeGame(JSON.parse(JSON.stringify(encodeGame(old))));
 assert.deepEqual(ob2.state.buildings.find(b=>b.id===ob.id).site,ob.site);assert.equal(ob2.state.forces,undefined);
});
