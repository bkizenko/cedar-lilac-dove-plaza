import {updateTerrain} from './updateTerrain';
import {validSimulationSpeed} from './simulationSpeed';
import type {Engine} from './engine';

/** One navigation in this tab. This is a view bookmark, never a village save. */
const key='hearthwild:update-resume:v1';
type MarkStore=Pick<Storage,'setItem'|'getItem'|'removeItem'>;
export function markUpdate(engine:Engine,paused:boolean,storage:MarkStore=sessionStorage,savedTime=engine.game.state.time){
 const s=engine.game.state,v=engine.view;
 const terrain=updateTerrain(engine.game);
 const mark=JSON.stringify({at:Date.now(),seed:s.seed,time:savedTime,testMode:!!engine.game.testMode,
  version:2,north:true,terrain,paused,speed:s.speed,x:v.look.x,y:v.look.y,z:v.look.z,yaw:v.yaw,pitch:v.pitch,dist:v.dist});
 storage.setItem(key,mark);
 if(storage.getItem(key)!==mark){storage.removeItem(key);throw Error('Could not confirm the update bookmark');}
}
type PendingUpdate={seed:number;time:number;testMode:boolean};
/** Read separately so existing consumers of pendingUpdate keep their contract.
 * Only bookmarks from the old client may lack terrain evidence. */
export function expectedTerrain(storage?:MarkStore):string|undefined {
 try{
  const m=JSON.parse((storage??sessionStorage).getItem(key)??'null');
  if(m?.version===undefined&&m?.terrain===undefined)return undefined;
  return m?.version===2&&typeof m.terrain==='string'?m.terrain:'';
 }catch{return '';}
}
export function pendingUpdate(storage?:MarkStore):PendingUpdate|null{
 try{
  const m=JSON.parse((storage??sessionStorage).getItem(key)??'null');
  if(!m||typeof m.testMode!=='boolean'||!Number.isFinite(m.seed)||!Number.isFinite(m.time)||
     !Number.isFinite(m.at)||Date.now()-m.at>300000||m.at>Date.now()+1000)return null;
  return {seed:m.seed,time:m.time,testMode:m.testMode};
 }catch{return null;}
}
export function pendingLabUpdate(storage?:MarkStore):{seed:number;time:number}|null{
 const expected=pendingUpdate(storage);
 return expected?.testMode?{seed:expected.seed,time:expected.time}:null;
}
export function resumeUpdate(engine:Engine,storage?:MarkStore){
 try{
  const store=storage??sessionStorage,raw=store.getItem(key);if(!raw)return false;
  const terrain=expectedTerrain(store);
  store.removeItem(key);
  const m=JSON.parse(raw),s=engine.game.state;
  if(engine.restoreFailure||!m||typeof m.testMode!=='boolean'||!!engine.game.testMode!==m.testMode||m.seed!==s.seed||m.time!==s.time||
     !Number.isFinite(m.at)||Date.now()-m.at>300000||m.at>Date.now()+1000||
     (m.pitch!==undefined&&(!Number.isFinite(m.pitch)||m.pitch<0.2||m.pitch>1.36))||
     (m.y!==undefined&&!Number.isFinite(m.y))||
     typeof m.paused!=='boolean'||!validSimulationSpeed(m.speed)||
     ![m.x,m.z,m.yaw,m.dist].every(Number.isFinite)||m.dist<=0||m.dist>5000||
     Math.max(Math.abs(m.x),Math.abs(m.z))>engine.game.world.size/2)return false;
  if(terrain!==undefined&&terrain!==updateTerrain(engine.game))return false;
  engine.focusMinimap(m.x,m.z);
  if(m.y!==undefined)engine.view.look.y=m.y;
  if(m.pitch!==undefined)engine.view.pitch=m.pitch;
  // bookmarks from before the camera faced north on its own bring back the old crooked start
  engine.view.yaw=m.north===true?m.yaw:0;engine.view.dist=m.dist;
  s.speed=m.speed;s.paused=m.paused;
  return true;
 }catch{return false;}
}
