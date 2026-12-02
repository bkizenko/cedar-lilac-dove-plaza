// STAB1 / BT4-2, BT4-3: the real new-game path (reset + enterIsland, no building at all, Full Hearthwild) must not starve a passive player.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
const SEED=-1640543864;
function seeded(fn){const real=Math.random;let s=12345;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};try{return fn();}finally{Math.random=real;}}
function start(auto){const g=new Game();g.reset(SEED,21,{difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.checkVictory=()=>{};if(auto)g.setAutoWork(true);return g;}
function run(g,seconds,banners=[]){const ob=g.banner.bind(g);g.banner=(m,...a)=>{banners.push(m);return ob(m,...a);};
 while(g.state.time<seconds&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);}return banners;}
const mine=g=>g.state.units.filter(u=>u.team===0&&u.hp>0);
test('a real start has no building; Auto work lays out the first hearth and hut itself and the band lives',{timeout:600000},()=>seeded(()=>{
 const g=start(true);assert.equal(g.state.buildings.filter(b=>b.team===0).length,0,'the real start has no building');
 run(g,900);
 const types=g.state.buildings.filter(b=>b.team===0&&b.hp>0).map(b=>b.type);
 assert.ok(types.includes('hearth'),'Auto work placed a hearth: '+types);assert.ok(types.includes('hut'),'Auto work placed a hut: '+types);
 assert.ok(mine(g).length>=5&&!g.state.ended);assert.ok(g.tribe(0).food>0);
}));
test('Auto work off: a loud alert says nobody works, and idle people are sent to Food before the larder empties',{timeout:600000},()=>seeded(()=>{
 const g=start(false);const banners=run(g,900);
 assert.ok(banners.some(m=>/Nobody is working/.test(m)),'loud early alert: '+banners.join(' | '));
 assert.ok(banners.some(m=>/sent to gather food/.test(m)),'idle people were put on Food');
 assert.ok(mine(g).length>=5&&!g.state.ended,'nobody starved');assert.ok(g.tribe(0).food>0);
}));
test('FOOD1 / BT5-2: from a real hall-less start Auto work grows the village (births at the hearth), quarries stone, and does not pile up storehouses',{timeout:900000},()=>seeded(()=>{
 const g=start(true);run(g,2700);
 const mineB=g.state.buildings.filter(b=>b.team===0&&b.hp>0),n=t=>mineB.filter(b=>b.type===t).length;
 assert.ok(!g.state.ended,'the village lives');
 assert.ok(mine(g).length>=15,'population grew to 15+ by year 2: '+mine(g).length);
 assert.ok(n('hut')+n('house')>=2,'more housing was added');
 assert.ok(n('quarry')>=1,'Auto work quarries stone');
 assert.ok(n('warehouse')<=1+Math.ceil(mine(g).length/4),'storehouses are capped: '+n('warehouse'));
 assert.ok(n('farm')>=1&&g.tribe(0).cultivated?.length>0,'cultivation known and a field laid out');
}));
