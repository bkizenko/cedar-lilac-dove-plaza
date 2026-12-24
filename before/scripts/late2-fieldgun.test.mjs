// LATE2 piece 3: the field gun (Industrial Age artillery). Cast at the ironworks, crewed from the barracks, rivals follow the same rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {SAVE_VERSION,UNITS,AGE_STAT} from '../src/game/constants.ts';
import {beginProduction,productionIssue,PRODUCTION_RECIPES,ITEM_NAMES} from '../src/game/production.ts';
import {INDUSTRY_RULES,INDUSTRY_RECIPE_AGE} from '../src/game/ladder/industry.ts';
import {tickLadderGoods} from '../src/game/ladder/ladderA.ts';
import {INDUSTRY_METHOD_DEFS} from '../src/game/methods/defs-industrial.ts';
import {METHOD_BY_ID,methodTableProblems,methodForGate} from '../src/game/methods/index.ts';
import {unitEraIssue} from '../src/game/methodGates.ts';
import {unitItemShortfall,UNIT_ITEM_COSTS} from '../src/game/lateAgeRules.ts';
import {heavyEquip} from '../src/game/rivalOperations.ts';
import {ROLE_OF} from '../src/game/combatCounters.ts';

const BASE={1:'824abd608d1931e7',42:'30ac48b633787c46'};
function fresh(seed,opts={ladderEVersion:1}){let r=seed>>>0||1;const rnd=Math.random;Math.random=()=>{r=(Math.imul(r,1103515245)+12345)>>>0;return r/4294967296;};try{const g=new Game();g.reset(seed,undefined,opts);g.enterIsland();return g;}finally{Math.random=rnd;}}
const digest=g=>{const s=encodeGame(g);delete s.savedAt;return createHash('sha256').update(JSON.stringify(s)).digest('hex');};
function legal(g,type,origin){for(let r=12;r<=96;r+=4)for(let i=0;i<24;i++){const x=origin.x+Math.cos(i*Math.PI/12)*r,z=origin.z+Math.sin(i*Math.PI/12)*r;if(g.placementIssue(type,x,z,0)===null&&g.workBoard.connected(g,origin.x,origin.z,x,z))return{x,z};}return null;}
function drive(g,seconds,done){const end=g.state.time+seconds;while(!done()&&g.state.time<end){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);}assert.ok(done(),JSON.stringify({t:g.state.time,items:g.tribe(0).items,banner:g.state.banner}));}
let setup,workerId,ids={};
test.before(()=>{
 const f=nativeDairyVillage(),g=decodeGame(f.save),home=g.campOf(0);workerId=f.worker;
 const t=g.tribe(0);t.age=6;g.state.age=6;g.state.ladderE=1;
 for(const type of ['ironworks']){const p=legal(g,type,home);assert.ok(p,type);const b=g.makeBld(type,p.x,p.z,0);g.state.buildings.push(b);ids[type]=b.id;g.rebuildWalk();}
 Object.assign(t,{food:20000,foodLots:{provisions:20000},wood:600,stone:50,copper:0,iron:100});t.survival.waterLiters=1500;
 setup=encodeGame(g);validateGameSave(setup);
});

test('default worlds: no field gun, no recipe use, digest unchanged; SAVE_VERSION stays 17',()=>{
 assert.equal(SAVE_VERSION,17);assert.ok(UNITS.fieldGun&&UNITS.fieldGun.age===6);
 for(const seed of [1,42]){
  const d=fresh(seed,{});
  assert.match(unitEraIssue(d,'fieldGun',0),/no coal/);
  assert.ok(!d.snapshot().trainOptions.some(o=>o.type==='fieldGun'));
  assert.equal(digest(fresh(seed,{})).slice(0,16),BASE[seed]);
 }
 assert.ok(PRODUCTION_RECIPES.castFieldGun);assert.ok(ITEM_NAMES.fieldGun);assert.equal(INDUSTRY_RECIPE_AGE.castFieldGun,6);assert.equal(ROLE_OF.fieldGun,'archer');
});

test('casting: pig iron, steel, bronze and coke are spent from delivered stock, one gun comes out; gated by world and age',()=>{
 const I=INDUSTRY_RULES,old=decodeGame(setup);delete old.state.ladderE;
 assert.match(productionIssue(old,'castFieldGun',ids.ironworks,workerId),/no coal seams/);
 const g=decodeGame(setup),t=g.tribe(0);
 t.age=5;assert.match(productionIssue(g,'castFieldGun',ids.ironworks,workerId),/Industrial/);t.age=6;
 Object.assign(t.items,{pigIron:I.fieldGunIron,steel:I.fieldGunSteel,bronze:I.fieldGunBronze,coke:I.fieldGunCoke,fieldGun:0});
 assert.equal(beginProduction(g,'castFieldGun',ids.ironworks,workerId),true,g.state.banner);
 for(const k of ['pigIron','steel','bronze','coke'])assert.equal(t.items[k],0,k);
 drive(g,1500,()=>(t.items.fieldGun||0)===I.fieldGunOut);
 assert.equal(decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))).tribe(0).items.fieldGun,1);
});

test('crewing: the barracks lists it, it needs a gun and powder in store, spends them, and the unit exists with the table stats',()=>{
 const g=decodeGame(setup),t=g.tribe(0),I=INDUSTRY_RULES;
 const home=g.campOf(0),bp=legal(g,'barracks',home);assert.ok(bp,'barracks site');const bld=g.makeBld('barracks',bp.x,bp.z,0);bld.build=1;g.state.buildings.push(bld);g.rebuildWalk();
 t.items.fieldGun=0;t.items.gunpowder=0;
 assert.match(unitItemShortfall(g,0,'fieldGun'),/fieldGun/);
 assert.ok(g.snapshot().trainOptions.some(o=>o.type==='fieldGun'),'offered in a ladder E world at the Industrial Age');
 assert.equal(g.enqueueTrain(bld,'fieldGun'),false);
 t.items.fieldGun=I.fieldGunPieces;t.items.gunpowder=I.fieldGunPowder;
 assert.equal(unitItemShortfall(g,0,'fieldGun'),null);
 assert.equal(g.enqueueTrain(bld,'fieldGun'),true,g.state.banner);
 assert.equal(t.items.fieldGun,0);assert.equal(t.items.gunpowder,0);
 drive(g,300,()=>g.state.units.some(u=>u.team===0&&u.type==='fieldGun'));
 const u=g.state.units.find(x=>x.type==='fieldGun');assert.equal(u.hp>0,true);
 assert.ok(UNITS.fieldGun.range>UNITS.rifleman.range&&UNITS.fieldGun.dmg>UNITS.rifleman.dmg&&UNITS.fieldGun.speed<UNITS.rifleman.speed);
});

test('methods: gun founding and gun drill rows exist, gate the recipe and the unit, and parents exist',()=>{
 assert.deepEqual(methodTableProblems(),[]);
 for(const [gate,hint] of [['recipe:castFieldGun',6],['unit:fieldGun',6]]){const id=methodForGate(gate);assert.ok(id,gate);assert.equal(METHOD_BY_ID.get(id).eraHint,hint);}
 for(const d of INDUSTRY_METHOD_DEFS)for(const p of d.parents)assert.ok(METHOD_BY_ID.get(p),p);
 assert.deepEqual(Object.keys(UNIT_ITEM_COSTS.fieldGun).sort(),['fieldGun','gunpowder']);
});

test('rival parity: coal industry rivals cast field guns from their own pig iron and steel, then crew them from the same paid goods; default worlds none',()=>{
 const g=decodeGame(setup),I=INDUSTRY_RULES;
 const rivals=g.state.tribes.filter(r=>r.id!==0&&r.id!==3&&r.alive);assert.ok(rivals.length);
 for(const r of rivals){r.age=6;r.food=9000;r.iron=200;r.wood=500;r.items={pigIron:40,steel:20,coke:30,bronze:5,gunpowder:20,rifle:5};}
 for(let i=0;i<4;i++){g.state.time+=301;tickLadderGoods(g);}
 assert.ok(rivals.every(r=>r.items.fieldGun>0),'each industrial rival casts a gun');
 const r=rivals[0],camp=g.campOf(r.id),barracks=g.makeBld('barracks',camp.x+20,camp.z,r.id);barracks.build=1;g.state.buildings.push(barracks);
 const adult=g.spawnUnit('worker',camp.x,camp.z,r.id);
 const guns=r.items.fieldGun,powder=r.items.gunpowder;
 assert.equal(heavyEquip(g,r.id,adult,[barracks]),true);
 assert.ok(['fieldGun','rifleman'].includes(adult.type));
 if(adult.type==='fieldGun'){assert.equal(r.items.fieldGun,guns-1);assert.equal(r.items.gunpowder,powder-I.fieldGunPowder);assert.ok(adult.dmg>0);}
 const d=decodeGame(setup);delete d.state.ladderE;
 for(const t of d.state.tribes){t.age=6;t.food=9000;t.iron=200;t.items={pigIron:40,steel:20,coke:30,bronze:5};}
 for(let i=0;i<4;i++){d.state.time+=301;tickLadderGoods(d);}
 assert.ok(d.state.tribes.every(t=>!t.items?.fieldGun),'default worlds make none');
});

test('determinism: two runs from one save are identical with a gun in store',()=>{
 const run=()=>{let r=777;const rnd=Math.random;Math.random=()=>{r=(r*1103515245+12345)>>>0;return r/4294967296;};try{const g=decodeGame(setup);g.tribe(0).items.fieldGun=1;for(let i=0;i<40;i++){g.state.paused=false;g.step(.2);}return digest(g);}finally{Math.random=rnd;}};
 assert.equal(run(),run());
});
