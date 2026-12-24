import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BUILDINGS} from '../src/game/constants.ts';
import {CarvedBuildingLayer,BUILDING_DETAIL_BUDGET,budgetBuildingTier} from '../src/scene/carvedBuildingLayer.ts';
import {ContactShadowMap} from '../src/scene/painterContact.ts';

test('dense view retains nearest solid structures and draws every building',()=>{
 const layer=new CarvedBuildingLayer(new THREE.Scene()),cam=new THREE.Vector3(),budget=BUILDING_DETAIL_BUDGET.low;
 const list=Array.from({length:140},(_,i)=>({worldSeed:9,type:'warehouse',id:i+1,era:3,footprint:{w:BUILDINGS.warehouse.w,d:BUILDINGS.warehouse.d},x:i,y:0,z:0,yaw:0}));
 layer.sync(list,cam,()=>0,budget);
 const owners=Array.from(layer.sources());
 assert.equal(owners.reduce((n,[,o])=>n+o.length,0),list.length);
 const cards=owners.find(([m])=>m.name==='carved-h-impostors')[1];
 assert.equal(cards.length,list.length-budget.solid);
 assert.ok(cards.every(o=>o.x>=budget.solid));
 assert.equal(budgetBuildingTier(3,0,budget),3,'distance rule still applies');
 const limited=layer.stats().triangles;
 layer.sync(list,cam,()=>0);
 assert.ok(limited<layer.stats().triangles,'tier budget must materially lower submitted triangles');
 layer.dispose();
});

test('expanded storehouse contact leaves the path between modules and outside plot clear',()=>{
 const map=new ContactShadowMap(100);
 const base=BUILDINGS.warehouse;
 const building={type:'warehouse',x:0,z:0,w:base.w*3,d:base.d*3,team:0,build:1,hp:300};
 assert.ok(map.update([building]));
 const sample=(x,z)=>{const r=map.res;return map.texture.image.data[Math.floor((z+50)/100*r)*r+Math.floor((x+50)/100*r)];};
 assert.equal(sample(0,0),255);
 assert.ok(sample(3,0)<sample(0,0),'aisle receives less contact shade than centre');
 assert.equal(sample(11,0),0);
 assert.equal(map.update([building]),false);
 map.dispose();
});
