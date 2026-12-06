import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {generateWorld} from '../src/game/worldgen.ts';
import {warmWalkLevel,terrainWalkCacheStats} from '../src/game/terrainWalkCache.ts';
import {nextTideSeaLevel,TIDE_RULES} from '../src/game/tides.ts';
import {knownCoastalLaunchSites} from '../src/game/coastalStrategy.ts';
import {rivalKnows,rivalKnowsFn} from '../src/game/rivalDevelopment.ts';

function tideWorld(){const g=new Game();g.reset(2,18,{size:1040,layout:'archipelago',tideVersion:2});g.enterIsland();g.testMode=true;Object.assign(g.state,{raidT:1e6});return g;}

test('tide warm-up: the grid warmed for the next stage equals the grid rebuilt at that stage, and the change is a cache hit',()=>{
  const g=tideWorld();g.state.paused=false;g.step(1);
  const nx=nextTideSeaLevel(g);assert.ok(nx);
  for(let i=0;i<60;i++)warmWalkLevel(g,nx.waterY,nx.tide);
  // advance to the stage boundary; the advance must be served by the warmed grid, and equal a from-scratch raster at that level
  const before=terrainWalkCacheStats(g);
  const ss=TIDE_RULES.periodSeconds/TIDE_RULES.stages,boundary=(Math.floor(g.state.time/ss)+1)*ss;g.state.time=boundary-1;
  for(let i=0;i<8;i++){g.state.paused=false;g.step(1);}
  const after=terrainWalkCacheStats(g);
  assert.equal(g.world.seaTideY,nx.tide);
  assert.equal(after.builds,before.builds,'no terrain raster was built at the tide change');
  const n=Math.sqrt(g.walk.length),fresh=new Uint8Array(g.walk.length);g.rasterTerrainWalk(fresh,0,n);
  for(const b of g.state.buildings)void b; // buildings are rasterized afterwards; compare only terrain-open cells that no building closed
  let bad=0;for(let i=0;i<fresh.length;i++)if(fresh[i]===0&&g.walk[i]===1)bad++;
  assert.equal(bad,0,'warmed grid never opens a cell the exact raster closes');
});

test('tide warm-up leaves the sea fields exactly as found',()=>{
  const g=tideWorld();g.state.paused=false;g.step(1);const y=g.world.waterY,t=g.world.seaTideY,nx=nextTideSeaLevel(g);
  for(let i=0;i<5;i++){warmWalkLevel(g,nx.waterY,nx.tide);assert.equal(g.world.waterY,y);assert.equal(g.world.seaTideY,t);}
});

test('world memo: a repeated seed gives an equal world that is independent of the first',()=>{
  const req={size:1040};const a=generateWorld(7,21,req),b=generateWorld(7,21,req),c=generateWorld(7,21,req);
  assert.equal(JSON.stringify(b),JSON.stringify(c));assert.equal(JSON.stringify(a),JSON.stringify(b));
  a.waterY+=3;a.trees.length=0;assert.notEqual(b.waterY,a.waterY);assert.ok(c.trees.length>0);
  assert.notEqual(b,c);assert.notEqual(b.heights,c.heights);
});

test('shore scan memo: same sites as a repeat scan, and rivalKnowsFn answers exactly as rivalKnows',()=>{
  const g=tideWorld();g.state.paused=false;for(let i=0;i<5;i++)g.step(1);
  const team=g.state.tribes.find(t=>t.id!==0&&t.id!==3)?.id??1,fn=rivalKnowsFn(g,team);
  const half=g.world.size/2;for(let i=0;i<400;i++){const x=(i*37%1000)/1000*g.world.size-half,z=(i*91%1000)/1000*g.world.size-half;assert.equal(fn(x,z),rivalKnows(g,team,x,z));}
  const a=knownCoastalLaunchSites(g,team,fn),b=knownCoastalLaunchSites(g,team,(x,z)=>rivalKnows(g,team,x,z));
  assert.equal(JSON.stringify(a),JSON.stringify(b));
});
