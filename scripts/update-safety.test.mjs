import test from 'node:test';
import assert from 'node:assert/strict';
import {saveBeforeUpdate} from '../src/ui/hearth/UpdateReady.tsx';
function game(){return{game:{state:{paused:false}},sessionEpoch:1,setPaused(p){this.game.state.paused=p;},async saveNow(){return{saved:true}}};}
test('the release switch waits for a real save, pauses during it and leaves a failed save open',async()=>{
 for(const kind of ['ok','throw','failed','changed','test-lab']){
  const g=game();let reloads=0;
  g.game.testMode=kind==='test-lab';
  g.saveNow=async()=>{assert.equal(g.game.state.paused,true);if(kind==='throw')throw Error('disk');if(kind==='changed')g.sessionEpoch++;return{saved:kind!=='failed'};};
  await saveBeforeUpdate(g,()=>reloads++);
  assert.equal(reloads,kind==='ok'?1:0,kind);
  if(kind==='throw'||kind==='failed')assert.equal(g.game.state.paused,false);
 }
});
import {markUpdate,resumeUpdate} from '../src/game/updateResume.ts';
import {readyToSwitch} from '../src/ui/hearth/UpdateReady.tsx';
import {saveStorage} from '../src/game/saveStore.ts';
import {SAVE_KEY} from '../src/game/constants.ts';
import {Engine} from '../src/game/engine.ts';

test('one automatic update restores the same world, clock, pause, 8x and camera only once',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const e={game:{world:{size:1040},state:{seed:44,time:310,speed:8,paused:true},started:true},commandReady:true,
   view:{look:{x:50,z:-90},dist:43,yaw:.54},focusMinimap(x,z){this.view.look={x,z};}};
 assert.equal(readyToSwitch(e),true);
 for(const paused of [true,false]){
  const old=structuredClone(e.view);
  markUpdate(e,paused,store);e.view={};e.game.state.speed=1;
  assert.equal(resumeUpdate(e,store),true);assert.deepEqual(e.view,old);
  assert.equal(e.game.state.paused,paused);assert.equal(e.game.state.speed,8);
  assert.equal(resumeUpdate(e,store),false);
 }
 markUpdate(e,false,store);e.game.state.seed++;assert.equal(resumeUpdate(e,store),false);
 e.game.state.placing='pen';assert.equal(readyToSwitch(e),false);
 e.game.state.placing=null;e.game.testMode=true;assert.equal(readyToSwitch(e),false);
});
test('the actual update barrier awaits long writes, blocks reload on pending, stale or failed storage, and keeps the protected copy',async()=>{
 const prior=globalThis.localStorage,values=new Map([[SAVE_KEY+':protected','manual']]);
 globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const flush=saveStorage.flush,status=saveStorage.status;
 try{
  for(const mode of ['ok','pending','stale','throw','failed','changed']){
   let reloaded=0,flushed=false;
   const e=Object.assign(Object.create(Engine.prototype),{game:{state:{paused:false}},autosave:{invalidate(){}},pushHud(){},disposed:false,workerHost:null});
   e.checkpointSaver={async save(kind,deliberate){
    assert.equal(kind,'village');assert.equal(deliberate,false);assert.equal(e.game.state.paused,true);
    if(mode==='failed')return {status:'failed',reason:'Disk full'};
    if(mode==='changed')e.game.state={paused:false};
    values.set(SAVE_KEY,'v1');return {status:'committed',checkpoint:{serialized:'v1'}};
   }};
   saveStorage.flush=async()=>{await Promise.resolve();flushed=true;if(mode==='stale')values.set(SAVE_KEY,'newer');if(mode==='throw')throw Error('Disk full');};
   saveStorage.status=()=>({pending:mode==='pending'?1:0});
   const error=await saveBeforeUpdate(e,()=>{assert.ok(flushed);reloaded++;});
   assert.equal(reloaded,mode==='ok'?1:0,mode+' '+error);
   if(mode!=='ok')assert.equal(e.game.state.paused,false);
   assert.equal(values.get(SAVE_KEY+':protected'),'manual');
  }
 }finally{saveStorage.flush=flush;saveStorage.status=status;globalThis.localStorage=prior;}
});
