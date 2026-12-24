// P1b: building placement, unit training, trade hull class and age advance read the method gate in a methods game;
// without state.methods every age rule and its wording are unchanged.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {AGES,BUILDINGS,UNITS,BUILD_ORDER} from '../src/game/constants.ts';
import {SHIP_CLASSES,bestShipClass,bestDockTier} from '../src/game/tradeFleet.ts';
import {buildingEraIssue,unitEraIssue,shipClassOpen,ageMethodsIssue} from '../src/game/methodGates.ts';
import {productionCatalogue} from '../src/game/productionCatalog.ts';
import {runExtensionTicks} from '../src/game/extensions.ts';
import * as M from '../src/game/methods/index.ts';

const fresh=(request)=>{const g=new Game();g.reset(4242,10,request);g.enterIsland();if(request?.methodsVersion)runExtensionTicks(g,1);return g;};
const worker=g=>g.state.units.find(u=>u.team===0&&u.hp>0&&u.type==='worker');
/** insight to 1 (stage trial: still closed), then a taught holder makes it working. */
const learn=(g,id)=>{M.grantMethodInsight(g,0,id,1,'lesson');assert.equal(M.methodRecord(g,0,id).stage,'trial');const before=M.methodWorking(g,0,id);M.addMethodHolder(g,0,id,worker(g).id,'lesson','taught');assert.ok(M.methodWorking(g,0,id));return before;};
const bld=(g,type,x=0,z=0)=>{const b={id:g.state.nextId++,kind:'building',type,team:0,x,y:0,z,w:4,d:4,hp:500,maxHp:500,selected:false,queue:[],rally:null,cd:0,build:1};g.state.buildings.push(b);return b;};
const barracks=g=>bld(g,'barracks');

test('building gate: locked without the method, open after it is learned, regardless of age',()=>{
 const g=fresh({methodsVersion:1});const t=g.tribe(0);
 t.age=3; // a high age alone no longer opens a mapped building
 const issue=buildingEraIssue(g,'forge');assert.match(issue,/forge hearth/i,'lock names the method');
 const hall=worker(g);
 assert.equal(g.playerPlacementIssue('forge',hall.x+20,hall.z+20),issue,'placement ghost shows the method');
 const before=g.state.buildings.length;assert.equal(g.placeBuilding('forge',hall.x+20,hall.z+20),false);assert.equal(g.state.buildings.length,before);
 const cat=productionCatalogue(g).buildings.find(b=>b.id==='forge');assert.ok(cat.blockers.includes(issue));assert.equal(cat.canChooseSite,false);
 bld(g,'kiln',-200,-200);assert.equal(learn(g,'metal.oreSmelting'),false);assert.equal(buildingEraIssue(g,'forge'),issue,'parent alone does not open it');
 learn(g,'metal.forgeHearth');
 t.age=0;assert.equal(buildingEraIssue(g,'forge'),null,'working method opens it in the Stone Age');
 assert.notEqual(g.playerPlacementIssue('forge',hall.x+20,hall.z+20),issue);
 assert.equal(productionCatalogue(g).buildings.find(b=>b.id==='forge').blockers.some(x=>/forge hearth|Requires/.test(x)),false);
 assert.equal(buildingEraIssue(g,'house'),null,'unmapped age-0 buildings stay open');
});

test('unit gate: training refused with the method named, accepted after it is learned',()=>{
 const g=fresh({methodsVersion:1});const t=g.tribe(0);t.age=5;t.food=9999;t.wood=9999;t.copper=999;t.iron=999;
 const b=barracks(g);let banner='';const orig=g.banner.bind(g);g.banner=(m,s)=>{banner=m;return orig(m,s);};
 assert.match(unitEraIssue(g,'archer'),/war archery/i);
 assert.equal(g.enqueueTrain(b,'archer'),false);assert.match(banner,/war archery/i);
 learn(g,'arms.archery');t.age=0;
 assert.equal(unitEraIssue(g,'archer'),null);
 banner='';g.enqueueTrain(b,'archer');assert.doesNotMatch(banner,/Requires|war archery/i,'no era refusal once learned');
});

test('ship gate: trade hull class follows the hull method, not the age',()=>{
 const g=fresh({methodsVersion:1});const t=g.tribe(0);t.age=5;
 const sail=SHIP_CLASSES.find(c=>c.id==='sailboat'),trader=SHIP_CLASSES.find(c=>c.id==='trader'),raft=SHIP_CLASSES[0];
 assert.equal(shipClassOpen(g,0,raft),true,'raft has no method gate');
 assert.equal(shipClassOpen(g,0,sail),false);
 learn(g,'rig.sail');t.age=0;assert.equal(shipClassOpen(g,0,sail),true);assert.equal(shipClassOpen(g,0,trader),false);
 // bestShipClass also needs the harbour tier; with no dock it stays a raft either way
 if(bestDockTier(g,0)===0)assert.equal(bestShipClass(g,0).id,'raft');
});

test('age advance: a methods game asks for the work the age is named for, a few of its crafts and people who know them',()=>{
 const g=fresh({methodsVersion:1});
 assert.match(ageMethodsIssue(g,0,1),/comes when metal is worked at a forge/);
 bld(g,'kiln',-200,-200);learn(g,'metal.oreSmelting');learn(g,'metal.forgeHearth');assert.match(ageMethodsIssue(g,0,1),/worked at a forge/,'known but no forge stands');
 bld(g,'forge',-220,-200);assert.match(ageMethodsIssue(g,0,1),/1 more craft/);
 learn(g,'arms.archery');assert.match(ageMethodsIssue(g,0,1),/Only 1 person knows/);
 M.addMethodHolder(g,0,'arms.archery',g.state.units.filter(u=>u.team===0&&u.type==='worker')[1].id,'lesson','taught');assert.equal(ageMethodsIssue(g,0,1),null);
 assert.equal(M.eraMethodsProgress(g,0,1).working,3);
});

// ladder E (LATE1/LATE2) buildings and the rifleman exist only in coal worlds: their own message, covered by ladder-e-industrial and late2-industry
const LADDER_E=['ironworks','brickworks','colliery','powerStation','machineShop','telegraphOffice'];
test('absent state.methods: every age rule and its wording unchanged',()=>{
 const g=fresh();assert.equal(g.state.methods,undefined);const t=g.tribe(0);
 for(const age of [0,1,2,3,4,5]){t.age=age;
  for(const type of Object.keys(BUILDINGS).filter(k=>!LADDER_E.includes(k)))assert.equal(buildingEraIssue(g,type),age<BUILDINGS[type].age?'Requires '+AGES[BUILDINGS[type].age]+' Age':null,type);
  for(const type of Object.keys(UNITS).filter(k=>k!=='rifleman'&&k!=='fieldGun'))assert.equal(unitEraIssue(g,type),age<UNITS[type].age?'Requires '+AGES[UNITS[type].age]+' Age':null,type);
  for(const c of SHIP_CLASSES)assert.equal(shipClassOpen(g,0,c),c.minAge<=age,c.id);
  assert.equal(ageMethodsIssue(g,0,age+1),null);
  for(const id of BUILD_ORDER.filter(k=>!LADDER_E.includes(k))){const row=productionCatalogue(g).buildings.find(b=>b.id===id);assert.equal(row.blockers.includes('Requires '+AGES[BUILDINGS[id].age]+' stage'),age<BUILDINGS[id].age,id);}
 }
 t.age=0;const hall=worker(g);
 assert.equal(g.playerPlacementIssue('forge',hall.x+20,hall.z+20),'Requires Bronze Age');
 assert.equal(g.state.methods,undefined,'no gate check switched the feature on');
});
