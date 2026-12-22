import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {Game} from '../src/game/sim.ts';
import {HusbandryControls} from '../src/ui/HusbandryControls.tsx';
import {HerdGuide,herdGuideRows} from '../src/ui/HerdGuide.tsx';
import {penConditions} from '../src/ui/penConditions.ts';
import {penPlacementSummary,surveyPenPasture} from '../src/game/penPasture.ts';
import {PENNABLE_WILD} from '../src/game/animalSpecies.ts';
import {slaughterYield} from '../src/game/penNutrition.ts';

function setup(){
 const g=new Game();g.reset(42,10);g.enterIsland();g.world.heights.fill(4);
 const b=g.makeBld('pen',20,30,0);g.state.buildings.push(b);g.state.time=100;
 const t=g.tribe(0);t.animalProcessingVersion=1;
 g.state.livestock=['goat','sheep'].map((species,i)=>({id:g.id(),species,x:b.x+i,z:b.z,y:4,hp:10,maxHp:10,team:0,pen:b.id,sex:'female',born:-2000,tamedAt:0,hunger:0,milk:i?0:2.6,pregnancy:0,...(i?{fleece:{version:1,units:3.5,grownUnits:3.5,shearedUnits:0}}:{})}));
 const html=()=>render(React.createElement(HusbandryControls,{engine:{game:g,dispatchEpoch:2},pen:b.id}));
 return {g,b,html,t};
}
test('live pen card presents four accessible conditions, stock, one search per species and automatic harvest before advanced controls',()=>{
 const {g,b,html,t}=setup();t.survival.waterLiters=0;
 b.penPolicy='harvest';
 const before=JSON.stringify(g.state),page=html(),top=page.split('<details')[0];
 assert.equal((top.match(/role="meter"/g)||[]).length,4);
 for(const m of ['Food','Water','Bedding','Space'])assert.ok(top.includes('aria-label="'+m+'"'));
 assert.match(top,/Refill village water/);assert.match(top,/2 milk · 3 fleece/);
 assert.match(top,/aria-pressed="true"[^>]*>Milk &amp; shear/);assert.match(top,/Cull surplus/);
 assert.doesNotMatch(top,/Slaughter|Handling history/);
 assert.ok(page.includes('raw meat'));assert.ok(page.includes('Hide clothing'));
 assert.equal(JSON.stringify(g.state),before);
 assert.match(page,/<details class="hw-pen-advanced"><summary>Advanced<\/summary>/);
 const animals=g.state.livestock;g.state.livestock=[];
 const empty=html().split('<details')[0];
 assert.match(empty,/Find and capture sheep/);assert.match(empty,/Milk &amp; shear/);
 assert.doesNotMatch(empty,/Grazing|Handler history|Slaughter/);
 g.state.livestock=animals;
 const conditions=penConditions(g,b,g.state.livestock);assert.equal(conditions.meters[1].fill,0);
 b.penWater={liters:6};b.penBedding={units:4};
 const next=penConditions(g,b,g.state.livestock);
 assert.equal(next.meters[1].fill,6/next.water.capacity);assert.equal(next.meters[2].fill,.5);
 g.state.livestock[1].species='pig';b.pasture={feed:0,condition:1,care:1};
 assert.equal(penConditions(g,b,g.state.livestock).meters[0].tone,'urgent','grass cannot feed pigs');
 delete g.state.survivalVersion;
 assert.equal(penConditions(g,b,g.state.livestock).meters[1].value,'Off');
});
test('knowledge uses real species, feed, slaughter tables and actual terrain capacity for drag sizes',()=>{
 const {g,b}=setup();
 delete g.state.fauna;
 assert.equal(herdGuideRows(g,'boar').length,0);
 g.state.fauna={version:1,extinct:{}};
 assert.equal(herdGuideRows(g).length,PENNABLE_WILD.length);
 const guide=render(React.createElement(HerdGuide,{game:g,search:'pig'}));
 assert.match(guide,/Plant feed year-round/);assert.ok(guide.includes(slaughterYield('pig').meat+' raw meat'));
 assert.doesNotMatch(guide,/Chicken|Fleece for wool/i);
 const before=g.state.nextId;
 for(const w of [10,20,30]){
  const p={x:b.x,z:b.z,w,d:10},n=surveyPenPasture(g,{id:b.id,...p}).eligibleCapacity;
  assert.equal(parseInt(penPlacementSummary(g,p,p),10),n);
 }
 assert.equal(g.state.nextId,before);
});
