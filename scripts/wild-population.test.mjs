// POP1: wild stock is finite per species, regrows only from what is left, and species can go extinct. Applies to every society's hunting.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {FAUNA_RULES,faunaAllowsBirth,tickFauna,viableStock,wildStock,faunaStatus,faunaReport,sanitizeFaunaState,noteWildlifeLoss} from '../src/game/population.ts';
import {FULL_HEARTHWILD_FLAGS,newWorldArgs,defaultStartOptions} from '../src/game/startOptions.ts';
import {damagePreyForTest} from './population-helpers.mjs';
import {birthsWithoutCarcass} from '../src/game/populationBirths.ts';
import {WildlifeObstacles} from '../src/game/wildlifeMovement.ts';

const herd=(g,species,n,at={x:-30,z:-30})=>{g.state.wildlife=g.state.wildlife.filter(c=>c.species!==species);const out=[];for(let i=0;i<n;i++){const x=at.x+(i%6)*2,z=at.z+Math.floor(i/6)*2;const c={id:g.id(),species,x,y:g.height(x,z),z,facing:0,vx:0,vz:0,wanderT:10000,hp:4,maxHp:4,fly:0,scale:1,grazing:{x,z}};g.state.wildlife.push(c);out.push(c);}return out;};
function world(flags={populationVersion:1}){const g=new Game();g.reset(345,2,flags);g.enterIsland();g.state.paused=false;g.vision.fill(1);g.state.weather='clear';
 g.state.wildlife=[];g.state.units=g.state.units.filter(u=>u.team===0);return g;}
const springTime=g=>{g.state.time=(g.state.yearLength??1800)*3+10;};
const kill=(g,c,team=0)=>{noteWildlifeLoss(g,c.species,team);c.hp=0;c.carcass={meat:0,diedAt:g.state.time};};

test('every New game carries the population flag; classic worlds do not',()=>{
 assert.equal(FULL_HEARTHWILD_FLAGS.populationVersion,1);
 assert.equal(newWorldArgs(defaultStartOptions('new')).request.populationVersion,1);
 assert.equal(world({}).state.fauna,undefined);assert.ok(world().state.fauna);
});

test('founding stock is counted once, and viable is a quarter of it (never under two)',()=>{
 const g=world();herd(g,'boar',20);herd(g,'ox',3);tickFauna(g,1);const f=g.state.fauna;
 assert.equal(f.founders.boar,20);assert.equal(f.founders.ox,3);assert.equal(viableStock(f,'boar'),5);assert.equal(viableStock(f,'ox'),2);
 herd(g,'boar',30);tickFauna(g,1);assert.equal(f.founders.boar,20,'founders never change after the first count');
});

test('no free respawn below the viable number: a remnant never recovers, whatever the season',()=>{
 const g=world();const boar=herd(g,'boar',20);g.state.units=[];tickFauna(g,1);
 for(const c of boar.slice(4))kill(g,c);springTime(g);
 assert.equal(wildStock(g,'boar'),4);assert.equal(faunaStatus(g,'boar'),'dwindling');
 for(let i=0;i<4000;i++){g.state.time+=1;tickFauna(g,1);assert.equal(faunaAllowsBirth(g,'boar'),false);}
 assert.equal(g.state.fauna.growth.boar??0,0,'no births accrue below viable');
 assert.ok(g.state.lifeHistory.some(e=>/wild boars are dwindling/.test(e.text)),'the player is warned before the species is lost');
});

test('above the viable number the stock regrows logistically toward its founding size, only in spring and summer',()=>{
 const g=world();const boar=herd(g,'boar',20);g.state.units=[];tickFauna(g,1);
 for(const c of boar.slice(10))kill(g,c);
 const Y=g.state.yearLength??1800;g.state.time=Y*3+Y*.1;let t=0;
 // winter: nothing accrues
 g.state.time=Y*3+Y*.8;for(let i=0;i<300;i++){g.state.time+=1;tickFauna(g,1);}assert.equal(g.state.fauna.growth.boar??0,0,'no births in winter');
 g.state.time=Y*4+Y*.05;let before=g.state.fauna.growth.boar??0;
 for(let i=0;i<600;i++){g.state.time+=1;tickFauna(g,1);}
 assert.ok(g.state.fauna.growth.boar>before,'births accrue in spring');assert.ok(g.state.fauna.growth.boar<=FAUNA_RULES.maxPendingBirths);
 assert.equal(faunaAllowsBirth(g,'boar'),true);
 // growth is slower near capacity than in a depleted herd
 const sparse=world(),full=world();herd(sparse,'deer',20);herd(full,'deer',20);sparse.state.units=full.state.units=[];tickFauna(sparse,1);tickFauna(full,1);
 const sd=herd(sparse,'deer',20);for(const c of sd.slice(8))kill(sparse,c);const fd=herd(full,'deer',20);for(const c of fd.slice(18))kill(full,c);
 for(const w of [sparse,full]){w.state.time=Y*4+Y*.05;for(let i=0;i<100;i++){w.state.time+=1;tickFauna(w,1);}}
 assert.ok(sparse.state.fauna.growth.deer>full.state.fauna.growth.deer,'a thinned herd regrows faster than a nearly full one');
});

test('the old free respawn is gone: a classic world refills dead boar at once, a population world only as births are earned',()=>{
 const run=flags=>{const g=world(flags);g.state.units=[];const boar=herd(g,'boar',8);if(g.state.fauna)g.state.fauna.founders={};
  for(const c of boar.slice(1,3)){c.hp=0;c.carcass={meat:0,diedAt:0};c.wanderT=0;}
  springTime(g);g.vision.fill(0);for(let i=0;i<62;i++)g.step(1);return wildStock(g,'boar');};
 assert.equal(run({}),8,'classic: both dead animals were recruited back within a minute');
 assert.equal(run({populationVersion:1}),6,'population world: no birth is owed yet, so nothing returns for free');
});

test('extinction: the last animal dies, the species is recorded, chronicled once, and never returns',()=>{
 const g=world();g.state.units=[];const deer=herd(g,'deer',6);tickFauna(g,1);springTime(g);
 for(const c of deer.slice(1))kill(g,c);tickFauna(g,1);assert.equal(g.state.fauna.extinct.deer,undefined);
 kill(g,deer[0],0);tickFauna(g,1);
 assert.deepEqual(Object.keys(g.state.fauna.extinct),['deer']);assert.equal(g.state.fauna.extinct.deer.by,0);
 const lines=g.state.lifeHistory.filter(e=>/extinct/.test(e.text));assert.equal(lines.length,1);assert.ok(/wild deer are extinct/.test(lines[0].text)&&/Your people/.test(lines[0].text),lines[0].text);
 assert.equal(faunaStatus(g,'deer'),'extinct');
 for(let i=0;i<500;i++){g.state.time+=1;tickFauna(g,1);}assert.equal(g.state.lifeHistory.filter(e=>/extinct/.test(e.text)).length,1,'chronicled once');
 assert.equal(faunaAllowsBirth(g,'deer'),false);
 // a birth cannot restore it
 g.state.fauna.growth.deer=2;assert.equal(faunaAllowsBirth(g,'deer'),false);
 assert.ok(faunaReport(g).extinct.includes('deer'));
});

test('it applies to every society: a rival that takes the last animal is named; wolves and unknown causes carry no blame',()=>{
 const g=world();g.state.units=[];const goat=herd(g,'goat',4),wolf=herd(g,'wolf',3,{x:30,z:30});tickFauna(g,1);springTime(g);
 for(const c of goat.slice(1))kill(g,c,0);kill(g,goat[0],1);tickFauna(g,1);
 assert.equal(g.state.fauna.extinct.goat.by,1);assert.ok(g.state.lifeHistory.at(-1).text.includes(g.tribe(1).name),g.state.lifeHistory.at(-1).text);
 for(const c of wolf){c.hp=0;c.carcass={meat:0,diedAt:0};}tickFauna(g,1);assert.equal(g.state.fauna.extinct.wolf.by,undefined);
});

test('a hunter killing the last animal through the real hunt path is attributed to its society',async()=>{
 const g=world();g.state.units=[];const [b]=herd(g,'boar',1);tickFauna(g,1);springTime(g);
 damagePreyForTest(g,b,99,1);tickFauna(g,1);
 assert.equal(g.state.fauna.extinct.boar.by,1);
});

test('births with no corpse to revive make a real newborn beside a living mate, out of sight',()=>{
 const g=world();g.state.units=[];herd(g,'deer',12);tickFauna(g,1);g.vision.fill(0);springTime(g);
 g.state.fauna.growth.deer=1.2;const n0=g.state.wildlife.length;
 birthsWithoutCarcass(g,new WildlifeObstacles([]));
 assert.equal(g.state.wildlife.length,n0+1);const born=g.state.wildlife.at(-1);assert.equal(born.species,'deer');assert.ok(born.scale<1,'a young animal');assert.equal(g.state.fauna.growth.deer<1,true,'the birth was spent');
 // extinct species and unviable remnants get none
 g.state.fauna.growth.deer=2;g.state.fauna.extinct.deer={at:1};const n1=g.state.wildlife.length;birthsWithoutCarcass(g,new WildlifeObstacles([]));assert.equal(g.state.wildlife.length,n1);
});

test('the ledger saves, reloads, and a damaged record is repaired without rejecting the save',()=>{
 const g=world();herd(g,'boar',10);tickFauna(g,1);g.state.fauna.extinct.deer={at:5,by:1};
 const g2=decodeGame(encodeGame(g));assert.deepEqual(g2.state.fauna,g.state.fauna);
 const bad={fauna:{version:1,founders:{boar:'x',deer:5,dragon:9},growth:{deer:99},extinct:{wolf:{at:-3},ox:{at:4,by:'me'}},lastLoss:{deer:{team:0,at:1}},dwindling:{deer:1},last:'now'}};
 sanitizeFaunaState(bad);assert.deepEqual(bad.fauna.founders,{deer:5});assert.deepEqual(bad.fauna.growth,{});assert.deepEqual(bad.fauna.extinct,{ox:{at:4}});assert.equal(bad.fauna.last,0);
 const wrong={fauna:{version:7}};sanitizeFaunaState(wrong);assert.equal(wrong.fauna,undefined);
 const none={};sanitizeFaunaState(none);assert.equal(none.fauna,undefined,'an old save gains nothing');
});

test('kills stay on the ground twice as long in a population world, and stretch with a longer year; classic worlds are unchanged',async()=>{
 const {carcassLifetime,CARCASS_KEEP_FACTOR,carcassAvailable}=await import('../src/game/hunting.ts');
 const classic=world({}),pop=world(),long=world({populationVersion:1,yearLength:3600});
 const mk=g=>{const c={id:g.id(),species:'deer',x:0,y:0,z:0,hp:0,maxHp:3,vx:0,vz:0,wanderT:0,fly:0,scale:1,facing:0,carcass:{meat:20,diedAt:g.state.time}};g.state.wildlife=[c];return c;};
 const a=mk(classic),b=mk(pop),c=mk(long);
 assert.ok(Math.abs(carcassLifetime(pop,b)-CARCASS_KEEP_FACTOR*carcassLifetime(classic,a))<1e-9);
 assert.ok(Math.abs(carcassLifetime(long,c)-2*CARCASS_KEEP_FACTOR*carcassLifetime(classic,a))<1e-6);
 classic.state.time=pop.state.time=5000;const L=carcassLifetime(classic,a);a.carcass.diedAt=b.carcass.diedAt=5000-(L+1); // dead for L+1 s
 assert.equal(carcassAvailable(classic,a),false,'classic: spoiled');assert.equal(carcassAvailable(pop,b),true,'population world: still there');
});
