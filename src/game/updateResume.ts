import type {Engine} from './engine';

/** One navigation in this tab. This is a view bookmark, never a village save. */
const key='hearthwild:update-resume:v1';
type MarkStore=Pick<Storage,'setItem'|'getItem'|'removeItem'>;
export function markUpdate(engine:Engine,paused:boolean,storage:MarkStore=sessionStorage){
 const s=engine.game.state,v=engine.view;
 storage.setItem(key,JSON.stringify({at:Date.now(),seed:s.seed,time:s.time,paused,speed:s.speed,x:v.look.x,z:v.look.z,yaw:v.yaw,dist:v.dist}));
}
export function resumeUpdate(engine:Engine,storage?:MarkStore){
 try{
  const store=storage??sessionStorage,raw=store.getItem(key);if(!raw)return false;
  store.removeItem(key);
  const m=JSON.parse(raw),s=engine.game.state;
  if(engine.restoreFailure||engine.game.testMode||!m||m.seed!==s.seed||m.time!==s.time||
     !Number.isFinite(m.at)||Date.now()-m.at>300000||m.at>Date.now()+1000||
     typeof m.paused!=='boolean'||![1,2,4,8,16].includes(m.speed)||
     ![m.x,m.z,m.yaw,m.dist].every(Number.isFinite)||m.dist<=0||m.dist>5000||
     Math.max(Math.abs(m.x),Math.abs(m.z))>engine.game.world.size/2)return false;
  engine.focusMinimap(m.x,m.z);
  engine.view.yaw=m.yaw;engine.view.dist=m.dist;
  s.speed=m.speed;s.paused=m.paused;
  return true;
 }catch{return false;}
}
