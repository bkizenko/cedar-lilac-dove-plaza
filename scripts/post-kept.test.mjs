// "If I give an order people should do it until I send a new one": an alarm does not dissolve a post.
import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,coreStartOptions,defaultStartOptions}=await import('../src/game/startOptions.ts');const {mulberry32}=await import('../src/game/rng.ts');
test('a guard sent to a post is still a guard there after a raid',()=>{
 let kept=0,all=0;for(let k=0;k<4;k++){Math.random=mulberry32(k+1);const g=new Game(5);g.reset(5,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:2})).request);g.started=true;g.awaitingStart=false;g.state.wildlife=[];
  const h=g.campOf(0),at=g.findDryFoundation('barracks',h.x+30,h.z,200),u=g.spawnUnit('spearman',at.x,at.z,0);u.militia=true;g.clearSelect();g.selectEntity(u,true);g.issueMove(at.x+1,at.z);g.clearSelect();
  const e=g.spawnUnit('archer',at.x+14,at.z,3);e.militia=true;g.tribe(3).hostile=true;e.order='attack';e.target=u;const run=n=>{for(let i=0;i<n;i++){g.state.paused=false;delete g.state.encounter;g.step(.1);}};
  run(60);if(u.hp<=0)continue;e.hp=0;run(300);all++;if(u.type==='spearman'&&u.militia&&u.stationOnArrival&&Math.hypot(u.x-at.x,u.z-at.z)<5)kept++;}
 assert.ok(all>=3);assert.equal(kept,all);
});
