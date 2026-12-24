// Owner: coloured squares round the larger storehouses. They were structural warnings: enlarging a store never put in the interior posts a store built
// that wide gets, so every enlarged store sagged, was boxed in amber then red, and after ten minutes fell down with the food in it.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {BUILDINGS} from '../src/game/constants.ts';
import {reviewStructures,sanitizeBuildingForces} from '../src/game/forces/buildings.ts';import {planExpansion} from '../src/game/plotExpansion.ts';import {expansionCost} from '../src/game/plots.ts';
function world(req){const g=new Game();g.reset(91,21,req);g.enterIsland();g.vision.fill(2);return g;}
function store(g,team=0){const h=g.campOf(team),w=BUILDINGS.warehouse;let s=null;for(let r=12;r<90&&!s;r+=4)for(let a=0;a<24;a++){const x=h.x+Math.cos(a/12*Math.PI)*r,z=h.z+Math.sin(a/12*Math.PI)*r;if(!g.placementIssue('warehouse',x,z,team,{w:w.w*2,d:w.d*(g.state.forces?.aisled?2:1)})){s={x,z};break;}}assert.ok(s,'room for a big store');const b=g.makeBld('warehouse',s.x,s.z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}
test('an enlarged store gets its posts, for every society, and stays sound',()=>{
 const g=world({forcesVersion:1,aisledVersion:1}),b=store(g);b.w=BUILDINGS.warehouse.w*2;
 assert.ok(planExpansion(g,b,'d'),'the second enlargement is accepted');
 assert.ok(b.expansion.posts>0,'the wider roof is charged posts');assert.ok(expansionCost(b,b.expansion).wood>expansionCost(b,{w:b.expansion.w,d:b.expansion.d}).wood);
});
test('stores enlarged in older saves are propped instead of failing',()=>{
 const g=world({forcesVersion:1,aisledVersion:1}),b=store(g);b.w*=2;b.d*=2;b.stress={v:1,state:'failing',cause:'Clear span',since:g.state.time-590,ev:0,rep:0};
 for(let i=0;i<4;i++){g.state.time+=10;reviewStructures(g);}
 assert.ok(b.hp>0&&b.aisled>=1);assert.notEqual(b.stress?.cause?.includes('Clear span'),true);
});
test('a world without posts refuses an enlargement its roofs cannot carry, and bad saved posts are dropped',()=>{
 const g=world({forcesVersion:1}),b=store(g);b.w*=2;assert.equal(planExpansion(g,b,'d'),false);assert.equal(b.expansion,undefined);
 b.expansion={w:b.w,d:b.d*2,progress:0,paid:false,posts:NaN};sanitizeBuildingForces(g.state);assert.equal(b.expansion.posts,undefined);
});
