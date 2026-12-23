import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {stageAge,productionObserver,csvFor} from './age-production-audit.mjs';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {beginProduction} from '../src/game/production.ts';
test('age qualification changes methods and ages only, not actual goods, people, or sites',()=>{
 const g=new Game();g.reset(42,21,FULL_HEARTHWILD_FLAGS);g.enterIsland();
 const resources=()=>g.state.tribes.map(t=>({food:t.food,wood:t.wood,stone:t.stone,copper:t.copper,iron:t.iron,items:structuredClone(t.items)}));
 const before=resources(),people=g.state.units.length,buildings=g.state.buildings.length;
 assert.deepEqual(stageAge(g,0),{});const methods=stageAge(g,7);
 assert.ok(methods[0].length>0);assert.ok(methods[1].length>0);
 assert.deepEqual(resources(),before);assert.equal(g.state.units.length,people);assert.equal(g.state.buildings.length,buildings);
 for(const t of g.state.tribes.filter(t=>t.id!==3&&t.alive))assert.equal(t.age,7);
 validateGameSave(encodeGame(g));assert.equal(decodeGame(encodeGame(g)).state.age,7);
});
test('observer counts a real paid production delivery once and never mislabels existing stock as output',()=>{
 const f=nativeDairyVillage(),g=decodeGame(f.save),u=g.state.units.find(u=>u.id===f.worker),t=g.tribe(0),home=g.campOf(0);
 let point;for(let r=12;r<=60&&!point;r+=4)for(let i=0;i<24&&!point;i++){const a=i*Math.PI/12,x=home.x+Math.cos(a)*r,z=home.z+Math.sin(a)*r;if(g.placementIssue('workshop',x,z,0)===null&&g.workBoard.connected(g,u.x,u.z,x,z))point={x,z};}
 assert.ok(point);const site=g.makeBld('workshop',point.x,point.z,0);g.state.buildings.push(site);g.rebuildWalk();t.wood=100;t.stone=100;t.items={...t.items,stoneAxe:1};
 const o=productionObserver(g);assert.deepEqual(o.row(0).made,{});
 assert.ok(beginProduction(g,'makeStoneAxe',site.id,u.id),g.state.banner);g.state.paused=false;
 for(let i=0;i<1200&&!o.deliveries.length;i++){g.step(.2);assert.deepEqual(g.simulationErrors,[]);}
 assert.equal(o.deliveries.length,1);assert.equal(o.deliveries[0].team,0);assert.equal(o.deliveries[0].worksite,'workshop');assert.equal(o.row(0).made.stoneAxe,1);assert.equal(o.row(0).started.makeStoneAxe,1);assert.equal(o.row(0).completed.makeStoneAxe,1);
 for(let i=0;i<10;i++)g.step(.2);assert.equal(o.row(0).made.stoneAxe,1);
 assert.match(csvFor([]),/era_goods_made_json/);
});
