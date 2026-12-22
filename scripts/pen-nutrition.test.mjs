import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {herdRules} from '../src/game/animalSpecies.ts';
import {assignHusbandry,husbandryAI,tickHusbandry} from '../src/game/husbandry.ts';
import {penNutritionReport,slaughterYield} from '../src/game/penNutrition.ts';
import {penWelfareWarnings} from '../src/game/penWelfare.ts';
import {carcassStateIssue} from '../src/game/hunting.ts';
import {decodeGame,encodeGame} from '../src/game/persistence.ts';

function fixture(){
 const g=new Game();g.reset(123456,2,{populationVersion:1});g.enterIsland();
 Object.assign(g.state,{time:100,weather:'clear',units:[],buildings:[],wildlife:[],livestock:[]});
 g.world.heights.fill(4);g.world.ecology=undefined;g.vision.fill(2);
 const pen=g.makeBld('pen',20,0,0);
 g.state.buildings.push(g.makeBld('townhall',0,0,0),pen);
 for(let i=0;i<3;i++)g.spawnUnit('worker',8+i,-6,0);
 const t=g.tribe(0);Object.assign(t,{food:100,wood:100,foodLots:{tubers:100},animalProcessingVersion:1});
 g.rebuildWalk();
 function add(species){
  const a={id:g.id(),species,x:pen.x,y:4,z:pen.z,facing:0,vx:0,vz:0,wanderT:0,hp:24,maxHp:24,fly:0,scale:1,adultScale:1,team:0,pen:pen.id,sex:'male',born:-herdRules(species).maturity,tamedAt:0,hunger:5,milk:0,pregnancy:0};
  g.state.livestock.push(a);return a;
 }
 function drive(s){
  for(let i=0;i<s*10;i++){
   g.state.time+=.1;g.navBudget=40;
   for(const u of g.state.units)husbandryAI(g,u,.1);
   tickHusbandry(g,.1);
  }
 }
 return {g,pen,t,add,drive};
}

test('summer pigs require real plant food even on lush grass. A keeper can feed them on bare dirt',()=>{
 const {g,pen,t,add,drive}=fixture(),pig=add('pig');
 tickHusbandry(g,1);
 assert.equal(pen.pasture.grazedFood,0);assert.ok(pig.hunger>5);
 assert.ok(penWelfareWarnings(g).some(w=>w.kind==='feed'));
 assert.equal(penNutritionReport(g,pen).feedPerMinute,.012*1.2*60);
 Object.assign(t,{foodLots:{fish:100}});
 assert.ok(assignHusbandry(g,pen.id));
 drive(15);
 assert.equal(t.food,100);assert.equal(pen.pasture.feed,0);
 t.foodLots={tubers:100};drive(30);
 assert.ok(pen.pasture.feed>0);
 pen.pasture.condition=0;drive(15);
 assert.equal(pen.pasture.grazedFood,0);assert.equal(pig.hunger,0);
 assert.ok(Math.abs(t.food+pen.pasture.feed+pen.pasture.feedConsumed-100)<1e-7);
 assert.ok(Math.abs(t.foodLots.tubers-t.food)<1e-7);
 assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});

test('night frost risks differ by species, bedding and a real nearby stable stop exposure, death names the cause',()=>{
 const {g,pen,add}=fixture(),pig=add('pig'),goat=add('goat');
 pen.pasture={condition:1,feed:5,care:1};
 g.clockState=()=>({weather:'Frost -4°C'});g.isNight=()=>false;
 tickHusbandry(g,1);assert.equal(pig.hp,pig.maxHp);
 g.isNight=()=>true;
 assert.equal(penNutritionReport(g,pen).cold,1);
 assert.ok(penWelfareWarnings(g).some(w=>w.kind==='cold'));
 tickHusbandry(g,1);assert.ok(pig.hp<pig.maxHp);assert.equal(goat.hp,goat.maxHp);
 pen.penBedding={version:1,units:1,deliveredUnits:1,usedUnits:0,lostUnits:0};
 const start=pig.hp;tickHusbandry(g,1);
 assert.ok(pig.hp>=start);assert.ok(pen.penBedding.usedUnits>0);
 delete pen.penBedding;
 const stable=g.makeBld('stables',pen.x+14,pen.z,0);g.state.buildings.push(stable);
 assert.equal(penNutritionReport(g,pen).cold,0);
 stable.x+=10;assert.equal(penNutritionReport(g,pen).cold,1);
 pig.hp=.001;tickHusbandry(g,1);assert.equal(pig.hp,0);
 assert.match(g.state.lifeHistory.at(-1).text,/pig.*froze overnight/);
});

test('species order leaves the goat alive and hauls the whole cow over multiple trips, once',()=>{
 const {g,pen,t,add,drive}=fixture(),goat=add('goat'),cow=add('cattle');
 assert.equal(assignHusbandry(g,pen.id,'slaughter','pig'),false);
 assert.equal(assignHusbandry(g,pen.id,'slaughter','cattle'),true);
 assert.equal(g.state.units.find(u=>u.husbandryWork)?.husbandryWork.animal,cow.id);
 for(let i=0;i<600&&cow.hp>0;i++)drive(.1);
 assert.equal(cow.hp,0);assert.ok(goat.hp>0);assert.ok(cow.carcass.meat>0);
 assert.equal(carcassStateIssue(cow.carcass,'cattle',0,g.state.time),null);
 assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
 drive(80);
 assert.deepEqual(slaughterYield('cattle'),{meat:60,hides:4,bones:5});
 assert.equal(t.items.rawHide,4);assert.equal(t.items.bone,5);
 assert.equal(t.foodLots.meat,60);assert.equal(cow.carcass.meat,0);
 assert.equal(g.state.units.some(u=>u.husbandryWork),false);
 assert.equal(carcassStateIssue({meat:2,hides:1,bones:2,diedAt:0},'cattle',0,1),null);
});
