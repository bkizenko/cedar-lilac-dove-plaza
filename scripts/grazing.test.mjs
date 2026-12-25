import * as THREE from 'three';
import {PenFenceLayer} from '../src/scene/penFenceLayer.ts';
import {penWaterReport} from '../src/game/penWater.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {assignHusbandry,husbandryAI,tickHusbandry} from '../src/game/husbandry.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {insidePen} from '../src/game/penGeometry.ts';
import {grazingReport} from '../src/game/grazing.ts';

function fixture(){
 const g=new Game();g.reset(123456);g.enterIsland();g.world.heights.fill(4);g.vision.fill(2);
 Object.assign(g.state,{units:[],buildings:[],wildlife:[],livestock:[],time:240,weather:'clear'});
 const hall=g.makeBld('townhall',0,0,0),pen=g.makeBld('pen',22,0,0);
 pen.w=pen.d=10;pen.pasture={condition:1,feed:20,care:.5};
 g.state.buildings.push(hall,pen);
 g.spawnUnit('worker',22,5,0);g.spawnUnit('worker',8,-8,0);g.rebuildWalk();
 function add(species,x){
  const a={id:g.id(),species,x,y:4,z:1,facing:0,vx:0,vz:0,wanderT:100,hp:24,maxHp:24,fly:0,scale:1,
   team:0,pen:pen.id,sex:'male',born:0,tamedAt:g.state.time,hunger:5,milk:0,pregnancy:0};
  g.state.livestock.push(a);return a;
 }
 const goat=add('goat',20),pig=add('pig',23);
 assert.equal(assignHusbandry(g,pen.id),true);
 return{g,pen,goat,pig};
}
function drive(g,seconds){
 for(let i=0;i<seconds*10;i++){
  g.state.time+=.1;g.navBudget=40;
  for(const u of g.state.units)husbandryAI(g,u,.1);
  tickHusbandry(g,.1);
 }
}
test('a keeper leads a real goat through the gate to finite grass, leaving the pig at the trough',()=>{
 const {g,pen,goat,pig}=fixture();drive(g,19);
 assert.equal(grazingReport(g,pen).phase,'grazing');
 assert.deepEqual(pen.grazing.animals,[goat.id]);
 assert.ok(!insidePen(pen,goat.x,goat.z)&&insidePen(pen,pig.x,pig.z));
 goat.thirstSeconds=14;
 assert.equal(penWaterReport(g,pen).thirsty,0);
 goat.thirstSeconds=0;
 const grass=pen.grazing.condition,feed=pen.pasture.feed;
 assert.ok(grass<1&&feed<20);
 drive(g,6);
 assert.ok(pen.grazing.condition<grass);
 assert.ok(pen.pasture.feed<feed);
 const u=g.state.units.find(u=>u.id===pen.grazing.keeper);
 assert.ok(Math.hypot(u.x-pen.grazing.x,u.z-pen.grazing.z)<2);
 const raw=encodeGame(g);validateGameSave(raw);
 const copy=decodeGame(raw),saved=copy.state.buildings.find(b=>b.id===pen.id);
 assert.deepEqual(saved.grazing,pen.grazing);
 copy.isNight=()=>true;
 drive(copy,17);
 assert.equal(grazingReport(copy,saved).phase,'home');
 assert.ok(copy.state.livestock.every(a=>insidePen(saved,a.x,a.z)));
 const before=saved.grazing.condition;drive(copy,4);
 assert.ok(saved.grazing.condition>before);
});
test('the herd comes home when a keeper is reassigned without taking back the worker',()=>{
 const {g,pen,goat}=fixture();drive(g,20);
 assert.equal(pen.grazing?.phase,'grazing');
 const u=g.state.units.find(u=>u.id===pen.grazing.keeper);
 u.husbandryWork=undefined;u.order='move';
 drive(g,16);assert.equal(u.order,'move');assert.ok(insidePen(pen,goat.x,goat.z));assert.equal(pen.grazing.phase,'home');
});
test('no forage appears over water or across blocked approaches',()=>{
 const {g,pen,goat}=fixture();g.waterAt=(x,z)=>Math.max(Math.abs(x-pen.x),Math.abs(z-pen.z))>7?7:0; // water on every side: since 2026-12-24 the herd may walk round the pen to grass behind it
 drive(g,20);assert.equal(pen.grazing,undefined);assert.ok(insidePen(pen,goat.x,goat.z));
});
test('an explicit slaughter order recalls the animal before the job starts',()=>{
 const {g,pen,goat}=fixture();
 goat.born=-200;
 drive(g,19);
 assert.ok(!insidePen(pen,goat.x,goat.z));
 assert.ok(assignHusbandry(g,pen.id,'slaughter','goat'));
 drive(g,1);
 assert.equal(pen.grazing.phase,'returning');
 assert.equal(goat.hp,24);
 drive(g,16);
 assert.ok(insidePen(pen,goat.x,goat.z));
 assert.equal(pen.grazing.phase,'home');
});
test('edible grass is instanced on real terrain and recedes where the herd grazes',()=>{
 const {g,pen}=fixture();drive(g,20);
 const scene=new THREE.Scene(),layer=new PenFenceLayer(scene,new THREE.MeshStandardMaterial()),camera=new THREE.Vector3(pen.x,32,pen.z);
 layer.sync(g,camera);
 const tufts=scene.getObjectByName('Grazing pasture'),matrix=new THREE.Matrix4(),pos=new THREE.Vector3();
 assert.ok(tufts?.count&&tufts.count<=64);
 tufts.getMatrixAt(0,matrix);const tall=matrix.elements[5];pos.setFromMatrixPosition(matrix);
 assert.ok(Math.abs(pos.y-g.height(pos.x,pos.z))<.05);
 pen.grazing.condition=.1;g.state.time+=1;layer.sync(g,camera);
 tufts.getMatrixAt(0,matrix);assert.ok(matrix.elements[5]<tall/2);
 layer.dispose();assert.equal(scene.children.length,0);
});

test('a big herd in milk still goes out, and is milked when it comes home',()=>{
 const {g,pen}=fixture();const kid=g.state.livestock[0];g.state.livestock=[];
 for(let i=0;i<12;i++)g.state.livestock.push({...kid,id:g.id(),x:18+i%6*1.4,z:-2+Math.floor(i/6)*3,sex:i?'female':'male',milk:6,lactatingUntil:1e9});
 let out=0,milk=0;for(let i=0;i<40;i++){drive(g,10);if(pen.grazing?.phase==='grazing')out++;milk=Math.max(milk,g.tribe(0).foodLots?.milk??0);}
 assert.ok(out>=8,'out '+out+' of 40 looks');assert.ok(milk>0,'milk came to the stores');
});

test('to grass behind the pen the keeper and the herd go out by the gate and round the fence',()=>{
 const {g,pen}=fixture();const kid=g.state.livestock[0];g.state.livestock=[];
 for(let i=0;i<8;i++)g.state.livestock.push({...kid,id:g.id(),x:19+i%4*1.5,z:-2+Math.floor(i/4)*2,sex:i?'female':'male'});
 drive(g,4);assert.ok(pen.grazing);Object.assign(pen.grazing,{x:pen.x+3,z:pen.z-24});
 const fence=p=>Math.abs(Math.abs(p.x-pen.x)-pen.w/2)<.4&&Math.abs(p.z-pen.z)<pen.d/2-.5||Math.abs(p.z-(pen.z-pen.d/2))<.4&&Math.abs(p.x-pen.x)<pen.w/2-.5;
 let most=0,through=0;for(let i=0;i<700&&pen.grazing.phase!=='home';i++){drive(g,.2);if(pen.grazing.phase==='grazing')most=Math.max(most,g.state.livestock.filter(a=>Math.hypot(a.x-pen.grazing.x,a.z-pen.grazing.z)<12).length);
  const k=g.state.units.find(u=>u.id===pen.grazing.keeper);for(const p of [...g.state.livestock,...(k?[k]:[])])if(fence(p))through++;}
 assert.equal(most,8,'all of them reach the grass');assert.equal(through,0,'nobody goes through the fence');
});
