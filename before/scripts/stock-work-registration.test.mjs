import test from 'node:test';
import assert from 'node:assert/strict';
import {stockWork,knowsStockWork,stuffWanted} from '../src/game/methods/stockWork.ts';

test('stock work keeps the old age rule before setup and binds all three methods rules on startup',async()=>{
 const g={state:{}};
 assert.equal(knowsStockWork(g,1,'boilBrine',true),true);
 assert.equal(knowsStockWork(g,1,'boilBrine',false),false);
 assert.equal(stuffWanted(g,1,'salt'),false);
 await import('../src/game/methods/index.ts');
 const rules=await import('../src/game/methods/stockWorkRules.ts');
 for(const name of ['knowsStockWork','noteStockWork','stuffWanted'])assert.equal(stockWork[name],rules[name]);
 assert.equal(knowsStockWork(g,1,'boilBrine',true),true);
 assert.equal(knowsStockWork(g,1,'boilBrine',false),false);
});
