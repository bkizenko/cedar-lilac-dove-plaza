import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {tickHusbandry,husbandryAI,penAnimals} from '../src/game/husbandry.ts';
import {cullPlan,penHarvestReport} from '../src/game/penPolicy.ts';
import {penPastureReport} from '../src/game/penPasture.ts';
import {foodInventory,readyFoodStock} from '../src/game/pantry.ts';
import {herdRules,herdMaturity,herdGestation} from '../src/game/animalSpecies.ts';
import {newFleece} from '../src/game/sheep.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';

function farm(team=0){
 const g=new Game();g.reset(123456,2);g.enterIsland();
 Object.assign(g.state,{time:100,weather:'clear',units:[],buildings:[],wildlife:[],livestock:[],sheepVersion:1,autoWorkEnabled:false,nightWork:true});
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;g.vision.fill(2);
 for(const k of ['trees','forage','stones','fish','copper','iron'])g.state[k]=[];
 const pen=g.makeBld('pen',20,0,team);pen.pasture={condition:1,feed:10,care:1};
 g.state.buildings.push(g.makeBld('townhall',0,0,team),pen);
 const tribe=g.tribe(team);Object.assign(tribe,{food:200,foodLots:{provisions:200},items:{},animalProcessingVersion:1});
 const worker=g.spawnUnit('worker',10,-5,team);
 Object.assign(worker,{order:'hold',jobLock:false,selected:false});
 g.rebuildWalk();const add=(species,sex='male',more={})=>{
  const a={id:g.id(),species,team,sex,x:20,z:0,y:4,hp:24,maxHp:24,scale:1,pen:pen.id,facing:0,vx:0,vz:0,wanderT:0,
   fly:0,born:-herdRules(species).maturity,tamedAt:0,hunger:0,pregnancy:0,milk:0,...more};g.state.livestock.push(a);return a;
 };
 const choose=policy=>applyEngineCommand(g,{kind:'husbandry-order',penId:pen.id,action:'policy',policy});
 const run=(seconds,stop=()=>false)=>{for(let i=0;i<seconds*5&&!stop();i++){
  g.state.time+=.2;g.navBudget=40;for(const u of g.state.units)husbandryAI(g,u,.2);tickHusbandry(g,.2);
 }};
 return {g,pen,tribe,worker,add,choose,run};
}

test('Keep, harvest, pause and resume act through a real keeper with Auto work off',()=>{
 const {g,pen,worker,tribe,add,choose,run}=farm();
 const goat=add('goat','female',{milk:4}),sheep=add('sheep','female',{fleece:newFleece(3)});
 const before=readyFoodStock(tribe).units;
 assert.equal(choose('unknown').accepted,false);assert.equal(choose(undefined).accepted,false);
 assert.equal(isEngineDispatchCommand({kind:'husbandry-order',penId:pen.id,action:'policy',policy:'all'}),false);
 assert.equal(choose('keep').accepted,true);run(100);
 assert.equal(worker.husbandryWork?.action,'care');assert.equal(sheep.fleece.shearedUnits,0);assert.equal(goat.milk,4);
 assert.equal(choose('harvest').accepted,true);
 assert.equal(penHarvestReport(g,pen).milk,4);
 run(240,()=>!!worker.itemCargo?.rawWool);
 assert.ok(worker.itemCargo?.rawWool>=3,worker.workReason);assert.equal(tribe.items.rawWool,undefined);
 const saved=decodeGame(encodeGame(g));
 assert.equal(saved.state.buildings.find(b=>b.id===pen.id).penPolicy,'harvest');
 assert.equal(saved.state.units[0].husbandryWork.harvest,'shear');
 run(300,()=>foodInventory(tribe).milk>=4);
 assert.equal(tribe.items.rawWool,sheep.fleece.shearedUnits);assert.equal(foodInventory(tribe).milk,4);
 assert.equal(readyFoodStock(tribe).units,before+4);
 assert.equal(worker.husbandryWork.action,'care');assert.equal(worker.husbandryWork.harvest,undefined);
 const release=applyEngineCommand(g,{kind:'husbandry-order',penId:pen.id,action:'release-keeper',unitId:worker.id});
 assert.ok(release.accepted,release.reason);run(40);assert.equal(worker.husbandryWork,undefined);
 assert.equal(choose('keep').accepted,true);assert.equal(worker.husbandryWork?.pen,pen.id);
});

test('surplus at capacity requires a real birth, keeps a pair and carries meat and hides to storage',()=>{
 const {g,pen,worker,tribe,add,choose,run}=farm();
 const cap=penPastureReport(g,pen).eligibleCapacity;
 const dam=add('goat','female',{pregnancy:239}),sire=add('goat');
 for(let i=2;i<cap;i++)add('goat');
 assert.ok(choose('surplus').accepted);
 run(200,()=>worker.husbandryWork?.harvest==='slaughter'&&worker.husbandryWork.progress>5);
 assert.equal(worker.husbandryWork?.harvest,'slaughter',worker.workReason);
 const spared=worker.husbandryWork.animal;
 assert.ok(choose('keep').accepted);run(50);assert.ok(g.state.livestock.find(a=>a.id===spared)?.hp>0);
 assert.equal(penAnimals(g,pen.id).length,cap);assert.equal(tribe.items.rawMeat,undefined);
 assert.ok(choose('surplus').accepted);run(240,()=>worker.rawHuntMeat);
 assert.ok(worker.rawHuntMeat,worker.workReason);
 assert.equal(penAnimals(g,pen.id).length,cap);
 assert.ok(dam.hp>0&&sire.hp>0);assert.equal(penAnimals(g,pen.id).filter(a=>a.born>100).length,1);
 assert.equal(tribe.items.rawMeat??0,0);assert.equal(tribe.items.rawHide??0,0);
 assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
 run(100,()=>tribe.items.rawMeat===16);
 assert.equal(tribe.items.rawMeat,16);assert.equal(tribe.items.rawHide,1);assert.equal(tribe.items.bone,2);
 assert.equal(foodInventory(tribe).meat,0);assert.equal(worker.husbandryWork.action,'care');
});

test('no spare breeder, draft stock, trained pack, youngster or reserved animal can be culled',()=>{
 const {g,pen,worker,add,choose,run}=farm();
 const cap=penPastureReport(g,pen).eligibleCapacity;
 add('goat','female',{pregnancy:240});add('goat');add('goat','male',{packHarness:{version:1}});
 add('goat','male',{born:95});add('horse');for(let i=7;i<cap;i++)add('goat','female',{lactatingUntil:999});
 worker.jobLock=true;assert.ok(choose('surplus').accepted);run(30);
 assert.equal(worker.husbandryWork,undefined);assert.equal(cullPlan(g,pen),undefined);
 worker.jobLock=false;run(10);assert.equal(worker.husbandryWork?.action,'care');
 assert.equal(cullPlan(g,pen),undefined);
});
test('an occupied foreign pen uses its own keeper and stores and rejects player policy edits',()=>{
 const {g,pen,tribe,worker,add,choose,run}=farm(1);
 add('cattle','female',{milk:5});pen.penPolicy='harvest';
 assert.equal(choose('surplus').accepted,false);
 const local=foodInventory(g.tribe(0)).milk;
 run(280,()=>foodInventory(tribe).milk>=5);
 assert.equal(worker.husbandryWork?.action,'care');assert.equal(foodInventory(tribe).milk,5);
 assert.equal(foodInventory(g.tribe(0)).milk,local);
});

test('a long-calendar capture and birth keep their real age and milk clock in the save',()=>{
 const {g,pen,add,choose,run}=farm();
 g.state.yearLength=7200;
 const born=g.state.time-herdMaturity('goat',g.state);
 const dam=add('goat','female',{born,pregnancy:herdGestation('goat',g.state)-1});
 add('goat','male',{born});
 assert.ok(choose('harvest').accepted);
 run(2);
 assert.equal(penAnimals(g,pen.id).length,3);assert.ok(dam.lactatingUntil>g.state.time+3500);
 const copy=decodeGame(encodeGame(g));
 const saved=copy.state.livestock.find(a=>a.id===dam.id);
 assert.equal(saved.lactatingUntil,dam.lactatingUntil);assert.equal(saved.born,born);
});

test('ordinary simulation steps staff an unattended pen, clip and deliver with Auto work off',()=>{
 const {g,pen,worker,tribe,add}=farm();
 const sheep=add('sheep','female',{fleece:newFleece(4)});
 pen.penPolicy='harvest';
 Object.assign(g.state,{conflict:'quiet',paused:false,weatherT:10000,birthT:10000,raidT:10000});
 for(const t of g.state.tribes)t.thinkT=10000;
 for(let i=0;i<1100&&!tribe.items.rawWool;i++)g.step(.2);
 assert.deepEqual(g.simulationErrors,[]);assert.equal(g.state.autoWorkEnabled,false);
 assert.equal(worker.husbandryWork?.action,'care',worker.workReason);
 assert.equal(tribe.items.rawWool,4,worker.workReason);
 assert.equal(sheep.fleece.shearedUnits,4);
});

test('old unladen care reservations do not accumulate on working residents',()=>{
 const {g,pen,worker,add,run}=farm();add('sheep');
 const busy=g.spawnUnit('worker',12,-4,0);
 Object.assign(busy,{order:'gather',job:'wood',jobLock:true,husbandryWork:{pen:pen.id,action:'care',phase:'pen',progress:12,paused:true}});
 worker.haulage='cart';worker.jobLock=false;
 run(7);
 assert.equal(busy.husbandryWork,undefined);
 assert.equal(busy.job,'wood');
 assert.equal(worker.husbandryWork?.action,'care');
 assert.equal(worker.husbandryWork?.paused,undefined);
});
