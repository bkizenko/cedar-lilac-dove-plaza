import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../src/game/sim.ts';
import {BUILD_ORDER,BUILDINGS} from '../src/game/constants.ts';
import {KeyboardCommands} from '../src/game/keyboard.ts';
import {buildingEraIssue} from '../src/game/methodGates.ts';
import {isStoneCamp,stoneProgress,updateStoneStages} from '../src/game/stoneStages.ts';
import {housingPlanIssue} from '../src/game/housing.ts';
import {tickCommunities} from '../src/game/communities.ts';
import {developRivalCamp,rivalCanInvest} from '../src/game/rivalDevelopment.ts';
import {advanceTutorial,currentStep,startTutorial,TUTORIAL_STEPS} from '../src/game/tutorial.ts';
import {firstHourGuide} from '../src/ui/firstHourGoals.ts';
import {newBuildingFabric,validFabricState} from '../src/game/buildingFabric.ts';
import {carvedBuildingSpec} from '../src/scene/buildingStyleMap.ts';
import {floatingParts,partsAtLod,specBounds,specTriangles} from '../src/scene/buildingParts.ts';
import {groundPlanOf} from '../src/scene/groundPlan.ts';

// Small rules fixture, no map generation, navigation, saves or elapsed economy.
function camp(){
 const g=Object.create(Game.prototype);
 g.state={stoneCampVersion:1,time:0,units:[],buildings:[],tribes:[0,1,2,3,4].map(id=>({id,age:0,alive:true,food:120,wood:58,stone:10,copper:0,iron:0}))};
 g.started=true;
 g.awaitingStart=false;
 return g;
}
function add(g,type,team=0,build=1){
 const b={type,team,build,hp:10,id:g.state.buildings.length+1};
 g.state.buildings.push(b);return b;
}
const open=(g,team=0)=>BUILD_ORDER.filter(type=>!buildingEraIssue(g,type,team));
const campKit=['hut','hearth','dryrack','snare'];

test('build options, keyboard, site preview, direct placement and hut upgrades respect the same camp boundary',()=>{
 const g=camp();
 for(const team of [0,1,2,4])assert.deepEqual(open(g,team),campKit);
 const keys=[],keyboard=new KeyboardCommands({game:g,canvas:{clientWidth:200,clientHeight:100},keys:new Set(),pointer:{},setPlacing:t=>keys.push(t),pushHud(){}});
 for(let n=1;n<=8;n++)keyboard.key({code:'Digit'+n,preventDefault(){}});
 assert.deepEqual(keys,campKit);
 for(const type of ['townhall','house','farm','warehouse','workshop','forge','palisade','bridge','trench']){
  assert.match(g.playerPlacementIssue(type,0,0),/hut and a cooking hearth/);
  assert.equal(g.placeBuilding(type,0,0),false);
  assert.match(g.state.banner,/Mesolithic/);
 }
 assert.equal(g.state.buildings.length,0);
 assert.equal(g.tribe(0).wood,58);
 assert.match(housingPlanIssue(g,add(g,'hut')),/hearth/);
});

test('a finished hut and hearth unlock each society independently, then existing milestones apply',()=>{
 const g=camp();
 add(g,'hut');add(g,'hearth',1);add(g,'hearth',0,0.95);
 add(g,'hut',2);add(g,'hearth',2);add(g,'hut',4);add(g,'hearth',4);
 updateStoneStages(g);
 assert.equal(stoneProgress(g,0).name,'Paleolithic');
 assert.match(stoneProgress(g,0).next,/Finish a cooking hearth/);
 assert.match(stoneProgress(g,1).next,/Finish a hut/);
 assert.equal(stoneProgress(g,2).name,'Mesolithic');
 assert.equal(stoneProgress(g,4).name,'Mesolithic');
 g.state.buildings[2].build=1;
 updateStoneStages(g);
 assert.equal(stoneProgress(g,0).name,'Mesolithic');
 assert.match(g.state.banner,/storehouse/);
 assert.equal(buildingEraIssue(g,'warehouse'),null);
 assert.equal(buildingEraIssue(g,'workshop'),null);
 assert.match(buildingEraIssue(g,'forge'),/Bronze/);
 g.state.buildings[2].hp=0;
 updateStoneStages(g);
 assert.equal(isStoneCamp(g.state),false,'loss of a hearth must not take away learned skills');
 add(g,'pen');updateStoneStages(g);assert.equal(stoneProgress(g,0).name,'Neolithic');
 g.tribe(0).productionPractice={smeltCopper:{batches:1}};
 updateStoneStages(g);assert.equal(stoneProgress(g,0).name,'Copper');
});

test('a legacy Stone settlement keeps the workshop goal and an older society keeps its age gates',()=>{
 const g=camp();delete g.state.stoneCampVersion;
 add(g,'hearth');add(g,'hut');updateStoneStages(g);
 assert.equal(buildingEraIssue(g,'townhall'),null);
 assert.match(stoneProgress(g,0).next,/crafting shelter/);
 add(g,'workshop');updateStoneStages(g);
 assert.equal(stoneProgress(g,0).name,'Mesolithic');
 g.state.stoneCampVersion=1;g.tribe(1).age=1;
 assert.equal(buildingEraIssue(g,'forge',1),null);
});

test('first steps and the existing tutorial switch from hut to hearth, then storehouse',()=>{
 const g=camp(),s=g.state;
 const guide=()=>firstHourGuide({...s,tutorial:undefined},b=>g.finished(b),()=>false).map(x=>x.action);
 assert.deepEqual(guide().slice(0,2),['hearth','hut']); // the fire first: raw food feeds nobody (round 59)
 const t=startTutorial(s);t.step=TUTORIAL_STEPS.findIndex(x=>x.id==='shelter');
 assert.match(currentStep(t,s).goal,/hut/);
 add(g,'hut');advanceTutorial(s);
 assert.match(currentStep(t,s).goal,/hearth|fire/); // 'Make a fire' in the plain words of the guide
 assert.equal(guide()[0],'hearth');
 add(g,'hearth');updateStoneStages(g);advanceTutorial(s);
 assert.equal(currentStep(t,s).id,'storage');
 assert.equal(guide()[0],'warehouse');
});

test('rivals build a paid fire and shelter once each before a hall expedition',()=>{
 const g=camp(),team=1,t=g.tribe(team);
 g.state.units.push({team,hp:20,type:'worker',order:'idle',carry:0});
 tickCommunities(g,31);
 assert.equal(g.state.units[0].foundingJourney,undefined);
 assert.equal(rivalCanInvest(g,team,'townhall'),false);
 g.campOf=()=>({x:0,z:0});g.findOpenSpot=()=>({x:10,z:0});
 g.assignBuilders=()=>{};
 g.placeBuilding=type=>{const d=BUILDINGS[type];t.wood-=d.wood;t.stone-=d.stone;add(g,type,team,0);return true;};
 assert.equal(developRivalCamp(g,team),true);
 assert.equal(developRivalCamp(g,team),false,'do not duplicate an unfinished site');
 g.state.buildings[0].build=1;
 t.wood=0;assert.equal(developRivalCamp(g,team),false);
 t.wood=54;assert.equal(developRivalCamp(g,team),true);
 assert.deepEqual(g.state.buildings.map(b=>b.type),['hearth','hut']);
 assert.equal(t.wood,14);assert.equal(t.stone,6);
 g.state.buildings[1].build=1;updateStoneStages(g);
 assert.equal(isStoneCamp(g.state,team),false);
});

test('a camp shelter keeps its original fabric, grounded poles, earthen bed and unpainted pitched roof',()=>{
 const g=camp(),b=add(g,'hut');
 b.fabric=newBuildingFabric(0,240);b.fabric.built.camp=true;
 assert.equal(validFabricState(g.state),true);
 b.fabric.built.camp='yes';assert.equal(validFabricState(g.state),false);
 const footprint={w:BUILDINGS.hut.w,d:BUILDINGS.hut.d};
 for(const habitat of ['forest','plains','desert','tundra'])for(let id=1;id<=8;id++){
  const input={worldSeed:11,era:0,type:'hut',footprint,habitat,id};
  const s=carvedBuildingSpec({...input,campShelter:true});
  assert.notEqual(s.variantKey,carvedBuildingSpec(input).variantKey);
  assert.ok(s.parts.some(p=>p.shape==='prism'));
  assert.ok(s.parts.every(p=>['trunk','woodMid','woodDark','mud','recess','straw','thatch'].includes(p.mat)));
  assert.ok(groundPlanOf(s).polys.length);
  const box=specBounds(s);
  assert.ok(box.minY>=-1e-6&&box.maxZ<footprint.d/2&&box.minZ>-footprint.d/2&&box.minX>-footprint.w/2&&box.maxX<footprint.w/2);
  for(const tier of [0,1,2]){
   assert.deepEqual(floatingParts({...s,parts:partsAtLod(s,tier)}),[]);
   assert.ok(specTriangles(s,tier)<[660,300,110][tier]);
  }
 }
});
