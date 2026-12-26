import test from 'node:test';import assert from 'node:assert/strict';
import {LAND_WAYS,landSkin,landWay} from '../src/scene/landSkin.ts';
import {presetSkin,skinSignature} from '../src/scene/civSkin.ts';
import {CIVS} from '../src/scene/civStyles.ts';
import {PROVINCE_KINDS} from '../src/game/ecologicalProvinces.ts';
import {carvedVariantFor,variantSpec} from '../src/scene/buildingStyleMap.ts';
const ids=Object.keys(CIVS);
test('every land has more than one way of building, and every people finds one there',()=>{
 for(const k of PROVINCE_KINDS){assert.ok(LAND_WAYS[k].length>1);for(const c of ids)assert.ok(LAND_WAYS[k].includes(landWay(c,'civ:'+c,k)));for(const c of LAND_WAYS[k])assert.equal(landWay(c,'x',k),c,'its own way where it fits');}
});
test('one people builds differently in the pine woods, the dry river land and the high valleys, and keeps its colours',()=>{
 const own=presetSkin('kaaltun'),lands=['conifer-forest','arid','alpine','wetland'],s=lands.map(l=>landSkin(own,l));assert.equal(s[3],own);
 assert.equal(new Set(s.map(k=>k.grammar)).size,4);assert.equal(new Set(s.map(skinSignature)).size,4);const mine=own.palette??CIVS.kaaltun.materials;for(const k of s){for(const c of ['trim','accent','cloth'])assert.deepEqual(k.palette[c],mine[c],c);for(const c of ['wall','wall2','roof'])assert.equal(k.palette[c].course,CIVS[k.grammar].materials[c].course,c+' of the land');}assert.equal(landSkin(own,'arid'),s[1],'the same object again');
 for(const era of [0,2,3,4,6,8])for(const type of ['house','townhall','warehouse','temple']){const keys=new Set();for(const skin of s){const v=carvedVariantFor({worldSeed:5,type,id:9,era,footprint:type==='house'?{w:7,d:6}:{w:11,d:9},skin,prosperity:.5,condition:1,lit:true,settlementSeed:1});assert.ok(v,type+era);keys.add(v.key);assert.ok(variantSpec(v).parts.length>0);}assert.equal(keys.size,4,`${type} in age ${era}`);}
});
test('no land grid, no change',()=>{const own=presetSkin('hanrei');assert.equal(landSkin(own,undefined),own);assert.equal(landSkin(null,'arid'),null);});
