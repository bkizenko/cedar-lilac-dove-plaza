import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {bindMapPinch,cameraFrameSeconds,mapKeyMotion,wheelZoomFactor} from '../src/game/cameraInput.ts';
import {KeyboardCommands} from '../src/game/keyboard.ts';
import {Engine,frameDeltaSeconds} from '../src/game/engine.ts';
import {WorldView} from '../src/scene/world.ts';

function map({height=()=>0,distance=58}={}){
 const view=Object.assign(Object.create(WorldView.prototype),{
  mapSize:2080,cameraGround:{size:2080,height},pan:{x:0,z:0},dist:distance,
  look:new THREE.Vector3(),tmpCam:new THREE.Vector3(),camera:new THREE.PerspectiveCamera(38,1.6,.5,1200),
  yaw:Math.PI/2,pitch:.38
 });
 view.updateCamera(0);
 const e=Object.assign(Object.create(Engine.prototype),{
  view,keys:new Set(),firstPerson:{active:false},game:{started:true,state:{paused:true,speed:1}},canvas:{focus(){}},pushHud(){}
 });
 e.keyboard=new KeyboardCommands(e);
 const down=(code,extra={})=>e.keyboard.key({code,preventDefault(){},...extra});
 const run=fps=>{
  for(let i=1;i<=fps;i++){
   const dt=cameraFrameSeconds(1000+i*1000/fps,1000+(i-1)*1000/fps);
   const motion=mapKeyMotion(e.keys,view.pan,dt);
   view.yaw+=motion.yaw;e.zoomMap(motion.zoom);view.updateCamera(dt);
  }
 };
 return {e,view,down,run};
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`);

test('arrows and WASD cover equal ground from 4 to 60 fps while paused or at 8×, and keep the plane level',()=>{
 const travel=(fps,keys,dist=58)=>{
  const {e,view,down,run}=map({height:(x,z)=>2+Math.cos(x/15)+Math.sin(z/8),distance:dist});
  const level=view.camera.position.y;
  if(fps===4){e.game.state.paused=false;e.game.state.speed=8;}
  keys.forEach(code=>down(code));run(fps);
  assert.equal(view.camera.position.y,level);
  return Math.hypot(view.look.x,view.look.z);
 };
 const base=travel(60,['ArrowUp']);
 assert.ok(base>45);near(travel(4,['ArrowUp']),base);
 near(travel(8,['KeyW','KeyD']),base);near(travel(20,['ShiftRight','ArrowLeft']),base*2);
 near(travel(8,['ArrowUp','ArrowDown']),0);
 near(travel(5,['KeyA'],14),18);
 assert.equal(cameraFrameSeconds(9000,1000),.25);
 assert.equal(frameDeltaSeconds(9000,1000),.1);
 assert.equal(cameraFrameSeconds(600,900),0);
});

test('zoom works on a short key tap or hold. Fields, groups, +/- speed and first person stay independent',()=>{
 const {down,e,view,run}=map();
 down('Digit9');e.keys.clear();view.updateCamera(0);
 assert.ok(view.dist<58);
 down('PageDown');e.keys.clear();view.updateCamera(0);near(view.dist,58);
 down('Digit0');run(5);assert.ok(view.dist>150);e.keys.clear();
 down('PageUp');run(60);near(view.dist,58);e.keys.clear();
 down('Digit9',{target:{closest:selector=>selector.includes('input')?{}:null}});
 e.game.selectedUnits=()=>[];e.game.banner=()=>{};
 down('Digit9',{ctrlKey:true});assert.deepEqual(e.keyboard.groups.get(9),[]);
 e.setSpeed=s=>{e.game.state.speed=s;};
 down('Equal');assert.equal(e.game.state.speed,4);down('Minus');assert.equal(e.game.state.speed,1);
 e.firstPerson.active=true;down('PageUp');e.zoomMap(.8);view.updateCamera(0);near(view.dist,58);
});

test('Ctrl-wheel and Safari pinch use cumulative scale, stop on release, and leave ordinary mouse steps intact',()=>{
 const {e,view}=map(),surface=new EventTarget();
 const off=bindMapPinch(surface,factor=>e.zoomMap(factor));
 const send=(type,scale=1)=>surface.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{scale}));
 send('gesturechange',2);view.updateCamera(0);near(view.dist,58);
 assert.equal(send('gesturestart'),false);send('gesturechange',1.25);send('gesturechange',2);
 send('gestureend');send('gesturechange',3);view.updateCamera(0);near(view.dist,58*2**(-.78));
 off();send('gesturestart');send('gesturechange',2);view.updateCamera(0);near(view.dist,58*2**(-.78));
 for(let i=0;i<10;i++)e.zoomMap(wheelZoomFactor({ctrlKey:true,deltaY:Math.log(2)*.78*160/10}));
 view.updateCamera(0);near(view.dist,58);
 near(wheelZoomFactor({deltaY:100}),Math.exp(.065));
 e.zoomMap(.8);e.zoomMap(1.25);view.updateCamera(0);near(view.dist,58);
});

test('at a ridge the lens limits a blocked zoom without crossing terrain, changing pitch, or storing travel debt',()=>{
 const {e,view}=map({height:x=>Math.max(0,75*(1-Math.abs(x-30)/7)),distance:14});
 e.zoomMap(3);view.updateCamera(0);
 assert.ok(view.camera.position.x<30);
 assert.ok(view.dist<30&&view.camera.zoom<1);
 assert.ok(view.camera.getEffectiveFOV()<42);
 const angle=view.camera.getEffectiveFOV();
 for(let i=0;i<20;i++){e.zoomMap(1.3);view.updateCamera(0);}
 near(view.camera.getEffectiveFOV(),angle);
 near(view.pitch,.38);near(view.yaw,Math.PI/2);
 const oldScale=view.dist/view.camera.zoom;
 e.zoomMap(.97);view.updateCamera(0);
 assert.ok(view.dist/view.camera.zoom<oldScale,'first reverse tick zooms in');
 e.zoomMap(3);view.updateCamera(0);
 const stopped=view.camera.position.clone();
 for(let i=0;i<10;i++)view.updateCamera(.2);
 assert.deepEqual(view.camera.position,stopped);
 e.zoomMap(1/3);view.updateCamera(0);
 near(view.dist,14);near(view.camera.zoom,1);near(view.pitch,.38);
});
