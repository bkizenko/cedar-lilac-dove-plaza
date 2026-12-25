import test from 'node:test';import assert from 'node:assert/strict';
import {rains,skyYield,skyNews,SKY} from '../src/game/civs/seasons.ts';
import {loreFactor,learningUnder,lossUnder,REIGN} from '../src/game/civs/reign.ts';
import {seeded,world,rivals} from './civs-fixture.mjs';
import {rulerOf} from '../src/game/rulersRuntime.ts';
test('the sky: kind first years, then good and bad ones that like company, never the same in two worlds',()=>{
 let same=0,n=0,lean=0,wet=0;for(let seed=1;seed<=60;seed++){for(let y=0;y<SKY.kind;y++)assert.equal(rains(seed,y),0);for(let y=6;y<40;y++){const a=rains(seed,y),b=rains(seed,y+1);assert.ok(a>=-1&&a<=1);n++;if(a<-.45)lean++;if(a>.45)wet++;if(Math.sign(a)===Math.sign(b))same++;}}
 assert.ok(lean/n>.1&&lean/n<.33,'lean years '+lean/n);assert.ok(wet/n>.1&&wet/n<.33);assert.ok(same/n>.6,'runs of like years '+same/n);assert.notEqual(rains(1,9),rains(2,9));
 assert.match(skyNews(-.9),/failed/);assert.equal(skyNews(.1),null);
});
test('one sky, unlike fields: drought takes the dry ones, endless rain the wet ones, water led to a field saves it',()=>{
 assert.ok(skyYield(-1,.1)<.62);assert.ok(skyYield(-1,.9)>skyYield(-1,.1)+.25);assert.ok(skyYield(-1,.1,1)>skyYield(-1,.1)+.15);assert.ok(skyYield(1,.95)<.85&&skyYield(1,.1)>1.1);assert.equal(skyYield(0,.5),1);assert.ok(skyYield(-1,.1,0,true)>skyYield(-1,.1));
});
test('knowing much helps learning more, without end being in sight at once; a ruler matters for learning and for the stores, in every people',()=>{seeded(81,()=>{
 assert.equal(loreFactor(0),1);assert.ok(loreFactor(20)>loreFactor(8)&&loreFactor(8)>1.4);assert.ok(loreFactor(500)<=2.6);
 const g=world(6);for(const t of [0,...rivals(g)]){const r=rulerOf(g,t)?.ruler;if(!r?.comp)continue;const was={...r.comp};r.comp.learning=100;r.comp.stewardship=100;assert.equal(learningUnder(g,t),REIGN.learning[1]);assert.equal(lossUnder(g,t),REIGN.loss[1]);r.comp.learning=0;r.comp.stewardship=0;assert.ok(learningUnder(g,t)<.75&&lossUnder(g,t)>1.25);Object.assign(r.comp,was);}
});});
