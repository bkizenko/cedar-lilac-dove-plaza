// A handful of people beginning from nothing put fire, roof, field and food first; sheds, pens and more quarries wait. The same for every people.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {answerEncounter} from '../src/game/encounters.ts';import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';import {mayWait,FIRST_YEARS} from '../src/game/firstYears.ts';
const start=seed=>{const g=new Game();g.reset(seed,21,{difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.checkVictory=()=>{};g.setAutoWork(true);g.state.fullAutonomy=true;return g;};
test('fire, then a roof; no second fire before the roof, no pen for five people, sheds only with a full larder',()=>{
 const g=start(77),t=g.tribe(0),c=g.campOf(0);assert.equal(mayWait(g,0,'hearth'),false);
 const b=g.makeBld('hearth',c.x,c.z,0);b.build=1;g.state.buildings.push(b);assert.equal(mayWait(g,0,'hearth'),true);assert.equal(mayWait(g,0,'hut'),false);assert.equal(mayWait(g,0,'pen'),true);
 const h=g.makeBld('hut',c.x+9,c.z,0);h.build=1;g.state.buildings.push(h);assert.equal(mayWait(g,0,'hearth'),false);
 Object.assign(t,{food:20,foodLots:{provisions:20}});assert.equal(mayWait(g,0,'workshop'),true);assert.equal(mayWait(g,0,'farm'),false);
 Object.assign(t,{food:900,foodLots:{provisions:900}});g.state.time+=1;assert.equal(mayWait(g,0,'workshop'),false);
 for(let i=0;i<FIRST_YEARS.hands;i++)g.spawnUnit('worker',c.x+i,c.z,0).maturesAt=0;Object.assign(t,{food:20,foodLots:{provisions:20}});g.state.time+=1;assert.equal(mayWait(g,0,'pen'),false);assert.equal(mayWait(g,0,'workshop'),false);
});
test('a village left to itself has a roof, one or two quarries and more people after a year',{timeout:300000},()=>{
 const real=Math.random;let q=12345;Math.random=()=>{q=(q*1664525+1013904223)>>>0;return q/4294967296;};
 try{const g=start(77);while(g.state.time<1500&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);}
 const n=k=>g.state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type===k).length;assert.ok(n('hut')+n('house')>=1);assert.ok(n('quarry')<=2,'quarries '+n('quarry'));assert.ok(g.popNow(0)>=8,'people '+g.popNow(0));assert.deepEqual(g.simulationErrors,[]);
 }finally{Math.random=real;}
});
