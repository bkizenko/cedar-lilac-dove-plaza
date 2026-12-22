import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {foodInventory,readyFoodStock} from '../src/game/pantry.ts';
import {reviewAutomaticFoodProcessing} from '../src/game/cerealProcessing.ts';
import {productionAI,PRODUCTION_RECIPES,pauseProductionProject} from '../src/game/production.ts';
import {foodDemand,reserveSeconds} from '../src/game/settlement.ts';
import {decodeGame,encodeGame} from '../src/game/persistence.ts';

function village(){
 const g=new Game();g.reset(42,10);g.enterIsland();
 Object.assign(g.state,{units:[],buildings:[],time:950,autoWorkEnabled:true,fullAutonomy:true,weather:'clear',campSites:[{team:0,x:0,z:30}]});
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];
 const t=g.tribe(0);
 Object.assign(t,{wood:8960,food:1420,foodLots:{fish:1420},items:{flour:108}});
 t.survival.waterLiters=180;
 const sites=[g.makeBld('townhall',0,30,0)];
 for(let i=0;i<28;i++)sites.push(g.makeBld('hearth',14+(i%7)*9,20+Math.floor(i/7)*11,0));
 sites.push(g.makeBld('oven',-15,30,0));
 g.state.buildings=sites;for(const b of sites)b.y=4;g.rebuildWalk();g.vision.fill(2);
 for(let i=0;i<177;i++){
  const u=g.spawnUnit('worker',i%4*.2,36+i%3*.2,0);
  Object.assign(u,{order:'hold',jobLock:false,y:4,hunger:0});
 }
 return g;
}
test('Full Automation starts enough real kitchens before hunger damage, alongside an oven and without touching manual orders',()=>{
 const g=village(),t=g.tribe(0),people=g.state.units;
 people[0].jobLock=true;people[0].job='wood';
 people[1].carryType='wood';people[1].carry=1;
 assert.equal(reserveSeconds(g),0);
 const start=g.state.time;
 for(let i=0;i<12;i++){reviewAutomaticFoodProcessing(g,0);g.state.time+=.25;}
 const jobs=g.state.production.projects,fish=jobs.filter(p=>p.recipe.startsWith('cookFish')),bread=jobs.filter(p=>p.recipe.startsWith('bakeBread'));
 const rate=fish.reduce((n,p)=>n+PRODUCTION_RECIPES[p.recipe].food/PRODUCTION_RECIPES[p.recipe].workSeconds,0);
 console.log({kitchens:fish.length,ovens:bread.length,nominalFishPerSecond:rate,demand:foodDemand(g,0)});
 assert.ok(rate>=foodDemand(g,0),'capacity before walking must cover the meal rate');
 assert.ok(bread.length>0,'an oven should use flour while hearths cook fish');
 assert.equal(people[0].productionProjectId,undefined);assert.equal(people[1].productionProjectId,undefined);
 assert.equal(new Set(jobs.map(p=>p.actorId)).size,jobs.length);
 assert.equal(foodInventory(t).fish,1420-fish.reduce((n,p)=>n+PRODUCTION_RECIPES[p.recipe].foodInputs.fish,0));
 assert.equal(t.items.flour,108-bread.reduce((n,p)=>n+PRODUCTION_RECIPES[p.recipe].inputs.flour,0));
 assert.equal(readyFoodStock(t).units,0,'a reservation is not a meal');
 assert.ok(g.state.time-start<=3);
});

// Follow actual carriers and production clocks, isolating the kitchen from
// population consumption so the exact delivered quantities remain observable.
test('cooks carry real supplies, finish fish and bread, deliver to a store, then collect a second batch without a manual click',()=>{
 const g=village(),t=g.tribe(0);
 for(let i=0;i<12;i++){reviewAutomaticFoodProcessing(g,0);g.state.time+=.25;}
 const initial=g.state.production.projects.slice(),actors=new Set(initial.map(p=>p.actorId));
 const paused=initial.find(p=>p.recipe.startsWith('cookFish'));
 assert.ok(pauseProductionProject(g,paused.id));
 let elapsed=0;
 for(;elapsed<120;elapsed+=.25){
  g.state.time+=.25;g.navBudget=4;
  for(const u of g.state.units)if(actors.has(u.id)&&u.productionProjectId!==undefined)productionAI(g,u,.25);
  if(initial.some(p=>p.recipe.startsWith('bakeBread')&&p.phase==='complete')&&initial.some(p=>p.recipe.startsWith('cookFish')&&p.phase==='complete'))break;
 }
 const food=foodInventory(t);
 console.log({elapsed,deliveredFish:food.cookedFish,bread:food.bread,ready:readyFoodStock(t).units});
 assert.ok(food.cookedFish>0&&food.bread>0);
 assert.equal(paused.phase,'paused');
 assert.ok(g.state.production.projects.some(p=>!initial.includes(p)&&actors.has(p.actorId)),'a cook took another paid batch after delivery');
 assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});
