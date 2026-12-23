import test from 'node:test';
import assert from 'node:assert/strict';
import {craftBenefit,equipmentBenefit} from '../src/game/craftBenefits.ts';
import {PRODUCTION_RECIPES as recipes, ITEM_NAMES,GARMENT_WARMTH} from '../src/game/production.ts';
import {WORK_TOOL_IDS,workToolRecipeId,WORK_TOOLS} from '../src/game/workTools.ts';
test('all tools use actual simulated base work rates',()=>{
 for(const id of WORK_TOOL_IDS)assert.ok(craftBenefit(recipes[workToolRecipeId(id)].outputs).startsWith('+'+Math.round((WORK_TOOLS[id].speed-1)*100)+'%'));
 assert.equal(craftBenefit(recipes.makeStoneAxe.outputs),'+50% woodcutting speed');
 assert.match(equipmentBenefit('stoneHoe'),/25% cultivation.*10% harvest/);
 assert.equal(craftBenefit(recipes.sewHideClothes.outputs),'+'+GARMENT_WARMTH.skinClothes+'°C warmth');
});
test('same save keys, simple clay stages, final use',()=>{
 assert.equal(ITEM_NAMES.greenware,'wet clay pots');
 assert.equal(ITEM_NAMES.dryWare,'dry clay pots');
 assert.match(craftBenefit(recipes.formClay.outputs),/Dry/);
 assert.match(craftBenefit(recipes.dryClayCovered.outputs),/hearth or kiln/);
 assert.equal(craftBenefit(recipes.fireClayHand.outputs),'Carry water');
});
