// Boris 12-09: "cant save": the rulers record the game itself produced was rejected on save. A live record is repaired so saving works; a valid one is never touched.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {coreStartOptions,newWorldArgs,DEFAULT_START_OPTIONS} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {validRulersState,repairRulersState,initRulers} from '../src/game/rulersState.ts';
test('an invalid optional rulers table no longer blocks saving; a valid record is untouched',()=>{
 const a=newWorldArgs(coreStartOptions(DEFAULT_START_OPTIONS)),g=new Game();g.reset(777,21,a.request);g.enterIsland();
 g.state.rulers=initRulers(g.state.seed??777,['0','1','2']);const r=g.state.rulers;
 assert.ok(validRulersState(r));const before=JSON.stringify(r);assert.deepEqual(repairRulersState(r),[]);assert.equal(JSON.stringify(r),before);
 r.cbDebt={x:999};r.wards=[{kind:'bogus'}];assert.ok(!validRulersState(r));
 const snap=encodeGame(g);assert.ok(validRulersState(g.state.rulers));assert.ok(decodeGame(snap));
});
