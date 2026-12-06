// Animals are selected and ordered like people: a drag box takes any species, a plain click with hunters selected orders the hunt.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {animalsWhere,boxAnimalIntent,selectAnimalGroup,addAnimalsToSelection,clickAnimal,liveSelectedAnimals,selectedHunters} from '../src/game/animalSelection.ts';
function setup(){const g=new Game();g.reset(345,2);g.enterIsland();g.state.wildlife=[];g.state.livestock=[];g.state.buildings=g.state.buildings.filter(b=>b.type==='townhall');g.vision.fill(2);g.state.autoWorkEnabled=false;g.state.weather='clear';return g;}
const near=g=>{const c=g.campOf(0);return c;};
function animal(g,species,dx,dz,extra={}){const c=near(g),x=c.x+dx,z=c.z+dz;const a={id:g.id(),species,x,y:g.height(x,z),z,facing:0,vx:0,vz:0,wanderT:10000,hp:4,maxHp:4,fly:0,scale:1,grazing:{x,z},...extra};g.state.wildlife.push(a);return a;}
function hunter(g){const c=near(g);let u=g.state.units.find(p=>p.team===0&&p.type==='worker'&&!p.militia);if(!u)u=g.spawnUnit('worker',c.x+3,c.z+3,0);u.ageT=40000;return u;}
const everyone=()=>true;

test('a drag box over animals selects any species, boar included, not just people',()=>{
 const g=setup();const boar=animal(g,'boar',20,0),deer=animal(g,'deer',22,2),goat=animal(g,'goat',24,0),carcass=animal(g,'boar',26,0,{hp:0});
 const boxed=animalsWhere(g,everyone);
 assert.deepEqual(boxed.map(a=>a.id).sort(),[boar.id,deer.id,goat.id].sort(),'living wild animals of every species; a carcass is not selected');
 assert.equal(boxAnimalIntent(g,{peopleBoxed:0,animals:boxed}),'select');
 assert.equal(selectAnimalGroup(g,boxed),3);
 assert.equal(g.selectedCritters.length,3);assert.ok(g.selectedCritter&&g.state.wildlife.includes(g.selectedCritter));
 assert.equal(liveSelectedAnimals(g).length,3);
 boar.hp=0;assert.equal(liveSelectedAnimals(g).length,2,'a dead animal drops out of the selection');
});

test('unseen animals are never selected',()=>{
 const g=setup();const a=animal(g,'boar',20,0);g.vision.fill(0);
 assert.deepEqual(animalsWhere(g,everyone),[]);assert.equal(selectAnimalGroup(g,[a]),0);assert.equal(g.selectedCritter,null);
});

test('penned animals of the village are boxed too; other societies pens are not',()=>{
 const g=setup();const c=near(g);
 const pig={id:g.id(),species:'pig',x:c.x+10,y:0,z:c.z,facing:0,vx:0,vz:0,wanderT:0,hp:4,maxHp:4,fly:0,scale:1,team:0,pen:1,sex:'female',born:0,hunger:0,milk:0,pregnancy:0};
 const theirs={...pig,id:g.id(),team:1};g.state.livestock=[pig,theirs];
 const boxed=animalsWhere(g,everyone);assert.deepEqual(boxed.map(a=>a.id),[pig.id]);
 assert.equal(boxAnimalIntent(g,{peopleBoxed:0,animals:boxed}),'select','penned animals alone are selected, never hunted');
 selectAnimalGroup(g,boxed);assert.equal(g.selectedCritter,null,'no wild animal: the pen panel owns the orders');assert.deepEqual(liveSelectedAnimals(g).map(a=>a.id),[pig.id]);
 assert.equal(g.snapshot().selection.name,'Penned pig');assert.match(g.snapshot().selection.info,/pen work is ordered at the pen/);
});

test('mixed boxes: people win the box, animals join the selection; hunters plus animals alone is a hunt order',()=>{
 const g=setup();const u=hunter(g);const boar=animal(g,'boar',20,0);
 assert.equal(boxAnimalIntent(g,{peopleBoxed:2,animals:[boar]}),'people');
 g.clearSelect();u.selected=true;assert.equal(addAnimalsToSelection(g,[boar]),1);assert.deepEqual(g.selectedCritters,[boar]);assert.ok(u.selected,'people stay selected');
 assert.equal(boxAnimalIntent(g,{peopleBoxed:0,animals:[boar]}),'hunt','hunters selected: the box orders the hunt and keeps them selected');
 g.clearSelect();assert.equal(boxAnimalIntent(g,{peopleBoxed:0,animals:[boar]}),'select','nobody selected: the box selects');
 assert.equal(boxAnimalIntent(g,{peopleBoxed:0,animals:[]}),'none');assert.equal(boxAnimalIntent(g,{peopleBoxed:0,animals:[boar],loggingMode:true}),'people','logging mode keeps its own meaning');
});

test('the panel names the group and says what to do next',()=>{
 const g=setup();const a=animal(g,'boar',20,0),b=animal(g,'boar',22,0),c=animal(g,'deer',24,0);selectAnimalGroup(g,[a,b,c]);
 const sel=g.snapshot().selection;assert.equal(sel.name,'3 animals');assert.match(sel.info,/2 boar · 1 deer/);assert.match(sel.info,/click to hunt/);assert.doesNotMatch(sel.info,/right-click/);
 g.clearSelect();g.selectCritter(a);assert.match(g.snapshot().selection.info,/click it to hunt/);assert.equal(g.snapshot().selection.name,'Wild boar');
});

test('clearing the selection clears the animal group; shift adds animals',()=>{
 const g=setup();const a=animal(g,'boar',20,0),b=animal(g,'deer',22,0);
 g.selectCritter(a);g.selectCritter(b,true);assert.equal(g.selectedCritters.length,2);
 selectAnimalGroup(g,[animal(g,'goat',24,0)],true);assert.equal(g.selectedCritters.length,3);
 g.clearSelect();assert.deepEqual(g.selectedCritters,[]);assert.equal(g.selectedCritter,null);
});

test('a plain click on any wild animal with hunters selected orders the hunt (boar, deer, goat, wolf)',()=>{
 for(const species of ['boar','deer','goat','sheep','horse','cattle','wolf']){
  const g=setup();const u=hunter(g);g.clearSelect();u.selected=true;const a=animal(g,species,15,0);
  assert.deepEqual(selectedHunters(g).map(p=>p.id),[u.id]);
  assert.equal(clickAnimal(g,a,false),'hunt',species);
  assert.equal(u.order,'gather',species);assert.equal(u.node,a,species);assert.ok(u.selected,'the hunter stays selected');assert.equal(g.selectedCritter,null);
 }
});

test('a plain click with nobody selected selects the animal; shift-click never hunts; a carcass click butchers',()=>{
 const g=setup();const u=hunter(g);const a=animal(g,'boar',15,0);
 g.clearSelect();assert.equal(clickAnimal(g,a,false),'select');assert.equal(g.selectedCritter,a);assert.ok(!u.selected);
 g.clearSelect();u.selected=true;assert.equal(clickAnimal(g,a,true),'select','shift adds to the selection instead of ordering');assert.ok(u.selected&&g.selectedCritter===a&&u.order!=='gather');
 const dead=animal(g,'deer',18,0,{hp:0,carcass:{meat:20,diedAt:g.state.time}});g.clearSelect();u.selected=true;
 assert.equal(clickAnimal(g,dead,false),'hunt');assert.equal(u.node,dead);
});

test('right-click still hunts (existing convention)',()=>{
 const g=setup();const u=hunter(g);g.clearSelect();u.selected=true;const a=animal(g,'boar',15,0);g.issueGather(a);assert.equal(u.node,a);
});
