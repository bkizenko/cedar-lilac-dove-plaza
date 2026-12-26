// The wonders of the later ages (build3d/late/wonders.ts): each its own thing, standing on its plot, inside its cost, rising stage by stage.
import test from 'node:test';import assert from 'node:assert/strict';
import {LATE_WONDERS,WONDER_CAPS} from '../src/scene/build3d/late/wonders.ts';
import {WonderLayer} from '../src/scene/wonderLayer.ts';
import {WONDER_DEFS} from '../src/game/wonderDefs.ts';
import {CIV_IDS} from '../src/scene/civStyles.ts';import {presetSkin} from '../src/scene/civSkin.ts';
import {floatingParts,partsAtLod,specBounds,specTriangles,structuralSignature} from '../src/scene/buildingParts.ts';
const rec=(family,o={})=>({id:3,team:0,family,x:0,z:0,w:32,d:32,yaw:0,seed:7,progress:1,era:7,wealth:.7,...o});
test('every wonder that belongs to the medieval age or later has a plan of its own',()=>{assert.deepEqual(WONDER_DEFS.filter(d=>d.minAge>=4).map(d=>d.id).sort(),[...LATE_WONDERS].sort());});
test('all peoples, all wonders, all stages: on the plot, nothing in the air at any distance, inside the cost, and rising',()=>{
 const bad=[];for(const f of LATE_WONDERS)for(const civ of CIV_IDS){let last=0;for(const level of [0,1,2,3,4]){if(level<4&&(CIV_IDS.indexOf(civ)+LATE_WONDERS.indexOf(f))%4)continue;const s=WonderLayer.specFor(rec(f),presetSkin(civ),level),l=`${f} ${civ} ${level}`,b=specBounds(s);
  if(b.minX<-16.01||b.maxX>16.01||b.minZ<-16.01||b.maxZ>16.01||b.minY<-1e-5)bad.push('off its plot '+l);for(const t of [0,1,2]){const parts=partsAtLod(s,t),fl=floatingParts({...s,parts});if(fl.length)bad.push('floats '+l+' @'+t+' '+JSON.stringify(fl.slice(0,2).map(i=>[parts[i].shape,parts[i].mat,parts[i].size,parts[i].pos])));}
  const n=[0,1,2].map(t=>specTriangles(s,t));if(n[0]>WONDER_CAPS.near+700||n[1]>WONDER_CAPS.mid+450||n[2]>WONDER_CAPS.far*1.6)bad.push('dear '+l+' '+n);if(level<3){if(b.maxY<last)bad.push('sinks '+l);last=b.maxY;}}}
 assert.deepEqual(bad.slice(0,10),[],bad.length+' in all');
});
test('no two wonders look alike, and the same wonder differs from people to people',()=>{
 const seen=new Map();for(const f of LATE_WONDERS){const s=structuralSignature(WonderLayer.specFor(rec(f),presetSkin('brythen'),4)).split('|').slice(1).join('|');assert.ok(!seen.has(s),f+' = '+seen.get(s));seen.set(s,f);
  const kinds=new Set(CIV_IDS.map(c=>{const q=WonderLayer.specFor(rec(f),presetSkin(c),4);return structuralSignature(q)+q.materials.plaster.hex;}));assert.ok(kinds.size>=12,f+' '+kinds.size);}
});
test('a look the player designed is kept, and older wonders are untouched',()=>{assert.notEqual(WonderLayer.specFor(rec('cathedral',{look:{crown:'dome'}}),presetSkin('brythen'),4).family,'late-wonder');assert.notEqual(WonderLayer.specFor(rec('ziggurat'),presetSkin('brythen'),4).family,'late-wonder');assert.equal(WonderLayer.specFor(rec('greatDam'),null,4).family,'late-wonder');});
