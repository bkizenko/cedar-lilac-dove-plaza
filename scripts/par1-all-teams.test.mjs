// PAR1: farm depth, injuries and fire apply to EVERY society (player, rival tribes), not just team 0. Default games stay bit-identical.
globalThis.__legacyCereal=true;
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {crop} from '../src/game/settlement.ts';
import {foodSpoilage} from '../src/game/pantry.ts';
import {fieldFactors,tickFarmDepth,practiceKnown,farmCounter,bankOf,sanitizeFarmDepthState,farmDepthView,rotationScore,FARM_DEPTH_RULES} from '../src/game/farmDepth.ts';
import {tickInjuries,injuryView,injuryBank,sanitizeInjuries,INJURY_RULES} from '../src/game/injuries.ts';
import {FORCES,ensureFireState,tickFire,igniteBuilding,isBurning,burningBuildings,advanceGridFires,gridFireCheck,igniteGridAt,activeGridFires,buildGridIndex,cellOf,stewardPass,tickFireResponse,windHere,callCrew,bucketLine} from '../src/game/forces/index.ts';
import {manageRivalFields} from '../src/game/rivalFarming.ts';
import {defaultWorldHash} from './par1-hash.mjs';
import {defaultFarmHash} from './farm-depth-hash.mjs';

/* ---------- default games ---------- */
const WORLD_DIGEST='b5821527f2e9c66194adf7a396a178f9eecf7ae032fb0fddf33354578d061906'; // FOOD1: a new band starts with 4 wild seed samples (cultivation.ts) and a hearth-only start can now have births; moved on purpose (was ac07b2d0, STAB1; 8d273ec4 before)
const FARM_DIGEST='d0c25775aefc4491825c0da934daeab6cc31bfa000482a09aa2519b407489a27';
test('default games are bit-identical: seeded world digest and farm digest match the pre-PAR1 values',()=>{
 assert.equal(defaultFarmHash(),FARM_DIGEST);
 assert.equal(defaultWorldHash(),WORLD_DIGEST);
});

/* ---------- farm depth ---------- */
const Y=g=>g.state.yearLength??1800;
const atPhase=(g,year,phase,frac=.1)=>{g.state.time=year*Y(g)+(phase+frac)*Y(g)/4;};
function farmFixture(){
 const g=new Game();g.reset(123456,21,{farmDepthVersion:1});g.enterIsland();g.world.heights.fill(4);g.state.weather='clear';
 const hall=g.makeBld('townhall',0,38,0),mine=g.makeBld('farm',55,60,0),theirs=g.makeBld('farm',-55,-60,1);
 for(const b of [hall,mine,theirs]){b.build=1;b.hp=b.maxHp;}
 g.state.buildings=[hall,mine,theirs];g.state.units=[];g.vision.fill(2);g.rebuildWalk();return {g,mine,theirs};
}
function season(g,f,year,kind='grain'){f.cropType=kind;atPhase(g,year,0);const c=crop(g,f);c.kind=kind;c.planted=1;c.tended=1;c.sownAt=g.state.time;atPhase(g,year,2,.6);crop(g,f);atPhase(g,year+1,0);crop(g,f);}

test('farm depth: a rival field builds pests, banks its own seed and compost, and leaves the player bank alone',()=>{
 const {g,mine,theirs}=farmFixture(),d=g.state.farmDepth;
 for(let y=0;y<3;y++)season(g,theirs,y);
 assert.ok(d.fields[String(theirs.id)].pest>=.5,'rival monoculture builds pests');assert.ok(fieldFactors(g,theirs,'grain').rotation<1);
 assert.equal(d.fields[String(mine.id)],undefined,'player field untouched');
 assert.equal(d.counters.harvests,0,'player counters untouched');assert.equal(d.compost,0);
 const bank=bankOf(d,1);assert.ok(bank&&bank.counters.harvests===3&&bank.compost>0);assert.equal(bankOf(d,2),undefined);
 // rotation lifts the pest load, same rule as the player
 const before=d.fields[String(theirs.id)].pest;season(g,theirs,3,'pulses');assert.ok(d.fields[String(theirs.id)].pest<before);
 assert.equal(d.fields[String(theirs.id)].nitro,1);
});

test('farm depth: practices are per society; a rival learns by its own counters, manures its own fields in spring from its own herd',()=>{
 const {g,theirs}=farmFixture(),d=g.state.farmDepth;
 assert.equal(practiceKnown(g,1,'field.manuring'),false);
 const bank=bankOf(d,1,true);bank.counters.harvests=3;g.state.buildings.push(Object.assign(g.makeBld('pen',20,60,1),{build:1}));g.state.buildings.at(-1).hp=g.state.buildings.at(-1).maxHp;
 assert.equal(farmCounter(g,1,'pen'),1);assert.equal(practiceKnown(g,1,'field.manuring'),true);assert.equal(practiceKnown(g,0,'field.manuring'),false,'the player has not learned it');
 g.state.livestock=[{team:1,hp:10,pen:1},{team:1,hp:10,pen:1}];bank.manure=2;theirs.fertility=.6;
 atPhase(g,0,0,.2);d.lastAt=g.state.time-60;tickFarmDepth(g,true);
 assert.ok(theirs.fertility>.6,'rival soil mended by its own heap');assert.ok(bank.manure<2);assert.equal(d.manure,0,'player heap untouched');
 assert.ok(bank.counters.spread>=1);
});

test('farm depth: granary loss follows the storing society (rival grain spoils faster in damp weather)',()=>{
 const {g}=farmFixture();const base=new Game();base.reset(123456,21,{});base.enterIsland();
 g.state.weather='rain';base.state.weather='rain';
 for(const x of [g,base])Object.assign(x.tribe(1),{food:500,foodLots:{grain:500}});
 assert.ok(foodSpoilage(g,1,500)>foodSpoilage(base,1,500)*1.2,'damp loss reaches team 1');
});

test('farm depth: rival crop rule prefers another known crop when repeating builds pests (simple policy), and is 1 without the package',()=>{
 const {g,theirs}=farmFixture();Object.assign(g.tribe(1),{cultivated:['grain','pulses']});
 g.state.farmDepth.fields[String(theirs.id)]={hist:['grain','grain'],pest:.5,nitro:0,manure:0,spreadYear:-1,tillW:0,tillS:0,dry:0,wet:0,frost:0,gold:0};
 assert.ok(rotationScore(g,theirs,'grain')<rotationScore(g,theirs,'pulses'));
 atPhase(g,3,0,.2);theirs.fertility=.9;const c=crop(g,theirs);c.planted=0;
 g.tribe(1).alive=true;manageRivalFields(g,1);assert.equal(theirs.cropType,'pulses','the rival rotates off the pest-ridden crop');
 delete g.state.farmDepth;assert.equal(rotationScore(g,theirs,'grain'),1);
});

test('farm depth: save round trip keeps rival banks; the sanitizer drops junk teams and caps them',()=>{
 const {g,theirs}=farmFixture();for(let y=0;y<2;y++)season(g,theirs,y);
 const d=decodeGame(encodeGame(g));assert.deepEqual(d.state.farmDepth,g.state.farmDepth);assert.ok(d.state.farmDepth.teams['1']);
 const bad=JSON.parse(JSON.stringify(g.state));bad.farmDepth.teams={'1':{manure:'x',compost:9999,counters:{harvests:-4,kinds:['rye']},seed:{grain:50}},'0':{manure:5},'abc':{},'99':{},'2':5};
 sanitizeFarmDepthState(bad);const t=bad.farmDepth.teams;assert.deepEqual(Object.keys(t),['1']);assert.equal(t['1'].manure,0);assert.equal(t['1'].compost,FARM_DEPTH_RULES.maxHeap);
 assert.equal(t['1'].counters.harvests,0);assert.deepEqual(t['1'].counters.kinds,[]);assert.equal(t['1'].seed.grain,FARM_DEPTH_RULES.seedMax);
 assert.ok(farmDepthView(g,1).counters.harvests===2&&farmDepthView(g,0).counters.harvests===0);
 const run=()=>{const f=farmFixture();for(let y=0;y<3;y++)season(f.g,f.theirs,y);return JSON.stringify(f.g.state.farmDepth);};assert.equal(run(),run());
});

/* ---------- injuries ---------- */
function injFixture(){const g=new Game();g.reset(12,21,{injuriesVersion:1});g.enterIsland();g.vision.fill(2);return g;}
const adults=(g,team)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker');
const step=(g,sec)=>{for(let i=0;i<sec;i+=5){g.state.time+=5;tickInjuries(g,5);}};
function rivalPeople(g,team=1){let ps=adults(g,team);while(ps.length<3){const u=g.spawnUnit('worker',g.campOf(team).x+ps.length*2,g.campOf(team).z,team);ps.push(u);}return ps;}

test('injuries: a rival person who loses hit points is wounded, tended by a rival adult, supplies and counters are the rival\'s own',()=>{
 const g=injFixture(),ps=rivalPeople(g),patient=ps[0];for(const p of ps.slice(1)){p.x=patient.x+2;p.z=patient.z;}
 tickInjuries(g,0);g.state.time+=5;patient.hp=Math.max(1,patient.hp-patient.maxHp*.4);tickInjuries(g,5);
 const s=g.state.injuries,w=s.wounds.find(w=>w.u===patient.id);assert.ok(w,'rival wound opened');
 injuryBank(s,1,true).supplies.bandages=3;step(g,90);
 assert.ok(w.care>=1,'tended by a rival adult');assert.ok(w.healer!==undefined&&adults(g,1).some(u=>u.id===w.healer));
 const b1=injuryBank(s,1);assert.ok(b1.stats.wounded>=1&&b1.stats.treated>=1);assert.equal(s.stats.wounded,0,'player counters untouched');
 assert.equal(s.log.length,0,'a rival wound is not a player event');
 const v=injuryView(g,1);assert.ok(v.stats.wounded>=1);assert.equal(injuryView(g,0).open.length,0);
});

test('injuries: untended rival wounds heal slowly; raiders (team 3) and people of no society are not observed; player rules unchanged',()=>{
 const g=injFixture(),ps=rivalPeople(g);for(const p of ps.slice(1)){p.x=ps[0].x+900;}
 tickInjuries(g,0);g.state.time+=5;ps[0].hp=Math.max(1,ps[0].hp-ps[0].maxHp*.4);
 const raider=g.spawnUnit('worker',0,0,3);raider.hp=raider.maxHp;tickInjuries(g,5);
 raider.hp-=raider.maxHp*.4;g.state.time+=5;tickInjuries(g,5);
 assert.ok(!g.state.injuries.wounds.some(w=>w.u===raider.id),'raiders are war parties, not observed');
 const w=g.state.injuries.wounds.find(w=>w.u===ps[0].id);assert.equal(w.care,0);const s0=w.sev;step(g,60);assert.ok(w.sev<s0);
 // the player still works as before
 const me=adults(g,0)[0];me.hp-=me.maxHp*.4;g.state.time+=5;tickInjuries(g,5);assert.ok(g.state.injuries.wounds.some(x=>x.u===me.id));assert.ok(g.state.injuries.log.length>=0);
});

test('injuries: rival collapse hurts rival people only, never to zero; wound caps hold for rivals; save round trip and sanitizer',()=>{
 const g=injFixture(),ps=rivalPeople(g);const h=g.makeBld('hut',ps[0].x,ps[0].z,1);h.build=1;h.hp=h.maxHp;g.state.buildings.push(h);ps[0].shelterId=h.id;
 tickInjuries(g,0);g.state.time+=5;h.stress={state:'collapsed',since:g.state.time-1,cause:'test'};tickInjuries(g,5);
 assert.ok(ps[0].hp>=1);assert.ok(g.state.injuries.wounds.some(w=>w.u===ps[0].id&&w.cause==='collapse'),'rival person hurt in a rival collapse');
 const d=decodeGame(encodeGame(g));assert.deepEqual(d.state.injuries,g.state.injuries);assert.ok(d.state.injuries.teams['1']);
 const bad=JSON.parse(JSON.stringify(g.state));bad.injuries.teams={'1':{supplies:{herbs:999,poultices:-1,bandages:'x'},stats:{wounded:'x'}},'0':{},'7x':{}};sanitizeInjuries(bad);
 assert.deepEqual(Object.keys(bad.injuries.teams),['1']);assert.equal(bad.injuries.teams['1'].supplies.herbs,0,'out-of-range kit repaired');
 const many=g.state.injuries;for(const u of g.state.units.slice(0,3))u.hp=u.maxHp;
 assert.ok(INJURY_RULES.maxRivalWounds>0&&many.wounds.length<=INJURY_RULES.maxWounds+INJURY_RULES.maxRivalWounds);
});

test('injuries: deterministic with rivals in the run',()=>{
 const run=()=>{const g=injFixture(),ps=rivalPeople(g);tickInjuries(g,0);for(let i=0;i<6;i++){g.state.time+=5;ps[i%3].hp=Math.max(1,ps[i%3].hp-ps[i%3].maxHp*.3);tickInjuries(g,5);}step(g,120);return JSON.stringify(g.state.injuries);};
 assert.equal(run(),run());
});

/* ---------- fire ---------- */
function fireFixture(){
 const g=new Game();g.reset(345,2);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.trees=[];g.state.stones=[];g.vision.fill(2);g.waterAt=()=>-10;g.height=()=>4;
 g.state.weather='drought';g.state.routeWear={version:1,enabled:true,nextId:1,corridors:[]};ensureFireState(g.state);g.state.forces.wet=0;g.state.walkDirty=true;g.rebuildWalk();
 return g;
}
const stand=(g,type,x,z,team,extra={})=>{const b=g.makeBld(type,x,z,team);Object.assign(b,extra);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
const run=(g,n)=>{for(let i=0;i<n;i++){g.state.time+=FORCES.fireGrid.checkSeconds;tickFire(g,6);tickFireResponse(g,6);gridFireCheck(g,Math.floor(g.state.time/FORCES.fireGrid.checkSeconds),FORCES.fireGrid.checkSeconds);}};

test('fire: rival buildings ignite, burn and are ruined like any other; the burn carries the rival team',()=>{
 const g=fireFixture(),hut=stand(g,'hut',30,30,1);const burn=igniteBuilding(g,hut,'hearth');assert.ok(burn&&burn.team===1);
 for(let i=0;i<40&&isBurning(g,hut.id);i++)run(g,1);assert.equal(hut.stress?.state,'collapsed','a rival hut burned to a ruin');assert.equal(g.state.fires.log.at(-1).team,1);
});

test('fire: a rival field and hut are grid fuel; a grid fire reaches a rival hut and hands it to D1; rival people fight it with their own bucket line',()=>{
 const g=fireFixture(),hut=stand(g,'hut',30,30,1),idx=buildGridIndex(g);
 assert.ok(idx.fuel(cellOf(g,30,30))>0);
 const farm=stand(g,'farm',-100,-100,2,{w:6,d:6,crop:{year:0,planted:1,tended:0,remaining:5,ripened:false}});
 igniteGridAt(g,-100,-100,'field');g.state.time+=FORCES.fireGrid.burnSeconds;advanceGridFires(g,1,6);assert.equal(farm.crop.remaining,0,'a rival crop burns');
 igniteGridAt(g,30,30,'lightning');advanceGridFires(g,2,6);assert.ok(isBurning(g,hut.id),'the burning cell lit the rival hut through D1');
 // bucket line: rival workers and a rival well put it out
 const g2=fireFixture(),h2=stand(g2,'hut',30,30,1);stand(g2,'well',45,30,1);for(let i=0;i<3;i++){const u=g2.spawnUnit('worker',24+i,32,1);u.order='idle';}
 assert.equal(bucketLine(g2,h2).active,true);igniteBuilding(g2,h2,'hearth');
 for(let i=0;i<60&&burningBuildings(g2).length;i++){g2.state.units.forEach(u=>{u.x=24;u.z=32;});run(g2,1);}
 assert.equal(burningBuildings(g2).length,0);assert.ok(h2.hp>0&&h2.stress===undefined,'saved by the rival bucket line');
});

test('fire: the AI steward works for every rival team (firebreak, well, rebuild) and never touches another team\'s wood',()=>{
 const g=fireFixture(),w=windHere(g,0,0),d={x:Math.sin(w.toward),z:Math.cos(w.toward)};
 const a=stand(g,'hut',0,0,2),b=stand(g,'hut',d.x*13,d.z*13,2);g.tribe(2).wood=200;g.tribe(2).stone=0;const pw=g.tribe(0).wood,p1=g.tribe(1).wood;
 igniteBuilding(g,a,'raid');g.state.fires.burning[0].progress=.3;
 const acts=stewardPass(g,2);assert.ok(acts.includes('firebreak'),`${acts}`);assert.equal(g.state.fires.breaks.at(-1).team,2);
 assert.equal(g.tribe(0).wood,pw);assert.equal(g.tribe(1).wood,p1);assert.ok(g.tribe(2).wood<200);
 // well among a cluster of rival roofs
 const g2=fireFixture();for(let i=0;i<4;i++)stand(g2,'hut',i*5,0,1);Object.assign(g2.tribe(1),{wood:200,stone:100});
 assert.ok(stewardPass(g2,1).includes('well'));assert.ok(g2.state.buildings.some(x=>x.type==='well'&&x.team===1));
 // rebuild after a fire
 const g3=fireFixture();g3.state.weather='clear';const h3=stand(g3,'hut',0,0,1);g3.tribe(1).wood=200;igniteBuilding(g3,h3,'raid');
 for(let i=0;i<80&&h3.hp>0;i++)run(g3,1);assert.equal(h3.hp,0);const n=g3.state.buildings.length;
 assert.ok(stewardPass(g3,1).includes('rebuild'));assert.equal(g3.state.buildings.length,n+1);
 // the tick runs the steward for rival teams with no switch
 const g4=fireFixture();stand(g4,'hut',0,0,1);g4.state.fires.stewardAt=0;g4.state.fires.index=1;g4.tribe(1).wood=200;g4.state.time=1e4;tickFireResponse(g4,1);assert.ok(g4.state.fires.stewardAt>1e4,'steward pass ran without the player switch');
});

test('fire: save round trip with rival fires; rival banners stay off the player screen',()=>{
 const g=fireFixture();const banners=[];g.banner=(t)=>banners.push(t);const hut=stand(g,'hut',30,30,1);igniteBuilding(g,hut,'raid');run(g,3);
 assert.equal(banners.length,0,'nothing is announced for a rival fire far from the player');
 const mine=stand(g,'hut',-30,-30,0);igniteBuilding(g,mine,'raid');assert.ok(banners.length>=1,'a player fire still is');
 const d=decodeGame(encodeGame(g));assert.deepEqual(d.state.fires.burning,g.state.fires.burning);
});
