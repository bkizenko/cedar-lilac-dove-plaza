// TOWNHALL1: Boris: "building doesn't render ... townhall it changes all the time". The placement preview drew the town hall with the sim's NEXT id, which
// moves whenever anything takes an id, so the previewed model re-rolled between variants every few frames. The preview now holds one id per type,
// and a standing town hall's model/style key is stable across sim ticks.
import test from 'node:test';import assert from 'node:assert/strict';
import {GhostIdentity} from '../src/scene/ghostIdentity.ts';
import {carvedVariantFor} from '../src/scene/buildingStyleMap.ts';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {societyPaletteCached} from '../src/game/palette/society.ts';
import {fabricContext} from '../src/game/buildingFabric.ts';
import {skinOfTeam} from '../src/game/skinState.ts';
const hallInput=(id,seed=345)=>({worldSeed:seed,type:'townhall',id,era:1,footprint:{w:10,d:10},settlementSeed:0});
test('the raw next id re-rolls the previewed town hall (the bug), the ghost identity does not',()=>{
 const raw=new Set();for(let id=1000;id<1060;id++)raw.add(carvedVariantFor(hallInput(id))?.key);
 assert.ok(raw.size>1,'precondition: different ids give different town hall variants');
 const gi=new GhostIdentity(),keys=new Set();
 for(let n=0;n<500;n++)keys.add(carvedVariantFor(hallInput(gi.idFor('townhall',1000+n*3)))?.key);
 assert.equal(keys.size,1,'one town hall model for the whole time it is on the cursor');
});
test('ghost identity follows the type on the cursor and lets go when cleared',()=>{
 const gi=new GhostIdentity();
 assert.equal(gi.idFor('townhall',10),10);assert.equal(gi.idFor('townhall',99),10);
 assert.equal(gi.idFor('house',100),100);assert.equal(gi.idFor('house',200),100);
 gi.release();assert.equal(gi.idFor('house',300),300);
});
test('a standing town hall keeps one model/style key across sim ticks',()=>{
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.setAutoWork(true);
 for(let i=0;i<14;i++){const u=g.spawnUnit('worker',-6+i%10,2+Math.floor(i/10),0);u.ageT=40000;}
 const b={id:g.id(),kind:'building',type:'townhall',team:0,x:4,y:g.height(4,4),z:4,w:10,d:10,hp:1100,maxHp:1100,build:1};g.state.buildings.push(b);
 g.state.paused=false;const keys=new Set();
 for(let i=0;i<160;i++){g.step(.25);
  const fab=fabricContext(b),skin=skinOfTeam(g.state,b.team);
  keys.add(carvedVariantFor({worldSeed:g.state.seed,type:'townhall',id:b.id,era:fab?.built.era??(g.tribe(b.team)?.age||0),footprint:{w:b.w,d:b.d},earned:societyPaletteCached(g,b.team),settlementSeed:b.team,...(skin?{skin}:{})})?.key);}
 assert.equal(keys.size,1,[...keys].join('\n'));
});
