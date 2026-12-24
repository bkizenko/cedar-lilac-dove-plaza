// AGE6 UI: flint is visible to the player: stores line with icon and tooltip, trade-list tip, goods icon, and flint tools in the work-tool rows.
import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';
import{flintStoreRows,tradeGoodTip,FLINT_FACT,FLINT_GOODS,FLINT_GOOD_KINDS}from'../src/ui/flintGoods.ts';
import{toolStockRows,residentToolRows,replacementRecipes}from'../src/ui/workToolModel.ts';
import{goodIconId,goodVisual}from'../src/scene/goodsVisuals.ts';import{PLAYER_TRADE_NAMES}from'../src/game/playerTrade.ts';import{ITEM_NAMES}from'../src/game/production.ts';
import{WORK_TOOLS}from'../src/game/workTools.ts';
test('AGE6 UI: stores rows list only flint goods the village holds (default worlds hold none, so show nothing)',()=>{
 assert.deepEqual(flintStoreRows(undefined),[]);assert.deepEqual(flintStoreRows({stoneAxe:3,flint:0}),[]);
 const rows=flintStoreRows({flint:7.9,flintAxe:2,flintPick:0});assert.deepEqual(rows.map(r=>[r.kind,r.count]),[['flint',7],['flintAxe',2]]);
 for(const k of FLINT_GOOD_KINDS){assert.ok(FLINT_GOODS[k].label&&FLINT_GOODS[k].emoji&&FLINT_GOODS[k].tip);}
});
test('AGE6 UI: tooltip is a plain Britannica-style fact',()=>{assert.match(FLINT_FACT,/chert/);assert.match(FLINT_FACT,/chalk and limestone/);assert.match(FLINT_FACT,/knapped/);assert.equal(FLINT_GOODS.flint.tip,FLINT_FACT);
 assert.equal(tradeGoodTip('flint'),FLINT_FACT);assert.equal(tradeGoodTip('stone'),null);});
test('AGE6 UI: flint has a label in the trade lists, an icon id and a goods visual, and an item name',()=>{
 assert.equal(PLAYER_TRADE_NAMES.flint,'Flint');assert.equal(goodIconId('flint'),'flint');assert.equal(goodVisual('flint').style,'block');assert.ok(ITEM_NAMES.flint&&ITEM_NAMES.flintAxe&&ITEM_NAMES.flintPick);
 assert.equal(goodIconId('nonsense'),'parcel');
});
test('AGE6 UI: flint tools appear in the work-tool stock and wear rows between stone and copper',()=>{
 const rows=toolStockRows({stoneAxe:1,flintAxe:2,copperAxe:1,flintPick:4});
 assert.deepEqual(rows.find(r=>r.cls==='axe').tiers.map(t=>t.id),['stoneAxe','flintAxe','copperAxe']);assert.deepEqual(rows.find(r=>r.cls==='pickaxe').tiers.map(t=>[t.id,t.count]),[['flintPick',4]]);
 const wear=residentToolRows({workTools:{axe:{id:'flintAxe',left:260}}});assert.equal(wear[0].name,'Flint axe');assert.equal(Math.round(wear[0].fraction*100),50);
 assert.ok(replacementRecipes('axe').some(r=>r.id==='flintAxe')&&replacementRecipes('pickaxe').some(r=>r.id==='flintPick'));
 assert.ok(WORK_TOOLS.flintAxe.hint.length>10);
});
test('AGE6 UI: the HUD stores pane and trade sheet wire the flint pieces in',()=>{
 const hud=fs.readFileSync('src/ui/Hud.tsx','utf8'),trade=fs.readFileSync('src/ui/NeedsTradeControls.tsx','utf8'),stock=fs.readFileSync('src/ui/FlintStock.tsx','utf8');
 assert.match(hud,/<FlintStock items=\{engine\.game\.tribe\(0\)\.items\}\/>/);assert.match(trade,/tradeGoodTip/);assert.match(stock,/GameTooltip/);assert.match(stock,/<svg/);
});
