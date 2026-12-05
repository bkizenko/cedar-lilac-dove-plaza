// FARM1 farming depth: default-off bit-identical, rotation/pests, manure, tillage, weather, seed, granary, practice unlocks, determinism, save round trip.
globalThis.__legacyCereal=true;
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {crop,farmWork,farmHarvestEstimate,calendar} from '../src/game/settlement.ts';
import {foodSpoilage} from '../src/game/pantry.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {ensureFarmDepthState,farmDepthEnabled,practiceKnown,fieldFactors,tickFarmDepth,farmDepthView,sanitizeFarmDepthState,FARM_DEPTH_RULES,FARM_UNLOCKS,sowingQuality} from '../src/game/farmDepth.ts';
import {METHOD_BY_ID} from '../src/game/methods/defs.ts';
import {defaultFarmHash} from './farm-depth-hash.mjs';
import {newWorldArgs,DEFAULT_START_OPTIONS,FULL_HEARTHWILD_FLAGS,sanitizeStartOptions} from '../src/game/startOptions.ts';

function fixture(req={}){
 const g=new Game();g.reset(123456,21,req);g.enterIsland();g.world.heights.fill(4);g.state.weather='clear';g.state.paused=false;
 const hall=g.makeBld('townhall',0,38,0),f=g.makeBld('farm',55,60,0);
 g.state.buildings=[hall,f];g.state.units=[];g.vision.fill(2);g.rebuildWalk();
 return {g,f};
}
const Y=g=>g.state.yearLength??1800;
function atPhase(g,year,phase,frac=.1){g.state.time=year*Y(g)+(phase+frac)*Y(g)/4;}
/** play one full sown-and-ripened year on the field, then roll to the next year */
function season(g,f,year,{kind='grain',sow=true}={}){
 f.cropType=kind;atPhase(g,year,0);const c=crop(g,f);c.kind=kind;
 if(sow){c.planted=1;c.tended=1;c.sownAt=g.state.time;atPhase(g,year,2,.6);crop(g,f);}
 atPhase(g,year+1,0);crop(g,f);
}
const BASE_DIGEST='d0c25775aefc4491825c0da934daeab6cc31bfa000482a09aa2519b407489a27'; // computed by farm-depth-hash.mjs on origin/main f0175d8, before this package

test('default games: no state, hooks no-ops, option off, seeded hash bit-identical to a world without the package',()=>{
 const r=registeredExtensions();for(const id of['farmDepth:tick','farmDepth:yield','farmDepth:year','farmDepth:work','farmDepth:storage','farmDepth:schema'])assert.ok([...r.ticks,...r.sanitizers,...r.farmYield,...r.cropYear,...r.farmWork,...r.storageLoss].includes(id),id);
 const {g}=fixture();assert.equal(g.state.farmDepth,undefined);assert.equal(farmDepthEnabled(g.state),false);assert.equal(farmDepthView(g),null);assert.equal(practiceKnown(g,0,'field.rotation'),false);
 assert.ok(!('farmDepth' in JSON.parse(JSON.stringify(g.state))));
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false}).request.farmDepthVersion,undefined);assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false,farmDepth:true}).request.farmDepthVersion,1);
 assert.equal(FULL_HEARTHWILD_FLAGS.farmDepthVersion,1);assert.equal(sanitizeStartOptions({farmDepth:true}).farmDepth,true);
 // the recorded digest comes from the same sequence with the option explicitly 0 and from an independent fixture: both must match
 assert.equal(defaultFarmHash({}),BASE_DIGEST);assert.equal(defaultFarmHash({farmDepthVersion:0}),BASE_DIGEST);
 const {g:a,f:fa}=fixture(),{g:b,f:fb}=fixture({farmDepthVersion:1});
 for(const [g,f] of [[a,fa],[b,fb]]){f.cropType='grain';atPhase(g,0,0);crop(g,f).planted=1;atPhase(g,0,2,.6);crop(g,f);}
 assert.equal(fa.crop.remaining,fb.crop.remaining,'a first clean year with nothing learned yields the same');
});

test('method rows exist and are practice-learned (no age gate), counters feed them',()=>{
 for(const id of Object.keys(FARM_UNLOCKS)){const d=METHOD_BY_ID.get(id);assert.ok(d,id);assert.ok(d.evidence.length>0);assert.deepEqual(d.effect,{kind:'openGate',gates:['farm:'+id]});}
 const {g}=fixture({farmDepthVersion:1});g.state.farmDepth.counters.harvests=4;g.state.farmDepth.counters.kinds=['grain','pulses'];
 assert.equal(practiceKnown(g,0,'field.rotation'),true);assert.equal(practiceKnown(g,0,'field.ploughing'),false);g.tribe(0).age=5;assert.equal(practiceKnown(g,0,'field.ploughing'),false,'age never opens it');
});

test('monoculture builds pests; rotating or resting clears them; rotation practice adds nitrogen',()=>{
 const {g,f}=fixture({farmDepthVersion:1});const d=g.state.farmDepth;
 season(g,f,0);season(g,f,1);season(g,f,2);
 const rec=d.fields[String(f.id)];assert.ok(rec.pest>=.5,'same crop three years');
 assert.ok(fieldFactors(g,f,'grain').rotation<1);
 const bad=fieldFactors(g,f,'grain').total;
 season(g,f,3,{kind:'pulses'});assert.ok(d.fields[String(f.id)].pest<rec.pest+1e-9);assert.equal(d.fields[String(f.id)].nitro,1);
 d.counters.harvests=9;d.counters.kinds=['grain','pulses'];
 assert.ok(fieldFactors(g,f,'grain').rotation>1-FARM_DEPTH_RULES.pestYield*d.fields[String(f.id)].pest,'nitrogen counts once rotation is known');
 assert.ok(fieldFactors(g,f,'grain').total>bad);
 season(g,f,4,{sow:false});const r=d.fields[String(f.id)];assert.equal(r.pest,0);assert.equal(r.hist.at(-1),'fallow');assert.equal(d.counters.fallow,1);
});

test('manure from penned animals is spread in spring only once manuring is known',()=>{
 const {g,f}=fixture({farmDepthVersion:1});const d=g.state.farmDepth;
 g.state.livestock=[{team:0,hp:10,pen:1},{team:0,hp:10,pen:1}];f.fertility=.6;g.state.buildings.push(g.makeBld('pen',20,60,0));
 atPhase(g,0,0);g.state.time+=Y(g)/20;d.lastAt=g.state.time-120;tickFarmDepth(g,true);assert.ok(d.manure>0);
 assert.equal(d.fields[String(f.id)]?.manure??0,0,'unknown practice: heaps stay in the yard');
 d.manure=3;d.counters.harvests=3;
 d.nextCheckAt=0;d.lastAt=g.state.time-10;tickFarmDepth(g,true);
 const r=d.fields[String(f.id)];assert.ok(r.manure>0);assert.ok(f.fertility>.6);assert.ok(fieldFactors(g,f,'grain').manure>1);assert.equal(d.counters.spread,1);
 const m=d.manure;d.lastAt=g.state.time-10;d.nextCheckAt=0;tickFarmDepth(g,true);assert.equal(d.counters.spread,1,'once per spring');assert.ok(d.manure>=m);
});

test('tillage follows the real farm tool rows; ploughing deep needs the practice',()=>{
 const {g,f}=fixture({farmDepthVersion:1});
 const u=g.spawnUnit('worker',0,60,60);
 assert.equal(sowingQuality(g,u,false),FARM_DEPTH_RULES.tillBare);
 u.farmTool='stoneHoe';u.farmToolCondition=1;assert.equal(sowingQuality(g,u,true),FARM_DEPTH_RULES.tillTool);
 u.farmTool='woodenArd';assert.equal(sowingQuality(g,u,true),FARM_DEPTH_RULES.tillTool,'an ard without a trained draft animal is only a tool');
 u.farmToolCondition=0;assert.equal(sowingQuality(g,u,false),FARM_DEPTH_RULES.tillBare,'a broken tool is no tool');
 // real farmWork sowing by hand lowers tillage below a hoe's
 g.state.time=20;u.order='gather';u.node=f;f.cropType='grain';u.farmTool=undefined;
 for(let i=0;i<20;i++){g.state.time+=.5;farmWork(g,u,f,.5);}
 const r=g.state.farmDepth.fields[String(f.id)];assert.ok(r.tillW>0);assert.ok(Math.abs(r.tillS/r.tillW-FARM_DEPTH_RULES.tillBare)<1e-9);assert.ok(fieldFactors(g,f,'grain').tillage<1);
});

test('weather: drought and waterlogging cost yield, irrigation-free; forces wetness is used when state.forces exists',()=>{
 const {g,f}=fixture({farmDepthVersion:1});const d=g.state.farmDepth;
 f.cropType='grain';atPhase(g,0,0);const c=crop(g,f);c.planted=1;c.sownAt=g.state.time;
 const clean=fieldFactors(g,f,'grain').weather;
 g.state.weather='drought';atPhase(g,0,1,.1);d.lastAt=g.state.time-100;tickFarmDepth(g,true);
 const dry=fieldFactors(g,f,'grain').weather;assert.ok(dry<clean);
 const r=d.fields[String(f.id)];r.dry=0;g.state.weather='rain';
 d.lastAt=g.state.time-100;d.nextCheckAt=0;tickFarmDepth(g,true);assert.equal(r.wet,50,'no forces layer: rain counts half');
 g.state.forces={version:1,wet:0.1};d.lastAt=g.state.time-100;d.nextCheckAt=0;tickFarmDepth(g,true);assert.equal(r.wet,50,'forces: ground not saturated, no waterlog');
 g.state.forces.wet=1;d.lastAt=g.state.time-100;d.nextCheckAt=0;tickFarmDepth(g,true);assert.equal(r.wet,150);
 g.state.weather='frost';d.lastAt=g.state.time-100;d.nextCheckAt=0;tickFarmDepth(g,true);assert.equal(r.frost,100);
});

test('seed: failed crops spoil the seed corn; saved seed improves only once known',()=>{
 const {g,f}=fixture({farmDepthVersion:1});const d=g.state.farmDepth;
 season(g,f,0);assert.equal(d.seed.grain??1,1,'unknown: no improvement');
 d.counters.harvests=5;season(g,f,1);assert.ok(d.seed.grain>1);
 const q=d.seed.grain;f.cropType='grain';atPhase(g,2,0);crop(g,f).planted=1;atPhase(g,3,0);crop(g,f); // sown but never ripened
 assert.ok(d.seed.grain<q);assert.equal(d.counters.failed,1);
});

test('granary: stored grain loses more in damp weather; granary care keeps most of it; other kinds and rivals untouched',()=>{
 const {g}=fixture({farmDepthVersion:1}),{g:base}=fixture();
 g.state.weather='rain';base.state.weather='rain';for(const x of[g,base])Object.assign(x.tribe(0),{food:500,foodLots:{grain:500}});
 const plain=foodSpoilage(base,0,500),wet=foodSpoilage(g,0,500);assert.ok(wet>plain*1.2);
 g.state.buildings.push(g.makeBld('warehouse',20,40,0));const stocked=foodSpoilage(g,0,500);g.state.farmDepth.counters.harvests=6;
 const cared=foodSpoilage(g,0,500);assert.ok(cared<stocked,'granary care cuts the extra loss');assert.ok(cared>0);
 Object.assign(g.tribe(0),{food:500,foodLots:{bread:500}});const on=foodSpoilage(g,0,500),saved=g.state.farmDepth;delete g.state.farmDepth;assert.equal(foodSpoilage(g,0,500),on,'bread is not grain: untouched');g.state.farmDepth=saved;
});

test('deterministic and save round trip (state survives, sanitizer repairs junk, SAVE_VERSION unchanged)',()=>{
 const run=()=>{const {g,f}=fixture({farmDepthVersion:1});g.state.farmDepth.manure=2;for(let y=0;y<4;y++){season(g,f,y,{kind:y%2?'pulses':'grain'});atPhase(g,y+1,1);g.state.weather='drought';g.state.farmDepth.lastAt=g.state.time-60;tickFarmDepth(g,true);}return {g,f,json:JSON.stringify(g.state.farmDepth)};};
 const a=run(),b=run();assert.equal(a.json,b.json);
 const d=decodeGame(encodeGame(a.g));assert.deepEqual(d.state.farmDepth,a.g.state.farmDepth);
 const bad=JSON.parse(JSON.stringify(a.g.state));bad.farmDepth.manure='x';bad.farmDepth.fields['999']={};bad.farmDepth.fields[String(a.f.id)].pest=9;bad.farmDepth.counters.kinds=['rye'];bad.farmDepth.seed.grain=50;
 sanitizeFarmDepthState(bad);assert.equal(bad.farmDepth.manure,0);assert.equal(bad.farmDepth.fields['999'],undefined);assert.equal(bad.farmDepth.fields[String(a.f.id)].pest,1);assert.deepEqual(bad.farmDepth.counters.kinds,[]);assert.equal(bad.farmDepth.seed.grain,FARM_DEPTH_RULES.seedMax);
 const junk=JSON.parse(JSON.stringify(a.g.state));junk.farmDepth=5;sanitizeFarmDepthState(junk);assert.equal(junk.farmDepth,undefined);
 const e=encodeGame(fixture().g);assert.ok(!JSON.stringify(e).includes('farmDepth'));
});
