// FAM5: graded stock-aware food safeguards (births, backfill, collapse guard); each fails when its switch is off.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{FULL_HEARTHWILD_FLAGS}from'../src/game/startOptions.ts';
import{FAM5_SAFEGUARDS,FAM6_RULES,BACKFILL_SECONDS,BACKFILL_URGENCY}from'../src/game/foodSafeguards.ts';
FAM6_RULES.births=false; // FAM6 floors the coverage at 60% with 300 s of reserve; these tests pin FAM5's own grading
import{birthFoodCoverage,BIRTH_COVERAGE_MARGIN}from'../src/game/pantry.ts';
import{backfillUrgency}from'../src/game/foodPlan.ts';
import{foodDemand}from'../src/game/settlement.ts';
import{collapseGuardActive,foodGuardHolds,foodGuardPullHands}from'../src/game/foodGuard.ts';
function world(flow=true,n=14){
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...(flow?FULL_HEARTHWILD_FLAGS:{})});g.enterIsland();g.setAutoWork(true);
 for(let i=0;i<n;i++){const u=g.spawnUnit('worker',-6+i%10,2+Math.floor(i/10),0);u.ageT=40000;}
 return g;
}
const withSwitch=(k,v,f)=>{const o=FAM5_SAFEGUARDS[k];FAM5_SAFEGUARDS[k]=v;try{return f();}finally{FAM5_SAFEGUARDS[k]=o;}};
test('FAM5 (a): birth coverage is graded by stored food against eating until the harvest',()=>{
 const g=world();g.state.time=3000; // autumn..winter: a year of eating to the next harvest
 const proj=foodDemand(g,0)*1500*BIRTH_COVERAGE_MARGIN; // phase 2 at t3000: 150 s of autumn + 3 seasons to the next harvest
 const at=f=>{g.tribe(0).food=proj*f;return birthFoodCoverage(g,0);};
 assert.equal(at(2),1);assert.ok(Math.abs(at(.5)-.5)<.08,'about half');assert.ok(at(.25)<at(.5)&&at(.5)<at(.9)&&at(.9)<1);assert.ok(at(0.02)>0&&at(.02)<.1,'slow, not stopped (graded)');
 withSwitch('births',false,()=>assert.equal(at(.25),1,'off = no slowing'));
});
test('FAM5 (a): shared-routes only; other worlds are untouched',()=>{
 const g=world(false);g.state.time=3000;g.tribe(0).food=1;assert.equal(birthFoodCoverage(g,0),1);
});
test('FAM5 (a): a thin larder fails the birth round, a stocked one passes it (Math.random pinned at .8)',()=>{
 const g=world(true,16);g.state.time=3000;g.popCap=()=>999;const h=g.makeBld('hearth',0,0,0);h.build=1;h.hp=h.maxHp;g.state.buildings.push(h);const proj=foodDemand(g,0)*1500*BIRTH_COVERAGE_MARGIN,rnd=Math.random;Math.random=()=>.8;
 try{
  const born=(f,on)=>withSwitch('births',on,()=>{g.tribe(0).food=proj*f;const ok=g.attemptBirth(g.tribe(0));if(ok)g.state.units.pop();return ok;});
  assert.equal(born(1.3,true),true,'stocked: the round goes ahead (else the other gates, not FAM5, block it)');
  assert.equal(born(.5,false),true,'thin, safeguard off: goes ahead');
  assert.equal(born(.5,true),false,'thin, safeguard on: this round is skipped');
 }finally{Math.random=rnd;}
});
test('FAM5 (b): backfill triggers under N days of eating and lifts food tasks on the board',()=>{
 const g=world();const d=foodDemand(g,0);
 g.tribe(0).food=d*BACKFILL_SECONDS*2;assert.equal(backfillUrgency(g,0),null);
 g.tribe(0).food=d*BACKFILL_SECONDS*.5;assert.equal(backfillUrgency(g,0),BACKFILL_URGENCY);
 withSwitch('backfill',false,()=>assert.equal(backfillUrgency(g,0),null));
 const forage=()=>{g.workBoard.invalidateTasks?.();g.workBoard.refresh(g);const l=g.workBoard.tasks.get(0)||[];return Math.max(0,...l.filter(t=>t.kind==='food'&&!('type' in t.node)).map(t=>t.priority));};
 g.tribe(0).food=d*BACKFILL_SECONDS*.5;const on=forage();const off=withSwitch('backfill',false,()=>{g.state.time+=2;return forage();});
 assert.ok(on>off,`food task priority ${on} > ${off}`);
});
test('FAM5 (b): other worlds untouched',()=>{const g=world(false);g.tribe(0).food=0;assert.equal(backfillUrgency(g,0),null);});
function collapseWorld(hunger=0){
 const g=world(true,14);g.state.time=3000;g.tribe(0).food=500;foodGuardPullHands(g);collapseGuardActive(g);
 const mine=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker');
 // some are building, some cutting, some far from food
 for(const u of mine.slice(0,4)){u.order='gather';u.job='wood';}
 for(const u of mine.slice(4,6)){u.order='explore';u.searchJob='stone';}
 g.state.time+=10;mine[mine.length-1].hp=0;mine[mine.length-2].hp=0; // two people die
 g.state.time+=10;g.tribe(0).food=0;g.tribe(0).foodLots={};
 // A population loss alone does not establish hunger.
 mine[0].hunger=hunger;
 return{g,mine};
}
test('FAM5 (c): losses and an empty larder below the hunger threshold keep the ordinary guard',()=>{
 const {g}=collapseWorld(44);
 assert.equal(collapseGuardActive(g),false);
});
test('FAM5 (c): hunger and falling population with an empty larder move all available adults to food',()=>{
 const{g,mine}=collapseWorld(45);
 assert.equal(collapseGuardActive(g),true);
 const alive=mine.filter(u=>u.hp>0);for(const u of alive)assert.equal(foodGuardHolds(g,u),true);
 g.state.time+=5;foodGuardPullHands(g);
 for(const u of alive.slice(0,6))assert.ok(!(u.order==='gather'&&u.job==='wood')&&!(u.order==='explore'&&u.searchJob==='stone'),'non-food work was stopped');
});
test('FAM5 (c): switching off collapse leaves the separate hunger emergency active',()=>{
 withSwitch('collapse',false,()=>{
  const {g,mine}=collapseWorld(45);
  assert.equal(collapseGuardActive(g),false);
  for(const u of mine.filter(u=>u.hp>0))assert.equal(foodGuardHolds(g,u),true);
 });
});
test('FAM5 (c): without hunger only the ordinary share is held and an empty larder alone does not trigger collapse',()=>{
 withSwitch('collapse',false,()=>{const{g,mine}=collapseWorld();assert.equal(collapseGuardActive(g),false);g.state.time+=5;foodGuardPullHands(g);const alive=mine.filter(u=>u.hp>0);assert.ok(alive.filter(u=>foodGuardHolds(g,u)).length<alive.length,'the ordinary guard leaves workers for other tasks');});
 const g=world(true,14);g.state.time=3000;g.tribe(0).food=0;g.state.time+=5;assert.equal(collapseGuardActive(g),false,'empty but not shrinking: the ordinary guard handles it');
});
