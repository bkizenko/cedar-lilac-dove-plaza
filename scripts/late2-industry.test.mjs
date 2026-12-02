// LATE2 Industrial depth, piece 1: brickworks (bricks) and colliery (deep coal). Opt-in under ladderEVersion, same rules for rivals.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {SAVE_VERSION,BUILDINGS,BUILD_ORDER} from '../src/game/constants.ts';
import {beginProduction,productionIssue,PRODUCTION_RECIPES,ITEM_NAMES} from '../src/game/production.ts';
import {INDUSTRY_RULES,isLadderEBuilding,INDUSTRY_RECIPE_AGE} from '../src/game/ladder/industry.ts';
import {collieryPlacementIssue} from '../src/game/ladder/ladderE.ts';
import {tickLadderGoods,holdsLode} from '../src/game/ladder/ladderA.ts';
import {INDUSTRY_METHOD_DEFS} from '../src/game/methods/defs-industrial.ts';
import {METHOD_BY_ID,methodTableProblems,methodForGate} from '../src/game/methods/index.ts';
import {buildingEraIssue} from '../src/game/methodGates.ts';

const BASE={1:'824abd608d1931e7',42:'30ac48b633787c46'};
function fresh(seed,opts={ladderEVersion:1}){let r=seed>>>0||1;const rnd=Math.random;Math.random=()=>{r=(Math.imul(r,1103515245)+12345)>>>0;return r/4294967296;};try{const g=new Game();g.reset(seed,undefined,opts);g.enterIsland();return g;}finally{Math.random=rnd;}}
const digest=g=>{const s=encodeGame(g);delete s.savedAt;return createHash('sha256').update(JSON.stringify(s)).digest('hex');};
function legal(g,type,origin){for(let r=12;r<=96;r+=4)for(let i=0;i<24;i++){const x=origin.x+Math.cos(i*Math.PI/12)*r,z=origin.z+Math.sin(i*Math.PI/12)*r;if(g.placementIssue(type,x,z,0)===null&&g.workBoard.connected(g,origin.x,origin.z,x,z))return{x,z};}return null;}
function drive(g,seconds,done){const end=g.state.time+seconds;while(!done()&&g.state.time<end){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);}assert.ok(done(),JSON.stringify({t:g.state.time,items:g.tribe(0).items,banner:g.state.banner}));}
let setup,workerId,ids={},seam;
test.before(()=>{
 const f=nativeDairyVillage(),g=decodeGame(f.save),home=g.campOf(0);workerId=f.worker;
 const t=g.tribe(0);t.age=6;g.state.age=6;g.state.ladderE=1;
 const bw=legal(g,'brickworks',home);assert.ok(bw,'brickworks site');
 seam={id:g.state.nextId++,kind:'coal',x:bw.x+14,z:bw.z+6,y:g.height(bw.x+14,bw.z+6),amount:0,maxAmt:36,regenT:0,rich:1,scale:1};
 g.state.lodes=[...(g.state.lodes??[]),seam];
 const b1=g.makeBld('brickworks',bw.x,bw.z,0);g.state.buildings.push(b1);ids.brickworks=b1.id;g.rebuildWalk();
 const cp=legal(g,'colliery',{x:seam.x,z:seam.z});assert.ok(cp,'colliery site near the seam');
 const b2=g.makeBld('colliery',cp.x,cp.z,0);g.state.buildings.push(b2);ids.colliery=b2.id;g.rebuildWalk();
 Object.assign(t,{food:20000,foodLots:{provisions:20000},wood:300,stone:50,copper:0,iron:0});t.survival.waterLiters=1500;
 setup=encodeGame(g);validateGameSave(setup);
});

test('default worlds: brickworks, colliery and bricks do not exist; default digest is unchanged; SAVE_VERSION stays 17',()=>{
 assert.equal(SAVE_VERSION,17);
 for(const seed of [1,42]){
  const d=fresh(seed,{});
  assert.match(buildingEraIssue(d,'brickworks',0),/no coal/);assert.match(buildingEraIssue(d,'colliery',0),/no coal/);
  const h=d.snapshot();assert.ok(!h.buildOptions.some(o=>isLadderEBuilding(o.type)));
  assert.equal(digest(fresh(seed,{})).slice(0,16),BASE[seed],'default world bit-identical to origin/main');
 }
 for(const k of ['fireBricks','windDeepCoal'])assert.ok(PRODUCTION_RECIPES[k],k);assert.ok(ITEM_NAMES.brick);
 assert.ok(BUILD_ORDER.includes('brickworks')&&BUILD_ORDER.includes('colliery'));
 assert.equal(BUILDINGS.brickworks.age,5);assert.equal(BUILDINGS.colliery.age,6);
});

test('colliery placement: only beside a coal seam; recipes are world gated',()=>{
 const g=decodeGame(setup);
 assert.equal(collieryPlacementIssue(g,'forge',0,0),null);
 assert.match(collieryPlacementIssue(g,'colliery',seam.x+500,seam.z),/coal seam/);
 assert.equal(collieryPlacementIssue(g,'colliery',seam.x+10,seam.z),null,'a seam run dry still has its shaft');
 const old=decodeGame(setup);delete old.state.ladderE;
 assert.match(productionIssue(old,'fireBricks',ids.brickworks,workerId),/no coal seams/);
 assert.match(productionIssue(old,'windDeepCoal',ids.colliery,workerId),/no coal seams/);
});

test('bricks: clay and coal are spent, bricks come out; the colliery nets coal after burning its own; nothing is minted',()=>{
 const g=decodeGame(setup),t=g.tribe(0),I=INDUSTRY_RULES;
 Object.assign(t.items,{clay:I.brickClay,coal:I.brickCoal+I.deepCoalBurn,brick:0});
 assert.equal(beginProduction(g,'fireBricks',ids.brickworks,workerId),true,g.state.banner);assert.equal(t.items.clay,0);assert.equal(t.items.coal,I.deepCoalBurn);
 drive(g,900,()=>(t.items.brick||0)===I.brickOut);
 assert.equal(beginProduction(g,'windDeepCoal',ids.colliery,workerId),true,g.state.banner);assert.equal(t.items.coal,0,'the pump burns coal up front');
 drive(g,900,()=>(t.items.coal||0)===I.deepCoalOut);
 assert.ok(I.deepCoalOut>I.deepCoalBurn);
 t.items.coal=0;assert.match(productionIssue(g,'windDeepCoal',ids.colliery,workerId),/coal/,'no stock, no batch');
 const r=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.equal(r.tribe(0).items.brick,I.brickOut);
});

test('methods: rows are practice-learned and gate the building and recipe keys; the table stays consistent',()=>{
 assert.deepEqual(methodTableProblems(),[]);
 for(const [gate,hint] of [['building:brickworks',5],['recipe:fireBricks',5],['building:colliery',6],['recipe:windDeepCoal',6]]){const id=methodForGate(gate);assert.ok(id,gate);assert.equal(METHOD_BY_ID.get(id).eraHint,hint,gate);}
 for(const d of INDUSTRY_METHOD_DEFS)for(const p of d.parents)assert.ok(METHOD_BY_ID.get(p),p);
 for(const k of Object.keys(INDUSTRY_RECIPE_AGE))assert.ok(PRODUCTION_RECIPES[k],k);
});

test('rival parity: coal holders at the Industrial Age work the deep shaft and any rival with coal fires bricks; default worlds none',()=>{
 const g=decodeGame(setup);
 const rivals=g.state.tribes.filter(r=>r.id!==0&&r.id!==3&&r.alive);
 for(const r of rivals){r.age=6;r.food=9000;r.iron=200;r.items={coal:12};}
 for(let i=0;i<6;i++){g.state.time+=301;tickLadderGoods(g);}
 assert.ok(rivals.some(r=>r.items.brick>0),'someone fired bricks');
 for(const r of rivals)assert.ok((r.items.brick||0)<=18+INDUSTRY_RULES.brickOut);
 const d=decodeGame(setup);delete d.state.ladderE;
 for(const r of d.state.tribes){r.age=6;r.food=9000;r.items={coal:20};}
 for(let i=0;i<6;i++){d.state.time+=301;tickLadderGoods(d);}
 assert.ok(d.state.tribes.every(r=>!r.items?.brick),'default worlds produce none');
});

test('determinism and save round trip with the new buildings standing',()=>{
 const run=()=>{let r=12345;const rnd=Math.random;Math.random=()=>{r=(r*1103515245+12345)>>>0;return r/4294967296;};try{const g=decodeGame(setup);for(let i=0;i<40;i++){g.state.paused=false;g.step(.2);}return digest(g);}finally{Math.random=rnd;}};
 assert.equal(run(),run());
 const g=decodeGame(setup);assert.ok(g.state.buildings.some(b=>b.type==='colliery')&&g.state.buildings.some(b=>b.type==='brickworks'));
 const r=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.equal(r.state.buildings.filter(b=>isLadderEBuilding(b.type)).length,2);
});
