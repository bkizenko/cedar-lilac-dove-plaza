import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {migrateLegacyAxeWear,validWorkToolsUnit} from '../src/game/workTools.ts';

test('old axes keep their wear fraction on load only, without replacing other tools or modifying the input',()=>{
  const g=new Game();
  g.reset(31,21,{size:1040,layout:'pangaea',rulersVersion:2});
  g.enterIsland();
  const raw=encodeGame(g);
  const pickaxe={id:'stonePick',left:55};
  const rows=[['copperAxe',600,450],['ironAxe',1235,1140],['copperAxe',640,480],['ironAxe',1300,1200]];
  const ids=rows.map(([id,left],i)=>{
    const u=raw.state.units[i];
    u.workTools={axe:{id,left},pickaxe};
    return u.id;
  });
  assert.throws(()=>validateGameSnapshotForWrite(raw),/validWorkToolsUnit/);
  let copy=raw;
  for(let n=0;n<2;n++){
    const restored=decodeGame(copy);
    copy=encodeGame(restored);
    validateGameSnapshotForWrite(copy);
    rows.forEach(([id,left,expected],i)=>{
      assert.equal(raw.state.units[i].workTools.axe.left,left);
      const worker=copy.state.units.find(u=>u.id===ids[i]);
      assert.deepEqual(worker.workTools,{axe:{id,left:expected},pickaxe});
    });
  }
});

test('current wear stays exact, and invalid tools outside the historical range still fail',()=>{
  for(const [id,left,valid] of [
    ['copperAxe',480,true],['ironAxe',1199.75,true],['ironAxe',0,true],
    ['copperAxe',640.01,false],['ironAxe',1300.01,false],['stoneAxe',421,false],
    ['copperAxe',-1,false],['ironAxe','1220',false],['ironAxe',Infinity,false],
    ['ironAxe',NaN,false],['unknown',620,false],['stonePick',10,false]
  ]){
    const u={workTools:{axe:{id,left}}};
    migrateLegacyAxeWear(u);
    assert.equal(u.workTools.axe.left,left);
    assert.equal(validWorkToolsUnit(u),valid);
  }
  const wrong={workTools:{pickaxe:{id:'ironAxe',left:1250}}};
  migrateLegacyAxeWear(wrong);
  assert.equal(validWorkToolsUnit(wrong),false);
});
