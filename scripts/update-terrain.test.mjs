import test from 'node:test';
import assert from 'node:assert/strict';
import {expectedTerrain,markUpdate,resumeUpdate} from '../src/game/updateResume.ts';
import {updateTerrain} from '../src/game/updateTerrain.ts';

function fixture(){
 let value=null;
 const store={getItem:()=>value,setItem:(_,v)=>{value=v;},removeItem:()=>{value=null;}};
 const g={state:{seed:42,time:15,speed:16,paused:true,excavations:[{x:1,z:5,depth:1}]},
  world:{size:1040,segs:1,heights:new Float32Array([1,2,3,4]),baseWaterY:0,
   waterHeights:new Float32Array([3,4,5,6]),waterBodies:[{x:15}],rivers:[{pts:[{x:7,z:11}]}],features:[{kind:'lake'}],
   bankTerrain:{subdivisions:1,tiles:[{key:14,x:1,z:2,heights:[1,2,3,4]}]}}};
 const e={game:g,view:{look:{x:52,y:19,z:-8},pitch:1.1,dist:56,yaw:.32},
  focusMinimap(x,z){this.view.look={x,y:-1,z};}};
 return {e,store};
}
test('terrain at the same seed and tick must match before restoring either camera or speed',()=>{
 for(const testMode of [false,true]){
  for(const change of [
   g=>{g.world.heights[3]+=.001;},g=>{g.world.bankTerrain.tiles[0].heights[2]+=.000001;},
   g=>{g.world.waterHeights[2]++;},g=>{g.world.waterBodies[0].x++;},g=>{g.world.rivers[0].pts[0].z++;},
   g=>{g.world.features=[];},g=>{g.state.excavations[0].depth++;},g=>{g.world.baseWaterY++;},
   g=>{g.world.size*=2;},g=>{g.state.seed++;},
  ]){
   const {e,store}=fixture();e.game.testMode=testMode;
   markUpdate(e,false,store);
   assert.equal(expectedTerrain(store),updateTerrain(e.game));
   e.view={};e.game.state.speed=1;
   change(e.game);
   assert.equal(resumeUpdate(e,store),false,String(change));
   assert.deepEqual(e.view,{});assert.equal(e.game.state.speed,1);assert.equal(e.game.state.paused,true);
   assert.equal(store.getItem(),null);
  }
 }
});
test('restore height and pitch, ignore seasonal water and refuse damaged update metadata',()=>{
 const {e,store}=fixture(),camera=structuredClone(e.view);
 markUpdate(e,false,store);
 const m=JSON.parse(store.getItem());
 e.game.world.waterY=1;e.game.world.seaTideY=.3;
 e.view={};assert.equal(resumeUpdate(e,store),true);
 assert.deepEqual(e.view,camera);assert.equal(e.game.state.paused,false);
 for(const bad of [{terrain:undefined},{terrain:42},{version:42},{pitch:-1},{y:'20'}]){
  store.setItem('',JSON.stringify({...m,...bad}));
  assert.equal(resumeUpdate(e,store),false);
 }
 const legacy={...m,terrain:undefined,version:undefined,pitch:undefined,y:undefined};
 store.setItem('',JSON.stringify(legacy));
 assert.equal(resumeUpdate(e,store),true);
 assert.throws(()=>markUpdate(e,false,{...store,setItem(){}}),/bookmark/);
});
