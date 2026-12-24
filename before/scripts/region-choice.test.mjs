import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {VALLEYS,toggleRegion} from '../src/game/startingValleys.ts';
import {MAP_PRESETS} from '../src/game/mapgen/presets.ts';
import {WORLD_SIZES} from '../src/game/worldOptions.ts';
import {defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
test('climate cards preserve all landforms, sizes and seed choices in both orders',()=>{
 for(const v of VALLEYS)for(const preset of [...MAP_PRESETS,'random'])for(const size of WORLD_SIZES)for(const seed of [undefined,0,42]){
  const base={...defaultStartOptions(),seed};
  const o=toggleRegion({...base,preset,size},v);
  assert.deepEqual(o,{...toggleRegion(base,v),preset,size});
  const a=newWorldArgs(o);
  assert.deepEqual([a.request.preset,a.request.region,a.request.size,a.seed],[preset,v.preset,size,seed]);
  assert.equal(toggleRegion(o,v).region,undefined);
 }
});
test('desert climate on island terrain survives reload',()=>{
 const g=new Game();g.reset(34567,21,{preset:'island',size:1040,region:'desert'});g.enterIsland();
 for(const s of [g.state,decodeGame(encodeGame(g)).state]){
  assert.equal(s.worldOptions.preset,'island');assert.equal(s.worldOptions.region,'desert');
 }
});
