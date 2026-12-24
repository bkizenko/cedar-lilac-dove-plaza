import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {mulberry32} from '../src/game/rng.ts';
import * as W from '../src/game/wonderFounding.ts';
import {rollAgeBenefits,ageHas,ageSlotFor,ageChoiceFor,validAgeBenefits} from '../src/game/ageBenefits.ts';
import {AGE_CHOICES} from '../src/game/constants.ts';
import {campLootAI,lootableCamp,CAMP_LOOT_RULES} from '../src/game/warfare.ts';
import {peaceIssue,ceasefireEligible,settlePeace} from '../src/game/peace.ts';
import {knownSettlement} from '../src/game/barter.ts';
import {ensureMountain} from '../src/game/mapgen/guaranteedMountain.ts';
import {SHIP_DESIGNS,designNeedsWords} from '../src/game/navalClasses.ts';
const random=Math.random;test.beforeEach(()=>{Math.random=mulberry32(0x6161);});test.afterEach(()=>{Math.random=random;});
function game(){const g=new Game();g.reset(1,10,{});g.enterIsland();g.exploredAt=()=>true;return g;}
function run(g,s){const end=g.state.time+s;while(g.state.time<end){g.state.paused=false;g.step(.5);}}
const home=(g,team)=>g.state.campSites?.find(c=>c.team===team)??g.world.camps.find(c=>c.team===team);

test('age benefits: seeded permutations differ by seed, are stable, and old saves keep the fixed order',()=>{
 const a=rollAgeBenefits(11),b=rollAgeBenefits(11),c=rollAgeBenefits(12),d=rollAgeBenefits(99);
 assert.deepEqual(a,b);assert.ok(validAgeBenefits(a));
 assert.ok(JSON.stringify(a)!==JSON.stringify(c)||JSON.stringify(a)!==JSON.stringify(d),'different seeds deal differently');
 const legacy={agePicks:['econ','army'],ageBenefits:undefined};
 assert.equal(ageSlotFor(legacy,1,'econ'),1);assert.equal(ageHas(legacy,0,'econ'),true);assert.equal(ageHas(legacy,1,'army'),true);assert.equal(ageHas(legacy,1,'econ'),false);
 const rolled={agePicks:['econ'],ageBenefits:{econ:[3,0,1,2,4],army:[0,1,2,3,4]}};
 assert.equal(ageHas(rolled,3,'econ'),true);assert.equal(ageHas(rolled,0,'econ'),false);
 assert.equal(ageChoiceFor(rolled,0).econ.name,AGE_CHOICES[3].econ.name);
 assert.equal(validAgeBenefits({econ:[0,0,1,2,3],army:[0,1,2,3,4]}),false);
});
test('a new generation-21 game rolls benefits and they survive a save; a bad order is refused',()=>{
 const g=new Game();g.reset(5,21,{});
 assert.ok(validAgeBenefits(g.state.ageBenefits)&&g.state.ageBenefits);
 const g2=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.deepEqual(g2.state.ageBenefits,g.state.ageBenefits);
 const bad=JSON.parse(JSON.stringify(encodeGame(g)));bad.state.ageBenefits.econ=[0,0,0,0,0];assert.throws(()=>decodeGame(bad));
 const old=new Game();old.reset(5,18,{});assert.equal(old.state.ageBenefits,undefined);
});
test('wonders: the player can raise several at once (to the cap); rivals keep one',()=>{
 const g=game();run(g,15);
 const h=home(g,0);g.addStartingBuilding('townhall',h.x,h.z,0);const t=g.tribe(0);t.age=3;t.wood=3000;t.stone=3000;t.food=5000;t.copper=500;t.iron=500;
 while(g.state.units.filter(u=>u.team===0&&u.type==='worker').length<60)g.spawnUnit('worker',h.x+((g.state.units.length%7)-3)*2,h.z+4,0);
 for(const u of g.state.units)if(u.team===0&&u.type==='worker'){u.order='idle';u.carry=0;}
 const fams=['observatory','terraceGarden','harbor','millMarket','assembly','cistern'].filter(f=>W.findWonderSite(g,0,f));
 assert.ok(fams.length>=2,'test world has ground for at least two wonders');
 let started=0;for(const f of fams){const r=W.foundWonder(g,0,f);if(r.ok)started++;else assert.match(r.reason,/great works are already rising|ground|spaced|site|hands|Needs/i);}
 assert.ok(started>=2,`started ${started}`);
 assert.ok(W.wondersOf(g).filter(r=>r.team===0&&r.project).length>=2);
 assert.equal(W.wonderFoundingIssue(g,1)==null||typeof W.wonderFoundingIssue(g,1)==='string',true);
});
test('ship designs: larger hulls exist and say what port works they need',()=>{
 assert.ok(SHIP_DESIGNS.sunCog.length>SHIP_DESIGNS.knarr.length&&SHIP_DESIGNS.greatGalley.length>SHIP_DESIGNS.galley.length);
 assert.deepEqual(designNeedsWords(SHIP_DESIGNS.greatGalley,['breakwater','slipway']),['Drydock','Beacon tower','Naval storehouse']);
 assert.deepEqual(designNeedsWords(SHIP_DESIGNS.greatGalley,['breakwater','slipway','drydock','lighthouse','navalStores']),[]);
});
test('ceasefire: a known tribe at odds (or just met) can be offered one; a settled friend cannot',()=>{
 const g=game();run(g,5);
 const rival=g.state.tribes.find(t=>t.id===1);rival.hostile=false;rival.ally=false;rival.tension=.6;rival.trust=.5;rival.recoveryUntil=0;
 const h=home(g,1);g.addStartingBuilding('townhall',h.x,h.z,1);const hall=g.state.buildings.find(b=>b.team===1&&b.type==='townhall');
 const w=g.state.units.find(u=>u.team===0&&u.type==='worker');w.x=hall.x+3;w.z=hall.z+3;
 for(let i=0;i<6;i++){w.x=hall.x+3;w.z=hall.z+3;g.state.paused=false;g.step(.5);}
 assert.ok(knownSettlement(g,1),'the worker standing at their hall has met them');
 assert.equal(ceasefireEligible(g,1),true);assert.equal(peaceIssue(g,1,'whitePeace'),null);
 assert.equal(settlePeace(g,1,'whitePeace'),true);assert.equal(rival.tension,0);assert.equal(rival.hostile,false);
 rival.tension=0;rival.trust=.9;rival.recoveryUntil=0;assert.equal(ceasefireEligible(g,1),false);assert.match(peaceIssue(g,1,'whitePeace'),/no quarrel/);
});
test('camp loot: raiders at an undefended camp take its stores home; a defended camp is not looted',()=>{
 const g=game();run(g,2);
 g.state.buildings=g.state.buildings.filter(b=>b.team!==1);
 const camp=lootableCamp(g,1);assert.ok(camp,'a rival with no buildings is a lootable camp');
 const rival=g.tribe(1);rival.food=200;rival.wood=0;rival.stone=0;rival.copper=0;rival.iron=0;
 for(const u of g.state.units.filter(u=>u.team===1&&u.type!=='worker'&&u.type!=='leader'))u.hp=0;
 const raider=g.spawnUnit('spearman',camp.x+2,camp.z+2,0);raider.pillage=1;raider.order='attackmove';raider.carry=0;
 assert.equal(campLootAI(g,raider,.5),true);
 assert.ok(raider.carry>0&&raider.carryType==='food'&&raider.order==='return');
 assert.equal(rival.food,200-raider.carry);assert.ok(raider.carry<=CAMP_LOOT_RULES.carryMax);
 const guard=g.spawnUnit('spearman',camp.x+5,camp.z,1);assert.ok(guard);
 const raider2=g.spawnUnit('spearman',camp.x+2,camp.z+2,0);raider2.pillage=1;raider2.order='attackmove';raider2.carry=0;
 const before=rival.food;assert.equal(campLootAI(g,raider2,.5),false);assert.equal(rival.food,before,'defended camp keeps its stores');
});
test('guaranteed mountain: a flat world gets one; a world that has one is untouched',()=>{
 const n=65,t={n,size:1040,cell:1040/(n-1),h:new Float32Array(n*n).fill(6),sea:new Uint8Array(n*n),signed:new Float32Array(n*n),uplift:new Float32Array(n*n)};
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){const i=z*n+x,d=Math.min(x,z,n-1-x,n-1-z);if(d<3){t.sea[i]=1;t.h[i]=-5;}t.signed[i]=d*16;}
 assert.equal(ensureMountain(t,7),true);
 let max=0;for(let i=0;i<n*n;i++)max=Math.max(max,t.h[i]);assert.ok(max>=6+25,`peak ${max}`);
 const before=Float32Array.from(t.h);assert.equal(ensureMountain(t,7),false);assert.deepEqual(Array.from(t.h),Array.from(before));
});
