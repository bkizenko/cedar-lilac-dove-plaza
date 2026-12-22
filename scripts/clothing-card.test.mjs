import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Game} from '../src/game/sim.ts';
import {GARMENT_KINDS} from '../src/game/textiles.ts';
import {GARMENT_WARMTH} from '../src/game/production.ts';
const {clothingRows,ClothingCard}=await import('../src/ui/ClothingCard.tsx');
const {KnowledgePanel}=await import('../src/ui/KnowledgePanel.tsx');
const {ProductionControls}=await import('../src/ui/ProductionControls.tsx');
function fixture(){
 const g=new Game();g.reset(123456);g.enterIsland();
 const b=g.makeBld('tailor',20,0,0);g.state.buildings.push(b);g.state.selBld=b;
 g.tribe(0).items={skinClothes:3,rawHide:2,woolCoat:1};
 return{g,b,engine:{game:g,dispatchEpoch:1,readModel(){throw Error('No requests during render');}}};
}
test('clothing at Knowledge and tailor reads live warmth, stock and alternative paths without changing the game',()=>{
 const {g,b,engine}=fixture();const before=JSON.stringify(g.state);
 const rows=clothingRows(g,b);
 assert.deepEqual(rows.map(r=>r.kind).sort(),[...GARMENT_KINDS].sort());
 for(const row of rows)assert.equal(row.warmth,GARMENT_WARMTH[row.kind]);
 for(const component of [ClothingCard,KnowledgePanel,ProductionControls]){
  const html=renderToStaticMarkup(createElement(component,{engine,expanded:true}));
  assert.match(html,/aria-label="Clothing"/);assert.match(html,/2 raw hides or 2 dried skins/);
  assert.match(html,/2 woven wool.*or 2 wool felt/);assert.match(html,/4 plant fibre or 1 woven bast cloth/);
  if(component===ClothingCard)assert.doesNotMatch(html,/Keep everyone clothed/);
  else assert.equal(html.match(/Keep everyone clothed/g)?.length,1);
  assert.match(html,/Survey fibre near/);assert.match(html,/inner bark/);assert.match(html,/3 stored/);
  assert.match(html,/\+0\.75°C/);assert.match(html,/\+8°C/);
 }
 assert.equal(JSON.stringify(g.state),before);
});
test('dry skin recipe handles a raw hide shortage, and missing materials give one next action',()=>{
 const {g,b}=fixture();
 const row=kind=>clothingRows(g,b).find(r=>r.kind===kind);
 assert.equal(row('skinClothes').issue,null);
 g.tribe(0).items={driedSkin:2};assert.equal(row('skinClothes').issue,null);
 g.tribe(0).items={};assert.match(row('skinClothes').issue,/Hunt or slaughter/);
 assert.match(row('lightClothes').issue,/Survey living trees/);
 g.tribe(0).items={plantFibre:4};assert.equal(row('lightClothes').issue,null);
});

test('the optional standing control reads the current order with no duplicate in Village details',()=>{
 const {g,engine}=fixture();g.state.keepWardrobe=true;
 const html=renderToStaticMarkup(createElement(ClothingCard,{engine,withWardrobeAction:true}));
 assert.match(html,/aria-pressed="true"/);assert.match(html,/Stop automatic clothing/);
 assert.doesNotMatch(renderToStaticMarkup(createElement(ClothingCard,{engine})),/Stop automatic clothing/);
});
