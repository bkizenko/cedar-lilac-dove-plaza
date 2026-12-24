import test from 'node:test';
import assert from 'node:assert/strict';
import {waterSurfaceAt} from '../src/game/localWater.ts';
import {waterNavigation,requestWaterNavigation,waterNavigationPreparationStatus} from '../src/game/waterNavigation.ts';
import {referenceWaterNavigation} from './helpers/water-navigation-reference.mjs';

class Coast {
  constructor(n=96,size=n*2){
    this.world={size,waterY:0,baseWaterY:0,heights:new Float32Array(n*n).fill(.4),waterfalls:[]};
    this.state={time:0,walkDirty:false,buildings:[],worldOptions:{flowFieldVersion:1}};
    this.walk=new Uint8Array(n*n);
    this.revision=0;
    this.heights=0;
    this.levels=0;
  }
  navigationRevision(){return this.revision;}
  terrainRevision(){return 0;}
  height(x,z){
    this.heights++;
    const n=Math.sqrt(this.walk.length),cell=this.world.size/n;
    return this.world.heights[Math.floor((z+this.world.size/2)/cell)*n+Math.floor((x+this.world.size/2)/cell)];
  }
  waterAt(x,z){this.levels++;return waterSurfaceAt(this.world,x,z);}
  rebuildWalk(){this.revision++;}
}
function exact(g,only,actual=waterNavigation(g,only)){
  const expected=referenceWaterNavigation(g,only);
  assert.equal(actual.grid.findIndex((v,i)=>v!==expected.grid[i]),-1,'first differing travel cell');
  assert.deepEqual(actual.labels,expected.labels);
}
test('a sea-only tide crosses a shoal while weather stays fixed in both modes',()=>{
  const g=new Coast();
  const center=g.walk.length/2+48;
  for(const tide of [0,.2,-.1]){
    g.world.seaTideY=tide;
    g.rebuildWalk();
    for(const only of [true,false]){
      const nav=waterNavigation(g,only);
      assert.equal(nav.grid[center],Number(tide>.1));
      exact(g,only,nav);
    }
  }
});
test('a tide during cooperative preparation discards the previous samples',()=>{
  const g=new Coast(128);
  assert.equal(requestWaterNavigation(g,true).status,'pending');
  g.world.seaTideY=.2;
  let result;
  for(let i=0;i<500;i++){
    g.state.time+=.1;
    result=requestWaterNavigation(g,true);
    if(result.status==='ready')break;
  }
  assert.equal(result.status,'ready');
  assert.ok(waterNavigationPreparationStatus(g).restarts>0);
  exact(g,true,result.navigation);
});
test('open sea samples each cell at most once, including across yield boundaries',()=>{
  const g=new Coast(130);
  g.world.heights.fill(-1);
  const nav=waterNavigation(g,true);
  assert.ok(g.heights<=g.walk.length,String(g.heights));
  assert.ok(g.levels<=g.walk.length,String(g.levels));
  exact(g,true,nav);
});
test('coast cliffs, fractional spacing and inland pools match direct samples',()=>{
  for(const size of [260,127.3,391]){
    const g=new Coast(130,size);
    g.world.heights.forEach((_,i,a)=>{a[i]=i%37===0?4:i%5===0?.9:-1;});
    g.world.waterHeights=Float32Array.from({length:81},(_,i)=>i%3===0?2:0);
    for(const only of [false,true])exact(g,only);
  }
});
